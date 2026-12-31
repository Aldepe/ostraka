import eslint from '@eslint/js';
import angular from 'angular-eslint';
import { defineConfig, globalIgnores } from 'eslint/config';
import tseslint from 'typescript-eslint';

/** Which imports are not allowed, and why. */
const forbid = (regex, message) => ({
  'no-restricted-imports': ['error', { patterns: [{ regex, message }] }],
});

export default defineConfig([
  // The entry of the function is written for Deno, which has its own names for the packages.
  globalIgnores([
    'dist/',
    '.angular/',
    'playwright-report/',
    'test-results/',
    'supabase/functions/game/',
  ]),
  {
    files: ['**/*.ts'],
    extends: [
      eslint.configs.recommended,
      tseslint.configs.recommendedTypeChecked,
      tseslint.configs.stylisticTypeChecked,
    ],
    languageOptions: { parserOptions: { projectService: true } },
  },
  {
    files: ['src/**/*.ts'],
    extends: [angular.configs.tsRecommended],
    processor: angular.processInlineTemplates,
    rules: {
      '@angular-eslint/component-selector': [
        'error',
        { type: 'element', prefix: 'app', style: 'kebab-case' },
      ],
      'no-restricted-syntax': [
        'error',
        {
          selector:
            'ClassDeclaration:has(> Decorator[expression.callee.name="Component"]) CallExpression[callee.name="inject"][arguments.0.name="Api"]',
          message:
            'A component does not talk to the server. A service does, and the component shows it.',
        },
      ],
    },
  },
  {
    files: ['src/app/features/*/*.ts'],
    rules: forbid(
      '^\\.\\./(?!\\.\\./)',
      'A feature does not use another one. What they share goes in core or shared.',
    ),
  },
  {
    files: ['src/app/core/**/*.ts', 'src/app/shared/**/*.ts', 'src/app/draw/**/*.ts'],
    rules: forbid('/features/', 'Core, shared and the drawings do not know the features.'),
  },
  {
    // The rules of the game have to work in the phone and in the server, so they only know themselves.
    files: ['supabase/functions/_shared/**/*.ts'],
    rules: forbid('^(?!\\.)', 'The rules of the game do not depend on anything from outside.'),
  },
  {
    // What stands for a database in a test answers at once, but it has to look like the real one.
    files: ['**/*.spec.ts'],
    rules: { '@typescript-eslint/require-await': 'off' },
  },
  {
    // The controls of the demo are for the server that lives in the page.
    files: ['src/app/features/demo/*.ts'],
    rules: { 'no-restricted-syntax': 'off' },
  },
  {
    files: ['**/*.html'],
    extends: [angular.configs.templateRecommended, angular.configs.templateAccessibility],
  },
]);
