"""Serve the dashboard cards that ship with the integration.

The file is sent with "Cache-Control: no-cache": browsers keep a copy but ask
on every page load whether it changed (a cheap 304 when it did not). After an
update that only changes the cards, a normal refresh is enough; no restart and
no hard refresh needed.
"""

from __future__ import annotations

from pathlib import Path

from aiohttp import web
from homeassistant.components.http import HomeAssistantView

from .const import CARD_URL_BASE

CARD_FILES = frozenset({"navidrome-cards.js"})
WWW_DIR = Path(__file__).parent / "www"


class NavidromeCardsView(HomeAssistantView):
    """Serve the card JavaScript, revalidated on every load."""

    url = CARD_URL_BASE + "/{filename}"
    name = "navidrome:cards"
    requires_auth = False

    async def get(self, request: web.Request, filename: str) -> web.StreamResponse:
        """Return a card file (only the known ones)."""
        if filename not in CARD_FILES:
            return web.Response(status=404)
        return web.FileResponse(WWW_DIR / filename, headers={"Cache-Control": "no-cache"})
