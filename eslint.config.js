const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');
const prettier = require('eslint-config-prettier');
const globals = require('globals');

module.exports = defineConfig([
  { ignores: ['dist/*', 'web-build/*', 'android/*', 'ios/*', '.expo/*', 'modules/*/android/*'] },
  expoConfig,
  // Layout is Prettier's job
  prettier,
  {
    files: ['**/*.ts', '**/*.tsx'],
    rules: {
      // Rules for the React Compiler, which this app does not use. They reject React Native's
      // usual `useRef(new Animated.Value(0)).current` and "latest value" refs.
      'react-hooks/refs': 'off',
      'react-hooks/set-state-in-effect': 'off',
      'react-hooks/immutability': 'off',
      'react-hooks/purity': 'off',
      // For HTML pages. React Native shows quotes as they are.
      'react/no-unescaped-entities': 'off',
      // Native libraries are loaded with require() inside try, so Expo Go can run without them
      '@typescript-eslint/no-require-imports': 'off',
      // New warnings would get lost, so both must be fixed or explained
      'react-hooks/exhaustive-deps': 'error',
      '@typescript-eslint/no-unused-vars': 'error',
    },
  },
  { files: ['tests/**/*.js', 'scripts/**/*.js', '*.config.js'], languageOptions: { globals: globals.node } },
]);
