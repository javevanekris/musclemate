import { router } from "expo-router";
import { useKeepAwake } from "expo-keep-awake";
import { useEffect, useMemo, useState } from "react";
import { StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useRide } from "@/data";
import { timeHM } from "@/domain/dates";
import { clock, nl } from "@/domain/format";
import { gpsQuality, segments, summarize } from "@/domain/ride";
import { colors, space } from "@/theme/tokens";
import { Button, Cond, Screen, Tap, Txt } from "@/ui";
import { location, type LocationPermissionState } from "@/services/location";

import { resumeRide, rideWeight } from "./actions";
import { RideIcon } from "./RitKnoppen";
import { RouteMap } from "./RouteMap";
import { gpsLabel, kindLabel, rideKm } from "./text";

/** Houdt het scherm aan; een eigen component omdat een hook niet voorwaardelijk kan. */
function KeepAwake() {
  useKeepAwake();
  return null;
}

/** Zo vaak (ms) tekent het scherm opnieuw, voor "Geen GPS" na 15 s zonder punten. */
const TICK_MS = 1000;
const DIM = "#6B6F75";

function useTick(): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), TICK_MS);
    return () => clearInterval(id);
  }, []);
  return now;
}

/** Het scherm tijdens een rit: kaart bovenaan, snelheid en waarden in een paneel eronder. */
export function Bezig() {
  const ride = useRide((s) => s.ride);
  const now = useTick();
  const insets = useSafeAreaInsets();
  const [permission, setPermission] = useState<LocationPermissionState | null>(null);
  const [problem, setProblem] = useState(false);

  useEffect(() => {
    let alive = true;
    location
      .permissionState()
      .then((state) => alive && setPermission(state))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);

  const kind = ride?.kind ?? "wandelen";
  const points = ride?.points;
  const summary = useMemo(
    () => (points ? summarize(kind, points, rideWeight().kg) : null),
    [kind, points],
  );

  if (!ride || !summary) {
    return (
      <Screen>
        <View style={styles.empty}>
          <Cond size={42} accessibilityRole="header">
            Er loopt geen rit
          </Cond>
          <Button title="Naar Training" onPress={() => router.replace("/training")} />
        </View>
      </Screen>
    );
  }

  const quality = gpsQuality(ride.points, ride.lastFix, now, ride.paused);
  const still = summary.motion === "stil";
  const dim = still || ride.paused;
  const first = ride.points[0];
  const onlyWhileOn = permission === "bij gebruik";

  const status = ride.paused ? "Gepauzeerd" : still ? "Stilstand, de tijd staat stil" : "Snelheid nu";
  const footer =
    ride.closedAt !== null
      ? `De app was gesloten vanaf ${timeHM(new Date(ride.closedAt))}`
      : onlyWhileOn
        ? "Meet alleen zolang het scherm aan is"
        : ride.paused
          ? "Je rit wordt pas bewaard als je hem opslaat"
          : still
            ? "Gaat vanzelf verder zodra je weer rijdt"
            : "Blijft meten als je telefoon op slot gaat";

  const resume = async () => {
    setProblem(false);
    try {
      await resumeRide();
    } catch {
      setProblem(true);
    }
  };

  const values: [string, string][] = [
    [rideKm(summary.distanceKm), "km afstand"],
    [clock(summary.movingSec), "tijd in beweging"],
    [nl(summary.avgKmh, 1), "km/u gemiddeld"],
    [nl(summary.maxKmh, 1), "km/u snelste"],
  ];

  return (
    <View style={styles.root}>
      {onlyWhileOn ? <KeepAwake /> : null}
      <View style={styles.map}>
        <RouteMap points={ride.points} live style={StyleSheet.absoluteFill} />
        <View style={[styles.badges, { top: insets.top + space.sm }]} pointerEvents="none">
          <View style={styles.badge}>
            <RideIcon kind={ride.kind} />
            <Txt size={16} weight={600}>{kindLabel[ride.kind]}</Txt>
          </View>
          <View style={styles.badge}>
            <Txt size={16} weight={600}>{gpsLabel[quality]}</Txt>
          </View>
        </View>
      </View>

      <View style={[styles.panel, { paddingBottom: insets.bottom + space.md }]}>
        <View style={styles.statusRow}>
          <Txt size={17} weight={dim ? 600 : 400} muted={!dim} style={dim ? styles.yellow : null}>
            {status}
          </Txt>
          <Txt size={17} muted>
            {first ? `Sinds ${timeHM(new Date(first.t))}` : "Wacht op het eerste punt"}
          </Txt>
        </View>

        <View style={styles.speedRow}>
          <Cond size={96} style={dim ? styles.dimText : null}>
            {dim ? "0,0" : nl(summary.kmhNow, 1)}
          </Cond>
          <Cond size={30} weight={600} style={styles.mutedText}>km/u</Cond>
        </View>

        <View style={styles.grid}>
          {values.map(([value, label]) => (
            <View key={label} style={styles.cell}>
              <Cond size={42}>{value}</Cond>
              <Txt size={14} muted>{label}</Txt>
            </View>
          ))}
        </View>

        {ride.paused ? (
          <View style={styles.buttons}>
            <Tap accessibilityLabel="Hervatten" onPress={() => void resume()} style={[styles.big, styles.white]}>
              <Cond size={28} style={styles.darkText}>Hervatten</Cond>
            </Tap>
            <Tap accessibilityLabel="Afronden" onPress={() => router.push("/rit/klaar")} style={[styles.big, styles.grey]}>
              <Cond size={28}>Afronden</Cond>
            </Tap>
          </View>
        ) : (
          <View style={styles.buttons}>
            <Tap
              accessibilityLabel="Pauze"
              onPress={() => useRide.getState().pauseRide()}
              style={[styles.big, styles.grey]}
            >
              <Cond size={28}>Pauze</Cond>
            </Tap>
          </View>
        )}

        {problem ? (
          <Txt size={15} accessibilityRole="alert" style={styles.yellow}>
            De metingen starten niet. Probeer het opnieuw.
          </Txt>
        ) : null}
        <Txt size={15} muted style={styles.footer}>{footer}</Txt>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  empty: { flex: 1, justifyContent: "center", rowGap: space.xl },
  map: { flex: 1 },
  badges: {
    position: "absolute",
    left: space.side,
    right: space.side,
    flexDirection: "row",
    justifyContent: "space-between",
  },
  badge: {
    flexDirection: "row",
    alignItems: "center",
    columnGap: space.sm,
    paddingHorizontal: space.md,
    minHeight: 36,
    borderRadius: 18,
    backgroundColor: colors.panel,
  },
  panel: {
    backgroundColor: colors.panel,
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    paddingTop: space.lg,
    paddingHorizontal: space.side,
    rowGap: space.md,
  },
  statusRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  speedRow: { flexDirection: "row", alignItems: "flex-end", columnGap: space.sm },
  grid: { flexDirection: "row", flexWrap: "wrap", rowGap: space.md },
  cell: { width: "50%" },
  buttons: { flexDirection: "row", columnGap: space.md },
  big: { flex: 1, height: 64, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  white: { backgroundColor: colors.text },
  grey: { backgroundColor: colors.raised },
  darkText: { color: colors.dark },
  dimText: { color: DIM },
  mutedText: { color: colors.muted, marginBottom: space.sm },
  yellow: { color: colors.yellow },
  footer: { textAlign: "center" },
});
