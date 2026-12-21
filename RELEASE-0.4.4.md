# Habix Cards 0.4.4

- Welcome card: feedback visivo per pulsanti serratura/cancelletto. Nessuna conferma richiesta prima dell'apertura: dopo il tocco il pulsante mostra «Cancelletto invio…» con rotella e ignora ulteriori tocchi.
- Quando la serratura risulta sbloccata (`lock.*` in `state_entity`, oppure `feedback_entity`/`feedback_state` espliciti) il pulsante diventa verde con «Cancelletto aperto ✓» per 8 secondi, anche se la serratura si richiude dopo circa 5 secondi.
- Se entro 12 secondi non arriva lo sblocco, il pulsante mostra «Cancelletto non confermato» in rosso per 5 secondi.
- Include la rotella di caricamento live telecamere della 0.4.3.
