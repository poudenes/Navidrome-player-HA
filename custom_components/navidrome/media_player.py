"""Media player entity for the Navidrome jukebox."""

from __future__ import annotations

import logging
import random
from collections.abc import Awaitable, Callable, Coroutine
from typing import Any, Concatenate

import voluptuous as vol
from homeassistant.components import media_source
from homeassistant.components.media_player import (
    BrowseError,
    BrowseMedia,
    MediaClass,
    MediaPlayerEnqueue,
    MediaPlayerEntity,
    MediaPlayerEntityFeature,
    MediaPlayerState,
    MediaType,
    SearchError,
    SearchMedia,
    SearchMediaQuery,
)
from homeassistant.core import HomeAssistant, ServiceResponse, SupportsResponse, callback
from homeassistant.exceptions import HomeAssistantError, ServiceValidationError
from homeassistant.helpers import config_validation as cv
from homeassistant.helpers import entity_platform
from homeassistant.helpers.device_registry import DeviceInfo
from homeassistant.helpers.entity_platform import AddConfigEntryEntitiesCallback
from homeassistant.helpers.update_coordinator import CoordinatorEntity
from homeassistant.util import dt as dt_util

from .api import JukeboxState, NavidromeError
from .const import (
    ALBUM_LIST_TYPES,
    DOMAIN,
    MEDIA_ALBUM,
    MEDIA_ALBUM_LIST,
    MEDIA_ALBUM_LISTS,
    MEDIA_ARTIST,
    MEDIA_ARTISTS,
    MEDIA_PLAYLIST,
    MEDIA_PLAYLISTS,
    MEDIA_QUEUE,
    MEDIA_ROOT,
    MEDIA_SONG,
    SERVICE_CLEAR_QUEUE,
    SERVICE_PLAY,
    SERVICE_PLAY_RANDOM,
    SERVICE_REMOVE_FROM_QUEUE,
    SERVICE_SHUFFLE_QUEUE,
)
from .coordinator import NavidromeConfigEntry, NavidromeCoordinator
from .resolve import Match, resolve_album, resolve_artist, resolve_playlist

_LOGGER = logging.getLogger(__name__)

MEDIA_RANDOM = "random"
RANDOM_DEFAULT_SIZE = 50
RANDOM_ALBUMS = 100
# Pressing "previous" later than this many seconds into a song restarts it.
PREVIOUS_RESTART_SECONDS = 5

PLAYABLE_TYPES = {MEDIA_SONG, MEDIA_ALBUM, MEDIA_ARTIST, MEDIA_PLAYLIST, MEDIA_RANDOM}
# Aliases so automations can use HA's generic media types.
TYPE_ALIASES = {
    MediaType.MUSIC: MEDIA_SONG,
    MediaType.TRACK: MEDIA_SONG,
    MediaType.ALBUM: MEDIA_ALBUM,
    MediaType.ARTIST: MEDIA_ARTIST,
    MediaType.PLAYLIST: MEDIA_PLAYLIST,
}

SUPPORTED_FEATURES = (
    MediaPlayerEntityFeature.PLAY
    | MediaPlayerEntityFeature.PAUSE
    | MediaPlayerEntityFeature.STOP
    | MediaPlayerEntityFeature.NEXT_TRACK
    | MediaPlayerEntityFeature.PREVIOUS_TRACK
    | MediaPlayerEntityFeature.SEEK
    | MediaPlayerEntityFeature.VOLUME_SET
    | MediaPlayerEntityFeature.VOLUME_STEP
    | MediaPlayerEntityFeature.PLAY_MEDIA
    | MediaPlayerEntityFeature.MEDIA_ENQUEUE
    | MediaPlayerEntityFeature.BROWSE_MEDIA
    | MediaPlayerEntityFeature.SEARCH_MEDIA
    | MediaPlayerEntityFeature.CLEAR_PLAYLIST
)


async def async_setup_entry(
    hass: HomeAssistant,
    entry: NavidromeConfigEntry,
    async_add_entities: AddConfigEntryEntitiesCallback,
) -> None:
    """Set up the Navidrome jukebox media player."""
    async_add_entities([NavidromeJukebox(entry.runtime_data)])

    platform = entity_platform.async_get_current_platform()
    platform.async_register_entity_service(
        SERVICE_SHUFFLE_QUEUE, None, "async_shuffle_queue"
    )
    platform.async_register_entity_service(
        SERVICE_CLEAR_QUEUE, None, "async_clear_playlist"
    )
    platform.async_register_entity_service(
        SERVICE_REMOVE_FROM_QUEUE,
        {vol.Required("index"): vol.All(vol.Coerce(int), vol.Range(min=0))},
        "async_remove_from_queue",
    )
    platform.async_register_entity_service(
        SERVICE_PLAY_RANDOM,
        {
            vol.Optional("count", default=RANDOM_DEFAULT_SIZE): vol.All(
                vol.Coerce(int), vol.Range(min=1, max=500)
            ),
            vol.Optional("enqueue", default=False): cv.boolean,
        },
        "async_play_random",
    )
    platform.async_register_entity_service(
        SERVICE_PLAY,
        vol.All(
            cv.make_entity_service_schema(
                {
                    vol.Exclusive("playlist", "source"): cv.string,
                    vol.Exclusive("album", "source"): cv.string,
                    vol.Exclusive("artist", "source"): cv.string,
                    vol.Optional("shuffle", default=False): cv.boolean,
                    vol.Optional("enqueue", default="replace"): vol.In(["replace", "add", "next"]),
                    vol.Optional("volume"): vol.All(vol.Coerce(int), vol.Range(min=0, max=100)),
                }
            ),
            cv.has_at_least_one_key("playlist", "album", "artist"),
        ),
        "async_play",
        supports_response=SupportsResponse.OPTIONAL,
    )


def _wrap_errors[T: "NavidromeJukebox", **P](
    func: Callable[Concatenate[T, P], Awaitable[Any]],
) -> Callable[Concatenate[T, P], Coroutine[Any, Any, Any]]:
    """Turn API errors into HomeAssistantError and refresh state afterwards."""

    async def wrapper(self: T, *args: P.args, **kwargs: P.kwargs) -> Any:
        try:
            result = await func(self, *args, **kwargs)
        except NavidromeError as err:
            raise HomeAssistantError(f"Navidrome: {err}") from err
        await self.coordinator.async_refresh()
        return result

    return wrapper


class NavidromeJukebox(CoordinatorEntity[NavidromeCoordinator], MediaPlayerEntity):
    """The Navidrome jukebox (mpv on the Navidrome server) as a media player."""

    _attr_has_entity_name = True
    _attr_name = None
    _attr_media_content_type = MediaType.MUSIC
    _attr_supported_features = SUPPORTED_FEATURES
    _attr_volume_step = 0.05

    def __init__(self, coordinator: NavidromeCoordinator) -> None:
        super().__init__(coordinator)
        entry = coordinator.config_entry
        self.client = coordinator.client
        self._attr_unique_id = entry.entry_id
        self._attr_device_info = DeviceInfo(
            identifiers={(DOMAIN, entry.entry_id)},
            name="Navidrome Jukebox",
            manufacturer="Navidrome",
            model="Jukebox",
            sw_version=coordinator.server_version,
            configuration_url=self.client.base_url,
        )
        self._update_position()

    # ---- state -----------------------------------------------------------

    @property
    def _jb(self) -> JukeboxState:
        return self.coordinator.data

    @callback
    def _handle_coordinator_update(self) -> None:
        self._update_position()
        super()._handle_coordinator_update()

    @callback
    def _update_position(self) -> None:
        self._attr_media_position = self._jb.position if self._jb.current else None
        self._attr_media_position_updated_at = dt_util.utcnow()

    @property
    def state(self) -> MediaPlayerState:
        if not self._jb.entries:
            return MediaPlayerState.IDLE
        return MediaPlayerState.PLAYING if self._jb.playing else MediaPlayerState.PAUSED

    @property
    def volume_level(self) -> float:
        return self._jb.gain

    @property
    def media_content_id(self) -> str | None:
        song = self._jb.current
        return song.get("id") if song else None

    @property
    def media_title(self) -> str | None:
        song = self._jb.current
        return song.get("title") if song else None

    @property
    def media_artist(self) -> str | None:
        song = self._jb.current
        return song.get("artist") if song else None

    @property
    def media_album_name(self) -> str | None:
        song = self._jb.current
        return song.get("album") if song else None

    @property
    def media_album_artist(self) -> str | None:
        song = self._jb.current
        if not song:
            return None
        return song.get("displayAlbumArtist") or song.get("artist")

    @property
    def media_track(self) -> int | None:
        song = self._jb.current
        return song.get("track") if song else None

    @property
    def media_duration(self) -> int | None:
        song = self._jb.current
        return song.get("duration") if song else None

    @property
    def media_playlist(self) -> str | None:
        if not self._jb.entries:
            return None
        return f"Queue {self._jb.current_index + 1}/{len(self._jb.entries)}"

    @property
    def media_image_hash(self) -> str | None:
        # The image is fetched server side (see async_get_media_image), so the
        # credentials in the cover URL never reach the browser.
        song = self._jb.current
        return song.get("coverArt") if song else None

    async def async_get_media_image(self) -> tuple[bytes | None, str | None]:
        """Fetch the cover of the current song."""
        if cover_id := self.media_image_hash:
            return await self.client.get_cover_art(cover_id)
        return None, None

    @property
    def extra_state_attributes(self) -> dict[str, Any]:
        return {
            "queue_index": self._jb.current_index if self._jb.entries else None,
            "queue_size": len(self._jb.entries),
        }

    # ---- transport -------------------------------------------------------

    @_wrap_errors
    async def async_media_play(self) -> None:
        if self._jb.entries and self._jb.current is None:
            await self.client.jukebox_skip(0)
        await self.client.jukebox_start()

    @_wrap_errors
    async def async_media_pause(self) -> None:
        await self.client.jukebox_stop()

    @_wrap_errors
    async def async_media_stop(self) -> None:
        await self.client.jukebox_stop()
        if self._jb.current is not None:
            await self.client.jukebox_skip(self._jb.current_index, 0)

    @_wrap_errors
    async def async_media_next_track(self) -> None:
        nxt = self._jb.current_index + 1
        if nxt >= len(self._jb.entries):
            return
        await self._skip(nxt)

    @_wrap_errors
    async def async_media_previous_track(self) -> None:
        index = self._jb.current_index
        if self._jb.position <= PREVIOUS_RESTART_SECONDS:
            index = max(index - 1, 0)
        await self._skip(index)

    @_wrap_errors
    async def async_media_seek(self, position: float) -> None:
        if self._jb.current is None:
            return
        await self._skip(self._jb.current_index, int(position))

    @_wrap_errors
    async def async_set_volume_level(self, volume: float) -> None:
        await self.client.jukebox_set_gain(volume)

    async def _skip(self, index: int, offset: int = 0) -> None:
        was_playing = self._jb.playing
        await self.client.jukebox_skip(index, offset)
        if was_playing:
            await self.client.jukebox_start()

    # ---- queue -----------------------------------------------------------

    @_wrap_errors
    async def async_clear_playlist(self) -> None:
        await self.client.jukebox_stop()
        await self.client.jukebox_clear()

    @_wrap_errors
    async def async_shuffle_queue(self) -> None:
        """Shuffle the jukebox queue."""
        await self.client.jukebox_shuffle()

    @_wrap_errors
    async def async_remove_from_queue(self, index: int) -> None:
        """Remove one song (0-based index) from the queue."""
        if index >= len(self._jb.entries):
            raise ServiceValidationError(
                f"Index {index} is outside the queue (size {len(self._jb.entries)})"
            )
        await self.client.jukebox_remove(index)

    @_wrap_errors
    async def async_play_random(self, count: int, enqueue: bool) -> None:
        """Play (or enqueue) random songs from the library."""
        songs = await self.client.get_random_songs(count)
        mode = MediaPlayerEnqueue.ADD if enqueue else MediaPlayerEnqueue.REPLACE
        await self._queue_songs([s["id"] for s in songs], mode)

    @_wrap_errors
    async def async_play(
        self,
        shuffle: bool,
        enqueue: str,
        playlist: str | None = None,
        album: str | None = None,
        artist: str | None = None,
        volume: int | None = None,
    ) -> ServiceResponse:
        """Play a playlist, album or artist given by name or id (navidrome.play)."""
        kind, match = await self.async_resolve_named(playlist, album, artist)

        song_ids = await self._resolve_song_ids(kind, match.id)
        if not song_ids:
            raise ServiceValidationError(f"{match.display} has no songs")
        if shuffle:
            random.shuffle(song_ids)
        if volume is not None:
            await self.client.jukebox_set_gain(volume / 100)
        await self._queue_songs(song_ids, MediaPlayerEnqueue(enqueue))
        _LOGGER.debug("Playing %s %s (%s songs)", kind, match.display, len(song_ids))
        return {
            "type": kind,
            "id": match.id,
            "name": match.display,
            "songs": len(song_ids),
            "shuffle": shuffle,
        }

    # ---- play_media ------------------------------------------------------

    @_wrap_errors
    async def async_play_media(
        self,
        media_type: MediaType | str,
        media_id: str,
        enqueue: MediaPlayerEnqueue | None = None,
        **kwargs: Any,
    ) -> None:
        """Play a song, album, artist, playlist or a queue position.

        Accepts the ids the media browser hands out, or ``<type>:<id>``
        (for example ``album:3f2a...``) with any media type.
        """
        if media_source.is_media_source_id(media_id):
            raise ServiceValidationError(
                "The Navidrome jukebox can only play songs from the Navidrome "
                "library, not from other media sources"
            )

        kind, item_id = _parse_media(str(media_type), media_id)

        if kind == MEDIA_QUEUE:
            await self.client.jukebox_skip(int(item_id))
            await self.client.jukebox_start()
            return

        song_ids = await self._resolve_song_ids(kind, item_id)
        if not song_ids:
            raise ServiceValidationError(f"Nothing to play for {kind} {item_id}")
        await self._queue_songs(song_ids, enqueue)

    async def _resolve_song_ids(self, kind: str, item_id: str) -> list[str]:
        if kind == MEDIA_SONG:
            return [item_id]
        return [s["id"] for s in await self.async_get_songs(kind, item_id)]

    async def async_get_songs(self, kind: str, item_id: str) -> list[dict[str, Any]]:
        """Return the songs (Subsonic song dicts) of a library item."""
        if kind == MEDIA_SONG:
            return [await self.client.get_song(item_id)]
        if kind == MEDIA_ALBUM:
            album = await self.client.get_album(item_id)
            return list(album.get("song") or [])
        if kind == MEDIA_PLAYLIST:
            playlist = await self.client.get_playlist(item_id)
            return list(playlist.get("entry") or [])
        if kind == MEDIA_ARTIST:
            return await self.client.get_artist_songs(item_id)
        if kind == MEDIA_RANDOM:
            size = int(item_id) if str(item_id).isdigit() else RANDOM_DEFAULT_SIZE
            return await self.client.get_random_songs(size)
        raise ServiceValidationError(f"Unsupported media type: {kind}")

    async def async_resolve_named(
        self, playlist: str | None, album: str | None, artist: str | None
    ) -> tuple[str, Match]:
        """Find a playlist, album or artist given by name or id."""
        if playlist is not None:
            return MEDIA_PLAYLIST, await resolve_playlist(self.client, playlist)
        if album is not None:
            return MEDIA_ALBUM, await resolve_album(self.client, album)
        return MEDIA_ARTIST, await resolve_artist(self.client, artist or "")

    async def _queue_songs(
        self, song_ids: list[str], enqueue: MediaPlayerEnqueue | None
    ) -> None:
        jb = self._jb
        if enqueue == MediaPlayerEnqueue.ADD and jb.entries:
            await self.client.jukebox_add(song_ids)
            return

        if enqueue == MediaPlayerEnqueue.NEXT and jb.current is not None:
            # The jukebox API has no "insert"; rebuild the queue and put the
            # player back where it was.
            ids = [e["id"] for e in jb.entries]
            cur = jb.current_index
            await self.client.jukebox_set(ids[: cur + 1] + song_ids + ids[cur + 1 :])
            await self.client.jukebox_skip(cur, jb.position)
            if jb.playing:
                await self.client.jukebox_start()
            return

        # None, PLAY, REPLACE (or ADD/NEXT on an empty queue): play right away.
        await self.client.jukebox_set(song_ids)
        await self.client.jukebox_skip(0)
        await self.client.jukebox_start()

    # ---- browsing --------------------------------------------------------

    async def async_browse_media(
        self,
        media_content_type: MediaType | str | None = None,
        media_content_id: str | None = None,
    ) -> BrowseMedia:
        """Browse the Navidrome library."""
        kind = media_content_type or MEDIA_ROOT
        item_id = media_content_id or ""
        try:
            return await self._browse(str(kind), item_id)
        except NavidromeError as err:
            raise BrowseError(f"Navidrome: {err}") from err

    async def _browse(self, kind: str, item_id: str) -> BrowseMedia:
        if kind == MEDIA_ROOT:
            return self._root()

        if kind == MEDIA_QUEUE:
            children = [
                self._song_item(song, MEDIA_QUEUE, str(i), prefix=f"{i + 1}. ")
                for i, song in enumerate(self._jb.entries)
            ]
            return _folder(MEDIA_QUEUE, "", "Queue", children, MediaClass.TRACK)

        if kind == MEDIA_PLAYLISTS:
            playlists = await self.client.get_playlists()
            children = [
                self._item(
                    MediaClass.PLAYLIST,
                    MEDIA_PLAYLIST,
                    p["id"],
                    f"{p.get('name', '?')} ({p.get('songCount', 0)})",
                    cover=p.get("coverArt"),
                    can_play=True,
                    can_expand=True,
                )
                for p in playlists
            ]
            return _folder(MEDIA_PLAYLISTS, "", "Playlists", children, MediaClass.PLAYLIST)

        if kind == MEDIA_PLAYLIST:
            playlist = await self.client.get_playlist(item_id)
            children = [self._song_item(s) for s in playlist.get("entry") or []]
            return _folder(
                MEDIA_PLAYLIST,
                item_id,
                playlist.get("name", "Playlist"),
                children,
                MediaClass.TRACK,
                media_class=MediaClass.PLAYLIST,
                can_play=True,
            )

        if kind == MEDIA_ARTISTS:
            artists = await self.client.get_artists()
            children = [
                self._item(
                    MediaClass.ARTIST,
                    MEDIA_ARTIST,
                    a["id"],
                    a.get("name", "?"),
                    cover=a.get("coverArt"),
                    can_play=True,
                    can_expand=True,
                )
                for a in artists
            ]
            return _folder(MEDIA_ARTISTS, "", "Artists", children, MediaClass.ARTIST)

        if kind == MEDIA_ARTIST:
            artist = await self.client.get_artist(item_id)
            children = [self._album_item(a) for a in artist.get("album") or []]
            return _folder(
                MEDIA_ARTIST,
                item_id,
                artist.get("name", "Artist"),
                children,
                MediaClass.ALBUM,
                media_class=MediaClass.ARTIST,
                can_play=True,
            )

        if kind == MEDIA_ALBUM_LISTS:
            children = [
                self._item(MediaClass.DIRECTORY, MEDIA_ALBUM_LIST, key, title, can_expand=True)
                for key, title in ALBUM_LIST_TYPES.items()
            ]
            return _folder(MEDIA_ALBUM_LISTS, "", "Albums", children, MediaClass.DIRECTORY)

        if kind == MEDIA_ALBUM_LIST:
            if item_id not in ALBUM_LIST_TYPES:
                raise BrowseError(f"Unknown album list {item_id}")
            albums = await self.client.get_album_list(
                item_id, RANDOM_ALBUMS if item_id == "random" else None
            )
            children = [self._album_item(a) for a in albums]
            return _folder(
                MEDIA_ALBUM_LIST, item_id, ALBUM_LIST_TYPES[item_id], children, MediaClass.ALBUM
            )

        if kind == MEDIA_ALBUM:
            album = await self.client.get_album(item_id)
            children = [self._song_item(s) for s in album.get("song") or []]
            node = _folder(
                MEDIA_ALBUM,
                item_id,
                _album_title(album),
                children,
                MediaClass.TRACK,
                media_class=MediaClass.ALBUM,
                can_play=True,
            )
            node.thumbnail = self._thumb(MEDIA_ALBUM, item_id, album.get("coverArt"))
            return node

        raise BrowseError(f"Cannot browse {kind}")

    def _root(self) -> BrowseMedia:
        children = [
            self._item(MediaClass.DIRECTORY, MEDIA_QUEUE, "", "Queue", can_expand=True),
            self._item(MediaClass.DIRECTORY, MEDIA_PLAYLISTS, "", "Playlists", can_expand=True),
            self._item(MediaClass.DIRECTORY, MEDIA_ARTISTS, "", "Artists", can_expand=True),
            self._item(MediaClass.DIRECTORY, MEDIA_ALBUM_LISTS, "", "Albums", can_expand=True),
            self._item(
                MediaClass.MUSIC,
                MEDIA_RANDOM,
                str(RANDOM_DEFAULT_SIZE),
                f"Random mix ({RANDOM_DEFAULT_SIZE} songs)",
                can_play=True,
            ),
        ]
        return _folder(MEDIA_ROOT, "", "Navidrome", children, MediaClass.DIRECTORY)

    def _item(
        self,
        media_class: MediaClass,
        kind: str,
        item_id: str,
        title: str,
        *,
        cover: str | None = None,
        can_play: bool = False,
        can_expand: bool = False,
    ) -> BrowseMedia:
        return BrowseMedia(
            media_class=media_class,
            media_content_id=item_id,
            media_content_type=kind,
            title=title,
            can_play=can_play,
            can_expand=can_expand,
            thumbnail=self._thumb(kind, item_id, cover),
        )

    def _album_item(self, album: dict[str, Any]) -> BrowseMedia:
        return self._item(
            MediaClass.ALBUM,
            MEDIA_ALBUM,
            album["id"],
            _album_title(album),
            cover=album.get("coverArt"),
            can_play=True,
            can_expand=True,
        )

    def _song_item(
        self,
        song: dict[str, Any],
        kind: str = MEDIA_SONG,
        item_id: str | None = None,
        prefix: str = "",
    ) -> BrowseMedia:
        title = song.get("title", "?")
        if song.get("artist"):
            title = f"{song['artist']} – {title}"
        return self._item(
            MediaClass.TRACK,
            kind,
            item_id if item_id is not None else song["id"],
            f"{prefix}{title}",
            cover=song.get("coverArt"),
            can_play=True,
        )

    def _thumb(self, kind: str, item_id: str, cover: str | None) -> str | None:
        if not cover:
            return None
        return self.get_browse_image_url(kind, item_id or kind, cover)

    async def async_get_browse_image(
        self,
        media_content_type: MediaType | str,
        media_content_id: str,
        media_image_id: str | None = None,
    ) -> tuple[bytes | None, str | None]:
        """Serve cover art for the media browser through Home Assistant."""
        return await self.client.get_cover_art(media_image_id or media_content_id, 300)

    # ---- search ----------------------------------------------------------

    async def async_search_media(self, query: SearchMediaQuery) -> SearchMedia:
        """Search artists, albums and songs."""
        try:
            found = await self.client.search(query.search_query)
        except NavidromeError as err:
            raise SearchError(f"Navidrome: {err}") from err

        wanted = set(query.media_filter_classes or [])
        results: list[BrowseMedia] = []
        if not wanted or MediaClass.ARTIST in wanted:
            results += [
                self._item(
                    MediaClass.ARTIST,
                    MEDIA_ARTIST,
                    a["id"],
                    a.get("name", "?"),
                    cover=a.get("coverArt"),
                    can_play=True,
                    can_expand=True,
                )
                for a in found["artist"]
            ]
        if not wanted or MediaClass.ALBUM in wanted:
            results += [self._album_item(a) for a in found["album"]]
        if not wanted or MediaClass.TRACK in wanted:
            results += [self._song_item(s) for s in found["song"]]
        return SearchMedia(result=results)


def _album_title(album: dict[str, Any]) -> str:
    """Return 'Artist – Name (Year)'."""
    title = album.get("name", "?")
    if album.get("year"):
        title = f"{title} ({album['year']})"
    if album.get("artist"):
        title = f"{album['artist']} – {title}"
    return title


def _parse_media(media_type: str, media_id: str) -> tuple[str, str]:
    """Return (kind, id) from a media type and id."""
    if media_type in PLAYABLE_TYPES or media_type == MEDIA_QUEUE:
        return media_type, media_id
    prefix, sep, rest = media_id.partition(":")
    if sep and (prefix in PLAYABLE_TYPES or prefix == MEDIA_QUEUE):
        return prefix, rest
    if media_type in TYPE_ALIASES:
        return TYPE_ALIASES[media_type], media_id
    raise ServiceValidationError(
        f"Unsupported media type '{media_type}'. Use song, album, artist, "
        "playlist or random, or an id like 'album:<id>'"
    )


def _folder(
    kind: str,
    item_id: str,
    title: str,
    children: list[BrowseMedia],
    children_class: MediaClass,
    *,
    media_class: MediaClass = MediaClass.DIRECTORY,
    can_play: bool = False,
) -> BrowseMedia:
    return BrowseMedia(
        media_class=media_class,
        media_content_id=item_id,
        media_content_type=kind,
        title=title,
        can_play=can_play,
        can_expand=True,
        children=children,
        children_media_class=children_class,
    )
