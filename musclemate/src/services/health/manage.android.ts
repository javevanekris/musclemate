// Android: het scherm van Health Connect waar je per gegevenssoort toegang aan- of uitzet.
import { openHealthConnectSettings } from 'react-native-health-connect';

/** Opent het systeemscherm voor de rechten van de gezondheidskoppeling, of null als dat hier niet bestaat. */
export const openHealthPermissions: (() => void) | null = () => {
  try {
    openHealthConnectSettings();
  } catch {
    // Health Connect ontbreekt; de koppelstap legt uit wat te doen.
  }
};
