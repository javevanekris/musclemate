// Alleen voor eigen bestanden (niet node_modules). Jest draait als iOS en zou dus bestanden op `.ios.ts(x)` kiezen. Die importeren native modules (camera,
// Bluetooth, HealthKit) die in tests niet bestaan: kies daar het gewone bestand ernaast (de terugval).
const fs = require('fs');
const base = require('@react-native/jest-preset/jest/resolver.js');

module.exports = (request, options) => {
  const resolved = base(request, options);
  const match = /^(.*)\.ios(\.[jt]sx?)$/.exec(resolved);
  if (match && !resolved.includes('node_modules')) {
    const sibling = match[1] + match[2];
    if (fs.existsSync(sibling)) return sibling;
  }
  return resolved;
};
