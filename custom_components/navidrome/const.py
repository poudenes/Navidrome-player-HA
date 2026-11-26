"""Constants for the Navidrome integration."""

from datetime import timedelta
from typing import Final

DOMAIN: Final = "navidrome"

# Lovelace cards shipped with the integration (cache-busted with the manifest version).
CARD_URL_BASE: Final = "/navidrome_static"

CLIENT_NAME: Final = "homeassistant"
API_VERSION: Final = "1.16.1"

DEFAULT_PORT: Final = 4533
DEFAULT_SCAN_INTERVAL: Final = timedelta(seconds=5)

# Content types and id prefixes used in the media browser.
MEDIA_ROOT: Final = "root"
MEDIA_PLAYLISTS: Final = "playlists"
MEDIA_PLAYLIST: Final = "playlist"
MEDIA_ARTISTS: Final = "artists"
MEDIA_ARTIST: Final = "artist"
MEDIA_ALBUM_LISTS: Final = "album_lists"
MEDIA_ALBUM_LIST: Final = "album_list"
MEDIA_ALBUM: Final = "album"
MEDIA_SONG: Final = "song"
MEDIA_QUEUE: Final = "queue"

# Album lists offered under "Albums" (Subsonic getAlbumList2 types).
ALBUM_LIST_TYPES: Final = {
    "newest": "Recently added",
    "recent": "Recently played",
    "frequent": "Most played",
    "starred": "Starred",
    "random": "Random",
    "alphabeticalByName": "A-Z",
}

SERVICE_SHUFFLE_QUEUE: Final = "shuffle_queue"
SERVICE_CLEAR_QUEUE: Final = "clear_queue"
SERVICE_REMOVE_FROM_QUEUE: Final = "remove_from_queue"
SERVICE_PLAY_RANDOM: Final = "play_random"
SERVICE_PLAY: Final = "play"
