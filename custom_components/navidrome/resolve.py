"""Find a playlist, album or artist by id or by name (for the navidrome.play action)."""

from __future__ import annotations

import re
from dataclasses import dataclass

from homeassistant.exceptions import ServiceValidationError

from .api import NavidromeApiError, NavidromeClient

# Subsonic error 70: "The requested data was not found."
ERROR_NOT_FOUND = 70
MAX_SUGGESTIONS = 8
_ARTIST_SEPARATOR = re.compile(r"\s+[-–—]\s+")


@dataclass(slots=True)
class Match:
    """A resolved library item."""

    id: str
    name: str
    label: str = ""

    @property
    def display(self) -> str:
        """Name to show in messages (album names include the artist)."""
        return self.label or self.name


def _norm(text: str) -> str:
    return " ".join(text.casefold().split())


def _pick(kind: str, value: str, candidates: list[Match]) -> Match:
    """Pick by exact id, then exact name, then a unique partial name."""
    for cand in candidates:
        if cand.id == value:
            return cand
    wanted = _norm(value)
    exact = [c for c in candidates if _norm(c.name) == wanted]
    if len(exact) == 1:
        return exact[0]
    if len(exact) > 1:
        raise ServiceValidationError(
            f"More than one {kind} is called '{value}'. Use the id instead: "
            + ", ".join(f"{c.display} = {c.id}" for c in exact[:MAX_SUGGESTIONS])
        )
    partial = [c for c in candidates if wanted in _norm(c.name)]
    if len(partial) == 1:
        return partial[0]
    if partial:
        raise ServiceValidationError(
            f"'{value}' matches several {kind}s: "
            + ", ".join(c.display for c in partial[:MAX_SUGGESTIONS])
            + ". Use the full name or the id."
        )
    raise ServiceValidationError(f"No {kind} found for '{value}'")


async def resolve_playlist(client: NavidromeClient, value: str) -> Match:
    """Find a playlist by id or name."""
    playlists = await client.get_playlists()
    return _pick(
        "playlist",
        value,
        [Match(p["id"], p.get("name", "")) for p in playlists],
    )


async def resolve_artist(client: NavidromeClient, value: str) -> Match:
    """Find an artist by id or name."""
    try:
        artist = await client.get_artist(value)
        if artist.get("id"):
            return Match(artist["id"], artist.get("name", value))
    except NavidromeApiError as err:
        if err.code != ERROR_NOT_FOUND:
            raise
    found = await client.search(value, artists=50, albums=0, songs=0)
    return _pick(
        "artist", value, [Match(a["id"], a.get("name", "")) for a in found["artist"]]
    )


async def resolve_album(client: NavidromeClient, value: str) -> Match:
    """Find an album by id, by name, or by 'Artist - Album'."""
    try:
        album = await client.get_album(value)
        if album.get("id"):
            return Match(album["id"], _album_label(album))
    except NavidromeApiError as err:
        if err.code != ERROR_NOT_FOUND:
            raise

    artist_name: str | None = None
    album_name = value
    parts = _ARTIST_SEPARATOR.split(value, maxsplit=1)
    if len(parts) == 2:
        artist_name, album_name = parts

    found = await client.search(album_name, artists=0, albums=50, songs=0)
    albums = found["album"]
    if artist_name:
        by_artist = [a for a in albums if _norm(a.get("artist", "")) == _norm(artist_name)]
        if by_artist:
            albums = by_artist
        else:
            # Maybe the dash is part of the album title itself.
            found = await client.search(value, artists=0, albums=50, songs=0)
            albums = found["album"]
            album_name = value

    candidates = [Match(a["id"], a.get("name", ""), _album_label(a)) for a in albums]
    match = _pick("album", album_name, candidates)
    return Match(match.id, match.display)


def _album_label(album: dict) -> str:
    name = album.get("name", "?")
    return f"{album['artist']} - {name}" if album.get("artist") else name
