# Jarvis Cards 0.3.15

- Corretta la spaziatura di `custom:jarvis-grid-card` per replicare Layout Card: margine contenitore `0px 4px`, padding contenitore `4px 0px` e margine di ogni card `var(--masonry-view-card-margin, 4px 4px 8px)`, oltre all'eventuale `gap`.
- Le tre spaziature sono configurabili in modo dichiarativo con `margin`, `padding` e `card_margin` (numero in px oppure 1–4 lunghezze CSS semplici); senza configurazione valgono i default di Layout Card.
- Nella plancia di confronto, la colonna verticale Home usa ora `gap: 0`, perché la spaziatura verticale originale deriva dai margini delle card e non da un gap aggiuntivo.
