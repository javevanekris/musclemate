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
| 2026-12-03 | Terugvaloptie: werkt de app niet goed, dan de webversie publiceren als Claude-artifact | Wens van de maker; de app draait toch al in de browser | Geen Apple Health, geen Bluetooth, geen camera-scanner |
| 2026-12-03 | Sideloaden nu, betaald Apple Developer-account zodra de maker er geld voor heeft | Kosten uitstellen | Tot dan elke 7 dagen signeren en onzekerheid over Apple Health |
| 2026-12-03 | Keukenweegschaal KN2432LB koppelen aan de voedingsinvoer | Wens van de maker; afwegen is nauwkeuriger dan schatten | Protocol moet eerst op het toestel gemeten worden |
| 2026-12-03 | Vervolgschermen met menubalk als geneste stacks binnen de tabs | Het ontwerp toont daar de menubalk en de actieve tab | Twee mappen met dezelfde naam (binnen en buiten `(tabs)`) per onderdeel |
| 2026-12-04 | Weegschaal alleen beluisteren, drie gedocumenteerde families (AC 27, Lefu, Sacoma) | Er wordt niets naar de weegschaal geschreven en geen layout verzonnen; elk onbekend bericht komt ruw in Diagnose | Lefu-schalen sturen zonder handdruk geen impedanties; dan alleen gewicht |
| 2026-12-04 | Geen code van de fabrikant overnemen (vetformule in sacoma-lib, .so in fitdays-lefu-scale) en openScale (GPL-3.0) alleen als beschrijving gebruiken | Rechten en licentie | Geen visceraal vet of waarden per lichaamsdeel uit de weegschaal |
| 2026-12-04 | Bij 8 elektrodes één impedantie: romp plus het gemiddelde van armen en benen | De vetformule verwacht een meting van hand naar voet | Niet gecontroleerd tegen een echte meting; vergelijken met Fitdays |
| 2026-12-04 | HealthKit zonder achtergrondlevering en Bluetooth zonder achtergrondmodus | Minder rechten om te signeren bij sideloaden | Sync alleen als de app open is |
| 2026-12-04 | Een meting is annuleerbaar (`measure` geeft `{ result, cancel }`) en Wegen verlaat de stapel bij weggaan | Een Bluetooth-sessie mag niet doorlopen na het scherm | Kleine wijziging van de dienst en de tests |
| 2026-12-04 | De iPhone-laag van Bluetooth staat in `adapter.ts` achter een vervangbaar `BleManagerLike`; `index.ios.ts` geeft alleen de BleManager door | De native code kan hier niet draaien; zo zijn starten bij PoweredOn, wachten op de toestand en welke monitorfout telt toch getest | tsc moet blijven bevestigen dat de echte BleManager aan het smalle type voldoet |
