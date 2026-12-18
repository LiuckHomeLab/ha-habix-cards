# Jarvis Cards 0.3.27

- Nuova `custom:jarvis-shopping-card`: lista della spesa a tessere colorate in stile Jarvis su entità `todo.*` (Bring `todo.casa` di default).
  - Da comprare colorati, già comprati grigi (senza barratura); tocco = comprato / rimetti in lista, pressione lunga = nota-quantità o elimina.
  - Catalogo italiano completo: 492 articoli in 13 categorie (Frutta & Verdura, Panetteria, Latte & Formaggi, Carne & Pesce, Ingredienti & Spezie, Piatti Pronti & Surgelati, Pasta Riso & Cereali, Snack & Dolci, Bevande, Casa, Bellezza & Igiene, Animali, Fai da te & Giardino) più "Tuoi articoli", con ricerca globale e indice A-Z. Icona per articolo (niente artwork Bring).
  - Aggiunta con suggerimenti mentre si scrive; prodotti personalizzati con icona prevista dal catalogo (esatto/parziale/sinonimi/fuzzy) e associazione ricordata sul dispositivo.
  - "Vado a fare la spesa" invia la notifica Bring alla famiglia; Condividi esporta la lista.
- `custom:jarvis-welcome-card`: fino a 4 pulsanti Scene in riga (quarto pulsante "Spesa") e `badge_entity` opzionale per mostrare un conteggio sul pulsante (es. articoli da comprare di `todo.casa`); tap con `tap_action` navigate verso la plancia spesa.
- Include anche la 0.3.26 (cognome a capo nelle card persona strette), mai installata da sola.
