import { Tabs } from 'expo-router/js-tabs';

import { colors } from '@/theme/tokens';
import { TabIcon, Txt, type TabName } from '@/ui';

const tabs: { name: string; title: string; icon: TabName }[] = [
  { name: 'index', title: 'Vandaag', icon: 'vandaag' },
  { name: 'training', title: 'Training', icon: 'training' },
  { name: 'voeding', title: 'Voeding', icon: 'voeding' },
  { name: 'slaap', title: 'Slaap', icon: 'slaap' },
  { name: 'gewicht', title: 'Gewicht', icon: 'gewicht' },
  { name: 'progressie', title: 'Progressie', icon: 'progressie' },
];

export default function TabsLayout() {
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
            tabBarButtonTestID: `tab-${tab.name}`,
            tabBarIcon: ({ color }) => <TabIcon name={tab.icon} color={color as string} />,
            tabBarLabel: ({ focused, color, children }) => (
              <Txt size={12} weight={focused ? 600 : 500} style={{ color: color as string }}>
                {children}
              </Txt>
            ),
          }}
        />
      ))}
    </Tabs>
  );
}
