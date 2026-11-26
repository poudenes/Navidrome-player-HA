"""Small async client for the Subsonic/OpenSubsonic API that Navidrome exposes."""

from __future__ import annotations

import asyncio
import hashlib
import secrets
from dataclasses import dataclass, field
from typing import Any

import aiohttp

from .const import API_VERSION, CLIENT_NAME

REQUEST_TIMEOUT = aiohttp.ClientTimeout(total=15)
# Audio can take long to send; only fail when the server stops responding.
STREAM_TIMEOUT = aiohttp.ClientTimeout(total=None, sock_connect=10, sock_read=60)
# Keep query strings short: jukebox set/add with many ids are sent in chunks.
ID_CHUNK_SIZE = 100
# Subsonic/Navidrome return at most 500 albums per getAlbumList2 call.
ALBUM_PAGE_SIZE = 500
# Safety stop for very large libraries.
MAX_ALBUMS = 50_000

# Subsonic error codes
ERROR_WRONG_CREDENTIALS = 40
ERROR_TOKEN_AUTH_NOT_SUPPORTED = 41
ERROR_NOT_AUTHORIZED = 50


class NavidromeError(Exception):
    """Generic error talking to Navidrome."""


class NavidromeConnectionError(NavidromeError):
    """Navidrome could not be reached."""


class NavidromeAuthError(NavidromeError):
    """Username or password rejected."""


class NavidromeApiError(NavidromeError):
    """The Subsonic API returned an error."""

    def __init__(self, code: int, message: str) -> None:
        super().__init__(f"{message} (code {code})")
        self.code = code
        self.message = message


@dataclass(slots=True)
class JukeboxState:
    """State of the Navidrome jukebox."""

    playing: bool
    current_index: int
    gain: float
    position: int
    entries: list[dict[str, Any]] = field(default_factory=list)

    @property
    def current(self) -> dict[str, Any] | None:
        """Return the song that is currently loaded, if any."""
        if 0 <= self.current_index < len(self.entries):
            return self.entries[self.current_index]
        return None


class NavidromeClient:
    """Async client for Navidrome's Subsonic API."""

    def __init__(
        self,
        session: aiohttp.ClientSession,
        url: str,
        username: str,
        password: str,
    ) -> None:
        self._session = session
        self._base = url.rstrip("/")
        self._username = username
        self._password = password

    @property
    def base_url(self) -> str:
        """Return the server base URL."""
        return self._base

    def _auth_params(self) -> list[tuple[str, str]]:
        salt = secrets.token_hex(8)
        token = hashlib.md5((self._password + salt).encode()).hexdigest()  # noqa: S324 - required by Subsonic
        return [
            ("u", self._username),
            ("t", token),
            ("s", salt),
            ("v", API_VERSION),
            ("c", CLIENT_NAME),
            ("f", "json"),
        ]

    async def _request(
        self, endpoint: str, params: list[tuple[str, Any]] | None = None
    ) -> dict[str, Any]:
        query = self._auth_params()
        for key, value in params or []:
            if value is None:
                continue
            if isinstance(value, bool):
                value = "true" if value else "false"
            query.append((key, str(value)))
        url = f"{self._base}/rest/{endpoint}"
        try:
            async with self._session.get(
                url, params=query, timeout=REQUEST_TIMEOUT
            ) as resp:
                if resp.status in (401, 403):
                    raise NavidromeAuthError("Not authorized")
                resp.raise_for_status()
                data = await resp.json(content_type=None)
        except (aiohttp.ClientError, TimeoutError) as err:
            raise NavidromeConnectionError(
                f"Error talking to Navidrome at {self._base}: {err}"
            ) from err
        except ValueError as err:
            raise NavidromeConnectionError(
                f"Unexpected (non-JSON) answer from {self._base}"
            ) from err

        body = data.get("subsonic-response") if isinstance(data, dict) else None
        if not isinstance(body, dict):
            raise NavidromeConnectionError(
                f"{self._base} does not look like a Subsonic server"
            )
        if body.get("status") != "ok":
            error = body.get("error") or {}
            code = int(error.get("code", 0))
            message = str(error.get("message", "Unknown error"))
            if code in (ERROR_WRONG_CREDENTIALS, ERROR_TOKEN_AUTH_NOT_SUPPORTED):
                raise NavidromeAuthError(message)
            raise NavidromeApiError(code, message)
        return body

    async def _get_bytes(
        self, endpoint: str, params: list[tuple[str, Any]]
    ) -> tuple[bytes, str] | tuple[None, None]:
        query = self._auth_params() + [(k, str(v)) for k, v in params]
        try:
            async with self._session.get(
                f"{self._base}/rest/{endpoint}", params=query, timeout=REQUEST_TIMEOUT
            ) as resp:
                # Mime type only: Home Assistant rejects parameters like charset.
                content_type = resp.content_type or ""
                if resp.status != 200 or not content_type.startswith("image/"):
                    return None, None
                return await resp.read(), content_type
        except (aiohttp.ClientError, TimeoutError):
            return None, None

    # ---- server ----------------------------------------------------------

    async def ping(self) -> dict[str, Any]:
        """Check connectivity and credentials; return server info."""
        body = await self._request("ping")
        return {
            "version": body.get("serverVersion") or body.get("version"),
            "type": body.get("type", "subsonic"),
        }

    # ---- jukebox ---------------------------------------------------------

    async def _jukebox(self, action: str, *params: tuple[str, Any]) -> dict[str, Any]:
        return await self._request(
            "jukeboxControl", [("action", action), *params]
        )

    async def jukebox_get(self) -> JukeboxState:
        """Return jukebox status including the full queue."""
        body = await self._jukebox("get")
        data = body.get("jukeboxPlaylist") or body.get("jukeboxStatus") or {}
        return JukeboxState(
            playing=bool(data.get("playing", False)),
            current_index=int(data.get("currentIndex", -1)),
            gain=float(data.get("gain", 0.0)),
            position=int(data.get("position", 0) or 0),
            entries=list(data.get("entry") or []),
        )

    async def jukebox_start(self) -> None:
        """Start or resume playback."""
        await self._jukebox("start")

    async def jukebox_stop(self) -> None:
        """Pause playback (Subsonic calls this 'stop')."""
        await self._jukebox("stop")

    async def jukebox_skip(self, index: int, offset: int = 0) -> None:
        """Jump to a queue index, optionally at an offset in seconds."""
        await self._jukebox("skip", ("index", index), ("offset", offset))

    async def jukebox_set(self, song_ids: list[str]) -> None:
        """Replace the queue with these songs."""
        chunks = _chunks(song_ids) or [[]]
        await self._jukebox("set", *[("id", sid) for sid in chunks[0]])
        for chunk in chunks[1:]:
            await self.jukebox_add(chunk)

    async def jukebox_add(self, song_ids: list[str]) -> None:
        """Append songs to the queue."""
        for chunk in _chunks(song_ids):
            await self._jukebox("add", *[("id", sid) for sid in chunk])

    async def jukebox_clear(self) -> None:
        """Clear the queue."""
        await self._jukebox("clear")

    async def jukebox_remove(self, index: int) -> None:
        """Remove one song from the queue."""
        await self._jukebox("remove", ("index", index))

    async def jukebox_shuffle(self) -> None:
        """Shuffle the queue."""
        await self._jukebox("shuffle")

    async def jukebox_set_gain(self, gain: float) -> None:
        """Set volume, 0.0 - 1.0."""
        await self._jukebox("setGain", ("gain", round(max(0.0, min(1.0, gain)), 3)))

    # ---- library ---------------------------------------------------------

    async def get_playlists(self) -> list[dict[str, Any]]:
        """Return all playlists."""
        body = await self._request("getPlaylists")
        return list((body.get("playlists") or {}).get("playlist") or [])

    async def get_playlist(self, playlist_id: str) -> dict[str, Any]:
        """Return one playlist with its songs."""
        body = await self._request("getPlaylist", [("id", playlist_id)])
        return body.get("playlist") or {}

    async def get_artists(self) -> list[dict[str, Any]]:
        """Return all artists (flattened from the index)."""
        body = await self._request("getArtists")
        artists: list[dict[str, Any]] = []
        for index in (body.get("artists") or {}).get("index") or []:
            artists.extend(index.get("artist") or [])
        return artists

    async def get_artist(self, artist_id: str) -> dict[str, Any]:
        """Return one artist with its albums."""
        body = await self._request("getArtist", [("id", artist_id)])
        return body.get("artist") or {}

    async def get_album(self, album_id: str) -> dict[str, Any]:
        """Return one album with its songs."""
        body = await self._request("getAlbum", [("id", album_id)])
        return body.get("album") or {}

    async def get_song(self, song_id: str) -> dict[str, Any]:
        """Return one song."""
        body = await self._request("getSong", [("id", song_id)])
        return body.get("song") or {}

    async def get_album_list(
        self, list_type: str, limit: int | None = None
    ) -> list[dict[str, Any]]:
        """Return an album list (newest, recent, frequent, starred, random...).

        The server returns at most ALBUM_PAGE_SIZE albums per call, so this pages
        through the list until it is complete or ``limit`` albums were fetched.
        """
        albums: list[dict[str, Any]] = []
        while limit is None or len(albums) < limit:
            size = ALBUM_PAGE_SIZE if limit is None else min(ALBUM_PAGE_SIZE, limit - len(albums))
            body = await self._request(
                "getAlbumList2",
                [("type", list_type), ("size", size), ("offset", len(albums))],
            )
            page = list((body.get("albumList2") or {}).get("album") or [])
            albums.extend(page)
            if len(page) < size or len(albums) >= MAX_ALBUMS:
                break
        return albums

    async def get_random_songs(self, size: int = 50) -> list[dict[str, Any]]:
        """Return random songs."""
        body = await self._request("getRandomSongs", [("size", size)])
        return list((body.get("randomSongs") or {}).get("song") or [])

    async def search(
        self, query: str, artists: int = 10, albums: int = 10, songs: int = 20
    ) -> dict[str, list[dict[str, Any]]]:
        """Search the library."""
        body = await self._request(
            "search3",
            [
                ("query", query),
                ("artistCount", artists),
                ("albumCount", albums),
                ("songCount", songs),
            ],
        )
        result = body.get("searchResult3") or {}
        return {
            "artist": list(result.get("artist") or []),
            "album": list(result.get("album") or []),
            "song": list(result.get("song") or []),
        }

    async def get_artist_songs(self, artist_id: str) -> list[dict[str, Any]]:
        """Return the songs of all albums of an artist."""
        artist = await self.get_artist(artist_id)
        albums = await asyncio.gather(
            *(self.get_album(album["id"]) for album in artist.get("album") or [])
        )
        return [song for album in albums for song in album.get("song") or []]

    async def get_artist_song_ids(self, artist_id: str) -> list[str]:
        """Return the song ids of all albums of an artist."""
        return [song["id"] for song in await self.get_artist_songs(artist_id)]

    async def open_stream(
        self, song_id: str, range_header: str | None = None
    ) -> aiohttp.ClientResponse:
        """Open the original audio file of a song. The caller must release it."""
        headers = {"Range": range_header} if range_header else {}
        query = self._auth_params() + [("id", song_id), ("format", "raw")]
        try:
            resp = await self._session.get(
                f"{self._base}/rest/stream",
                params=query,
                headers=headers,
                timeout=STREAM_TIMEOUT,
            )
        except (aiohttp.ClientError, TimeoutError) as err:
            raise NavidromeConnectionError(f"Cannot stream from {self._base}: {err}") from err
        if resp.status >= 400 or (resp.content_type or "").endswith("json"):
            # Subsonic reports errors (e.g. unknown id) as JSON with status 200.
            resp.release()
            raise NavidromeApiError(resp.status, "Song not available")
        return resp

    async def get_cover_art(
        self, cover_id: str, size: int | None = 500
    ) -> tuple[bytes, str] | tuple[None, None]:
        """Return (bytes, content type) of a cover image."""
        params: list[tuple[str, Any]] = [("id", cover_id)]
        if size:
            params.append(("size", size))
        return await self._get_bytes("getCoverArt", params)


def _chunks(items: list[str]) -> list[list[str]]:
    return [items[i : i + ID_CHUNK_SIZE] for i in range(0, len(items), ID_CHUNK_SIZE)]
