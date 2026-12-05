/** @type {import('jest').Config} */
module.exports = {
  preset: 'jest-expo',
  resolver: '<rootDir>/jest.resolver.js',
  setupFiles: ['<rootDir>/jest.setup.js'],
  // De eerste test van een zware suite vertaalt alle schermen nog. Met een lege
  // cache, zoals in de cloud-build, duurt dat langer dan de standaard 5 seconden.
  testTimeout: 60000,
  // Gedeelde testhulpen staan naast de tests maar zijn zelf geen test.
  testPathIgnorePatterns: ['/node_modules/', '/__tests__/helpers\\.ts$'],
};
