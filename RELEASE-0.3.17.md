# Jarvis Cards 0.3.17

- Ridotto il margine esterno delle griglie annidate in `custom:jarvis-grid-card`: una griglia dentro un'altra `jarvis-grid-card` ha ora margine contenitore `0px` di default.
- Nella Home di confronto i livelli annidati sommavano margine contenitore e margine card a ogni livello, con bordo esterno di circa 16px, più largo della plancia originale Layout Card; ora il bordo esterno è di circa 12px, simmetrico sinistra/destra.
- Spaziatura tra le card invariata; un `margin` esplicito in configurazione continua a prevalere sul default.
