import { Platform } from 'react-native';

/*
 * Namen die per platform verschillen. Op Android leest de app via Health Connect, waar Samsung Health (en een Galaxy
 * Watch) de gegevens in zet; in teksten heet dat Samsung Health, want dat kent de gebruiker.
 */
const android = Platform.OS === 'android';

/** "Apple Health" of "Samsung Health". */
export const HEALTH = android ? 'Samsung Health' : 'Apple Health';
/** "iPhone" of "telefoon". */
export const PHONE = android ? 'telefoon' : 'iPhone';
/** "Face ID" of "je vingerafdruk". */
export const UNLOCK = android ? 'je vingerafdruk' : 'Face ID';
