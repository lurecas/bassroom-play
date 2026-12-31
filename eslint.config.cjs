const js = require('@eslint/js');
const globals = require('globals');

module.exports = [
  { ignores: ['assets/**', 'test-results/**', 'playwright-report/**', 'coverage/**'] },
  js.configs.recommended,
  {
    files: ['**/*.cjs'],
    languageOptions: { sourceType: 'commonjs', globals: globals.node },
  },
  {
    files: ['tests/browser/**/*.cjs'],
    languageOptions: { globals: globals.browser },
    rules: { 'no-empty-pattern': ['error', { allowObjectPatternsAsParameters: true }] },
  },
  {
    files: ['music.js', 'profile.js', 'practice.js'],
    languageOptions: { sourceType: 'script', globals: { module: 'readonly', require: 'readonly' } },
  },
  {
    files: ['practice.js', 'profile.js', 'app.js', 'audio.js'],
    languageOptions: { globals: { Music: 'readonly' } },
  },
  { files: ['audio.js', 'app.js'], languageOptions: { sourceType: 'script', globals: globals.browser } },
  { files: ['audio.js'], languageOptions: { globals: { KIT: 'readonly' } } },
  {
    files: ['app.js'],
    languageOptions: {
      sourceType: 'script',
      globals: { Profile: 'readonly', Practice: 'readonly', Studio: 'readonly', ICONS: 'readonly' },
    },
  },
];
