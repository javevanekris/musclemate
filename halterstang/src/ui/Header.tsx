import { router, type Href } from 'expo-router';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { colors, space } from '@/theme/tokens';

import { Tap } from './Tap';
import { Txt } from './Txt';

export type HeaderProps = {
  /** Terugknop met label; gaat terug in de geschiedenis, of naar href als die er niet is. */
  back?: { label: string; href: string };
  /** Sluitknop (kruisje) die terugkeert naar deze route. */
  close?: string;
  title?: string;
  right?: ReactNode;
};

function goBack(href: string) {
  if (router.canGoBack()) router.back();
  else router.replace(href as Href);
}

// Sluiten verlaat een hele reeks schermen (training, eten toevoegen): terug tot aan href.
function closeTo(href: string) {
  router.dismissTo(href as Href);
}

/** Bovenbalk van 44 pt onder de veilige zone: terug of sluiten links, titel in het midden, iets rechts. */
export function Header({ back, close, title, right }: HeaderProps) {
  return (
    <View style={styles.header}>
      <View style={[styles.side, styles.left]}>
        {back ? (
          <Tap onPress={() => goBack(back.href)} style={styles.back}>
            <Svg width={24} height={24} viewBox="0 0 24 24">
              <Path
                d="M15 5l-7 7 7 7"
                stroke={colors.text}
                strokeWidth={2}
                strokeLinecap="round"
                strokeLinejoin="round"
                fill="none"
              />
            </Svg>
            <Txt weight={500}>{back.label}</Txt>
          </Tap>
        ) : close ? (
          <Tap onPress={() => closeTo(close)} accessibilityLabel="Sluiten" style={styles.icon}>
            <Svg width={24} height={24} viewBox="0 0 24 24">
              <Path d="M6 6l12 12M18 6L6 18" stroke={colors.text} strokeWidth={2} strokeLinecap="round" fill="none" />
            </Svg>
          </Tap>
        ) : null}
      </View>
      {title ? (
        <Txt weight={600} accessibilityRole="header" numberOfLines={1} style={styles.title}>
          {title}
        </Txt>
      ) : null}
      <View style={[styles.side, styles.right]}>{right}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  // Het scherm heeft 24 zijmarge; de knoppen staan in het ontwerp op 12 van de rand.
  header: {
    height: space.touch,
    marginHorizontal: -space.md,
    flexDirection: 'row',
    alignItems: 'center',
  },
  side: { flex: 1, flexDirection: 'row', alignItems: 'center' },
  left: { justifyContent: 'flex-start' },
  right: { justifyContent: 'flex-end' },
  title: { flexShrink: 1, textAlign: 'center' },
  back: {
    height: space.touch,
    paddingLeft: space.xs,
    paddingRight: space.md,
    flexDirection: 'row',
    alignItems: 'center',
    columnGap: 2,
  },
  icon: { width: space.touch, height: space.touch, alignItems: 'center', justifyContent: 'center' },
});
