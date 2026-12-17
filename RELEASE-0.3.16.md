# Jarvis Cards 0.3.16

- Corretta l'asimmetria sinistra/destra di `custom:jarvis-grid-card` nella plancia di confronto: le card figlie sono ora forzate a `width:auto`.
- Molte card Jarvis dichiarano `width:100%` sull'host; sommata ai margini della griglia, quella larghezza faceva sforare le card a destra della colonna, mentre a sinistra i margini restavano tutti visibili.
- Con `width:auto` i margini restano dentro la colonna, come in Layout Card, e i bordi sinistro e destro tornano simmetrici anche con griglie annidate.
