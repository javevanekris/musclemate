import { StyleSheet, View } from 'react-native';

import { colors, radius, space } from '@/theme/tokens';

import { BarcodeInput } from './BarcodeInput';

export type BarcodeCameraProps = {
  onScanned: (code: string) => void;
  /** Zaklamp aan (alleen met camera). */
  torch: boolean;
  /** Meldt scans alleen als dit waar is (alleen met camera). */
  active: boolean;
};

/** Er is geen camera: de terugval voor web en tests is het veld "Barcode intypen". */
export const cameraAvailable = false;

export function BarcodeCamera({ onScanned }: BarcodeCameraProps) {
  return (
    <View style={styles.box}>
      <BarcodeInput onScanned={onScanned} />
    </View>
  );
}

const styles = StyleSheet.create({
  box: { padding: space.lg, borderRadius: 12, backgroundColor: colors.panel },
});
