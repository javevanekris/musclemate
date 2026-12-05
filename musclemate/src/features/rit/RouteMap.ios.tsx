// iPhone: een echte kaart met react-native-maps. Wordt in jest niet geladen (daar geldt RouteMap.tsx).
import { memo, useEffect, useMemo, useRef, useState, type ReactElement } from 'react';
import { StyleSheet, View } from 'react-native';
import MapView, { Marker, Polyline } from 'react-native-maps';

import { segments, thinPoints, withTail, type RidePoint, type Thinned } from '@/domain/ride';
import { colors } from '@/theme/tokens';
import { Tap, Txt } from '@/ui';

import type { RouteMapProps } from './RouteMap';

export type { RouteMapProps } from './RouteMap';

const toCoord = (p: { lat: number; lon: number }) => ({ latitude: p.lat, longitude: p.lon });
const EDGE = { top: 80, right: 40, bottom: 40, left: 40 };

function Dot({ color }: { color: string }) {
  return <View style={[styles.dot, { backgroundColor: color }]} />;
}

/** Wat van een lijn al is uitgedund en getekend; een lijn die niet groeit geeft zijn elementen ongewijzigd terug. */
interface Drawn { first: RidePoint; len: number; thin: Thinned; elements: ReactElement[] }

function drawSegment(seg: RidePoint[], i: number, prev: Drawn | undefined): Drawn {
  if (prev && prev.first === seg[0] && prev.len === seg.length) return prev;
  const thin = thinPoints(seg, undefined, prev && prev.first === seg[0] ? prev.thin : undefined);
  const coordinates = withTail(thin, seg).map(toCoord);
  return {
    first: seg[0],
    len: seg.length,
    thin,
    elements: [
      <Polyline key={`rand-${i}`} coordinates={coordinates} strokeColor={colors.dark} strokeWidth={9} lineCap="round" lineJoin="round" />,
      <Polyline key={`lijn-${i}`} coordinates={coordinates} strokeColor={colors.yellow} strokeWidth={5} lineCap="round" lineJoin="round" />,
    ],
  };
}

/** Hoogte (m) van de camera bij volgen; Apple Maps kent geen zoom. */
const FOLLOW_ALTITUDE = 1000;

function RouteMapView({ points, live, style }: RouteMapProps) {
  const map = useRef<MapView>(null);
  const [following, setFollowing] = useState(true);
  const [ready, setReady] = useState(false);
  const last = points[points.length - 1];
  const first = points[0];
  const label = live ? 'Kaart met je route en je plek' : 'Kaart van de hele route, met start en eind';

  useEffect(() => {
    if (live && following && last) map.current?.animateCamera({ center: toCoord(last), altitude: FOLLOW_ALTITUDE, zoom: 16, heading: 0, pitch: 0 }, { duration: 500 });
  }, [live, following, last]);

  useEffect(() => {
    if (ready && !live && points.length) map.current?.fitToCoordinates(points.map(toCoord), { edgePadding: EDGE, animated: false });
  }, [ready, live, points]);

  // Afgesloten lijnen (na pauze of gat) blijven staan zoals ze waren; alleen de open laatste lijn groeit, en wordt
  // voor de tekening uitgedund. Zo kost een nieuw punt geen werk dat met de hele rit meegroeit.
  const drawn = useRef<Drawn[]>([]);
  const lines = useMemo(() => {
    const segs = segments(points);
    drawn.current = segs.map((seg, i) => drawSegment(seg, i, drawn.current[i]));
    return drawn.current.flatMap((d) => d.elements);
  }, [points]);
  // Alleen de beginstand: daarna stuurt de kaart zichzelf.
  const initialCamera = useRef(
    first ? { center: toCoord(first), altitude: FOLLOW_ALTITUDE, zoom: 16, heading: 0, pitch: 0 } : undefined,
  ).current;

  return (
    <View accessibilityRole="image" accessibilityLabel={label} style={[styles.root, style]}>
      <MapView
        ref={map}
        style={StyleSheet.absoluteFill}
        userInterfaceStyle="dark"
        initialCamera={initialCamera}
        onMapReady={() => setReady(true)}
        showsUserLocation={live}
        onPanDrag={() => setFollowing(false)}
      >
        {lines}
        {!live && first && last ? (
          <>
            <Marker coordinate={toCoord(first)} anchor={{ x: 0.5, y: 0.5 }} tracksViewChanges={false}>
              <Dot color={colors.text} />
            </Marker>
            <Marker coordinate={toCoord(last)} anchor={{ x: 0.5, y: 0.5 }} tracksViewChanges={false}>
              <Dot color={colors.yellow} />
            </Marker>
          </>
        ) : null}
      </MapView>
      {live && !following ? (
        <Tap accessibilityLabel="Kaart op je plek centreren" onPress={() => setFollowing(true)} style={styles.center}>
          <Txt size={22} weight={600} style={styles.centerIcon}>
            {'\u25CE'}
          </Txt>
        </Tap>
      ) : null}
    </View>
  );
}

/** Bezig tekent elke seconde opnieuw; de kaart alleen als zijn props veranderen. */
export const RouteMap = memo(RouteMapView);

const styles = StyleSheet.create({
  root: { backgroundColor: colors.dark, overflow: 'hidden' },
  dot: { width: 18, height: 18, borderRadius: 9, borderWidth: 3, borderColor: colors.dark },
  center: {
    position: 'absolute',
    right: 16,
    bottom: 16,
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.panel,
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerIcon: { color: colors.yellow },
});
