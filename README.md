# Jarvis Cards

Card Lovelace generiche per Home Assistant.

![Sezioni collassabili](docs/collapsible.png)

## Card collassabile

`custom:jarvis-collapsible-card`: sezione collassabile con riassunto in testata, una aperta alla volta per `group`, stato ricordato sul dispositivo. Su schermi larghi (>= `breakpoint`, default 900 px) è sempre espansa e non collassabile (`desktop_expanded: true` di default), così le stanze su PC restano a colonne e su mobile diventano accordion.

```yaml
type: custom:jarvis-collapsible-card
title: Climatizzazione
icon: mdi:thermostat
id: soggiorno-clima
group: soggiorno
expanded: true
desktop_expanded: true
breakpoint: 900
summary_entity: climate.caleffi_code_gateway_fd200000_sala_cucina
summary_attribute: current_temperature
summary_suffix: " °C"
cards:
  - type: thermostat
    entity: climate.clima_piano_terra
```

Riassunto alternativo: `summary_entities: [...]` conta le entità accese, oppure `summary: "testo"`.
