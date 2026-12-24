# Habix Cards 0.4.17

- **Temi HA Habix Neutra (A) e Habix Colorata (B)**: nuovo file
  installabile `themes/habix.yaml` (modalità scura e chiara, base neutra
  `#101112`/`#1B1C1E`/`#232527`, testo `#F5F5F5`/`#A8ADB3`, variabili
  `habix-*`). Installazione nel README: copia in `/config/themes/`,
  `frontend: themes: !include_dir_merge_named themes`, servizio
  `frontend.reload_themes`, scelta da profilo o per singola vista.
- **Stile automatico dal tema**: Welcome, Stanza, Persona, Titolo e
  Allarme senza `accent_style` (o con `accent_style: auto`) seguono il
  tema tramite la variabile CSS `--habix-accent-style`
  (`neutra`/`colorata`), con fallback sul nome tema
  `Habix Neutra`/`Habix Colorata`. Senza un tema Habix resta l'aspetto
  classico invariato: le plance esistenti non cambiano. Al cambio tema
  le card in automatico si ridisegnano, titolo compreso.
- **Override per card**: `accent_style: neutra` (A: tile `#232527` con
  icona chiara `#d7dade`, punto di stato, badge neutri, sottopannello
  Scene come B; stanza con nome bianco, temperatura grigia e cerchio
  grigio attenuato; persona con bordo/badge neutri; titolo con bordo
  grigio; allarme con tile 48×48 neutra e stato/pulsante colorati per
  stato), `accent_style: colorata` (B, come prima) e
  `accent_style: classic` (classico anche con tema Habix). Il vecchio
  `accent_style: habix` continua a valere come `colorata`.
- **Editor visivo**: scelta stile **Automatico (tema) / Neutra /
  Colorata / Classico** su Welcome, Stanza, Persona, Titolo e Allarme;
  Automatico non scrive nulla in configurazione, il vecchio `habix`
  viene mostrato e salvato come `colorata`.
- Test: nuovi test JS di risoluzione stile (esplicito > variabile tema >
  nome tema > classico), variante A e ridisegno al cambio tema;
  scenari visuali A/B per Welcome/Stanza/Allarme (disarmato e armato)/
  Persona/Titolo su PC 1100 e mobile 390 con baseline nuove solo per
  gli scenari nuovi, esistenti invariate.
