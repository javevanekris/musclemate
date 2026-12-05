# Maaltijden: losse regels groeperen of omzetten naar een gerecht

Datum: 2026-12-05. Omvang: middelgroot (opslag van Voeding en het dagscherm). Kort ontwerp, zonder bouwerscheck.

## Waarom

De maker voert de ingrediënten van een maaltijd los in: brood, kaas, ham en boter. Op de dag ziet hij die als vier losse regels. Hij wil ze achteraf samen onder één naam zetten, zoals "Tosti", en de combinatie de volgende keer in één keer kunnen kiezen.

## Doelen

- Op Dag een paar regels kiezen en er een **maaltijd** van maken. De ingrediënten blijven aparte regels onder één kop met een naam (A).
- Op Dag een paar regels kiezen en er een **gerecht** van maken. De losse regels gaan weg en er komt één gerechtregel voor in de plaats. Het gerecht staat daarna bij Toevoegen (B).
- Bij een maaltijd een knop "Bewaar als gerecht". De maaltijd blijft zoals hij is, en het gerecht komt bij Toevoegen.

## Buiten de opdracht

- Vaste maaltijdmomenten zoals Ontbijt, Lunch en Avondeten.
- Bij Toevoegen meerdere producten tegelijk kiezen.
- Groeperen in de Planning.
- Regels van verschillende dagen samenvoegen.

## Wat het niet mag worden

- Totalen die veranderen door het groeperen: de kcal en macro's van de dag blijven precies gelijk bij A.
- Een groep waarvan je niet meer terugkomt: opheffen moet altijd kunnen.

## Aanpak

Gekozen door de maker: A en B allebei. A verandert het dagscherm en de opslag. B gebruikt de gerechten die er al zijn.

## Ontwerp

### Opslag (keuze van Claude)
- `MealGroup { id: ID; date: ISODate; name: string }` komt in de voedingsstore onder `groups`. `MealEntry` krijgt een optioneel `groupId`.
- Oude data laadt ongewijzigd: zonder `groupId` is een regel los, en zonder `groups` is de lijst leeg. Er is geen migratie nodig (`keepAsIs`).
- De tijd van een groep is de vroegste tijd van zijn regels. Daarop sorteert de dag hem tussen de losse regels.
- Store-acties:
  - `groupEntries(ids, name)`: maakt een groep. Alleen regels van één dag, en minstens twee.
  - `renameGroup(id, name)`.
  - `ungroup(id)`: de regels worden weer los.
  - `removeGroup(id)`: haalt de groep en zijn regels weg, na een bevestiging.
- Verwijder je een regel uit een groep en blijft er één over, dan wordt die regel los en verdwijnt de groep.
- Alles wissen en voorbeelddata legen `groups` mee.

### Dagscherm
- Boven de lijst staat een tekstknop **Selecteren**. Na een tik krijgt elke regel een vinkje, en onderaan verschijnt een balk met:
  - **Maaltijd maken**, actief bij 2 of meer regels.
  - **Gerecht maken**, actief bij 2 of meer regels.
  - **Annuleren**.
- Beide knoppen vragen eerst een naam. Het veld heeft de placeholder "Bijvoorbeeld Tosti" en een knop Opslaan.
- Een maaltijd staat als één rij: tijd, naam en de totale kcal, met een pijltje. Uitgeklapt zie je de ingrediënten ingesprongen, elk met zijn kcal en zelf ook uit te klappen. Daaronder de knoppen:
  - "Bewaar als gerecht"
  - "Naam wijzigen"
  - "Groep opheffen"
  - "Verwijderen", met de vraag "Tosti en 4 ingrediënten verwijderen?"
- De stijl blijft die van de app: dezelfde rijen, `Tap`, `Button variant="text"`, kleuren uit de tokens en raakvlakken van minstens 44 pt.

### Gerecht maken (B) en Bewaar als gerecht
- Elke regel wordt een ingrediënt `{ food, grams }`. Heeft de regel een `foodId` en bestaat dat product nog, dan wordt dat product gebruikt. Anders maakt de app een product van de regel zelf: de naam, en de macro's terugrekend naar 100 g of ml (keuze van Claude).
- Een regel die zelf een gerecht is, wordt in zijn geheel één ingrediënt (keuze van Claude: niet uitpakken).
- B: het gerecht wordt opgeslagen, de gekozen regels gaan weg, en er komt één gerechtregel op de vroegste tijd. De dagtotalen blijven gelijk, op afronding na.
- Bewaar als gerecht: alleen het gerecht wordt opgeslagen, de dag verandert niet.
- Bestaat er al een gerecht met dezelfde naam, dan vraagt de app "Er is al een gerecht Tosti. Vervangen?"

## Voor de bouwer

- De precieze vorm van de selectiebalk, binnen de bestaande componenten.
- Of de naamvraag een eigen scherm wordt of een uitklapper in de pagina. Een uitklapper ligt het meest voor de hand, zoals de bevestigingen nu.
- Waar de pure functies komen (`src/features/voeding/meals.ts` of `src/domain/nutrition.ts`), met tests.
- Werk op een eigen branch vanaf `main`, los van de rit-tracker en de bugfixes.
