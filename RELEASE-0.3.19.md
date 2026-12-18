# Jarvis Cards 0.3.19

- Corretto lo spazio verticale tra le stanze nella Home di confronto: le tile si toccavano sopra/sotto mentre in orizzontale restavano circa 10px.
- Causa: `custom:jarvis-room-card` ereditava `height:100%` dalla base comune; sommata al margine di 5px, l'altezza piena annullava lo spazio verticale. Ora la tile usa `height:auto` con il suo rapporto quadrato `aspect-ratio:1/1`.
- Risultato atteso: margine di 5px su tutti i lati della tile, quindi circa 10px tra stanze adiacenti sia in orizzontale sia in verticale, senza cambiare margine esterno o altre griglie.
