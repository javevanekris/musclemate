# MuscleMate op je iPhone zetten

Deze gids brengt de app van GitHub naar een iPhone vanaf een Windows-pc, zonder Mac en zonder betaald Apple Developer-account.

Stand 2026-12-04: de build in GitHub Actions is geslaagd en de app bevat na het ad hoc signeren de HealthKit-entitlement. De installatie met Impactor 2.7.3 en iTunes 12.13.12 is die dag gelukt op een iPhone 11: Impactor meldde "100% - Finished!". De stappen op de iPhone zelf zijn geschreven uit documentatie. Waar iets onzeker is, staat dat erbij. Of Apple Health blijft werken na het signeren met een gratis Apple ID is de grootste open vraag.

## Wat je nodig hebt

- Een Windows-pc.
- Een iPhone 11 en een usb-kabel die data doorgeeft.
- iTunes voor Windows. Impactor gebruikt de stuurprogramma's die daarmee komen om je iPhone te herkennen.
- [Impactor](https://github.com/claration/impactor), te downloaden bij de releases op die pagina.
- Een Apple ID. Gebruik bij voorkeur een aparte, aanvullende Apple ID die je alleen hiervoor aanmaakt. Een externe tool logt namens jou in bij Apple en een eigen Apple ID houdt je hoofdaccount daarbuiten.

## De IPA ophalen

De snelste weg: download `MuscleMate.ipa` bij de [nieuwste release](https://github.com/javevanekris/musclemate/releases/latest). Elke push naar `main` maakt er een. Wil je een build van een andere branch, volg dan de stappen hieronder.

De code moet eerst op de branch `main` op GitHub staan. De knop Run workflow verschijnt pas als het bestand `.github/workflows/ios.yml` op `main` staat. Een push naar `main` die iets in `musclemate/` wijzigt, start een build vanzelf.

1. Ga naar de repository op GitHub en open het tabblad Actions.
2. Kies links de workflow iOS build.
3. Staat de code op `main`, klik dan op Run workflow en bevestig. Heeft een push net een build gestart, dan hoef je dat niet te doen.
4. Open de afgeronde run. De eerste build duurde bijna 9 minuten.
5. Scroll onderaan naar Artifacts en download `MuscleMate-ipa`. Pak het zip-bestand uit. Daarin zit `MuscleMate.ipa`.
6. In het logboek van de stap Signeren (ad hoc, voor sideloaden) staan de ingesloten entitlements. Staat daar `com.apple.developer.healthkit`, dan zit de Apple Health-rechtenvraag in de app.

Mislukt de run, dan staat bij de run ook het artifact `xcodebuild-log`. Een run die faalt in de teststap kan opnieuw starten met Re-run jobs.

## Installeren met Impactor

1. Installeer iTunes en start het eenmaal.
2. Sluit de iPhone aan met de kabel, ontgrendel hem en tik op Vertrouw deze computer.
3. Start Impactor. Je iPhone moet in de lijst met apparaten staan.
4. Sleep `MuscleMate.ipa` in Impactor of kies het bestand via het menu.
5. Log in met de Apple ID die je hiervoor gebruikt. Zet geen wachtwoord in bestanden en deel het met niemand. Impactor praat zelf met Apple.
6. Wacht tot de installatie klaar is. Het pictogram verschijnt op het beginscherm.

## Developerprofiel vertrouwen en Developer Mode

1. Open op de iPhone Instellingen, Algemeen, VPN en apparaatbeheer.
2. Kies onder Developer-app jouw Apple ID en tik op Vertrouw.
3. Vraagt iOS om Developer Mode, zet die dan aan via Instellingen, Privacy en beveiliging, Developer Mode. De iPhone start opnieuw op en vraagt daarna om bevestiging.
4. Open MuscleMate.

## Elke 7 dagen opnieuw

Met een gratis Apple ID verloopt de installatie na 7 dagen. De app start dan niet meer. Installeer dezelfde IPA opnieuw met Impactor. Je gegevens blijven in de regel staan als je over de bestaande app heen installeert, maar dat is niet getest. Een gratis Apple ID mag maximaal 3 apps tegelijk hebben die zo zijn geïnstalleerd.

## Wat je eerst controleert in de app

Open direct na het installeren het scherm Diagnose (Instellingen, Diagnose), met beide weegschalen aan, en deel het log met Deel log voordat je de weegschermen van Wegen en Voeding beoordeelt. Sta Bluetooth toe als iOS erom vraagt. Is Bluetooth geweigerd, dan zegt Wegen alleen Geen weegschaal gevonden. Zet het dan aan onder Instellingen, Privacy en beveiliging, Bluetooth.

Loop dit na:

1. Apple Health: kijk wat de status zegt. Tik op Toegang geven en geef toestemming. Daarna moet Diagnose Ja tonen.
2. Zoeken: zoek naar de weegschaal Evolve EV10765. Zoek daarna naar de keukenweegschaal KN2432LB.
3. Tik op elk apparaat in de lijst. Ga op de weegschaal staan of leg iets op de keukenweegschaal. Kijk of er berichten binnenkomen.
4. Deel het log met Deel log en stuur het naar de bouwer. Weegschalen die hun gewicht in de advertentie zetten staan in het log als regels met advertentie. Onbekende berichten zijn de invoer voor de volgende versie van de decoder.

## Apple Health zegt Geen toegang gekregen

Op het Health-scherm van de app staat dan Geen toegang gekregen, ook als je niets hebt geweigerd. Waarschijnlijk heeft het sideload-programma de HealthKit-entitlement niet meegenomen, waardoor het toegangsverzoek faalt. Staat er Apple Health is op dit toestel niet beschikbaar, dan ondersteunt het toestel Health niet. Je kunt dan alles met handmatige invoer blijven doen. Alleen de import en export met Apple Health ontbreken. Controleer eerst in het logboek van de build of de entitlement aanwezig was. Stond hij er wel in, dan ligt het aan het signeren op de iPhone en is dat een reden om later het betaalde account te nemen.

## Met een betaald Apple Developer-account

- De installatie verloopt pas na een jaar. Het wekelijks opnieuw signeren vervalt.
- Je kunt TestFlight gebruiken in plaats van Impactor.
- De HealthKit-entitlement is dan een gewone toegestane capability.
- De workflow wijzigt op twee plekken: de stap Signeren (ad hoc, voor sideloaden) wordt signeren met een certificaat en provisioning profile, en daarachter komt een uploadstap naar TestFlight. De app zelf verandert niet.
