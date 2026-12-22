# Habix Cards

![Habix Cards](custom_components/jarvis_cards/brand/logo.png)

Card Lovelace generiche per Home Assistant.

> Dalla 0.4.1 le card si chiamano `custom:habix-*-card` (selettore HA: **Habix …**). I vecchi tipi `custom:jarvis-*-card` restano alias funzionanti, così le plance esistenti non si rompono; il dominio tecnico dell'integrazione resta `jarvis_cards` per compatibilità (nessuna reinstallazione).

La lista della spesa non fa più parte di Habix Cards: è l'integrazione separata [Smart Basket](https://github.com/LiuckHomeLab/ha-smart-basket) (`custom:smart-basket-card`).

![Sezioni collassabili](docs/collapsible.png)

## Card collassabile

`custom:habix-collapsible-card`: sezione collassabile con riassunto in testata, una aperta alla volta per `group`, stato ricordato sul dispositivo. Su schermi larghi (>= `breakpoint`, default 900 px) è sempre espansa e non collassabile (`desktop_expanded: true` di default), così le stanze su PC restano a colonne e su mobile diventano accordion.

```yaml
type: custom:habix-collapsible-card
title: Climatizzazione
icon: mdi:thermostat
id: soggiorno-clima
group: soggiorno
expanded: true
desktop_expanded: true
breakpoint: 900
summary_entity: climate.caleffi_code_gateway_fd200000_sala_cucina
summary_attribute: current_temperature
summary_suffix: " °C"
cards:
  - type: thermostat
    entity: climate.clima_piano_terra
```

Riassunto alternativo: `summary_entities: [...]` conta le entità accese, oppure `summary: "testo"`.

## Card Home

Replica fedele dello stile Lovelace Minimalist della Home, senza button-card né template ULM: welcome con chip data e pulsanti Scene tondi (fino a 4 in riga; ogni pulsante può avere `badge_entity` per un conteggio oppure `badge_ws` (comando websocket che restituisce `{count}`, es. `reminder_hub/my_pending_count` per un conteggio personale per utente; badge nascosto se zero), e `tap_action` navigate verso una plancia), room con grande cerchio tinto tagliato in basso a sinistra e sotto-entità verticali in alto a destra, titoli bianchi.

- `custom:habix-welcome-card` — saluto per fascia oraria, meteo e 3 pulsanti di stato (`buttons` con `state_entity`/`state_map` per icona, nome e colore in base allo stato; `collapse_entity` opzionale per nascondere i pulsanti). Un pulsante con `state_entity` di tipo `lock.*` (o `feedback_entity`/`feedback_state` espliciti) mostra dopo il tocco «invio…» con rotella e poi «aperto ✓» in verde per 8 secondi quando la serratura risulta sbloccata; se non arriva conferma entro 12 secondi mostra «non confermato». Tap sul chip data/meteo apre il dettaglio meteo personalizzato (ora, umidità/vento/pressione, prossime ore e prossimi giorni da `weather.get_forecasts`, cache 10 minuti; `weather_detail: false` per disattivarlo, `weather_place` per l'etichetta sopra il titolo).
- `custom:habix-room-card` — stanza quadrata con margine di 5px su tutti i lati (10px tra stanze adiacenti, in orizzontale e in verticale), icona colorata (`color`: red/yellow/blue/purple/green/pink/grey), temperatura dall'entità clima/meteo, sotto-entità toccabili (`sub_entities`, tap = toggle; pressione lunga su una luce colore apre la modale colori di `habix-light-card`), tap = navigazione (`navigation_path` o `tap_action`).
- `custom:habix-person-card` — foto entità (o iniziali), badge presenza, stato in italiano; tap = more-info; se la card è stretta il cognome va a capo, così le persone affiancate restano simmetriche.
- `custom:habix-camera-card` — snapshot statico, tap su immagine/play = live ingrandita: a schermo intero su mobile/touch, modale centrata su PC senza fullscreen (controlli auto-hide, ✕/sfondo su PC/swipe giù su mobile/indietro/Esc chiude e ferma la live; `fullscreen: false` per la live inline, tap di nuovo = snapshot). Durante l'avvio della live, sia ingrandita sia inline, una rotella con «Caricamento live…» resta sopra lo snapshot finché lo stream non espone il primo frame; poi compare il badge LIVE. `entity` live, `snapshot_entity` opzionale, chip `battery_entity`/`motion_entity`/`detection_entity` solo se configurate. Batteria: sensore %, binario (on = scarica) o tensione; con `battery_voltage_entity` (o sensore sorella Blink `…_battery_voltage`) mostra anche i volt.
- `custom:habix-preset-chips` — preset a icona per `select`/`input_select`/`climate`, attivo evidenziato; `options` opzionali con `value`/`label`/`icon`/`danger`, altrimenti opzioni dell'entità con icone italiane di default. `hide_header: true` nasconde icona/titolo, `divider: true` aggiunge una riga di divisione sotto i preset.
- `custom:habix-status-card` — icona, titolo, sottotitolo e pill di stato parlante; `state_map` per stato con `name`/`label`/`subtitle`/`icon`/`color`/`tone` (ok/alarm/warn/neutral), tap = more-info o `tap_action`. Varianti: `display: value` per valore grande con unità e `decimals`; `layout: vertical` per pulsante azione; `entities: [...]` per stato aggregato `all_active`/`mixed`/`all_inactive`. Nei nomi, nelle etichette e nei sottotitoli sono supportati i segnaposto `{state}`, `{value}`, `{unit}`, `{attribute:nome}`, `{last_changed_time}`.
- `custom:habix-alarm-card` — allarme compatto: **tocco corto = tastierino codice** (anche dal pulsante Arma/Disarma), **pressione lunga = dettaglio** (partizioni, linee aperte/escluse/bypassate/in allarme, guasti, uscite in sola lettura ed eventi recenti; `show_detail: false` per disattivarlo). Nascosta agli utenti senza permessi esposti dall'entita (`arm_users`/`disarm_users`/`default_admins`), dettaglio compreso; permessi e codice verificati lato server. Con Fracarro Defender ≥0.3.0 il dettaglio arriva dagli attributi del pannello (`partitions`/`lines`/`faults`/`outputs`), con backend più vecchi degrada ai `binary_sensor` linea/guasto scoperti; `line_entities`/`fault_entities` li forzano. Gli eventi recenti arrivano dal sensore dedicato `events_entity` (default `sensor.fracarro_defender_ultimo_evento`, attributo `events`): se il sensore non esiste la sezione è assente. Esempio: `type: custom:habix-alarm-card`, `entity: alarm_control_panel.fracarro_defender_allarme`. Un link/notifica verso la plancia con `?habix-alarm=alarm_control_panel.fracarro_defender_allarme` apre subito la modale dell'azione disponibile (il parametro viene rimosso dall'URL dopo l'apertura).
- `custom:habix-alarm-detail-card` — dettaglio allarme autonomo in sola lettura (stessi dati e stessa visibilità della modale dettaglio; Arma/Disarma restano sulla card allarme). Config: `entity`, `name`, `events_entity`, `line_entities`/`fault_entities` opzionali.
- `custom:habix-chips-card` — chip parlanti con icona, nome e stato/valore; `alignment: start|center|end`, ogni chip con `entity`/`name`/`icon`/`color`/`state_map`/`tap_action`. In `state_map`, `label` sostituisce l’intero testo della chip.
- `custom:habix-tabs-card` — tab a pillola segmentata (attivo pieno, icona + conteggio automatico dalle card contenute o `badge`), tab attiva ricordata per dispositivo (`id`). Ogni tab: `label`, `icon`, `card` (o `cards`).
- `custom:habix-grid-card` — contenitore responsive dichiarativo per sostituire Layout Card: `columns`/`column_template`/`min_column_width`, varianti `tablet_*` e `mobile_*`, `areas` nominate, `gap`, breakpoint e `align_items`; con `container_breakpoints: true` i breakpoint misurano la larghezza reale della card invece della finestra (finestra affiancata/barra laterale aperta). Spaziature di default identiche a Layout Card (margine contenitore `0px 4px`, padding `4px 0px`, margine card `var(--masonry-view-card-margin, 4px 4px 8px)` oltre al `gap`), configurabili con `margin`/`padding`/`card_margin`; una griglia annidata in un'altra `habix-grid-card` ha margine contenitore `0px` di default, così il bordo esterno non somma due volte i margini dei livelli; in una griglia annidata con `areas` nominate il margine card di default è `0px`, perché le tile (stanze) portano già il loro margine interno e sommare anche quello masonry raddoppiava lo spazio tra le stanze; le card figlie sono forzate a `width:auto`, così i loro margini restano dentro la colonna e non sforano a destra. Le card figlie possono usare `grid_area` oppure il già presente `view_layout: {"grid-area": nome}`. Niente CSS libero nelle plance.

```yaml
type: custom:habix-grid-card
columns: 4
mobile_columns: 2
gap: 10
cards:
  - type: custom:habix-status-card
    # …

# Telecamere auto-fill
type: custom:habix-grid-card
min_column_width: 320
mobile_columns: 1
cards:
  - type: custom:habix-camera-card
    # …
```

- `custom:habix-light-card` — tile luce compatta: tocco = on/off; se la luce prevede colori (`supported_color_modes` hs/rgb), pressione lunga apre la modale con luminosità, temperatura bianco, preset Notte/Calda/Neutra/Fredda, ruota colori (tocco/trascinamento) e colori rapidi. Senza colori resta compatta solo on/off, nessuna modale. Config: `entity`, `name`/`icon` opzionali.
- `custom:habix-title-card` — titolo di sezione trasparente, sottotitolo opzionale.

```yaml
type: custom:habix-room-card
name: Soggiorno
entity: climate.caleffi_code_gateway_fd200000_sala_cucina
icon: mdi:sofa
color: yellow
navigation_path: /stanze-soggiorno/0
sub_entities:
  - entity_id: light.piantana
    color: yellow
```

## Editor visivi

Tutte le card Habix (14 tipi) hanno un editor visivo (`getConfigElement`, campi `ha-form` con selettori entità/icona nativi e anteprima Lovelace) e una configurazione di partenza (`getStubConfig`). L'editor preserva le chiavi che non gestisce (`cards` figlie, `buttons`, `sub_entities`, `chips`, `tabs`, `state_map`, `tap_action`, `entities`…), che restano impostabili da YAML; i campi vuoti e uguali al default vengono rimossi dalla configurazione. Ogni editor offre inoltre copia/incolla dell'intera configurazione in JSON (incolla di un'altra card o JSON invalido rifiutato senza modifiche, fallback textarea se la clipboard è negata) e annulla/ripeti modifica (undo/redo locale all'editor, anche Ctrl/Cmd+Z).
