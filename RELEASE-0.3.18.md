# Jarvis Cards 0.3.18

- Ridotto lo spazio tra le stanze nella Home di confronto: nella griglia stanze annidata con aree nominate (`areas`/`tablet_areas`/`mobile_areas`) `custom:jarvis-grid-card` usa ora `card_margin` di default `0px` invece del margine masonry `4px 4px 8px`.
- Le tile stanza portano già il loro margine interno di 5px: sommare anche il margine masonry dava circa 18px tra le stanze in orizzontale e 22px in verticale; ora restano circa 10px in entrambe le direzioni, come nella plancia originale.
- Un `card_margin` esplicito in configurazione continua a prevalere; margine esterno e griglie senza aree (Riscaldamento, Telecamere, colonna persone) invariati.
