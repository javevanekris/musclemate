// Zonder native kant meldt SafeAreaProvider nooit insets en blijft het scherm leeg.
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);
