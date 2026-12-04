import { StyleSheet, View } from 'react-native';

import type { Profile } from '@/domain/types';
import { colors, space } from '@/theme/tokens';
import { Toggle, Txt } from '@/ui';

import { NumberRow } from './NumberRow';
import { parseWhole } from './numbers';

const MIN_HEIGHT_CM = 100;
const MAX_HEIGHT_CM = 250;
const MIN_YEAR = 1900;

/**
 * Lengte, geboortejaar en geslacht: nodig voor de lichaamssamenstelling en voor het rustverbruik. Een leeg veld
 * maakt de waarde weer onbekend.
 */
export function ProfileFields({ profile, onChange }: { profile: Profile; onChange: (patch: Partial<Profile>) => void }) {
  return (
    <>
      <NumberRow
        mutedLabel
        label="Lengte"
        unit="cm"
        inputMode="numeric"
        value={profile.heightCm === null ? '' : String(profile.heightCm)}
        placeholder="Niet ingevuld"
        error="Vul je lengte in centimeters in, bijvoorbeeld 180"
        onCommit={(text) => {
          if (text.trim() === '') {
            onChange({ heightCm: null });
            return true;
          }
          const cm = parseWhole(text);
          if (cm === null || cm < MIN_HEIGHT_CM || cm > MAX_HEIGHT_CM) return false;
          onChange({ heightCm: cm });
          return true;
        }}
      />
      <NumberRow
        mutedLabel
        label="Geboortejaar"
        inputMode="numeric"
        value={profile.birthYear === null ? '' : String(profile.birthYear)}
        placeholder="Niet ingevuld"
        error="Vul een jaar van vier cijfers in, bijvoorbeeld 1990"
        onCommit={(text) => {
          if (text.trim() === '') {
            onChange({ birthYear: null });
            return true;
          }
          const year = /^\d{4}$/.test(text.trim()) ? Number(text.trim()) : null;
          if (year === null || year < MIN_YEAR || year > new Date().getFullYear()) return false;
          onChange({ birthYear: year });
          return true;
        }}
      />
      <View style={styles.sex}>
        <Txt muted style={styles.sexLabel}>
          Geslacht voor de berekening
        </Txt>
        <View style={styles.toggles}>
          <Toggle label="Man" selected={profile.sex === 'm'} onPress={() => onChange({ sex: 'm' })} />
          <Toggle label="Vrouw" selected={profile.sex === 'v'} onPress={() => onChange({ sex: 'v' })} />
        </View>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  sex: {
    minHeight: 48,
    borderTopWidth: 1,
    borderTopColor: colors.line,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    columnGap: space.md,
    paddingVertical: space.xs,
  },
  sexLabel: { flexShrink: 1 },
  toggles: { flexDirection: 'row', columnGap: space.sm },
});
