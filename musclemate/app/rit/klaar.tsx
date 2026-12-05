import { Screen, Cond } from "@/ui";

/** Voorlopig: Taak 7 vult dit scherm met de samenvatting en het opslaan van de rit. */
export default function KlaarRoute() {
  return (
    <Screen>
      <Cond size={42} accessibilityRole="header">
        Rit klaar
      </Cond>
    </Screen>
  );
}
