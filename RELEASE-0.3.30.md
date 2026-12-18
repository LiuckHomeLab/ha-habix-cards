# Jarvis Cards 0.3.30

- `custom:jarvis-shopping-card`: azioni spostate in testata — pill compatta "🛍️ Inizia spesa" al posto del badge "N da comprare" e Condividi come icona classica accanto, sopra la linea divisoria della testata; rimossi i pulsanti in fondo alla card.
- Sezione "Già comprati" rinominata "Ultimi acquisti" (tocco = rimetti in lista, come prima).
- "Inizia spesa" non usa più la notifica Bring: invia una notifica Home Assistant al servizio configurato in `notify_service` (o alla lista `notify_services`), es. `notify.famiglia`, con titolo "🛒 Inizia spesa" e numero di articoli in lista. Nessun default: senza configurazione il pulsante mostra solo un avviso in card. `notify_url` opzionale per aprire una plancia al tocco della notifica.
