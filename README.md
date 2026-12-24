<p align="center">
  <img src="custom_components/jarvis_cards/brand/logo.png" alt="Habix Cards" width="520">
</p>

# Habix Cards

Card Lovelace generiche per Home Assistant, in stile compatto da telefono:
welcome con scene, stanze, persone, sezioni collassabili, allarme, luci, tende,
stati parlanti e contenitori responsive. Tutte hanno **editor visivo** con
selettori entità/icona nativi, anteprima, copia/incolla JSON della
configurazione e annulla/ripeti.

![Welcome, stanze e persone](docs/habix-home.png)

*Screenshot con dati di esempio.*

## Le card

| Card | A cosa serve |
|---|---|
| `custom:habix-welcome-card` | Saluto per fascia oraria, chip data/meteo con dettaglio previsioni al tocco, pulsanti Scene tondi con stato, badge e feedback di apertura (es. cancelletto) |
| `custom:habix-room-card` | Stanza quadrata con icona colorata, temperatura e sotto-entità toccabili; tocco = navigazione |
| `custom:habix-person-card` | Foto o iniziali, badge presenza, stato in italiano |
| `custom:habix-title-card` | Titolo di sezione trasparente con sottotitolo |
| `custom:habix-collapsible-card` | Sezione collassabile su mobile con riassunto in testata, sempre espansa su schermi larghi |
| `custom:habix-camera-card` | Snapshot statico, live ingrandita al tocco (schermo intero su mobile, modale su PC), chip batteria/movimento opzionali |
| `custom:habix-preset-chips` | Preset a icona per `select`/`input_select`/`climate`, attivo evidenziato |
| `custom:habix-status-card` | Icona, titolo, sottotitolo e pill di stato parlante; anche valore grande, layout verticale e stato aggregato di più entità |
| `custom:habix-chips-card` | Chip parlanti con icona, nome e stato/valore |
| `custom:habix-tabs-card` | Tab a pillola segmentata con conteggio, tab attiva ricordata per dispositivo |
| `custom:habix-grid-card` | Contenitore responsive con colonne, aree nominate e auto-fill, senza CSS libero nelle plance |
| `custom:habix-light-card` | Tile luce compatta; se la luce prevede colori, pressione lunga apre la modale con luminosità, temperatura bianco e ruota colori |
| `custom:habix-alarm-card` | Allarme compatto: tocco = tastierino codice (pulsante impronta Habix Confirm a sinistra dello 0), pressione lunga = dettaglio; invisibile agli utenti non autorizzati |
| `custom:habix-alarm-detail-card` | Dettaglio allarme autonomo in sola lettura: partizioni, linee, guasti, uscite ed eventi recenti |
| `custom:habix-cover-card` | Tende da sole e tapparelle con gruppo, illustrazione frontale, posizione, cursore, preset e comandi Chiudi/Stop/Apri |

La lista della spesa non fa più parte di Habix Cards: è l'integrazione
separata [Smart Basket](https://github.com/LiuckHomeLab/ha-smart-basket)
(`custom:smart-basket-card`).

## Installazione

**Marketplace / HACS** (repository personalizzato):

1. Aggiungi `LiuckHomeLab/ha-habix-cards` come repository personalizzato,
   categoria **Integrazione**, e installa **Habix Cards**.
2. Riavvia Home Assistant.
3. **Impostazioni → Dispositivi e servizi → Aggiungi integrazione →
   Habix Cards**.

**Manuale**: copia `custom_components/jarvis_cards` in
`config/custom_components/`, riavvia e aggiungi l'integrazione come sopra.

Le card compaiono nel selettore con nome **Habix …**. I vecchi tipi
`custom:jarvis-*-card` restano alias funzionanti, così le plance esistenti
non si rompono; il dominio tecnico dell'integrazione resta `jarvis_cards`
per compatibilità (nessuna reinstallazione).

## Esempi

Welcome con scene e badge personale (il badge websocket deve restituire
`{count}`; nascosto se zero):

```yaml
type: custom:habix-welcome-card
accent_style: habix # opzionale: cerchi pieni sobri Habix B; senza, classico
name: Mario
weather_entity: weather.casa
buttons:
  - name: Cancelletto
    icon: mdi:gate
    color: yellow
    entity_id: lock.cancelletto
    state_entity: lock.cancelletto
  - name: Basculante
    icon: mdi:garage
    color: green
    entity_id: cover.basculante
    state_entity: cover.basculante
  - name: Notifiche
    icon: mdi:bell-outline
    color: purple
    badge_ws: reminder_hub/my_pending_count
    tap_action:
      action: navigate
      navigation_path: /notifiche
```

Un pulsante con `state_entity` di tipo `lock.*` mostra dopo il tocco
«invio…» e poi «aperto ✓» quando la serratura risulta sbloccata, oppure
«non confermato» se la conferma non arriva. Il tocco sul chip data/meteo
apre il dettaglio meteo (ora, umidità/vento/pressione, prossime ore e
giorni da `weather.get_forecasts`); `weather_detail: false` lo disattiva.

Stanza con sotto-entità:

```yaml
type: custom:habix-room-card
name: Soggiorno
entity: climate.soggiorno
icon: mdi:sofa
color: yellow
navigation_path: /stanze/soggiorno
sub_entities:
  - entity_id: light.piantana
    color: yellow
  - entity_id: media_player.tv
    color: blue
```

## Sezioni collassabili

![Sezioni collassabili](docs/habix-collapsible.png)

`custom:habix-collapsible-card`: una sezione aperta alla volta per `group`,
stato ricordato sul dispositivo; su schermi larghi (≥ `breakpoint`, default
900 px) è sempre espansa e non collassabile, così le stanze su PC restano a
colonne e su mobile diventano accordion. Il riassunto in testata può essere
un valore (`summary_entity`/`summary_attribute`/`summary_suffix`), il
conteggio delle entità accese (`summary_entities`) o un testo (`summary`).

```yaml
type: custom:habix-collapsible-card
title: Climatizzazione
icon: mdi:thermostat
id: soggiorno-clima
group: soggiorno
expanded: true
desktop_expanded: true
breakpoint: 900
summary_entity: climate.soggiorno
summary_attribute: current_temperature
summary_suffix: " °C"
cards:
  - type: custom:habix-status-card
    entity: climate.soggiorno
    name: Soggiorno
    icon: mdi:sofa
  - type: custom:habix-preset-chips
    entity: climate.soggiorno
    name: Modalità
```

## Allarme

![Card allarme e dettaglio](docs/habix-alarm.png)

```yaml
type: custom:habix-alarm-card
entity: alarm_control_panel.allarme_casa
# events_entity: sensor.allarme_eventi   # opzionale
```

Tocco corto (o pulsante Arma/Disarma) apre il tastierino codice; pressione
lunga apre il dettaglio con partizioni, linee aperte/escluse/bypassate/in
allarme, guasti, uscite in sola lettura ed eventi recenti
(`show_detail: false` lo disattiva). La card, dettaglio compreso, è
**nascosta agli utenti senza permessi** esposti dall'entità
(`arm_users`/`disarm_users`/`default_admins`); permessi e codice sono
verificati lato server e il codice non viene mai salvato. Un link con
`?habix-alarm=alarm_control_panel.allarme_casa` apre subito la modale
dell'azione disponibile. La stessa vista è disponibile come card autonoma
`custom:habix-alarm-detail-card` in sola lettura.

## Griglie responsive

```yaml
type: custom:habix-grid-card
columns: 4
mobile_columns: 2
gap: 10
cards:
  - type: custom:habix-room-card
    # …
```

Supporta `column_template`, `min_column_width` (auto-fill, es. telecamere),
varianti `tablet_*`/`mobile_*`, `areas` nominate e breakpoint sulla
larghezza reale della card (`container_breakpoints: true`). Le card figlie
possono usare `grid_area` oppure `view_layout: {"grid-area": nome}`.

## Tende da sole e tapparelle

![Card tende da sole](docs/habix-cover.png)

![Card tapparelle](docs/habix-cover-shutter.png)

*Screenshot con dati di esempio, generati dalla card reale.*

```yaml
type: custom:habix-cover-card
title: Tende
icon: mdi:awning-outline
entities:
  - entity: cover.tenda_balcone_soggiorno
    name: Tenda balcone soggiorno
    cover_type: awning
  - entity: cover.tapparella_camera
    name: Tapparella camera
    cover_type: shutter
# group_entity: cover.tutte_le_cover  # opzionale
# group_name: Tutte le cover          # opzionale
show_group: true
show_estimated_note: true
```

`cover_type` si può impostare per singola cover (`awning` = tenda da sole,
`shutter` = tapparella) oppure una volta per tutta la card. La scelta per
singola cover prevale. Nell'editor visivo il tipo globale è **Automatico /
Tenda da sole / Tapparella**: in Automatico, `device_class: shutter` o
`blind` mostra la tapparella, altrimenti la tenda da sole, così le
configurazioni esistenti senza `cover_type` restano tende da sole salvo
device class esplicita. Titolo e nome gruppo automatici seguono il tipo:
«Tutte le tende», «Tutte le tapparelle» oppure «Tutte le cover» se il gruppo
è misto; `title` e `group_name` espliciti vengono sempre rispettati.

Per la tenda da sole l'illustrazione frontale segue l'estensione: a 0% il
telo è raccolto nel rullo, a 100% il bordo arriva fino alla ringhiera,
disegnata dietro al telo. Per la tapparella le lamelle scendono in chiusura:
a 100% sono raccolte nel cassonetto e la finestra è libera, a 0% coprono
tutta la finestra. La metrica percentuale si chiama **ESTENSIONE** per le
tende da sole e **APERTURA** per le tapparelle.

Senza `group_entity`, i comandi di gruppo vengono inviati a tutte le cover
in `entities`. Se `group_entity` è presente, vengono inviati solo a quel
gruppo cover. Cursore e preset compaiono solo quando l'entità supporta
`set_cover_position` ed espone `current_position`; comandi non supportati o
entità non disponibili restano disabilitati. `show_estimated_note: true`
mostra l'avviso per sistemi come Somfy RTS, dove la percentuale è stimata
dai tempi di movimento e non comunicata dalla tenda. La metrica
«Aggiornato» usa l'ultimo cambio stato reale dell'entità; la card non
inventa un ultimo comando quando Home Assistant non lo espone.

## Note e limiti

- L'editor visivo preserva le chiavi che non gestisce (`cards` figlie,
  `buttons`, `sub_entities`, `chips`, `tabs`, `state_map`, `tap_action`,
  `entities` con nomi/icone/tipo per cover…), che restano impostabili da YAML; i campi vuoti o uguali al
  default vengono rimossi dalla configurazione.
- La visibilità della card allarme dipende dai permessi esposti
  dall'entità allarme: senza attributi `arm_users`/`disarm_users`/
  `default_admins` la card resta nascosta a tutti.
- Il dettaglio allarme completo (partizioni/linee/guasti/uscite) arriva
  dagli attributi del pannello allarme quando l'integrazione li espone;
  altrimenti la card degrada ai `binary_sensor` linea/guasto scoperti, e la
  sezione eventi è assente se manca il sensore eventi.
- La live telecamera richiede uno stream supportato da Home Assistant per
  quell'entità; la card mostra snapshot e indicatore di caricamento finché
  lo stream non espone il primo frame.
