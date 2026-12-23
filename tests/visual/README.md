# Test visuali Habix

Regressioni visive di card, pannelli e widget scoperte a occhio sul
telefono costano un ciclo render → pubblica → installa. Qui le baseline
sono screenshot **approvati** e versionati: prima di ogni release il
confronto pixel dice subito cosa è cambiato, con report HTML affiancato
(baseline / corrente / diff).

L'harness vive in questo repo (`ha-habix-cards`, `tests/visual/`) perché
è pubblico e contiene la maggior parte degli scenari; in locale è
raggiungibile anche come `~/workspace/habix-visual-tests` (symlink).
Gli altri repo lo riusano in CI con un checkout (vedi sotto).

## Cosa copre

| Gruppo | Scenari |
| --- | --- |
| `cards` | Cover awning e shutter a 0/65/100%, gruppo misto, welcome, room, person, title, light, status (pill e valore), chips, preset-chips, alarm disarmato/armato, grid, collapsible |
| `panel-shortcuts` | Lista desktop, lista mobile, editor (aperto via click simulato) |
| `panel-suite` | Home Habix desktop e mobile |
| `widget` | Rifiuti, Promemoria, Casa 4×2 simulati dai layout Android reali |

Dati **interamente fittizi** (Mario/Anna), orologio congelato al
23/12/2026 10:30 Europe/Rome, locale it-IT.

I widget non sono mockup: `widgets.py` parsa i file veri dell'app
Habix Home (`res/layout/widget_*.xml`, drawable shape/gradient, icone
vettoriali) e genera l'HTML equivalente a 350×155 dp (cella 4×2 reale
su telefono; `minWidth/minHeight` 250×110 dp in `*_info.xml` sono il
minimo dichiarato, a quella misura il layout sfora). Se un layout
cambia, lo screenshot cambia.

Card e pannelli sono i JS reali dei repo, montati con `hass` simulato
(stati, `callWS`, utente admin) come in `readme-renders`. Il tag dei
pannelli (`…-panel-0-1-4`) è letto dal JS, così un bump di versione
non rompe gli scenari.

## Comandi

```bash
cd tests/visual            # oppure ~/workspace/habix-visual-tests
python3 -m venv .venv && .venv/bin/pip install -r requirements.txt
.venv/bin/playwright install chromium

.venv/bin/python visual_tests.py check            # confronto (default)
.venv/bin/python visual_tests.py check --only cards
.venv/bin/python visual_tests.py check --scenario cover-awning-65
.venv/bin/python visual_tests.py render           # solo screenshot
.venv/bin/python visual_tests.py list
```

`check` non modifica mai le baseline, scrive `out/report.html` +
`out/report.json` (screenshot in `out/actual/`, diff in `out/diff/`) ed
esce con codice 1 se qualcosa differisce o ci sono errori JS.

### Aggiornare le baseline (solo dopo approvazione)

```bash
.venv/bin/python visual_tests.py check            # guarda out/report.html
.venv/bin/python visual_tests.py update-baseline --yes
```

`update-baseline` è un comando separato ed esplicito: senza `--yes`
rifiuta, con errori JS/render non tocca nulla. Aggiorna
`baselines/*.png` e `baselines/manifest.json` (sha256, data di
approvazione, istante congelato). Le baseline vanno committate insieme
alla modifica che le ha cambiate, così la review vede il prima/dopo.

## Tolleranza

Un pixel è "diverso" se un canale RGBA cambia più di 24/255
(antialiasing); lo scenario fallisce se i pixel diversi superano lo
0,1% del totale. Dimensioni diverse = fallimento sempre. Per-scenario:
chiave `tolerance: {channel_delta, max_ratio}` in `scenarios.py`.

Determinismo locale/CI: font bundle subset (Liberation Sans per i
testi, MDI per le icone) forzati anche negli shadow DOM, animazioni
disattivate, `deviceScaleFactor` 2, orologio e `last_changed` fissati.
Le emoji del pannello Suite usano Noto Color Emoji (in CI:
`fonts-noto-color-emoji`); quel gruppo per ora gira solo in locale.

## Root dei repo

Default: repo fratelli nel workspace (`ha-habix-shortcuts`,
`ha-jarvis-setup`, `ha-habix-confirm` accanto a questo). Override con
`--shortcuts-root` / `--suite-root` / `--confirm-root` / `--cards-root`
o variabili `HABIX_*_ROOT` (in CI puntano ai checkout).

## CI

- **Questo repo**: `.github/workflows/visual-tests.yml` esegue il
  gruppo `cards` a ogni push/PR che tocca card o harness, e carica il
  report come artifact. Non tocca manifest/release.
- **ha-habix-shortcuts**: workflow omonimo che checkouta questo repo
  (pubblico) in `.habix-visual/` ed esegue `--only panel-shortcuts`
  con `--shortcuts-root` sul proprio checkout. Le baseline del
  pannello vivono qui: se il diff è voluto, si aggiorna la baseline
  qui con `update-baseline --only panel-shortcuts --yes`.
- Suite e widget: solo locale per ora (stesso schema, da aggiungere a
  `ha-jarvis-setup`/`ha-habix-confirm` quando serve).

## Test dell'harness

```bash
python3 -m unittest discover -s tests/visual/tests -v
```

Copre diff/tolleranze, parsing widget XML e coerenza scenari, senza
browser.

## Limiti noti

- Screenshot ≠ telefono vero: font di test, niente WebView Companion,
  niente RemoteViews Android veri (simulazione da XML, sottoinsieme
  usato dai tre widget: LinearLayout/TextView/ImageView).
- Card camera, tabs e editor visivi non coperti (stream/immagini e
  selettori nativi HA non simulabili fedelmente).
- Interazioni oltre l'apertura editor Shortcuts (modali luce/allarme)
  non coperte: aggiungibili con `setup_js` nello scenario.
- `assets/` contiene subset di Liberation Sans (OFL) e Material Design
  Icons (Apache 2.0), ridotti alle sole glifi usate: se uno scenario
  usa un'icona nuova e compare �, va rigenerato il subset MDI.
