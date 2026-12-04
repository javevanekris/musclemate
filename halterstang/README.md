# Halterstang

Persoonlijke app voor training, voeding, slaap en gewicht. Gebouwd met Expo (React Native, TypeScript, expo-router) voor een iPhone, met een webversie om in de browser te bekijken. Alle gegevens blijven op het toestel. Apple Health, de weegschaal en Open Food Facts zijn optioneel; alles kan ook met de hand worden ingevoerd.

## Commando's

Voer ze uit in deze map.

| Doel | Commando |
|---|---|
| Afhankelijkheden installeren | `npm install` |
| Bekijken in de browser | `npx expo start --web` |
| Typecontrole | `npx tsc --noEmit` |
| Tests | `npx jest` |
| Statische webversie in `dist/` | `npx expo export --platform web` |

## Waar staat wat

| Map | Inhoud |
|---|---|
| `app/` | routes, elk bestand importeert een scherm uit `src/features` |
| `src/features/` | schermen per onderdeel |
| `src/ui/` | bouwstenen zonder kennis van data |
| `src/domain/` | rekenlogica en types, zonder React en zonder native code |
| `src/data/` | opslag, stores, startdata en voorbeelddata |
| `src/services/` | Apple Health, weegschaal en voedingsdatabase achter interfaces |
| `src/theme/tokens.ts` | kleuren, lettertypes en maten |

Native modules staan alleen in bestanden die op `.ios.ts` of `.ios.tsx` eindigen. Het gewone bestand ernaast is de terugval voor web en tests.

## Meer lezen

- `../ARCHITECTURE.md` beschrijft de lagen, de routes en de stijl.
- `../SIDELOAD.md` legt uit hoe je de app op een iPhone zet.
