# Habix Cards 0.4.13

- Card cover: nuova variante **tapparella** approvata, nella stessa card e
  con lo stesso stile elettrodomestici/Habix della tenda da sole: immagine
  grande a sinistra, percentuale **APERTURA**, metriche Stato/Aggiornato
  impilate, chip preset, barra sopra Chiudi/Stop/Apri.
- Illustrazione SVG frontale tapparella: muro chiaro, vetro scuro,
  cassonetto e lamelle chiare orizzontali. A 100% le lamelle sono raccolte
  nel cassonetto e la finestra è libera; a 0% scendono fino in basso e
  coprono la finestra, con barra finale.
- Selezione con `cover_type: awning|shutter` per singola cover o per tutta
  la card; nell'editor visivo **Automatico / Tenda da sole / Tapparella**.
  In Automatico `device_class: shutter/blind` seleziona la tapparella,
  altrimenti resta la tenda da sole: configurazioni esistenti compatibili.
- Titolo e gruppo automatici coerenti: «Tutte le tende», «Tutte le
  tapparelle» o «Tutte le cover» per gruppi misti; valori espliciti
  rispettati.
- Include la card tende da sole balcone della 0.4.12. Invariati gruppo,
  `group_entity`, alias legacy, editor, stati italiani, feedback comando,
  nota posizione stimata e comandi disabilitati quando non supportati.
