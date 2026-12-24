# Habix Cards 0.4.16

- Solo stile opt-in **Habix B** (`accent_style: habix`), parità con il
  render approvato «Home B · stati e Stanze». Senza opzione, aspetto
  classico e configurazioni esistenti invariati.
- Card Allarme Habix B: tile icona **48×48 px**, raggio 14 px, icona
  28 px, allineata alla colonna testi delle altre card Home. Colori di
  stato: disarmato verde petrolio `#1f6f63` con scudo barrato, stato
  verde e pulsante **Arma**; armato bordeaux `#8f3d46` con scudo con
  lucchetto, stato rosso e pulsante **Disarma**; allarme reale tile
  rossa con scudo di avviso. Nome e dettaglio vanno a capo invece di
  essere tagliati con i puntini.
- Card Stanza Habix B: geometria, layout e dimensioni invariati,
  cambiano solo i colori, attenuati come da render: nome bianco,
  temperatura in tinta chiara derivata dal colore della stanza, grande
  cerchio sobrio (`rgba` del colore stanza, alpha 0,38–0,42), icona
  grande in tinta chiara invece che bianca piena. Sotto-pulsanti attivi
  pieni con colori sobri, come prima.
- Test: statici Python aggiornati, nuovo test JS su stati Allarme e
  tinte Stanze (classico invariato), scenari visuali Habix B Allarme
  disarmato/armato/allarme reale e Stanze su PC e mobile; baseline
  aggiornate solo per la parità con il render.
