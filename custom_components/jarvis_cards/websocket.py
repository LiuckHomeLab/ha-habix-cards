"""Comandi websocket per la lista spesa: associazioni, storico, barcode.

Sicurezza: il websocket HA è già autenticato; qui si aggiunge validazione
stretta del payload (shopping_associations / shopping_history), tetti ai
record e controllo che l'integrazione sia configurata. Possono
leggere/scrivere gli utenti autenticati dell'istanza (la lista spesa è
condivisa in casa: un admin-only impedirebbe agli altri familiari di
personalizzare le icone o registrare un acquisto). Nessun dato personale
di default: lo Store parte vuoto. I timestamp dello storico li mette il
server, la card non può retrodatare.

Un solo Store per tutto (chiave storica, retrocompatibile: i dati vecchi
con sole "associations" restano validi, history/barcodes partono vuoti).

Comandi:
- jarvis_cards/shopping_associations/get    -> {"associations": {...}}
- jarvis_cards/shopping_associations/set    -> {"association": {...}}
  payload: name, icon, category, color?, catalog_name?
- jarvis_cards/shopping_associations/delete -> {"deleted": bool}
  payload: name
- jarvis_cards/shopping_history/get         -> {"history": {...},
                                                "barcodes": {...}}
- jarvis_cards/shopping_history/record      -> {"product": {...}}
  payload: name, event ("purchased" | "added")
- jarvis_cards/shopping_barcode/set         -> {"code": ..., "barcode": {...}}
  payload: code, name
- jarvis_cards/shopping_barcode/delete      -> {"deleted": bool}
  payload: code
- jarvis_cards/loyalty_cards/get            -> {"cards": [...]}
  solo carte visibili all'utente (famiglia + personali proprie)
- jarvis_cards/loyalty_cards/set            -> {"card": {...}}
  payload: store, code, visibility, format?, icon?, color?, id? (modifica)
- jarvis_cards/loyalty_cards/delete         -> {"deleted": bool}
  payload: id

Carte fedeltà: i codici sono dati sensibili di casa. Le carte
"personal" le vede/modifica/elimina SOLO il proprietario, nemmeno un
amministratore tramite questi comandi; le "family" le vedono gli utenti
autenticati, le elimina il creatore o un admin. Permessi in
loyalty_cards.py, applicati lato server con l'utente della connessione.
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
from .loyalty_cards import (
    clean_loyalty_cards,
    delete_card,
    upsert_card,
    visible_cards,
)
from .shopping_history import (
    clean_barcodes,
    clean_history,
    normalize_barcode,
    record_event,
    set_barcode,
)

_LOGGER = logging.getLogger(__name__)
STORAGE_KEY = "jarvis_cards.shopping_associations"
STORAGE_VERSION = 1


def _now() -> str:
    return datetime.now(UTC).isoformat(timespec="seconds")


class ShoppingStore:
    """Wrapper sullo Store HA con caricamento pigro e lock di scrittura.

    Dati: {"associations": {...}, "history": {...}, "barcodes": {...},
    "loyalty_cards": {...}}.
    """

    def __init__(self, hass: HomeAssistant) -> None:
        self._store: Store[dict[str, Any]] = Store(hass, STORAGE_VERSION, STORAGE_KEY)
        self._data: dict[str, dict[str, Any]] | None = None
        self._lock = asyncio.Lock()

    async def _loaded_locked(self) -> dict[str, dict[str, Any]]:
        if self._data is None:
            raw = await self._store.async_load()
            self._data = {
                "associations": clean_stored(raw),
                "history": clean_history(raw),
                "barcodes": clean_barcodes(raw),
                "loyalty_cards": clean_loyalty_cards(raw),
            }
        return self._data

    async def async_load(self) -> dict[str, dict[str, Any]]:
        async with self._lock:
            return await self._loaded_locked()

    async def _save_locked(self) -> None:
        assert self._data is not None
        await self._store.async_save(self._data)

    async def async_set_association(
        self, payload: Any, user_id: str | None
    ) -> dict[str, Any]:
        async with self._lock:
            data = await self._loaded_locked()
            record = upsert(
                data["associations"],
                payload,
                updated_by=user_id,
                updated_at=_now(),
            )
            await self._save_locked()
            return record

    async def async_delete_association(self, name: Any) -> bool:
        key = normalize_name(name)
        if not key:
            raise AssociationError("name richiesto")
        async with self._lock:
            data = await self._loaded_locked()
            if key not in data["associations"]:
                return False
            del data["associations"][key]
            await self._save_locked()
            return True

    async def async_record(self, payload: Any) -> dict[str, Any]:
        async with self._lock:
            data = await self._loaded_locked()
            record = record_event(data["history"], payload, occurred_at=_now())
            await self._save_locked()
            return record

    async def async_set_barcode(
        self, payload: Any, user_id: str | None
    ) -> tuple[str, dict[str, Any]]:
        async with self._lock:
            data = await self._loaded_locked()
            code, record = set_barcode(
                data["barcodes"], payload, updated_by=user_id, updated_at=_now()
            )
            await self._save_locked()
            return code, record

    async def async_delete_barcode(self, code: Any) -> bool:
        normalized = normalize_barcode(code)
        if not normalized:
            raise AssociationError("code non valido")
        async with self._lock:
            data = await self._loaded_locked()
            if normalized not in data["barcodes"]:
                return False
            del data["barcodes"][normalized]
            await self._save_locked()
            return True

    async def async_loyalty_cards(self, user_id: str | None) -> list[dict[str, Any]]:
        async with self._lock:
            data = await self._loaded_locked()
            return visible_cards(data["loyalty_cards"], user_id)

    async def async_set_loyalty_card(
        self, payload: Any, user_id: str | None, is_admin: bool
    ) -> dict[str, Any]:
        async with self._lock:
            data = await self._loaded_locked()
            record = upsert_card(
                data["loyalty_cards"],
                payload,
                user_id=user_id,
                is_admin=is_admin,
                updated_at=_now(),
            )
            await self._save_locked()
            return record

    async def async_delete_loyalty_card(
        self, card_id: Any, user_id: str | None, is_admin: bool
    ) -> bool:
        async with self._lock:
            data = await self._loaded_locked()
            deleted = delete_card(
                data["loyalty_cards"],
                card_id,
                user_id=user_id,
                is_admin=is_admin,
            )
            if deleted:
                await self._save_locked()
            return deleted


# Nome storico mantenuto per compatibilità interna.
ShoppingAssociationsStore = ShoppingStore


def _get_store(hass: HomeAssistant) -> ShoppingStore:
    data = hass.data.setdefault(DOMAIN, {})
    store = data.get("shopping_store")
    if store is None:
        store = ShoppingStore(hass)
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
    data = await _get_store(hass).async_load()
    connection.send_result(msg["id"], {"associations": data["associations"]})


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
        record = await _get_store(hass).async_set_association(msg, user_id)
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
        deleted = await _get_store(hass).async_delete_association(msg.get("name"))
    except AssociationError as err:
        connection.send_error(msg["id"], "invalid_association", str(err))
        return
    connection.send_result(msg["id"], {"deleted": deleted})


@websocket_api.websocket_command(
    {vol.Required("type"): "jarvis_cards/shopping_history/get"}
)
@websocket_api.async_response
async def _ws_history_get(
    hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict
) -> None:
    if not _configured(hass):
        connection.send_error(msg["id"], "not_configured", "Jarvis Cards non configurata")
        return
    data = await _get_store(hass).async_load()
    connection.send_result(
        msg["id"], {"history": data["history"], "barcodes": data["barcodes"]}
    )


@websocket_api.websocket_command(
    {
        vol.Required("type"): "jarvis_cards/shopping_history/record",
        vol.Required("name"): str,
        vol.Optional("event", default="purchased"): vol.In(["purchased", "added"]),
    }
)
@websocket_api.async_response
async def _ws_history_record(
    hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict
) -> None:
    if not _configured(hass):
        connection.send_error(msg["id"], "not_configured", "Jarvis Cards non configurata")
        return
    try:
        record = await _get_store(hass).async_record(msg)
    except AssociationError as err:
        connection.send_error(msg["id"], "invalid_history", str(err))
        return
    connection.send_result(msg["id"], {"product": record})


@websocket_api.websocket_command(
    {
        vol.Required("type"): "jarvis_cards/shopping_barcode/set",
        vol.Required("code"): str,
        vol.Required("name"): str,
    }
)
@websocket_api.async_response
async def _ws_barcode_set(
    hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict
) -> None:
    if not _configured(hass):
        connection.send_error(msg["id"], "not_configured", "Jarvis Cards non configurata")
        return
    user_id = connection.user.id if connection.user else None
    try:
        code, record = await _get_store(hass).async_set_barcode(msg, user_id)
    except AssociationError as err:
        connection.send_error(msg["id"], "invalid_barcode", str(err))
        return
    connection.send_result(msg["id"], {"code": code, "barcode": record})


@websocket_api.websocket_command(
    {
        vol.Required("type"): "jarvis_cards/shopping_barcode/delete",
        vol.Required("code"): str,
    }
)
@websocket_api.async_response
async def _ws_barcode_delete(
    hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict
) -> None:
    if not _configured(hass):
        connection.send_error(msg["id"], "not_configured", "Jarvis Cards non configurata")
        return
    try:
        deleted = await _get_store(hass).async_delete_barcode(msg.get("code"))
    except AssociationError as err:
        connection.send_error(msg["id"], "invalid_barcode", str(err))
        return
    connection.send_result(msg["id"], {"deleted": deleted})



@websocket_api.websocket_command(
    {vol.Required("type"): "jarvis_cards/loyalty_cards/get"}
)
@websocket_api.async_response
async def _ws_loyalty_get(
    hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict
) -> None:
    if not _configured(hass):
        connection.send_error(msg["id"], "not_configured", "Jarvis Cards non configurata")
        return
    user_id = connection.user.id if connection.user else None
    cards = await _get_store(hass).async_loyalty_cards(user_id)
    connection.send_result(msg["id"], {"cards": cards})


@websocket_api.websocket_command(
    {
        vol.Required("type"): "jarvis_cards/loyalty_cards/set",
        vol.Required("store"): str,
        vol.Required("code"): str,
        vol.Optional("card_id"): vol.Any(str, None),
        vol.Optional("visibility"): vol.In(["family", "personal"]),
        vol.Optional("format"): str,
        vol.Optional("icon"): vol.Any(str, None),
        vol.Optional("color"): vol.Any(str, None),
    }
)
@websocket_api.async_response
async def _ws_loyalty_set(
    hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict
) -> None:
    if not _configured(hass):
        connection.send_error(msg["id"], "not_configured", "Jarvis Cards non configurata")
        return
    user = connection.user
    try:
        # "id" è riservato da HA per l'id numerico della richiesta websocket:
        # l'id carta viaggia come "card_id" e viene rimappato qui.
        payload = {k: v for k, v in msg.items() if k not in ("id", "type")}
        payload["id"] = payload.pop("card_id", None)
        record = await _get_store(hass).async_set_loyalty_card(
            payload,
            user.id if user else None,
            bool(user and user.is_admin),
        )
    except AssociationError as err:
        connection.send_error(msg["id"], "invalid_loyalty_card", str(err))
        return
    connection.send_result(msg["id"], {"card": record})


@websocket_api.websocket_command(
    {
        vol.Required("type"): "jarvis_cards/loyalty_cards/delete",
        vol.Required("card_id"): str,
    }
)
@websocket_api.async_response
async def _ws_loyalty_delete(
    hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict
) -> None:
    if not _configured(hass):
        connection.send_error(msg["id"], "not_configured", "Jarvis Cards non configurata")
        return
    user = connection.user
    try:
        deleted = await _get_store(hass).async_delete_loyalty_card(
            msg.get("card_id"),
            user.id if user else None,
            bool(user and user.is_admin),
        )
    except AssociationError as err:
        connection.send_error(msg["id"], "invalid_loyalty_card", str(err))
        return
    connection.send_result(msg["id"], {"deleted": deleted})


@callback
def async_register_websocket(hass: HomeAssistant) -> None:
    """Registra i comandi una volta sola (HA non li de-registra allo unload)."""
    data = hass.data.setdefault(DOMAIN, {})
    if data.get("websocket_registered"):
        return
    data["websocket_registered"] = True
    for handler in (
        _ws_get,
        _ws_set,
        _ws_delete,
        _ws_history_get,
        _ws_history_record,
        _ws_barcode_set,
        _ws_barcode_delete,
        _ws_loyalty_get,
        _ws_loyalty_set,
        _ws_loyalty_delete,
    ):
        websocket_api.async_register_command(hass, handler)
    _LOGGER.debug("Comandi websocket lista spesa registrati")
