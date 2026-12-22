# Habix Cards 0.4.10

- Fix piantana ancora invertita: la modale luce aperta dalla Home
  (pressione lunga sulla sotto-entità stanza) non riceveva
  `invert_color_temp`, quindi preset/slider restavano scambiati.
  Ora la sotto-entità può dichiarare `invert_color_temp: true` e la
  modale lo applica come la card in stanza.
