# Jarvis Cards 0.3.24

- Firme di render su camera, preset chips, status, chips, allarme, welcome, room e person: il DOM si ricostruisce solo quando cambiano configurazione o entita' effettivamente mostrate.
- Gli aggiornamenti Home Assistant di entita' estranee non sostituiscono piu' le card, evitando la perdita dell'ancora di scroll nelle plance (es. Riscaldamento).
- Etichette relative (snapshot, movimento, `{last_changed}`) aggiornate al cambio di minuto; stream live camera e modale allarme gestiti senza ricostruire la card.
