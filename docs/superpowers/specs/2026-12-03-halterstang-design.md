# Halterstang: ontwerp

Datum: 2026-12-03. Eigenaar: De maker. Status: goedgekeurd om te bouwen ("begin de app maar volledig te bouwen").

## Doel en waarom

Een eigen iPhone-app die training, voeding (kcal), slaap, gewicht en progressie op één plek bijhoudt, met een Bluetooth-koppeling naar de eigen weegschaal. Voor één gebruiker, zonder account en zonder server.

## Doelen

- Krachttraining loggen per set, met rusttimer, schema's, geschiedenis en records.
- Kcal en macro's per dag bijhouden, met zoeken, barcode scannen en eigen gerechten.
- Slaap tonen uit Apple Health (tijd in bed) of handmatig invoeren.
- Gewicht en lichaamssamenstelling bijhouden, via de weegschaal of handmatig.
- Eten afwegen met de Bluetooth-keukenweegschaal: het gewicht komt direct in de portie te staan.
- Progressie in grafieken: gewicht, vetpercentage, kracht.
- Werkt volledig offline; gegevens blijven op het toestel.

## Niet-doelen

- Geen account, synchronisatie of server.
- Geen App Store-publicatie.
- Geen Apple Watch-app, widgets of Live Activities in versie 1.
- Geen eigen voedingsdatabase; opzoeken gaat via Open Food Facts.

## Wat de app niet mag worden

- Een app die zonder Apple Health of zonder weegschaal onbruikbaar is. Elke meting moet ook handmatig kunnen.
- Trage invoer in de sportschool: een set afvinken is één tik.

## Randvoorwaarden

- iPhone 11 (414 × 896 pt), Windows 11-pc, geen Mac.
- Installatie via sideloaden met een gratis Apple ID (verloopt elke 7 dagen). Of de HealthKit-toestemming dat signeren overleeft is nog niet getest.
- Weegschaal: Evolve EV10765, 8 elektroden, Fitdays-familie. Het exacte Bluetooth-protocol van dit model is nog niet gemeten.
- Keukenweegschaal: KN2432LB (5 kg, 1 g), werkt met Fitdays+. Protocol nog niet gemeten.
- Later komt er mogelijk een betaald Apple Developer-account; de build moet dan een signeerstap kunnen krijgen zonder dat de app verandert.
- Terugvaloptie als de app niet goed werkt: de webversie als Claude-artifact, zonder Apple Health, Bluetooth en camera.
- Taal van de app: Nederlands. Getallen in Nederlandse notatie (1.640 kcal, 82,4 kg).

## Aanpakken die zijn overwogen

1. Swift met SwiftUI. Meest native, maar zonder Mac kan niets lokaal gecompileerd, getest of bekeken worden; elke fout kost een cloud-build.
2. Expo (React Native, TypeScript). Echte geïnstalleerde iOS-app, logica en schermen zijn op Windows te testen en in de browser te bekijken, cloud-build naar IPA. Gekozen.
3. Web-app op het beginscherm. Geen Apple Health en beperkt Bluetooth. Afgevallen omdat de maker een echte app wil.

## Vormgeving

Richting "B Halterstang". De 27 schermen in `design/B-*.dc.html` zijn de visuele specificatie: kleuren, maten, teksten en indeling worden daaruit overgenomen. Kern: donkergrijze achtergrond #26282B, krijtwitte tekst #F3F3F1, Barlow voor tekst en Barlow Condensed voor grote cijfers, halterstang met schijven in gewichtskleuren, geel #F2C230 als spaarzaam accent.

Menubalk met zes knoppen: Vandaag, Training, Voeding, Slaap, Gewicht, Progressie.

## Schermen

| Onderdeel | Schermen (bestand in `design/`) |
|---|---|
| Start | B-Start, B-Health, B-Koppelen |
| Vandaag | B-Vandaag, B-Instellingen |
| Voeding | B-Voeding, B-Eten, B-Scan, B-Maaltijd, B-VoedingWeek |
| Training plannen | B-Schema, B-SchemaDetail, B-Oefeningen, B-Historie, B-Records |
| Training doen | B-Training, B-Schijven, B-Rust, B-Klaar, B-Oefening |
| Slaap | B-Slaap, B-SlaapTrend |
| Lichaam en progressie | B-Gewicht, B-Wegen, B-Lichaam, B-Progressie, B-ProgressieDetail |

De getallen in de ontwerpen zijn voorbeelddata. De app toont echte gegevens en een lege toestand met een aanwijzing wanneer er nog niets is.

## Overgelaten aan de bouwer

Exacte componentopbouw, animaties, en de lege toestanden per scherm, zolang ze in de stijl van de ontwerpen blijven.
