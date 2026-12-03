# Beslissingen

| Datum | Beslissing | Reden | Prijs |
|---|---|---|---|
| 2026-12-03 | Expo (React Native, TypeScript) in plaats van Swift | Zonder Mac zijn logica en schermen zo wel lokaal te testen en te bekijken | Geen pure SwiftUI; Apple Health en Bluetooth lopen via community-bibliotheken |
| 2026-12-03 | Ontwerprichting B Halterstang | Keuze van de maker uit zes richtingen | Zes knoppen in de menubalk, één meer dan Apple aanraadt |
| 2026-12-03 | Gegevens lokaal als JSON in AsyncStorage, achter een opslag-interface | Eenvoudig, testbaar, genoeg voor één gebruiker | Geen SQL-query's; bij veel historie later overstappen op SQLite |
| 2026-12-03 | Apple Health, weegschaal en voedingsdatabase achter interfaces met een handmatige terugval | Sideloaden met HealthKit en het protocol van de weegschaal zijn nog niet getest | Meer code; integraties werken pas na een test op het toestel |
| 2026-12-03 | Voedingsgegevens via Open Food Facts | Gratis, Nederlandse producten, barcodes | Zoekterm en barcode gaan naar een externe dienst; kwaliteit van de data wisselt |
| 2026-12-03 | Build via GitHub Actions naar een ongesigneerde IPA, signeren met Impactor | Geen Mac en geen betaald ontwikkelaarsaccount | Elke 7 dagen opnieuw signeren; maximaal 3 apps |
| 2026-12-03 | Lichaamssamenstelling berekenen uit impedantie met gepubliceerde formules | De weegschaal stuurt alleen gewicht en impedantie | Uitkomsten wijken enkele procenten af van Fitdays |
