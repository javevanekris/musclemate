import { router } from "expo-router";
import { useRef, useState } from "react";
import { Linking, StyleSheet, View } from "react-native";
import Svg, { Circle, Path } from "react-native-svg";

import { useRide } from "@/data";
import type { RideKind } from "@/domain/types";
import { colors, radius, space } from "@/theme/tokens";
import { Button, Cond, Tap, Txt } from "@/ui";

import { startRide, type StartResult } from "./actions";

const MESSAGE: Record<Exclude<StartResult, "started">, string> = {
  denied: "Zonder toegang tot je locatie kan MuscleMate je rit niet volgen.",
  unsupported: "Een rit volgen kan alleen in de iPhone-app.",
  failed: "De metingen starten niet. Staat Locatievoorzieningen aan?",
};

/** Lijnicoon in de stijl van de tabbalk. */
export function RideIcon({ kind }: { kind: RideKind }) {
  const stroke = {
    stroke: colors.text,
    strokeWidth: 1.8,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    fill: "none",
  };
  return (
    <Svg width={28} height={28} viewBox="0 0 24 24">
      {kind === "wandelen" ? (
        <>
          <Circle cx={13} cy={4.5} r={1.8} {...stroke} />
          <Path
            d="M9 21l2.5-6-2-2.5 1.5-5 3 1.5 2 3M11.5 15l3 2.5 1 3.5M8.5 10.5L7 13"
            {...stroke}
          />
        </>
      ) : (
        <>
          <Circle cx={5.5} cy={16} r={3.5} {...stroke} />
          <Circle cx={18.5} cy={16} r={3.5} {...stroke} />
          <Path
            d="M5.5 16L9 8h5l4.5 8M9 8l3.5 8M8 6h2.5M14 8l-1-2.5h2"
            {...stroke}
          />
        </>
      )}
    </Svg>
  );
}

/** Vaste balk onderaan Training: een rit starten, of verder met de rit die al loopt. */
export function RitKnoppen() {
  const running = useRide((s) => s.ride !== null);
  const [problem, setProblem] = useState<Exclude<
    StartResult,
    "started"
  > | null>(null);

  // Een ref: twee tikken in hetzelfde moment mogen niet allebei langs de controle komen.
  const busy = useRef(false);

  const start = async (kind: RideKind) => {
    if (busy.current) return;
    busy.current = true;
    try {
      const result = await startRide(kind);
      if (result === 'started') {
        setProblem(null);
        router.push('/rit/bezig');
      } else {
        setProblem(result);
      }
    } catch {
      setProblem('failed');
    } finally {
      busy.current = false;
    }
  };

  return (
    <View style={styles.bar}>
      {running ? (
        <Button
          title="Ga verder met je rit"
          onPress={() => router.push("/rit/bezig")}
        />
      ) : (
        <>
          <Txt muted size={15}>
            Naar buiten, met kaart en snelheid
          </Txt>
          <View style={styles.row}>
            {(["wandelen", "fietsen"] as const).map((kind) => {
              const title = kind === "wandelen" ? "Wandelen" : "Fietsen";
              return (
                <Tap
                  key={kind}
                  accessibilityLabel={title}
                  onPress={() => void start(kind)}
                  style={styles.big}
                >
                  <RideIcon kind={kind} />
                  <Cond size={26} weight={600}>
                    {title}
                  </Cond>
                </Tap>
              );
            })}
          </View>
          {problem ? (
            <View style={styles.problem}>
              <Txt size={15} accessibilityRole="alert">
                {MESSAGE[problem]}
              </Txt>
              {problem === "denied" || problem === "failed" ? (
                <Button
                  title="Instellingen"
                  variant="text"
                  onPress={() => void Linking.openSettings()}
                />
              ) : null}
            </View>
          ) : null}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    paddingHorizontal: space.side,
    paddingTop: space.md,
    paddingBottom: space.md,
    rowGap: space.sm,
    backgroundColor: colors.bg,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.line,
  },
  row: { flexDirection: "row", columnGap: space.md },
  big: {
    flex: 1,
    height: 88,
    borderRadius: radius.button,
    backgroundColor: colors.raised,
    alignItems: "center",
    justifyContent: "center",
    rowGap: space.xs,
  },
  problem: { rowGap: 0 },
});
