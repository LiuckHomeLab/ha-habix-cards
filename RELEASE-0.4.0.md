# Habix Cards 0.4.0

- Rinominata l'integrazione da **Jarvis Cards** a **Habix Cards** (nome, logo, selettore card di Home Assistant: **Habix …**).
- Nuovi tipi card `custom:habix-*-card` per tutte le 14 card (collapsible, welcome, room, person, title, camera, preset-chips, status, chips, tabs, grid, light, alarm, alarm-detail), con editor visivi `habix-*-editor`.
- **Compatibilità:** i vecchi tipi `custom:jarvis-*-card` e i vecchi editor restano alias funzionanti, così le plance esistenti continuano a funzionare senza modifiche. L'incolla di una configurazione legacy nell'editor viene accettato e normalizzato al nuovo tipo.
- Dominio tecnico invariato (`jarvis_cards`): nessuna reinstallazione, configurazione e risorse esistenti preservate. File frontend rinominati `habix-*.js` (cache aggiornata dalla versione).
- Stato salvato sul dispositivo (sezioni collassabili, tab attiva) e link `?jarvis-alarm=` delle notifiche esistenti continuano a essere letti; i nuovi link usano `?habix-alarm=`.
