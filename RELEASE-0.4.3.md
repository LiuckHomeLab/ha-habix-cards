# Habix Cards 0.4.3

- Telecamere: durante l'avvio della live compare una rotella centrale con «Caricamento live…» sopra lo snapshot, sia nella vista ingrandita (fullscreen mobile / modale PC) sia nella live inline (`fullscreen: false`).
- La rotella scompare appena lo stream espone il primo frame (video pronto o immagine MJPEG caricata) e il badge passa ad «● LIVE»; in caso di errore o timeout viene rimossa e resta il messaggio «Live non disponibile».
- Nessuna modifica a configurazione, gesti di chiusura o `tap_action`.
