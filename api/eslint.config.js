import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import prettier from 'eslint-config-prettier';
import globals from 'globals';

export default tseslint.config(
  { ignores: ['dist/**', 'node_modules/**'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  prettier,
  {
    languageOptions: { globals: globals.node },
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
      // The two apps share no code; their only contract is HTTP + openapi.json.
      'no-restricted-imports': ['error', { patterns: ['**/web/**', '../../web/*'] }],
    },
  },
  {
    // SQL stays in core/db and repositories (B11).
    files: ['src/**/*.ts'],
    ignores: ['src/core/db/**', 'src/**/*.repository.ts', 'src/config/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [{ name: 'pg', message: 'Only core/db and repositories may import pg.' }],
          patterns: ['**/web/**'],
        },
      ],
    },
  },
  {
    files: ['src/**/*.controller.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [{ name: 'pg', message: 'Only core/db and repositories may import pg.' }],
          patterns: [
            {
              group: ['**/*.repository', '**/*.repository.js'],
              message: 'Controllers call services, never repositories.',
            },
            '**/web/**',
          ],
        },
      ],
    },
  },
);
