import js from '@eslint/js'
import ts from 'typescript-eslint'
import angular from 'angular-eslint'
export default ts.config(
  {
    ignores: [
      'dist/**',
      'node_modules/**',
      '.angular/**',
      'private/**',
      'backend/vendor/**',
      'test-results/**',
    ],
  },
  {
    files: ['frontend/**/*.ts', 'tests/**/*.ts'],
    extends: [js.configs.recommended, ...ts.configs.recommended],
    rules: { '@typescript-eslint/consistent-type-imports': 'error' },
  },
  { files: ['frontend/**/*.ts'], extends: [...angular.configs.tsRecommended] },
  {
    files: ['frontend/src/app/domain/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        { patterns: ['@angular/*', '**/application/*', '**/infrastructure/*', '**/features/*'] },
      ],
    },
  },
  { files: ['frontend/**/*.component.html'], extends: [...angular.configs.templateRecommended] },
  {
    files: ['*.mjs', 'tests/**/*.mjs'],
    rules: { 'no-unused-vars': 'error', 'no-unreachable': 'error', 'no-dupe-keys': 'error' },
  },
)
