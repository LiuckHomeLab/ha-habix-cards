# Jarvis Cards 0.3.4

- `jarvis-camera-card`: chip batteria anche per sensori binari (Blink: `on` = scarica, `off` = OK, `unknown` = non riportata) e per sensori tensione.
- Se accanto al binario esiste il sensore tensione sorella (`sensor.…_battery_voltage`) viene mostrata anche la tensione, es. «Batteria OK · 1,44 V» / «Batteria scarica · 1,21 V». Configurabile anche con `battery_voltage_entity`.
- Sensori percentuale reali invariati.
