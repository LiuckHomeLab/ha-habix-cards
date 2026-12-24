"""Habix Cards: card Lovelace generiche."""

from __future__ import annotations

import logging
import os

from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant
from homeassistant.helpers import config_validation as cv
from homeassistant.helpers import issue_registry as ir

from .const import CARD_URLS, DOMAIN, VERSION
from .theme_install import (
    THEME_NAMES,
    configuration_loads_themes_dir,
    install_theme_file,
)

_LOGGER = logging.getLogger(__name__)
CONFIG_SCHEMA = cv.config_entry_only_config_schema(DOMAIN)

_THEME_ISSUES = (
    "theme_config_missing",
    "theme_file_modified",
    "theme_file_unmanaged",
    "theme_install_failed",
)


async def async_setup(hass: HomeAssistant, config: dict) -> bool:
    if "frontend" in hass.config.components and "http" in hass.config.components:
        try:
            from homeassistant.components.frontend import add_extra_js_url
            from homeassistant.components.http import StaticPathConfig

            frontend_dir = os.path.join(os.path.dirname(__file__), "frontend")
            await hass.http.async_register_static_paths(
                [StaticPathConfig("/jarvis_cards", frontend_dir, False)]
            )
            for url in CARD_URLS:
                add_extra_js_url(hass, f"{url}?v={VERSION}")
        except Exception:  # noqa: BLE001
            _LOGGER.exception("Registrazione card Habix Cards fallita")
    return True


def _theme_issue(hass: HomeAssistant, issue_id: str | None,
                 error: str = "") -> None:
    """Crea l'issue tema corrente e rimuove le altre."""
    for other in _THEME_ISSUES:
        if other != issue_id:
            ir.async_delete_issue(hass, DOMAIN, other)
    if issue_id is None:
        return
    placeholders = {"error": error} if issue_id == "theme_install_failed" else None
    ir.async_create_issue(
        hass,
        DOMAIN,
        issue_id,
        is_fixable=False,
        severity=ir.IssueSeverity.WARNING,
        translation_key=issue_id,
        translation_placeholders=placeholders,
    )


def _themes_loaded(hass: HomeAssistant) -> bool:
    themes = hass.data.get("frontend_themes") or {}
    return all(name in themes for name in THEME_NAMES)


async def _async_install_theme(hass: HomeAssistant) -> None:
    """Copia il tema incluso in /config/themes e ricarica i temi.

    Non modifica mai configuration.yaml: se non carica la cartella
    themes, o se il file destinazione e' dell'utente, segnala in
    Repairs con l'istruzione esatta. Un fallimento qui non deve
    impedire l'avvio delle card.
    """
    config_dir = hass.config.config_dir
    try:
        result = await hass.async_add_executor_job(
            install_theme_file, config_dir
        )
    except Exception as err:  # noqa: BLE001
        _LOGGER.exception("Installazione temi Habix fallita")
        _theme_issue(hass, "theme_install_failed", str(err))
        return

    if result.blocked:
        _LOGGER.warning(
            "Temi Habix non aggiornati: %s esiste gia' e non e' "
            "gestito da Habix Cards (%s)",
            result.destination,
            result.status,
        )
        _theme_issue(
            hass,
            "theme_file_modified"
            if result.status == "blocked_modified"
            else "theme_file_unmanaged",
        )
        return

    if result.changed:
        _LOGGER.info(
            "Temi Habix %s in %s%s",
            "installati" if result.status == "created" else "aggiornati",
            result.destination,
            f" (backup: {result.backup})" if result.backup else "",
        )

    if result.changed or not _themes_loaded(hass):
        if not hass.services.has_service("frontend", "reload_themes"):
            _theme_issue(hass, "theme_config_missing")
            return
        try:
            await hass.services.async_call(
                "frontend", "reload_themes", blocking=True
            )
        except Exception as err:  # noqa: BLE001
            _LOGGER.exception("Ricarica temi Habix fallita")
            _theme_issue(hass, "theme_install_failed", str(err))
            return

    if _themes_loaded(hass):
        _theme_issue(hass, None)
        return

    loads_dir = await hass.async_add_executor_job(
        configuration_loads_themes_dir, config_dir
    )
    if loads_dir:
        _theme_issue(
            hass,
            "theme_install_failed",
            "frontend.reload_themes non ha caricato Habix Neutra/Colorata",
        )
    else:
        _LOGGER.warning(
            "Temi Habix copiati in %s ma configuration.yaml non carica "
            "la cartella themes",
            result.destination,
        )
        _theme_issue(hass, "theme_config_missing")


async def async_setup_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    hass.data.setdefault(DOMAIN, {})[entry.entry_id] = True
    await _async_install_theme(hass)
    return True


async def async_unload_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    hass.data.get(DOMAIN, {}).pop(entry.entry_id, None)
    return True
