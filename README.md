# Jarvis Cards

Card Lovelace generiche per Home Assistant.

![Sezioni collassabili](docs/collapsible.png)

## Card collassabile

`custom:jarvis-collapsible-card`: sezione collassabile con riassunto in testata, una aperta alla volta per `group`, stato ricordato sul dispositivo.

```yaml
type: custom:jarvis-collapsible-card
title: Climatizzazione
icon: mdi:thermostat
id: soggiorno-clima
group: soggiorno
expanded: true
summary_entity: climate.caleffi_code_gateway_fd200000_sala_cucina
summary_attribute: current_temperature
summary_suffix: " °C"
cards:
  - type: thermostat
    entity: climate.clima_piano_terra
```

Riassunto alternativo: `summary_entities: [...]` conta le entità accese, oppure `summary: "testo"`.
