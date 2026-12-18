# Jarvis Cards 0.3.20

- Nuova `custom:jarvis-alarm-card`: card allarme compatta a una riga (icona, nome, stato scritto, dettaglio partizioni/linee se esposto dall'entita), unico pulsante Arma/Disarma che cambia con lo stato e apre una modale con tastierino codice.
- Visibilita dai permessi esposti dall'entita (`arm_users`/`disarm_users`/`default_admins`, es. Fracarro Defender): chi non puo ne armare ne disarmare non vede la card, nessun buco nel layout; un solo permesso = solo l'azione consentita.
- Codice mai salvato nella card: va al servizio `alarm_control_panel`, verifica codice e permessi lato Home Assistant. Codice errato: modale resta aperta con avviso.
