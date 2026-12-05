// iPhone: een echte kaart met react-native-maps. Wordt in jest niet geladen (daar geldt RouteMap.tsx).
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import MapView, { Marker, Polyline } from 'react-native-maps';

import { segments } from '@/domain/ride';
import { colors } from '@/theme/tokens';
import { Tap, Txt } from '@/ui';

import type { RouteMapProps } from './RouteMap';

export type { RouteMapProps } from './RouteMap';

const toCoord = (p: { lat: number; lon: number }) => ({ latitude: p.lat, longitude: p.lon });
const EDGE = { top: 80, right: 40, bottom: 40, left: 40 };

function Dot({ color }: { color: string }) {
  return <View style={[styles.dot, { backgroundColor: color }]} />;
}

export function RouteMap({ points, live, style }: RouteMapProps) {
  const map = useRef<MapView>(null);
  const [following, setFollowing] = useState(true);
  const last = points[points.length - 1];
  const first = points[0];
  const label = live ? 'Kaart met je route en je plek' : 'Kaart van de hele route, met start en eind';

  useEffect(() => {
    if (live && following && last) map.current?.animateCamera({ center: toCoord(last), zoom: 16 }, { duration: 500 });
  }, [live, following, last]);

  useEffect(() => {
    if (!live && points.length) map.current?.fitToCoordinates(points.map(toCoord), { edgePadding: EDGE, animated: false });
  }, [live, points]);

  return (
    <View accessibilityRole="image" accessibilityLabel={label} style={[styles.root, style]}>
      <MapView
        ref={map}
        style={StyleSheet.absoluteFill}
        userInterfaceStyle="dark"
        showsUserLocation={live}
        onPanDrag={() => setFollowing(false)}
      >
        {segments(points).flatMap((seg, i) => {
          const coordinates = seg.map(toCoord);
          return [
            <Polyline key={`rand-${i}`} coordinates={coordinates} strokeColor={colors.dark} strokeWidth={9} lineCap="round" lineJoin="round" />,
            <Polyline key={`lijn-${i}`} coordinates={coordinates} strokeColor={colors.yellow} strokeWidth={5} lineCap="round" lineJoin="round" />,
          ];
        })}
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
