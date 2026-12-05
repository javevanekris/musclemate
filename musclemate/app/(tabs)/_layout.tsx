import { Tabs } from 'expo-router/js-tabs';
import { Platform, useWindowDimensions } from 'react-native';

import { useLockWatch } from '@/features/gezondheid/lock';
import { isArtifact } from '@/platform/target';
import { colors } from '@/theme/tokens';
import { TabIcon, Txt, type TabName } from '@/ui';

const tabs: { name: string; title: string; icon: TabName }[] = [
  { name: 'index', title: 'Vandaag', icon: 'vandaag' },
  { name: 'training', title: 'Training', icon: 'training' },
  { name: 'voeding', title: 'Voeding', icon: 'voeding' },
  { name: 'slaap', title: 'Slaap', icon: 'slaap' },
  { name: 'gewicht', title: 'Gewicht', icon: 'gewicht' },
  { name: 'progressie', title: 'Progressie', icon: 'progressie' },
  { name: 'gezondheid', title: 'Gezondheid', icon: 'gezondheid' },
];

// Gezondheid blijft op het toestel en zit niet in het artifact.
const hidden = (name: string) => name === 'gezondheid' && isArtifact();

// Zeven labels naast elkaar: op een smal scherm past "Gezondheid" alleen in een kleinere letter. 10 pt is de maat
// van de tabbalk van iOS zelf.
const labelSize = (width: number) => (width >= 460 ? 12 : width >= 400 ? 11 : 10);
// Een tab heeft 5 pt marge aan elke kant die niet in te stellen is; het label mag daar overheen.
const TAB_PADDING = 5;

export default function TabsLayout() {
  useLockWatch();
  const { width } = useWindowDimensions();
  const size = labelSize(width);
  const shown = tabs.filter((tab) => !hidden(tab.name)).length;
  // Het label krijgt de breedte van zijn tab.
  const tabWidth = Math.floor(width / shown);
  // Android knipt alles af wat buiten de knop van een tab valt: daar blijft het label binnen de tab en krimpt de letter
  // zo nodig ("Gezondheid" en de V van "Vandaag" vielen er anders half af).
  const android = Platform.OS === 'android';
  const labelFrame = android
    ? { width: tabWidth - 2 * TAB_PADDING, maxWidth: tabWidth - 2 * TAB_PADDING, textAlign: 'center' as const }
    : { width: tabWidth, maxWidth: tabWidth, marginHorizontal: -TAB_PADDING, textAlign: 'center' as const };
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: colors.bg },
        tabBarStyle: { backgroundColor: colors.panel, borderTopWidth: 0 },
        tabBarActiveTintColor: colors.text,
        tabBarInactiveTintColor: colors.muted,
        tabBarLabelPosition: 'below-icon',
      }}
    >
      {tabs.map((tab) => (
        <Tabs.Screen
          key={tab.name}
          name={tab.name}
          options={{
            title: tab.title,
            ...(hidden(tab.name) ? { href: null } : null),
            tabBarButtonTestID: `tab-${tab.name}`,
            tabBarIcon: ({ color }) => <TabIcon name={tab.icon} color={color as string} />,
            tabBarLabel: ({ focused, color, children }) => (
              <Txt
                size={size}
                weight={focused ? 600 : 500}
                numberOfLines={1}
                adjustsFontSizeToFit={android}
                minimumFontScale={0.75}
                style={[labelFrame, { color: color as string }]}>
                {children}
              </Txt>
            ),
          }}
        />
      ))}
    </Tabs>
  );
}
