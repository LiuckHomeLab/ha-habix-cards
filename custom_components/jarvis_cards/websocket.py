"""Comandi websocket per le associazioni prodotti della lista spesa.

Sicurezza: il websocket HA è già autenticato; qui si aggiunge validazione
stretta del payload (shopping_associations), tetto al numero di record e
controllo che l'integrazione sia configurata. Possono leggere/scrivere gli
utenti autenticati dell'istanza (la lista spesa è condivisa in casa: un
admin-only impedirebbe agli altri familiari di personalizzare le icone).
Nessun dato personale di default: lo Store parte vuoto.

Comandi:
- jarvis_cards/shopping_associations/get    -> {"associations": {...}}
- jarvis_cards/shopping_associations/set    -> {"association": {...}}
  payload: name, icon, category, color?, catalog_name?
- jarvis_cards/shopping_associations/delete -> {"deleted": bool}
  payload: name
"""

from __future__ import annotations

import asyncio
import logging
from datetime import UTC, datetime
from typing import Any

import voluptuous as vol
from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers.storage import Store

from .const import DOMAIN
from .shopping_associations import AssociationError, clean_stored, normalize_name, upsert

_LOGGER = logging.getLogger(__name__)
STORAGE_KEY = "jarvis_cards.shopping_associations"
STORAGE_VERSION = 1


class ShoppingAssociationsStore:
    """Wrapper sullo Store HA con caricamento pigro e lock di scrittura."""

    def __init__(self, hass: HomeAssistant) -> None:
        self._store: Store[dict[str, Any]] = Store(hass, STORAGE_VERSION, STORAGE_KEY)
        self._associations: dict[str, dict[str, Any]] | None = None
        self._lock = asyncio.Lock()

    async def async_load(self) -> dict[str, dict[str, Any]]:
        if self._associations is None:
            async with self._lock:
                if self._associations is None:
                    self._associations = clean_stored(await self._store.async_load())
        return self._associations

    async def async_set(self, payload: Any, user_id: str | None) -> dict[str, Any]:
        async with self._lock:
            associations = await self._loaded_locked()
            record = upsert(
                associations,
                payload,
                updated_by=user_id,
                updated_at=datetime.now(UTC).isoformat(timespec="seconds"),
            )
            await self._store.async_save({"associations": associations})
            return record

    async def async_delete(self, name: Any) -> bool:
        key = normalize_name(name)
        if not key:
            raise AssociationError("name richiesto")
        async with self._lock:
            associations = await self._loaded_locked()
            if key not in associations:
                return False
            del associations[key]
            await self._store.async_save({"associations": associations})
            return True

    async def _loaded_locked(self) -> dict[str, dict[str, Any]]:
        if self._associations is None:
            self._associations = clean_stored(await self._store.async_load())
        return self._associations


def _get_store(hass: HomeAssistant) -> ShoppingAssociationsStore:
    data = hass.data.setdefault(DOMAIN, {})
    store = data.get("shopping_store")
    if store is None:
        store = ShoppingAssociationsStore(hass)
        data["shopping_store"] = store
    return store


def _configured(hass: HomeAssistant) -> bool:
    return bool(hass.config_entries.async_entries(DOMAIN))


@websocket_api.websocket_command(
    {vol.Required("type"): "jarvis_cards/shopping_associations/get"}
)
@websocket_api.async_response
async def _ws_get(
    hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict
) -> None:
    if not _configured(hass):
        connection.send_error(msg["id"], "not_configured", "Jarvis Cards non configurata")
        return
    associations = await _get_store(hass).async_load()
    connection.send_result(msg["id"], {"associations": associations})


@websocket_api.websocket_command(
    {
        vol.Required("type"): "jarvis_cards/shopping_associations/set",
        vol.Required("name"): str,
        vol.Required("icon"): str,
        vol.Required("category"): str,
        vol.Optional("color"): vol.Any(str, None),
        vol.Optional("catalog_name"): vol.Any(str, None),
    }
)
@websocket_api.async_response
async def _ws_set(
    hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict
) -> None:
    if not _configured(hass):
        connection.send_error(msg["id"], "not_configured", "Jarvis Cards non configurata")
        return
    user_id = connection.user.id if connection.user else None
    try:
        record = await _get_store(hass).async_set(msg, user_id)
    except AssociationError as err:
        connection.send_error(msg["id"], "invalid_association", str(err))
        return
    connection.send_result(msg["id"], {"association": record})


@websocket_api.websocket_command(
    {
        vol.Required("type"): "jarvis_cards/shopping_associations/delete",
        vol.Required("name"): str,
    }
)
@websocket_api.async_response
async def _ws_delete(
    hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict
) -> None:
    if not _configured(hass):
        connection.send_error(msg["id"], "not_configured", "Jarvis Cards non configurata")
        return
    try:
        deleted = await _get_store(hass).async_delete(msg.get("name"))
    except AssociationError as err:
        connection.send_error(msg["id"], "invalid_association", str(err))
        return
    connection.send_result(msg["id"], {"deleted": deleted})


@callback
def async_register_websocket(hass: HomeAssistant) -> None:
    """Registra i comandi una volta sola (HA non li de-registra allo unload)."""
    data = hass.data.setdefault(DOMAIN, {})
    if data.get("websocket_registered"):
        return
    data["websocket_registered"] = True
    websocket_api.async_register_command(hass, _ws_get)
    websocket_api.async_register_command(hass, _ws_set)
    websocket_api.async_register_command(hass, _ws_delete)
    _LOGGER.debug("Comandi websocket associazioni spesa registrati")
