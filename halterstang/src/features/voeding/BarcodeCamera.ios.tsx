import { CameraView, useCameraPermissions } from 'expo-camera';
import { StyleSheet, View } from 'react-native';

import { colors, space } from '@/theme/tokens';
import { Button, Txt } from '@/ui';

import { BarcodeInput } from './BarcodeInput';
import type { BarcodeCameraProps } from './BarcodeCamera';

export const cameraAvailable = true;

/** Camera met een kader voor de barcode. Zonder toegang tot de camera valt het terug op "Barcode intypen". */
export function BarcodeCamera({ onScanned, torch, active }: BarcodeCameraProps) {
  const [permission, request] = useCameraPermissions();

  if (!permission) return <View style={styles.box} />;

  if (!permission.granted) {
    return (
      <View style={[styles.box, styles.fallback]}>
        <Txt muted size={15}>
          {permission.canAskAgain
            ? 'Met toegang tot de camera scan je barcodes. Je kunt de barcode ook intypen.'
            : 'Geen toegang tot de camera. Zet die aan bij Instellingen, of typ de barcode in.'}
        </Txt>
        {permission.canAskAgain ? <Button title="Camera toestaan" variant="secondary" onPress={() => request()} /> : null}
        <BarcodeInput onScanned={onScanned} />
      </View>
    );
  }

  return (
    <View style={styles.box} accessible accessibilityRole="image" accessibilityLabel="Camerabeeld met een kader waar de barcode in past">
      <CameraView
        style={StyleSheet.absoluteFill}
        facing="back"
        enableTorch={torch}
        barcodeScannerSettings={{ barcodeTypes: ['ean13', 'ean8', 'upc_a', 'upc_e'] }}
        onBarcodeScanned={active ? (result) => onScanned(result.data) : undefined}
      />
      <View style={styles.frame}>
        <View style={styles.line} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { height: 280, borderRadius: 12, overflow: 'hidden', backgroundColor: colors.panel, alignItems: 'center', justifyContent: 'center' },
  fallback: { height: undefined, padding: space.lg, alignItems: 'stretch', justifyContent: 'flex-start', rowGap: space.md },
  frame: { width: 260, height: 130, borderWidth: 2, borderColor: colors.text, borderRadius: 12, justifyContent: 'center' },
  line: { height: 2, backgroundColor: colors.yellow },
});
