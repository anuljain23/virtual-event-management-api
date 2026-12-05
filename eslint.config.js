// Shared lint rules for the Node.js application and its Jest test suites.

import js from '@eslint/js';
import globals from 'globals';
export default [
  { ignores: ['coverage/**', 'node_modules/**'] },
  js.configs.recommended,
  { languageOptions: { ecmaVersion: 'latest', sourceType: 'module', globals: globals.node },
    rules: { 'no-unused-vars': [
      'error',
      {
        argsIgnorePattern: '^_',
        varsIgnorePattern: '^_',
        caughtErrorsIgnorePattern: '^_',
        ignoreRestSiblings: true
      }
    ] } },
  { files: ['tests/**/*.test.js'], languageOptions: { globals: globals.jest } }
];
