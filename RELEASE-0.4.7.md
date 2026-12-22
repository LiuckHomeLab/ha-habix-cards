# Habix Cards 0.4.7

## Allarme: pulsante impronta nel tastierino

- Nel tastierino della card allarme, a sinistra dello 0, nuovo pulsante con
  icona impronta: chiede la conferma Habix Confirm al backend allarme
  (Fracarro Defender >= 0.6.0), che esegue inserimento/disinserimento lato
  server dopo la firma biometrica.
- Flusso diretto: Habix Confirm si apre da sola sopra Home Assistant con il
  prompt impronta, alla conferma si chiude e si torna alla card.
- Il codice nel tastierino resta sempre disponibile come alternativa; senza
  Habix Confirm o telefono abbinato il pulsante mostra il motivo e il
  tastierino resta usabile.
