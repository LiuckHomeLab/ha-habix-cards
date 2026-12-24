"""Scenari visuali Habix: dati interamente fittizi, orologio congelato.

Ogni scenario è un dict:
  name        nome baseline (file <name>.png)
  group       cards | panel-shortcuts | panel-suite | widget
  kind        card | panel | widget
  width/height  viewport CSS px (widget: dp reali 4×2)
  js          file JS reali da caricare (relativi alla root del repo)
  tag         custom element da istanziare (pannelli: risolto dal JS)
  config      setConfig della card
  states      {entity_id: {state, attributes, last_changed?}}
  ws          {tipo_messaggio: risposta} per hass.callWS
  setup_js    JS opzionale dopo hass (es. aprire l'editor)
  theme_name  nome tema simulato (hass.themes.theme)
  css_vars    variabili CSS del tema su :root (es. --habix-accent-style)
  card_width  larghezza card px dentro il viewport (PC 1100: card reale)
  widget      {layout, info, texts} per la simulazione RemoteViews
  tolerance   {channel_delta, max_ratio} opzionale
"""
from __future__ import annotations

# Istante congelato per tutti gli scenari: mercoledì 23/12/2026 10:30 Roma.
FIXED_NOW = "2026-12-23T10:30:00+01:00"
LAST_CHANGED = "2026-12-23T10:24:00+01:00"

CARDS_JS = [
    "custom_components/jarvis_cards/frontend/habix-home-cards.js",
    "custom_components/jarvis_cards/frontend/habix-generic-cards.js",
    "custom_components/jarvis_cards/frontend/habix-collapsible-card.js",
]
SHORTCUTS_JS = [
    "custom_components/habix_shortcuts/frontend/habix-shortcuts-panel.js"]
SUITE_JS = ["custom_components/jarvis_setup/frontend/jarvis-setup-panel.js"]


def _cover(position: int, device_class: str, name: str) -> dict:
    state = "open" if position > 0 else "closed"
    return {"state": state, "last_changed": LAST_CHANGED, "attributes": {
        "friendly_name": name, "device_class": device_class,
        "current_position": position, "supported_features": 15}}


def _cover_scenario(kind: str, position: int) -> dict:
    is_awning = kind == "awning"
    entity = "cover.tenda_balcone" if is_awning else "cover.tapparella_camera"
    name = "Tenda balcone" if is_awning else "Tapparella camera"
    return {
        "name": f"cover-{kind}-{position}", "group": "cards", "kind": "card",
        "width": 420, "js": CARDS_JS, "tag": "habix-cover-card",
        "config": {"title": "Tende" if is_awning else "Tapparelle",
                   "icon": "mdi:awning-outline" if is_awning
                   else "mdi:window-shutter",
                   "entities": [{"entity": entity, "name": name,
                                 "cover_type": kind}],
                   "show_group": False, "show_estimated_note": is_awning},
        "states": {entity: _cover(
            position, "awning" if is_awning else "shutter", name)},
    }


def _card(name: str, tag: str, config: dict, states: dict,
          width: int = 420, **extra) -> dict:
    return {"name": name, "group": "cards", "kind": "card", "width": width,
            "js": CARDS_JS, "tag": tag, "config": config,
            "states": states, **extra}


def _alarm_habix(name: str, state: str, width: int = 420) -> dict:
    # Render «Home B · stati e Stanze»: tile 48x48, dettaglio partizioni
    # e linee come in plancia reale (testo non tagliato su mobile).
    armed = state != "disarmed"
    return _card(name, "habix-alarm-card",
                 {"entity": "alarm_control_panel.allarme_casa",
                  "name": "Allarme", "accent_style": "habix"},
                 {"alarm_control_panel.allarme_casa": {
                     "state": state, "attributes": {
                         "friendly_name": "Allarme casa",
                         "default_admins": True,
                         "partitions": [
                             {"number": n, "armed": armed}
                             for n in (1, 2, 13)],
                         "lines_total": 8, "lines_open": 0}}},
                 width=width)



CARD_SCENARIOS = [
    *[_cover_scenario(kind, pos)
      for kind in ("awning", "shutter") for pos in (0, 65, 100)],
    {
        "name": "cover-gruppo-misto", "group": "cards", "kind": "card",
        "width": 420, "js": CARDS_JS, "tag": "habix-cover-card",
        "config": {"title": "Tende e tapparelle", "show_group": True,
                   "entities": [
                       {"entity": "cover.tenda_balcone",
                        "name": "Tenda balcone", "cover_type": "awning"},
                       {"entity": "cover.tenda_studio",
                        "name": "Tenda studio", "cover_type": "awning"},
                       {"entity": "cover.tapparella_camera",
                        "name": "Tapparella camera",
                        "cover_type": "shutter"}]},
        "states": {
            "cover.tenda_balcone": _cover(65, "awning", "Tenda balcone"),
            "cover.tenda_studio": _cover(100, "awning", "Tenda studio"),
            "cover.tapparella_camera": _cover(
                0, "shutter", "Tapparella camera")},
    },
    _card("welcome", "habix-welcome-card",
          {"name": "Mario", "weather_entity": "weather.casa",
           "buttons": [
               {"name": "Cancelletto", "icon": "mdi:gate", "color": "yellow",
                "entity_id": "lock.cancelletto",
                "state_entity": "lock.cancelletto"},
               {"name": "Basculante", "icon": "mdi:garage", "color": "green",
                "entity_id": "cover.basculante",
                "state_entity": "cover.basculante"},
               {"name": "Notifiche", "icon": "mdi:bell-outline",
                "color": "purple", "badge_ws": "reminder_hub/my_pending_count",
                "tap_action": {"action": "navigate",
                               "navigation_path": "/notifiche"}}]},
          {"weather.casa": {"state": "partlycloudy", "attributes": {
               "friendly_name": "Casa", "temperature": 8.4,
               "temperature_unit": "°C", "humidity": 71,
               "wind_speed": 9, "wind_speed_unit": "km/h"}},
           "lock.cancelletto": {"state": "locked", "attributes": {
               "friendly_name": "Cancelletto"}},
           "cover.basculante": {"state": "closed", "attributes": {
               "friendly_name": "Basculante", "device_class": "garage"}}},
          ws={"reminder_hub/my_pending_count": {"count": 2}}),
    _card("welcome-habix-b", "habix-welcome-card",
          {"name": "Mario", "weather_entity": "weather.casa",
           "accent_style": "habix",
           "buttons": [
               {"name": "Basculante", "icon": "mdi:garage", "color": "green",
                "entity_id": "cover.basculante",
                "state_entity": "cover.basculante",
                "state_map": {"closed": {"name": "Basculante\\nchiusa",
                                          "color": "green"}}},
               {"name": "Cancelletto", "icon": "mdi:gate", "color": "yellow",
                "entity_id": "lock.cancelletto",
                "state_entity": "lock.cancelletto"},
               {"name": "Telecamere", "icon": "mdi:motion-sensor", "color": "purple",
                "entity_id": "alarm_control_panel.telecamere",
                "state_entity": "alarm_control_panel.telecamere",
                "state_map": {"armed_away": {
                    "name": "Telecamere\\narmate", "color": "purple"}}},
               {"name": "Spesa", "icon": "mdi:folder", "color": "orange",
                "badge_entity": "todo.casa",
                "tap_action": {"action": "navigate",
                               "navigation_path": "/spesa"}},
               {"name": "Notifiche", "icon": "mdi:bell-outline",
                "color": "purple", "badge_ws": "reminder_hub/my_pending_count",
                "tap_action": {"action": "navigate",
                               "navigation_path": "/notifiche"}}]},
          {"weather.casa": {"state": "fog", "attributes": {
               "friendly_name": "Casa", "temperature": 3.1,
               "temperature_unit": "°C"}},
           "cover.basculante": {"state": "closed", "attributes": {
               "friendly_name": "Basculante", "device_class": "garage",
               "is_closed": True}},
           "lock.cancelletto": {"state": "locked", "attributes": {
               "friendly_name": "Cancelletto"}},
           "alarm_control_panel.telecamere": {"state": "armed_away",
               "attributes": {"friendly_name": "Telecamere"}},
           "todo.casa": {"state": "0", "attributes": {
               "friendly_name": "Casa"}}},
          width=390,
          ws={"reminder_hub/my_pending_count": {"count": 2}}),
    _alarm_habix("alarm-habix-b", "disarmed"),
    _alarm_habix("alarm-habix-b-armato", "armed_away"),
    _alarm_habix("alarm-habix-b-allarme", "triggered"),
    _alarm_habix("alarm-habix-b-mobile", "armed_away", width=390),
    _card("person-habix-b", "habix-person-card",
          {"entity": "person.mario", "accent_style": "habix"},
          {"person.mario": {"state": "home", "attributes": {
              "friendly_name": "Mario Rossi", "editable": True}}}),
    _card("room-soggiorno", "habix-room-card",
          {"name": "Soggiorno", "icon": "mdi:sofa", "color": "yellow",
           "entity": "climate.soggiorno",
           "sub_entities": [
               {"entity_id": "light.piantana", "color": "yellow"},
               {"entity_id": "media_player.tv", "color": "blue"}]},
          {"climate.soggiorno": {"state": "heat", "attributes": {
               "friendly_name": "Soggiorno", "current_temperature": 20.5,
               "temperature": 21}},
           "light.piantana": {"state": "on", "attributes": {
               "friendly_name": "Piantana", "brightness": 180}},
           "media_player.tv": {"state": "off", "attributes": {
               "friendly_name": "TV"}}},
          width=240),
    _card("room-habix-b", "habix-room-card",
          {"name": "Soggiorno", "icon": "mdi:sofa", "color": "yellow",
           "accent_style": "habix",
           "entity": "climate.soggiorno",
           "sub_entities": [
               {"entity_id": "light.piantana", "color": "yellow"},
               {"entity_id": "media_player.tv", "color": "blue"}]},
          {"climate.soggiorno": {"state": "heat", "attributes": {
               "friendly_name": "Soggiorno", "current_temperature": 20.5,
               "temperature": 21}},
           "light.piantana": {"state": "on", "attributes": {
               "friendly_name": "Piantana", "brightness": 180}},
           "media_player.tv": {"state": "off", "attributes": {
               "friendly_name": "TV"}}},
          width=240),
    # Stanze B del render su PC (Cucina rossa) e mobile (Camera viola);
    # Soggiorno blu è room-habix-b qui sopra. Niente grid-card: nell'harness
    # le unità cqw dell'icona stanza si risolvono sul contenitore grid.
    _card("stanza-habix-b-cucina-pc", "habix-room-card",
          {"name": "Cucina", "icon": "mdi:fire", "color": "red",
           "accent_style": "habix", "entity": "climate.cucina",
           "sub_entities": [{"entity_id": "switch.albero",
                             "icon": "mdi:leaf", "color": "green"}]},
          {"climate.cucina": {"state": "heat", "attributes": {
               "friendly_name": "Cucina", "current_temperature": 21.3}},
           "switch.albero": {"state": "on", "attributes": {
               "friendly_name": "Albero"}}},
          width=280),
    _card("stanza-habix-b-camera-mobile", "habix-room-card",
          {"name": "Camera GL", "icon": "mdi:bed", "color": "purple",
           "accent_style": "habix", "entity": "climate.camera",
           "sub_entities": [{"entity_id": "light.comodino",
                             "color": "yellow"}]},
          {"climate.camera": {"state": "heat", "attributes": {
               "friendly_name": "Camera", "current_temperature": 19.8}},
           "light.comodino": {"state": "off", "attributes": {
               "friendly_name": "Comodino"}}},
          width=195),
    _card("person-casa", "habix-person-card",
          {"entity": "person.mario"},
          {"person.mario": {"state": "home", "attributes": {
              "friendly_name": "Mario Rossi", "editable": True}}}),
    _card("title-sezione", "habix-title-card",
          {"name": "Climatizzazione", "subtitle": "Piano terra"},
          {}),
    _card("light-accesa", "habix-light-card",
          {"entity": "light.piantana", "name": "Piantana"},
          {"light.piantana": {"state": "on", "attributes": {
              "friendly_name": "Piantana", "brightness": 180,
              "supported_color_modes": ["color_temp"],
              "color_temp_kelvin": 3000}}}),
    _card("status-clima", "habix-status-card",
          {"entity": "climate.soggiorno", "name": "Soggiorno",
           "icon": "mdi:sofa", "subtitle": "Riscaldamento acceso"},
          {"climate.soggiorno": {"state": "heat", "attributes": {
              "friendly_name": "Soggiorno", "current_temperature": 20.5}}}),
    _card("status-valore", "habix-status-card",
          {"entity": "sensor.temperatura_esterna", "name": "Esterno",
           "icon": "mdi:thermometer", "display": "value"},
          {"sensor.temperatura_esterna": {"state": "8.4", "attributes": {
              "friendly_name": "Temperatura esterna",
              "unit_of_measurement": "°C"}}}),
    _card("chips", "habix-chips-card",
          {"alignment": "start", "chips": [
              {"entity": "binary_sensor.porta_ingresso",
               "name": "Porta", "icon": "mdi:door-closed"},
              {"entity": "sensor.umidita_bagno", "name": "Bagno",
               "icon": "mdi:water-percent"},
              {"entity": "switch.lavatrice", "name": "Lavatrice",
               "icon": "mdi:washing-machine"}]},
          {"binary_sensor.porta_ingresso": {"state": "off", "attributes": {
               "friendly_name": "Porta ingresso", "device_class": "door"}},
           "sensor.umidita_bagno": {"state": "62", "attributes": {
               "friendly_name": "Umidità bagno",
               "unit_of_measurement": "%"}},
           "switch.lavatrice": {"state": "on", "attributes": {
               "friendly_name": "Lavatrice"}}}),
    _card("preset-chips", "habix-preset-chips",
          {"entity": "climate.soggiorno", "name": "Modalità clima",
           "icon": "mdi:fire", "subtitle": "Soggiorno"},
          {"climate.soggiorno": {"state": "heat", "attributes": {
              "friendly_name": "Soggiorno", "preset_mode": "comfort",
              "preset_modes": ["comfort", "eco", "away", "off"]}}}),
    _card("alarm-disarmato", "habix-alarm-card",
          {"entity": "alarm_control_panel.allarme_casa"},
          {"alarm_control_panel.allarme_casa": {
              "state": "disarmed", "attributes": {
                  "friendly_name": "Allarme casa",
                  "default_admins": True}}}),
    _card("alarm-armato", "habix-alarm-card",
          {"entity": "alarm_control_panel.allarme_casa"},
          {"alarm_control_panel.allarme_casa": {
              "state": "armed_away", "attributes": {
                  "friendly_name": "Allarme casa",
                  "default_admins": True}}}),
    _card("grid-stanze", "habix-grid-card",
          {"columns": 2, "mobile_columns": 2, "gap": 10, "cards": [
              {"type": "custom:habix-room-card", "name": "Soggiorno",
               "icon": "mdi:sofa", "color": "yellow",
               "entity": "climate.soggiorno"},
              {"type": "custom:habix-room-card", "name": "Camera",
               "icon": "mdi:bed", "color": "blue",
               "entity": "climate.camera"}]},
          {"climate.soggiorno": {"state": "heat", "attributes": {
               "friendly_name": "Soggiorno", "current_temperature": 20.5}},
           "climate.camera": {"state": "heat", "attributes": {
               "friendly_name": "Camera", "current_temperature": 19.0}}}),
    _card("collapsible-clima", "habix-collapsible-card",
          {"title": "Climatizzazione", "icon": "mdi:thermostat",
           "id": "vis-clima", "group": "vis", "expanded": True,
           "summary": "2 zone accese", "cards": [
               {"type": "custom:habix-status-card",
                "entity": "climate.soggiorno", "name": "Soggiorno",
                "icon": "mdi:sofa"},
               {"type": "custom:habix-status-card",
                "entity": "climate.camera", "name": "Camera",
                "icon": "mdi:bed"}]},
          {"climate.soggiorno": {"state": "heat", "attributes": {
               "friendly_name": "Soggiorno", "current_temperature": 20.5}},
           "climate.camera": {"state": "heat", "attributes": {
               "friendly_name": "Camera", "current_temperature": 19.0}}}),
]


# ------------------------------------------------- temi A/B/Originale
# Card senza accent_style: lo stile arriva dal tema simulato
# (--habix-accent-style su :root + hass.themes.theme), come con i temi
# Habix Neutra/Colorata/Originale installati. Titolo: solo nome tema, senza
# variabile CSS, per coprire anche il fallback. PC = viewport 1100 con
# larghezza card realistica, mobile = viewport 390.
def _themed(name, tag, config, states, style, width, card_width=None,
            ws=None, name_only=False):
    extra = {"theme_name": {"neutra": "Habix Neutra",
                             "colorata": "Habix Colorata",
                             "originale": "Habix Originale"}[style]}
    if not name_only:
        extra["css_vars"] = {"--habix-accent-style": style}
    if card_width:
        extra["card_width"] = card_width
    if ws:
        extra["ws"] = ws
    return _card(name, tag, config, states, width=width, **extra)


def _welcome_theme(style, suffix, width, card_width=None):
    return _themed(
        f"tema-{style}-welcome-{suffix}", "habix-welcome-card",
        {"name": "Mario", "weather_entity": "weather.casa",
         "buttons": [
             {"name": "Basculante", "icon": "mdi:garage", "color": "green",
              "entity_id": "cover.basculante",
              "state_entity": "cover.basculante",
              "state_map": {"closed": {"name": "Basculante\\nchiusa",
                                        "color": "green"}}},
             {"name": "Cancelletto", "icon": "mdi:gate", "color": "yellow",
              "entity_id": "lock.cancelletto",
              "state_entity": "lock.cancelletto"},
             {"name": "Telecamere", "icon": "mdi:motion-sensor",
              "color": "purple",
              "entity_id": "alarm_control_panel.telecamere",
              "state_entity": "alarm_control_panel.telecamere",
              "state_map": {"armed_away": {
                  "name": "Telecamere\\narmate", "color": "purple"}}},
             {"name": "Spesa", "icon": "mdi:folder", "color": "orange",
              "badge_entity": "todo.casa",
              "tap_action": {"action": "navigate",
                             "navigation_path": "/spesa"}},
             {"name": "Notifiche", "icon": "mdi:bell-outline",
              "color": "purple", "badge_ws": "reminder_hub/my_pending_count",
              "tap_action": {"action": "navigate",
                             "navigation_path": "/notifiche"}}]},
        {"weather.casa": {"state": "fog", "attributes": {
             "friendly_name": "Casa", "temperature": 3.1,
             "temperature_unit": "°C"}},
         "cover.basculante": {"state": "closed", "attributes": {
             "friendly_name": "Basculante", "device_class": "garage",
             "is_closed": True}},
         "lock.cancelletto": {"state": "locked", "attributes": {
             "friendly_name": "Cancelletto"}},
         "alarm_control_panel.telecamere": {"state": "armed_away",
             "attributes": {"friendly_name": "Telecamere"}},
         "todo.casa": {"state": "0", "attributes": {
             "friendly_name": "Casa"}}},
        style, width, card_width,
        ws={"reminder_hub/my_pending_count": {"count": 2}})


def _room_theme(style, suffix, width, card_width):
    return _themed(
        f"tema-{style}-stanza-{suffix}", "habix-room-card",
        {"name": "Soggiorno", "icon": "mdi:sofa", "color": "yellow",
         "entity": "climate.soggiorno",
         "sub_entities": [
             {"entity_id": "light.piantana", "color": "yellow"},
             {"entity_id": "media_player.tv", "color": "blue"}]},
        {"climate.soggiorno": {"state": "heat", "attributes": {
             "friendly_name": "Soggiorno", "current_temperature": 20.5,
             "temperature": 21}},
         "light.piantana": {"state": "on", "attributes": {
             "friendly_name": "Piantana", "brightness": 180}},
         "media_player.tv": {"state": "off", "attributes": {
             "friendly_name": "TV"}}},
        style, width, card_width)


def _alarm_theme(style, state, suffix, width, card_width=None):
    armed = state != "disarmed"
    label = "armato" if armed else "disarmato"
    return _themed(
        f"tema-{style}-allarme-{label}-{suffix}", "habix-alarm-card",
        {"entity": "alarm_control_panel.allarme_casa", "name": "Allarme"},
        {"alarm_control_panel.allarme_casa": {
            "state": state, "attributes": {
                "friendly_name": "Allarme casa", "default_admins": True,
                "partitions": [{"number": n, "armed": armed}
                               for n in (1, 2, 13)],
                "lines_total": 8, "lines_open": 0}}},
        style, width, card_width)


def _person_theme(style, suffix, width, card_width=None):
    return _themed(
        f"tema-{style}-persona-{suffix}", "habix-person-card",
        {"entity": "person.mario"},
        {"person.mario": {"state": "home", "attributes": {
            "friendly_name": "Mario Rossi", "editable": True}}},
        style, width, card_width)


def _title_theme(style, suffix, width, card_width=None):
    # name_only: niente --habix-accent-style, vale il nome tema.
    return _themed(
        f"tema-{style}-titolo-{suffix}", "habix-title-card",
        {"name": "Climatizzazione", "subtitle": "Piano terra"}, {},
        style, width, card_width, name_only=True)


THEME_SCENARIOS = []
for _style in ("neutra", "colorata", "originale"):
    THEME_SCENARIOS += [
        _welcome_theme(_style, "pc", 1100, card_width=760),
        _welcome_theme(_style, "mobile", 390),
        _room_theme(_style, "pc", 1100, card_width=300),
        _room_theme(_style, "mobile", 390, card_width=195),
        _alarm_theme(_style, "disarmed", "pc", 1100, card_width=760),
        _alarm_theme(_style, "armed_away", "pc", 1100, card_width=760),
        _alarm_theme(_style, "disarmed", "mobile", 390),
        _alarm_theme(_style, "armed_away", "mobile", 390),
        _person_theme(_style, "pc", 1100, card_width=460),
        _person_theme(_style, "mobile", 390),
        _title_theme(_style, "pc", 1100, card_width=760),
        _title_theme(_style, "mobile", 390),
    ]
CARD_SCENARIOS += THEME_SCENARIOS

SHORTCUTS_LIST = {
    "shortcuts": [
        {"id": "sc1", "name": "Arrivo a casa", "icon": "mdi:home-import-outline",
         "enabled": True, "can_edit": True, "owner_id": "u1",
         "requires_fingerprint": True, "sensitive": True, "user_ids": ["u2"],
         "steps": [
             {"type": "action", "entity_id": "alarm_control_panel.allarme",
              "action": "alarm_disarm"},
             {"type": "wait", "seconds": 2},
             {"type": "action", "entity_id": "cover.basculante",
              "action": "open_cover"}]},
        {"id": "sc2", "name": "Buonanotte", "icon": "mdi:weather-night",
         "enabled": True, "can_edit": True, "owner_id": "u1",
         "requires_fingerprint": False, "sensitive": False, "user_ids": [],
         "steps": [
             {"type": "action", "entity_id": "light.soggiorno",
              "action": "turn_off"},
             {"type": "action", "entity_id": "alarm_control_panel.allarme",
              "action": "alarm_arm_away"}]},
        {"id": "sc3", "name": "Film", "icon": "mdi:movie-open-outline",
         "enabled": False, "can_edit": False, "owner_id": "u2",
         "requires_fingerprint": False, "sensitive": False, "user_ids": [],
         "steps": [
             {"type": "action", "entity_id": "light.soggiorno",
              "action": "turn_off"}]},
    ],
    "users": [{"id": "u1", "name": "Mario", "is_admin": True},
              {"id": "u2", "name": "Anna", "is_admin": False}],
    "entities": [
        {"entity_id": "alarm_control_panel.allarme", "domain": "alarm_control_panel",
         "friendly_name": "Allarme casa", "icon": "mdi:shield-home",
         "state": "disarmed", "area": "Ingresso",
         "actions": ["alarm_arm_away", "alarm_disarm"]},
        {"entity_id": "cover.basculante", "domain": "cover",
         "friendly_name": "Basculante", "icon": "mdi:garage",
         "state": "closed", "area": "Garage", "device_class": "garage",
         "actions": ["open_cover", "close_cover", "stop_cover"]},
        {"entity_id": "light.soggiorno", "domain": "light",
         "friendly_name": "Luce soggiorno", "icon": "mdi:lightbulb",
         "state": "on", "area": "Soggiorno",
         "actions": ["turn_on", "turn_off", "toggle"]},
    ],
    "actions": {"alarm_control_panel": ["alarm_arm_away", "alarm_disarm"],
                "cover": ["open_cover", "close_cover", "stop_cover"],
                "light": ["turn_on", "turn_off", "toggle"]},
    "icons": ["mdi:home-import-outline", "mdi:weather-night",
              "mdi:movie-open-outline", "mdi:gesture-tap-button"],
    "is_admin": True, "user_id": "u1",
    "runs": [{"name": "Buonanotte", "state": "completed",
              "auth_method": "biometric",
              "finished_at": 1798018200}],  # 23/12/2026 09:50 Roma circa
}

PANEL_SCENARIOS = [
    {"name": "panel-shortcuts-lista", "group": "panel-shortcuts",
     "kind": "panel", "width": 1100, "height": 820, "js": SHORTCUTS_JS,
     "tag_from_js": True, "states": {},
     "ws": {"habix_shortcuts/list": SHORTCUTS_LIST}},
    {"name": "panel-shortcuts-mobile", "group": "panel-shortcuts",
     "kind": "panel", "width": 420, "height": 860, "js": SHORTCUTS_JS,
     "tag_from_js": True, "states": {}, "narrow": True,
     "ws": {"habix_shortcuts/list": SHORTCUTS_LIST}},
    {"name": "panel-shortcuts-editor", "group": "panel-shortcuts",
     "kind": "panel", "width": 1100, "height": 900, "js": SHORTCUTS_JS,
     "tag_from_js": True, "states": {},
     "ws": {"habix_shortcuts/list": SHORTCUTS_LIST},
     "setup_js": "el.shadowRoot.querySelector('[data-act=\"edit\"]"
                 "[data-id=\"sc1\"]').click()"},
]

_SUITE_ITEMS = [
    {"domain": "jarvis_cards", "name": "Habix Cards", "icon": "🃏",
     "subtitle": "Plance", "version": "0.4.13", "status": "configured",
     "status_label": "Configurata", "entry_count": 1,
     "description": "Card per le plance: stanze, luci, tende e allarme.",
     "config_page": "jarvis_cards", "update_available": False},
    {"domain": "habix_shortcuts", "name": "Habix Shortcuts", "icon": "⚡",
     "subtitle": "Automazioni personali", "version": "0.1.4",
     "status": "needs_configuration", "status_label": "Da configurare",
     "entry_count": 1,
     "description": "Sequenze di azioni da widget e pannello.",
     "config_page": None, "action": "Configura",
     "configure_path": "/habix-shortcuts", "open_path": "/habix-shortcuts",
     "update_available": True, "latest_version": "0.1.5"},
    {"domain": "reminder_hub", "name": "Reminder Hub", "icon": "🔔",
     "subtitle": "Promemoria", "version": "0.1.23", "status": "configured",
     "status_label": "Configurata", "entry_count": 1,
     "description": "Promemoria per tutta la famiglia.",
     "config_page": "reminder", "update_available": False},
]
SUITE_STATE = {
    "modules": {}, "detection": {},
    "saved": {"modules": [], "answers": {}},
    "has_snapshot": False,
    "habix": {
        "counts": {"installed": 3, "needs_configuration": 1, "ok": 2,
                   "updates": 1},
        "items": _SUITE_ITEMS,
        "categories": [
            {"key": "casa", "name": "Casa", "icon": "🏠", "count": 2,
             "items": _SUITE_ITEMS[:2]},
            {"key": "sistema", "name": "Sistema", "icon": "🩺", "count": 1,
             "items": _SUITE_ITEMS[2:]},
        ],
        "missing": [{"domain": "key_vault", "name": "Key Vault"}],
    },
}

PANEL_SCENARIOS += [
    {"name": "panel-suite-home", "group": "panel-suite", "kind": "panel",
     "width": 1100, "height": 900, "js": SUITE_JS, "tag_from_js": True,
     "states": {}, "ws": {"jarvis_setup/state": SUITE_STATE}},
    {"name": "panel-suite-mobile", "group": "panel-suite", "kind": "panel",
     "width": 420, "height": 900, "js": SUITE_JS, "tag_from_js": True,
     "states": {}, "narrow": True,
     "ws": {"jarvis_setup/state": SUITE_STATE}},
]

WIDGET_SCENARIOS = [
    {"name": "widget-rifiuti-4x2", "group": "widget", "kind": "widget",
     "widget": {"layout": "widget_waste.xml", "info": "widget_waste_info.xml",
                "texts": {
                    "waste_badge": "Stasera",
                    "waste_headline": "Umido e secco",
                    "waste_sub": "Esporre entro le 20:00 · sacco rosa",
                    "waste_chip1": "Umido", "waste_chip2": "Secco",
                    "waste_chip3": "Pannolini", "waste_chip4": "Vetro",
                    "waste_action": "Dettagli raccolta"}}},
    {"name": "widget-promemoria-4x2", "group": "widget", "kind": "widget",
     "widget": {"layout": "widget_reminders.xml",
                "info": "widget_reminders_info.xml",
                "texts": {
                    "reminder_badge": "2 oggi",
                    "reminder_headline": "Bolletta luce",
                    "reminder_sub": "Scade domani · da gestire",
                    "reminder_done": "Fatto",
                    "reminder_snooze": "Rimanda 1h"}}},
    {"name": "widget-casa-4x2", "group": "widget", "kind": "widget",
     "widget": {"layout": "widget_home.xml", "info": "widget_home_info.xml",
                "texts": {
                    "home_alarm_value": "Disarmato",
                    "home_alarm_detail": "Nessun allarme",
                    "home_garage_value": "Chiusa",
                    "home_garage_detail": "Da 2 ore",
                    "home_waste_value": "Umido",
                    "home_waste_detail": "Stasera",
                    "home_reminders_value": "2 da gestire",
                    "home_reminders_detail": "Bolletta luce"}}},
]

SCENARIOS = CARD_SCENARIOS + PANEL_SCENARIOS + WIDGET_SCENARIOS
GROUPS = sorted({s["group"] for s in SCENARIOS})
