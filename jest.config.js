module.exports = {
  preset: 'react-native',
  // Shared test helpers live next to the tests but are not test files.
  testPathIgnorePatterns: ['/node_modules/', '/__tests__/.*/helpers/'],
};
