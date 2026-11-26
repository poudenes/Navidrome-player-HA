"""Config flow for Navidrome."""

from __future__ import annotations

import logging
from collections.abc import Mapping
from typing import Any

import voluptuous as vol
from homeassistant.config_entries import ConfigFlow, ConfigFlowResult
from homeassistant.const import CONF_PASSWORD, CONF_URL, CONF_USERNAME, CONF_VERIFY_SSL
from homeassistant.core import HomeAssistant
from homeassistant.helpers.aiohttp_client import async_get_clientsession

from .api import (
    NavidromeApiError,
    NavidromeAuthError,
    NavidromeClient,
    NavidromeConnectionError,
)
from .const import DEFAULT_PORT, DOMAIN

_LOGGER = logging.getLogger(__name__)


def _normalize_url(url: str) -> str:
    url = url.strip().rstrip("/")
    if "://" not in url:
        url = f"http://{url}"
    # Add the default port when only a host was given (http://192.168.1.10)
    host_part = url.split("://", 1)[1]
    if ":" not in host_part.split("/", 1)[0] and "/" not in host_part:
        url = f"{url}:{DEFAULT_PORT}"
    return url


async def _validate(hass: HomeAssistant, data: dict[str, Any]) -> tuple[dict[str, str], str | None]:
    """Try to connect. Return (errors, server version)."""
    session = async_get_clientsession(hass, verify_ssl=data.get(CONF_VERIFY_SSL, True))
    client = NavidromeClient(session, data[CONF_URL], data[CONF_USERNAME], data[CONF_PASSWORD])
    try:
        info = await client.ping()
        await client.jukebox_get()
    except NavidromeAuthError:
        return {"base": "invalid_auth"}, None
    except NavidromeConnectionError:
        return {"base": "cannot_connect"}, None
    except NavidromeApiError as err:
        _LOGGER.warning("Navidrome jukebox not available: %s", err)
        return {"base": "jukebox_unavailable"}, None
    except Exception:
        _LOGGER.exception("Unexpected error validating Navidrome")
        return {"base": "unknown"}, None
    return {}, info.get("version")


class NavidromeConfigFlow(ConfigFlow, domain=DOMAIN):
    """Handle a config flow for Navidrome."""

    VERSION = 1

    async def async_step_user(
        self, user_input: dict[str, Any] | None = None
    ) -> ConfigFlowResult:
        """Ask for server URL and credentials."""
        errors: dict[str, str] = {}
        if user_input is not None:
            user_input[CONF_URL] = _normalize_url(user_input[CONF_URL])
            await self.async_set_unique_id(
                f"{user_input[CONF_URL].lower()}|{user_input[CONF_USERNAME].lower()}"
            )
            self._abort_if_unique_id_configured()
            errors, version = await _validate(self.hass, user_input)
            if not errors:
                host = user_input[CONF_URL].split("://", 1)[1]
                return self.async_create_entry(
                    title=f"Navidrome ({host})", data=user_input
                )

        defaults = user_input or {}
        schema = vol.Schema(
            {
                vol.Required(CONF_URL, default=defaults.get(CONF_URL, "http://")): str,
                vol.Required(CONF_USERNAME, default=defaults.get(CONF_USERNAME, "")): str,
                vol.Required(CONF_PASSWORD): str,
                vol.Optional(CONF_VERIFY_SSL, default=defaults.get(CONF_VERIFY_SSL, True)): bool,
            }
        )
        return self.async_show_form(step_id="user", data_schema=schema, errors=errors)

    async def async_step_reauth(
        self, entry_data: Mapping[str, Any]
    ) -> ConfigFlowResult:
        """Start reauth when the password no longer works."""
        return await self.async_step_reauth_confirm()

    async def async_step_reauth_confirm(
        self, user_input: dict[str, Any] | None = None
    ) -> ConfigFlowResult:
        """Ask for a new password."""
        entry = self._get_reauth_entry()
        errors: dict[str, str] = {}
        if user_input is not None:
            data = {**entry.data, CONF_PASSWORD: user_input[CONF_PASSWORD]}
            errors, _ = await _validate(self.hass, data)
            if not errors:
                return self.async_update_reload_and_abort(entry, data=data)
        return self.async_show_form(
            step_id="reauth_confirm",
            data_schema=vol.Schema({vol.Required(CONF_PASSWORD): str}),
            description_placeholders={"username": entry.data[CONF_USERNAME]},
            errors=errors,
        )
