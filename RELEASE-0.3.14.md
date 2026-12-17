# Jarvis Cards 0.3.14

- Nuova `custom:jarvis-grid-card`: contenitore responsive dichiarativo per sostituire Layout Card senza CSS libero nelle plance.
- Supporta colonne fisse, template colonne controllati (es. 30%/70%), auto-fill con larghezza minima, varianti tablet/telefono, aree nominate, gap per breakpoint e allineamento verticale.
- Le card figlie possono mantenere `view_layout: {"grid-area": nome}` oppure usare `grid_area`; supportato anche `grid-column`.
- Copre gli usi attuali di Home, Riscaldamento e Videosorveglianza: vista 30/70, colonna verticale, stanze 6/3/2 con aree, testata Caldaia 4/2, allarmi e zone, telecamere auto-fill da 320 px.
