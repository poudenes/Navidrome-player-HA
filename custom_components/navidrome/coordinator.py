"""Polling coordinator for the Navidrome jukebox."""

from __future__ import annotations

import logging

from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant
from homeassistant.exceptions import ConfigEntryAuthFailed
from homeassistant.helpers.update_coordinator import DataUpdateCoordinator, UpdateFailed

from .api import JukeboxState, NavidromeAuthError, NavidromeClient, NavidromeError
from .const import DEFAULT_SCAN_INTERVAL, DOMAIN

_LOGGER = logging.getLogger(__name__)

type NavidromeConfigEntry = ConfigEntry[NavidromeCoordinator]


class NavidromeCoordinator(DataUpdateCoordinator[JukeboxState]):
    """Fetch the jukebox state from Navidrome."""

    config_entry: NavidromeConfigEntry

    def __init__(
        self,
        hass: HomeAssistant,
        entry: NavidromeConfigEntry,
        client: NavidromeClient,
        server_version: str | None,
    ) -> None:
        super().__init__(
            hass,
            _LOGGER,
            config_entry=entry,
            name=DOMAIN,
            update_interval=DEFAULT_SCAN_INTERVAL,
        )
        self.client = client
        self.server_version = server_version

    async def _async_update_data(self) -> JukeboxState:
        try:
            return await self.client.jukebox_get()
        except NavidromeAuthError as err:
            raise ConfigEntryAuthFailed(str(err)) from err
        except NavidromeError as err:
            raise UpdateFailed(str(err)) from err
