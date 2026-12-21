# Jarvis Cards 0.3.40

- Card telecamera: tocco su immagine o play apre la live a schermo intero su tutte le plance, con snapshot visibile durante l'avvio, badge LIVE, nome/ora e controlli che si nascondono dopo 3 secondi.
- Chiusura con ✕, swipe giù, tasto indietro o Esc: la live si ferma e la card torna allo snapshot, senza stream aperti in background. Fallback overlay a tutto schermo dove la Fullscreen API non è disponibile.
- Nuova opzione editor `fullscreen` (default attiva); `fullscreen: false` ripristina la live inline. Eventuale `tap_action` configurata resta prioritaria.
