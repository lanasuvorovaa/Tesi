module.exports = {
  preset: '@react-native/jest-preset',
  // Nei test le icone usano la versione CommonJS (Metro usa quella ES), react-native-svg va trasformato.
  moduleNameMapper: {'^lucide-react-native$': '<rootDir>/node_modules/lucide-react-native/dist/cjs/lucide-react-native.js'},
  transformIgnorePatterns: ['node_modules/(?!((jest-)?react-native|@react-native(-community)?|react-native-svg)/)'],
};
