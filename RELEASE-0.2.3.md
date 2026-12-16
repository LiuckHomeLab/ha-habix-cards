# Jarvis Cards 0.2.3

- Dettaglio meteo personalizzato nella welcome card: tap sul chip data/meteo apre un dialog (foglio dal basso su mobile) invece del more-info di Home Assistant.
- Ora, umidità, vento con direzione e pressione; prossime 12 ore con barra termica e probabilità di pioggia; prossimi 7 giorni con intervallo min–max.
- Previsioni da `weather.get_forecasts` (hourly + daily) con cache di 10 minuti; icone meteo SVG proprie, testi in italiano.
- Opzioni: `weather_detail: false` per disattivarlo, `weather_place: Giardino` per l'etichetta sopra il titolo.
