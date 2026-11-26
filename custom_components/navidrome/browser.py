"""Play Navidrome in the browser: audio/cover proxy and a song list for the cards.

The browser never talks to Navidrome directly and never sees its credentials:
Home Assistant streams the audio through these views. The URLs handed to the
browser are signed (authSig) for the logged-in user, because an <audio> element
cannot send an Authorization header.
"""

from __future__ import annotations

import logging
import random
from datetime import timedelta
from typing import Any
from urllib.parse import quote

import voluptuous as vol
from aiohttp import web
from aiohttp.client_exceptions import ClientConnectionResetError
from homeassistant.components import websocket_api
from homeassistant.components.http import HomeAssistantView
from homeassistant.components.http.auth import async_sign_path
from homeassistant.components.media_player.const import DATA_COMPONENT
from homeassistant.config_entries import ConfigEntryState
from homeassistant.core import HomeAssistant, callback
from homeassistant.exceptions import ServiceValidationError
from homeassistant.helpers import config_validation as cv

from .api import NavidromeClient, NavidromeError
from .const import DOMAIN

_LOGGER = logging.getLogger(__name__)

STREAM_URL = "/api/navidrome/stream/{entry_id}/{song_id}"
COVER_URL = "/api/navidrome/cover/{entry_id}/{cover_id}"
# How long a song/cover URL handed to the browser stays valid.
SIGN_EXPIRATION = timedelta(hours=24)
CHUNK_SIZE = 64 * 1024
PASS_HEADERS = ("Content-Type", "Content-Length", "Content-Range", "Accept-Ranges", "Last-Modified", "ETag")


@callback
def async_setup_browser(hass: HomeAssistant) -> None:
    """Register the views and the websocket command."""
    hass.http.register_view(NavidromeStreamView())
    hass.http.register_view(NavidromeCoverView())
    websocket_api.async_register_command(hass, ws_songs)


def _client(hass: HomeAssistant, entry_id: str) -> NavidromeClient | None:
    entry = hass.config_entries.async_get_entry(entry_id)
    if entry is None or entry.domain != DOMAIN or entry.state is not ConfigEntryState.LOADED:
        return None
    return entry.runtime_data.client


class NavidromeStreamView(HomeAssistantView):
    """Stream the original audio file of a song (supports seeking via Range)."""

    url = STREAM_URL
    name = "api:navidrome:stream"
    requires_auth = True

    async def get(self, request: web.Request, entry_id: str, song_id: str) -> web.StreamResponse:
        """Proxy the audio from Navidrome."""
        client = _client(request.app["hass"], entry_id)
        if client is None:
            return web.Response(status=404)
        try:
            upstream = await client.open_stream(song_id, request.headers.get("Range"))
        except NavidromeError as err:
            _LOGGER.debug("Stream of %s failed: %s", song_id, err)
            return web.Response(status=502)
        try:
            response = web.StreamResponse(status=upstream.status)
            for header in PASS_HEADERS:
                if header in upstream.headers:
                    response.headers[header] = upstream.headers[header]
            response.headers.setdefault("Accept-Ranges", "bytes")
            response.headers["Cache-Control"] = "private, no-transform"
            await response.prepare(request)
            async for chunk in upstream.content.iter_chunked(CHUNK_SIZE):
                await response.write(chunk)
            await response.write_eof()
            return response
        except (ClientConnectionResetError, ConnectionResetError):
            # The browser stopped listening (seek, next song, tab closed).
            return response
        finally:
            upstream.release()


class NavidromeCoverView(HomeAssistantView):
    """Serve cover art for the browser player."""

    url = COVER_URL
    name = "api:navidrome:cover"
    requires_auth = True

    async def get(self, request: web.Request, entry_id: str, cover_id: str) -> web.Response:
        """Proxy a cover image from Navidrome."""
        client = _client(request.app["hass"], entry_id)
        if client is None:
            return web.Response(status=404)
        data, content_type = await client.get_cover_art(cover_id, 600)
        if data is None:
            return web.Response(status=404)
        return web.Response(
            body=data,
            content_type=content_type,
            headers={"Cache-Control": "private, max-age=86400"},
        )


@websocket_api.websocket_command(
    {
        vol.Required("type"): "navidrome/songs",
        vol.Required("entity_id"): cv.entity_id,
        vol.Optional("media_content_type"): str,
        vol.Optional("media_content_id"): str,
        vol.Exclusive("playlist", "source"): str,
        vol.Exclusive("album", "source"): str,
        vol.Exclusive("artist", "source"): str,
        vol.Exclusive("random", "source"): vol.All(vol.Coerce(int), vol.Range(min=1, max=500)),
        vol.Optional("shuffle", default=False): bool,
    }
)
@websocket_api.async_response
async def ws_songs(
    hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]
) -> None:
    """Return the songs of a library item, with signed stream and cover URLs."""
    from .media_player import MEDIA_RANDOM, NavidromeJukebox, _parse_media  # noqa: PLC0415

    entity = hass.data[DATA_COMPONENT].get_entity(msg["entity_id"])
    if not isinstance(entity, NavidromeJukebox):
        connection.send_error(msg["id"], "not_found", "Not a Navidrome media player")
        return

    name = ""
    try:
        if any(k in msg for k in ("playlist", "album", "artist")):
            kind, match = await entity.async_resolve_named(msg.get("playlist"), msg.get("album"), msg.get("artist"))
            item_id, name = match.id, match.display
        elif "random" in msg:
            kind, item_id = MEDIA_RANDOM, str(msg["random"])
        elif "media_content_type" in msg:
            kind, item_id = _parse_media(msg["media_content_type"], msg.get("media_content_id", ""))
        else:
            raise ServiceValidationError("Give media_content_type/id, playlist, album, artist or random")
        songs = await entity.async_get_songs(kind, item_id)
    except ServiceValidationError as err:
        connection.send_error(msg["id"], "invalid", str(err))
        return
    except NavidromeError as err:
        connection.send_error(msg["id"], "navidrome_error", str(err))
        return

    if msg["shuffle"]:
        random.shuffle(songs)

    entry_id = entity.coordinator.config_entry.entry_id

    def sign(template: str, **parts: str) -> str:
        path = template.format(entry_id=entry_id, **{k: quote(v, safe="") for k, v in parts.items()})
        return async_sign_path(hass, path, SIGN_EXPIRATION)

    connection.send_result(
        msg["id"],
        {
            "name": name,
            "songs": [
                {
                    "id": song["id"],
                    "title": song.get("title", ""),
                    "artist": song.get("artist", ""),
                    "album": song.get("album", ""),
                    "duration": song.get("duration"),
                    "track": song.get("track"),
                    "url": sign(STREAM_URL, song_id=song["id"]),
                    "cover": sign(COVER_URL, cover_id=song["coverArt"]) if song.get("coverArt") else None,
                }
                for song in songs
                if song.get("id")
            ],
        },
    )
