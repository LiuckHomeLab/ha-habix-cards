# Jarvis Cards

Card Lovelace generiche per Home Assistant.

![Sezioni collassabili](docs/collapsible.png)

## Card collassabile

`custom:jarvis-collapsible-card`: sezione collassabile con riassunto in testata, una aperta alla volta per `group`, stato ricordato sul dispositivo. Su schermi larghi (>= `breakpoint`, default 900 px) è sempre espansa e non collassabile (`desktop_expanded: true` di default), così le stanze su PC restano a colonne e su mobile diventano accordion.

```yaml
type: custom:jarvis-collapsible-card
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

Replica fedele dello stile Lovelace Minimalist della Home, senza button-card né template ULM: welcome con chip data e pulsanti Scene tondi (fino a 4 in riga; ogni pulsante può avere `badge_entity` per un conteggio, es. articoli da comprare, e `tap_action` navigate verso una plancia), room con grande cerchio tinto tagliato in basso a sinistra e sotto-entità verticali in alto a destra, titoli bianchi.

- `custom:jarvis-welcome-card` — saluto per fascia oraria, meteo e 3 pulsanti di stato (`buttons` con `state_entity`/`state_map` per icona, nome e colore in base allo stato; `collapse_entity` opzionale per nascondere i pulsanti). Tap sul chip data/meteo apre il dettaglio meteo personalizzato (ora, umidità/vento/pressione, prossime ore e prossimi giorni da `weather.get_forecasts`, cache 10 minuti; `weather_detail: false` per disattivarlo, `weather_place` per l'etichetta sopra il titolo).
- `custom:jarvis-room-card` — stanza quadrata con margine di 5px su tutti i lati (10px tra stanze adiacenti, in orizzontale e in verticale), icona colorata (`color`: red/yellow/blue/purple/green/pink/grey), temperatura dall'entità clima/meteo, sotto-entità toccabili (`sub_entities`, tap = toggle; pressione lunga su una luce colore apre la modale colori di `jarvis-light-card`), tap = navigazione (`navigation_path` o `tap_action`).
- `custom:jarvis-person-card` — foto entità (o iniziali), badge presenza, stato in italiano; tap = more-info; se la card è stretta il cognome va a capo, così le persone affiancate restano simmetriche.
- `custom:jarvis-camera-card` — snapshot statico (niente rotella), tap = live, tap di nuovo = snapshot. `entity` live, `snapshot_entity` opzionale, chip `battery_entity`/`motion_entity`/`detection_entity` solo se configurate. Batteria: sensore %, binario (on = scarica) o tensione; con `battery_voltage_entity` (o sensore sorella Blink `…_battery_voltage`) mostra anche i volt.
- `custom:jarvis-preset-chips` — preset a icona per `select`/`input_select`/`climate`, attivo evidenziato; `options` opzionali con `value`/`label`/`icon`/`danger`, altrimenti opzioni dell'entità con icone italiane di default. `hide_header: true` nasconde icona/titolo, `divider: true` aggiunge una riga di divisione sotto i preset.
- `custom:jarvis-status-card` — icona, titolo, sottotitolo e pill di stato parlante; `state_map` per stato con `name`/`label`/`subtitle`/`icon`/`color`/`tone` (ok/alarm/warn/neutral), tap = more-info o `tap_action`. Varianti: `display: value` per valore grande con unità e `decimals`; `layout: vertical` per pulsante azione; `entities: [...]` per stato aggregato `all_active`/`mixed`/`all_inactive`. Nei nomi, nelle etichette e nei sottotitoli sono supportati i segnaposto `{state}`, `{value}`, `{unit}`, `{attribute:nome}`, `{last_changed_time}`.
- `custom:jarvis-alarm-card` — allarme compatto: **tocco corto = tastierino codice** (anche dal pulsante Arma/Disarma), **pressione lunga = dettaglio** (partizioni, linee aperte/escluse/bypassate/in allarme, guasti, uscite in sola lettura ed eventi recenti; `show_detail: false` per disattivarlo). Nascosta agli utenti senza permessi esposti dall'entita (`arm_users`/`disarm_users`/`default_admins`), dettaglio compreso; permessi e codice verificati lato server. Con Fracarro Defender ≥0.3.0 il dettaglio arriva dagli attributi del pannello (`partitions`/`lines`/`faults`/`outputs`), con backend più vecchi degrada ai `binary_sensor` linea/guasto scoperti; `line_entities`/`fault_entities` li forzano. Gli eventi recenti arrivano dal sensore dedicato `events_entity` (default `sensor.fracarro_defender_ultimo_evento`, attributo `events`): se il sensore non esiste la sezione è assente. Esempio: `type: custom:jarvis-alarm-card`, `entity: alarm_control_panel.fracarro_defender_allarme`. Un link/notifica verso la plancia con `?jarvis-alarm=alarm_control_panel.fracarro_defender_allarme` apre subito la modale dell'azione disponibile (il parametro viene rimosso dall'URL dopo l'apertura).
- `custom:jarvis-alarm-detail-card` — dettaglio allarme autonomo in sola lettura (stessi dati e stessa visibilità della modale dettaglio; Arma/Disarma restano sulla card allarme). Config: `entity`, `name`, `events_entity`, `line_entities`/`fault_entities` opzionali.
- `custom:jarvis-chips-card` — chip parlanti con icona, nome e stato/valore; `alignment: start|center|end`, ogni chip con `entity`/`name`/`icon`/`color`/`state_map`/`tap_action`. In `state_map`, `label` sostituisce l’intero testo della chip.
- `custom:jarvis-tabs-card` — tab a pillola segmentata (attivo pieno, icona + conteggio automatico dalle card contenute o `badge`), tab attiva ricordata per dispositivo (`id`). Ogni tab: `label`, `icon`, `card` (o `cards`).
- `custom:jarvis-grid-card` — contenitore responsive dichiarativo per sostituire Layout Card: `columns`/`column_template`/`min_column_width`, varianti `tablet_*` e `mobile_*`, `areas` nominate, `gap`, breakpoint e `align_items`. Spaziature di default identiche a Layout Card (margine contenitore `0px 4px`, padding `4px 0px`, margine card `var(--masonry-view-card-margin, 4px 4px 8px)` oltre al `gap`), configurabili con `margin`/`padding`/`card_margin`; una griglia annidata in un'altra `jarvis-grid-card` ha margine contenitore `0px` di default, così il bordo esterno non somma due volte i margini dei livelli; in una griglia annidata con `areas` nominate il margine card di default è `0px`, perché le tile (stanze) portano già il loro margine interno e sommare anche quello masonry raddoppiava lo spazio tra le stanze; le card figlie sono forzate a `width:auto`, così i loro margini restano dentro la colonna e non sforano a destra. Le card figlie possono usare `grid_area` oppure il già presente `view_layout: {"grid-area": nome}`. Niente CSS libero nelle plance.

```yaml
type: custom:jarvis-grid-card
columns: 4
mobile_columns: 2
gap: 10
cards:
  - type: custom:jarvis-status-card
    # …

# Telecamere auto-fill
type: custom:jarvis-grid-card
min_column_width: 320
mobile_columns: 1
cards:
  - type: custom:jarvis-camera-card
    # …
```

- `custom:jarvis-light-card` — tile luce compatta: tocco = on/off; se la luce prevede colori (`supported_color_modes` hs/rgb), pressione lunga apre la modale con luminosità, temperatura bianco, preset Notte/Calda/Neutra/Fredda, ruota colori (tocco/trascinamento) e colori rapidi. Senza colori resta compatta solo on/off, nessuna modale. Config: `entity`, `name`/`icon` opzionali.
- `custom:jarvis-shopping-card` — lista della spesa a tessere in stile Jarvis su un'entità `todo.*` (es. Bring `todo.casa`), con sezione «🔁 Ricorrenti» (suggerimenti da ultimi acquisti e frequenza osservata, previsione esaurimento a ritmo mediano con confidenza dichiarata — con meno di 3 acquisti osservati dalla card nessuna data inventata, gli acquisti segnati altrove non vengono retrodatati) e pulsante codice a barre (scansione camera solo dove il browser/WebView espone davvero `BarcodeDetector` + `getUserMedia` in HTTPS, in genere Chrome/Android WebView e non Safari/app iOS; altrove inserimento manuale del codice, associazioni codice→prodotto ricordate lato HA, ricerca online Open Food Facts solo opt-in): tessere colorate con icona dedicata per articolo (480 combinazioni distinte, anche con mini-badge), tocco = comprato/rimetti in lista, pressione lunga = modale in stile Jarvis con stepper quantità, nota, categoria e griglia icone associabili (quantità e nota visibili sulla tile, es. «×2 · senza lattosio») ed elimina con conferma in due tocchi (Esc o tocco fuori chiudono senza salvare), barra di aggiunta con suggerimenti dal catalogo, catalogo completo italiano (486 articoli, 13 categorie Bring + "Tuoi articoli") con ricerca, indice A-Z e swipe orizzontale sulla griglia per cambiare categoria (sinistra = successiva, destra = precedente), prodotti personalizzati con icona prevista dal catalogo (match esatto/parziale/sinonimi) e associazioni icona/categoria persistenti lato Home Assistant (Store dell'integrazione via websocket autenticato `jarvis_cards/shopping_associations/get|set|delete`, payload validato lato server, nessun default personale): valgono su tutti i telefoni, con fallback `localStorage` e migrazione automatica delle vecchie associazioni sul dispositivo se il backend non risponde, "Inizia spesa" e Condividi (icona compatta) in testata, sezione "Ultimi acquisti". Config: `entity` (default `todo.casa`), `title`, `show_completed`, `show_recurring`/`recurring_limit`/`show_forecast`, `show_barcode`, `show_loyalty`, `barcode_lookup` (ricerca online da codice, default `false`: invia solo il codice a Open Food Facts), `notify_service`/`notify_services` (servizio/i di notifica HA per "Inizia spesa", es. `notify.famiglia`; nessun default, senza config il pulsante non notifica nessuno), `notify_url` opzionale (apertura al tocco della notifica). Storico acquisti osservati e associazioni barcode vivono nello Store dell'integrazione (websocket `jarvis_cards/shopping_history/*` e `jarvis_cards/shopping_barcode/*`, timestamp del server, fallback `localStorage` dichiarato in card). Sezione dedicata **💳 Carte fedeltà** (`show_loyalty`, attiva di default; nella lista spesa resta solo il pulsante con conteggio, nessuna sezione inline): griglia carte negozio colorate con formato e icone preselezionabili nel form (più emoji personalizzata e anteprima immediata) con visibilità **famiglia** (utenti autenticati di casa) o **personale** (solo proprietario, controllo lato server in `loyalty_cards.py`: nemmeno un amministratore le legge/modifica/elimina da questi comandi; una carta condivisa la elimina il creatore o un admin), aggiungi/modifica/elimina con conferma in due tocchi, scansione camera dove `BarcodeDetector`+camera sono disponibili, **import foto/screenshot** con decodifica barcode/QR dall'immagine dove il browser la supporta (prova anche rotazioni; più codici = scelta in card) e anteprima con inserimento manuale come fallback dichiarato — stessa importazione immagine anche nel pulsante codice a barre dei prodotti. Vista cassa a tutto schermo con barcode (Code 128, EAN-13/EAN-8/UPC-A con cifra di controllo) e QR (byte mode ECC M) **generati localmente**, nessun servizio esterno, contrasto massimo e Wake Lock dove disponibile (la luminosità del telefono non è alzabile dal browser: la card lo dichiara). Carte nello stesso Store HA (websocket `jarvis_cards/loyalty_cards/get|set|delete`), nessun mirror `localStorage` dei codici e nessuna carta di default.
- `custom:jarvis-title-card` — titolo di sezione trasparente, sottotitolo opzionale.

```yaml
type: custom:jarvis-room-card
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

Tutte le card Jarvis (15 tipi) hanno un editor visivo (`getConfigElement`, campi `ha-form` con selettori entità/icona nativi e anteprima Lovelace) e una configurazione di partenza (`getStubConfig`). L'editor preserva le chiavi che non gestisce (`cards` figlie, `buttons`, `sub_entities`, `chips`, `tabs`, `state_map`, `tap_action`, `notify_services`, `entities`…), che restano impostabili da YAML; i campi vuoti e uguali al default vengono rimossi dalla configurazione. Ogni editor offre inoltre copia/incolla dell'intera configurazione in JSON (incolla di un'altra card o JSON invalido rifiutato senza modifiche, fallback textarea se la clipboard è negata) e annulla/ripeti modifica (undo/redo locale all'editor, anche Ctrl/Cmd+Z).
