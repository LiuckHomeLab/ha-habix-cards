# Habix Cards 0.4.18

- **Temi Habix installati automaticamente**: `habix.yaml` (Habix
  Neutra / Habix Colorata) è incluso nel pacchetto dell'integrazione e
  all'avvio viene copiato/aggiornato in `/config/themes/habix.yaml`,
  creando la cartella `themes` se serve, poi i temi vengono ricaricati
  con `frontend.reload_themes`. Niente più copia manuale.
- **Protezione delle modifiche utente**: il file installato ha marker
  e hash SHA-256 del contenuto. Se è stato modificato a mano, o se
  esiste già un `habix.yaml` non gestito da Habix Cards (compreso un
  symlink), non viene mai sovrascritto: viene segnalato in
  Impostazioni → Riparazioni con le istruzioni per riprendere gli
  aggiornamenti automatici. Prima di aggiornare un file gestito viene
  salvato un backup `habix.yaml.bak-*` (non caricato come tema).
  Scrittura atomica e idempotente: se il file è già aggiornato non
  viene riscritto. Una copia manuale esatta del tema incluso passa
  sotto gestione automatica, con backup.
- **`configuration.yaml` mai modificato**: se non carica la cartella
  `themes` (`frontend: themes: !include_dir_merge_named themes`),
  Habix Cards lo segnala in Riparazioni con la riga esatta da
  aggiungere; le card continuano a funzionare. L'issue sparisce da
  sola quando i temi risultano caricati.
- Corrette anche le traduzioni del config flow (`config.step.user`
  mancante, segnalato da hassfest).
- Test: 13 nuovi test su copia/aggiornamento/backup/protezione file
  utente e riconoscimento della riga `themes` in
  `configuration.yaml`; test statici su tema incluso nel pacchetto e
  issue tradotte.
