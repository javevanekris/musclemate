# MuscleMate

Een iPhone-app voor krachttraining, voeding, cardio en lichaamsgewicht. Gemaakt door [@javevanekris](https://github.com/javevanekris).

De app is gebouwd met Expo (React Native) en draait zonder Mac en zonder betaald Apple Developer-account. Je zet hem zelf op je iPhone met iTunes en Impactor.

## MuscleMate op je iPhone zetten

### Wat je nodig hebt

- Een Windows-pc.
- Een iPhone en een usb-kabel die data doorgeeft.
- [iTunes voor Windows](https://www.apple.com/nl/itunes/). Impactor gebruikt de stuurprogramma's van iTunes om je iPhone te herkennen.
- [Impactor](https://github.com/claration/impactor). Download de nieuwste versie bij Releases op die pagina.
- Een Apple ID. Gebruik bij voorkeur een aparte Apple ID die je alleen hiervoor aanmaakt, zodat je hoofdaccount buiten een externe tool blijft.

### 1. De app downloaden

1. Open de [nieuwste release](https://github.com/javevanekris/musclemate/releases/latest) van deze repository.
2. Download onder Assets het bestand `MuscleMate.ipa`.

### 2. iTunes en je iPhone klaarzetten

1. Installeer iTunes en start het één keer.
2. Sluit je iPhone aan met de kabel en ontgrendel hem.
3. Tik op de iPhone op Vertrouw deze computer en vul je toegangscode in.

### 3. Installeren met Impactor

1. Start Impactor. Bovenaan staat je iPhone, met `[USB]` ervoor.
2. Sleep `MuscleMate.ipa` in het venster, of klik op Import .ipa / .tipa en kies het bestand.
3. Log in met je Apple ID als Impactor daarom vraagt. Impactor praat zelf met Apple. Zet je wachtwoord nergens in een bestand.
4. Wacht tot er `100% - Finished!` staat. Het pictogram van MuscleMate staat dan op je beginscherm.

### 4. De app vertrouwen

1. Open op de iPhone Instellingen > Algemeen > VPN en apparaatbeheer.
2. Kies onder Developer-app je Apple ID en tik op Vertrouw.
3. Vraagt iOS om Developer Mode, zet die dan aan via Instellingen > Privacy en beveiliging > Developer Mode. De iPhone start opnieuw op en vraagt om bevestiging.
4. Open MuscleMate.

### Elke 7 dagen opnieuw

Met een gratis Apple ID verloopt de installatie na 7 dagen. De app opent dan niet meer. Installeer dezelfde of een nieuwere IPA opnieuw met Impactor, over de bestaande app heen. Een gratis Apple ID mag maximaal 3 apps tegelijk op deze manier geïnstalleerd hebben.

## Meer lezen

- [SIDELOAD.md](SIDELOAD.md): de uitgebreide gids, met wat je controleert na de eerste installatie.
- [ARCHITECTURE.md](ARCHITECTURE.md): hoe de app in elkaar zit.
- [DECISIONS.md](DECISIONS.md): de keuzes en waarom.

## Zelf bouwen

De IPA komt uit de workflow `.github/workflows/ios.yml` in GitHub Actions. Elke push naar `main` die iets in `musclemate/` wijzigt, bouwt de app en zet de IPA in een nieuwe release. Lokaal draait de web-versie met `npm --prefix musclemate run web`, en de tests met `npm --prefix musclemate test`.

## Licentie

MIT, zie [LICENSE](LICENSE). Je mag de code gebruiken, aanpassen en verspreiden, zolang de vermelding van de maker (@javevanekris) erbij blijft.
