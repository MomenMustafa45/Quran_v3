module.exports = {
  preset: '@react-native/jest-preset',
  // Shared test helpers live next to the tests but are not test files.
  testPathIgnorePatterns: ['/node_modules/', '/__tests__/.*/helpers/'],
};
