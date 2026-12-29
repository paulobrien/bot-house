import js from '@eslint/js'
import globals from 'globals'

export default [
  { ignores: ['dist/', 'test-results/', 'playwright-report/'] },
  js.configs.recommended,
  { rules: { 'no-unused-vars': ['error', { ignoreRestSiblings: true }] } },
  {
    files: ['src/**/*.js'],
    languageOptions: { globals: { ...globals.browser, ...globals.worker } },
  },
  {
    files: [
      'src/check.js',
      'src/check-rooms.js',
      'src/print.js',
      'scripts/**/*.js',
      'tests/**/*.js',
      '*.config.js',
    ],
    languageOptions: { globals: globals.node },
  },
  { files: ['tests/e2e/**/*.js'], languageOptions: { globals: globals.browser } },
]
