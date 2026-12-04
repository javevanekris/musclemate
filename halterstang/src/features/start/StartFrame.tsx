import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { isArtifact } from '@/platform/target';
import { space } from '@/theme/tokens';
import { Cond, Header, Screen, Segments, Txt } from '@/ui';

import { useFirstRun } from './flow';

type StartFrameProps = {
  /** 2, 3 of 4: "Stap 2 van 4". Alleen te zien tijdens de eerste keer. */
  step: number;
  title: string;
  /** Terugknop; de href is voor als er geen geschiedenis is. */
  back?: { label: string; firstRunHref: string };
  titleSize?: number;
  children: ReactNode;
  footer: ReactNode;
};

/** De kaders van de startschermen: terug, stap 2 van 4 met voortgang, kop, inhoud en onderaan de knoppen. */
export function StartFrame({ step, title, back, titleSize = 56, children, footer }: StartFrameProps) {
  const firstRun = useFirstRun();
  // In het artifact is Doel de enige stap, dus geen "Stap 2 van 4".
  const steps = firstRun && !isArtifact();
  return (
    <Screen scroll>
      <Header
        back={back ? { label: back.label, href: firstRun ? back.firstRunHref : '/instellingen' } : undefined}
        right={
          steps ? (
            <Txt muted size={15} style={styles.step}>
              {`Stap ${step} van 4`}
            </Txt>
          ) : null
        }
      />
      {steps ? (
        <View style={styles.progress}>
          <Segments total={4} done={step} label={`Voortgang: stap ${step} van 4`} />
        </View>
      ) : null}
      <View style={styles.title}>
        <Cond size={titleSize} accessibilityRole="header">
          {title}
        </Cond>
      </View>
      {children}
      <View style={styles.spacer} />
      <View style={styles.footer}>{footer}</View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  step: { paddingRight: space.md },
  progress: { paddingTop: space.sm },
  title: { paddingTop: space.lg },
  spacer: { flex: 1, minHeight: space.lg },
  footer: { rowGap: space.sm, alignItems: 'stretch', paddingTop: space.sm },
});
