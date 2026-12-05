import { Platform } from 'react-native';

/*
 * Namen die per platform verschillen. Op Android leest de app via Health Connect. Daar zetten Samsung Health, Google
 * Fit, Fitbit of een weegschaal-app hun gegevens in, dus in teksten heet het Health Connect.
 */
const android = Platform.OS === 'android';

/** "Apple Health" of "Health Connect". */
export const HEALTH = android ? 'Health Connect' : 'Apple Health';
/** "iPhone" of "telefoon". */
export const PHONE = android ? 'telefoon' : 'iPhone';
/** "Face ID" of "je vingerafdruk". */
export const UNLOCK = android ? 'je vingerafdruk' : 'Face ID';
