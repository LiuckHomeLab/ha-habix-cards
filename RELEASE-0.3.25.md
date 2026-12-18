# Jarvis Cards 0.3.25

- `custom:jarvis-alarm-card`: apertura automatica della modale codice da link o notifica con parametro URL `?jarvis-alarm=<entity_id>` (accettato anche `?jarvis-alarm=1`).
- La modale proposta segue stato e permessi dell'utente: Arma se disarmato, Disarma se armato o in allarme; nessun comando senza codice e verifica lato Home Assistant.
- Il parametro viene rimosso dall'URL appena gestito, così chiudere la modale o ricaricare la pagina non la riapre.
