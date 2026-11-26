"""The Navidrome integration: control the Navidrome jukebox from Home Assistant."""

from __future__ import annotations

from pathlib import Path

from homeassistant.components.frontend import add_extra_js_url
from homeassistant.components.http import StaticPathConfig
from homeassistant.const import (
    CONF_PASSWORD,
    CONF_URL,
    CONF_USERNAME,
    CONF_VERIFY_SSL,
    Platform,
)
from homeassistant.core import HomeAssistant
from homeassistant.exceptions import ConfigEntryAuthFailed, ConfigEntryNotReady
from homeassistant.helpers import config_validation as cv
from homeassistant.helpers.aiohttp_client import async_get_clientsession
from homeassistant.helpers.typing import ConfigType
from homeassistant.loader import async_get_integration

from .api import NavidromeAuthError, NavidromeClient, NavidromeError
from .browser import async_setup_browser
from .const import CARD_URL_BASE, DOMAIN
from .coordinator import NavidromeConfigEntry, NavidromeCoordinator

PLATFORMS: list[Platform] = [Platform.MEDIA_PLAYER]
CONFIG_SCHEMA = cv.config_entry_only_config_schema(DOMAIN)


async def async_setup(hass: HomeAssistant, config: ConfigType) -> bool:
    """Serve the Lovelace cards and load them in the frontend automatically."""
    await hass.http.async_register_static_paths(
        [StaticPathConfig(CARD_URL_BASE, str(Path(__file__).parent / "www"), False)]
    )
    # The version from manifest.json makes browsers load new cards after an update.
    version = (await async_get_integration(hass, DOMAIN)).version
    add_extra_js_url(hass, f"{CARD_URL_BASE}/navidrome-cards.js?v={version}")
    async_setup_browser(hass)
    return True


async def async_setup_entry(hass: HomeAssistant, entry: NavidromeConfigEntry) -> bool:
    """Set up Navidrome from a config entry."""
    session = async_get_clientsession(hass, verify_ssl=entry.data.get(CONF_VERIFY_SSL, True))
    client = NavidromeClient(
        session,
        entry.data[CONF_URL],
        entry.data[CONF_USERNAME],
        entry.data[CONF_PASSWORD],
    )
    try:
        info = await client.ping()
    except NavidromeAuthError as err:
        raise ConfigEntryAuthFailed(str(err)) from err
    except NavidromeError as err:
        raise ConfigEntryNotReady(str(err)) from err

    coordinator = NavidromeCoordinator(hass, entry, client, info.get("version"))
    await coordinator.async_config_entry_first_refresh()
    entry.runtime_data = coordinator

    await hass.config_entries.async_forward_entry_setups(entry, PLATFORMS)
    return True


async def async_unload_entry(hass: HomeAssistant, entry: NavidromeConfigEntry) -> bool:
    """Unload a config entry."""
    return await hass.config_entries.async_unload_platforms(entry, PLATFORMS)
