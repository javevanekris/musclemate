import { useRide } from "@/data";
import { Cond, Screen } from "@/ui";

/** Voorlopig scherm van de lopende rit: toont alleen de soort. Wordt in de volgende taak gevuld. */
export function Bezig() {
  const kind = useRide((s) => s.ride?.kind);
  return (
    <Screen>
      <Cond size={64} accessibilityRole="header">
        {kind === "fietsen" ? "Fietsen" : "Wandelen"}
      </Cond>
    </Screen>
  );
}
