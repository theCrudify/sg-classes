import next from 'eslint-config-next/core-web-vitals';
import nextTs from 'eslint-config-next/typescript';

const config = [
  ...next,
  ...nextTs,
  {
    ignores: [
      '.next/**',
      'node_modules/**',
      'src/lib/api/schema.d.ts',
      'playwright-report/**',
      'test-results/**',
      'next-env.d.ts',
    ],
  },
  {
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
      // The two apps share no code; their only contract is HTTP + api/openapi.json.
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            { group: ['**/api/src/**', '../api/*', '../../api/*'], message: 'web/ never imports from api/.' },
          ],
        },
      ],
    },
  },
  {
    files: ['src/**/*.{ts,tsx}'],
    rules: {
      // Colours come from theme tokens; raw hex lives only in globals.css.
      'no-restricted-syntax': [
        'error',
        {
          selector: 'Literal[value=/#[0-9a-fA-F]{3,8}\\b/]',
          message: 'Use a theme token instead of a raw hex colour.',
        },
        {
          selector: 'TemplateElement[value.raw=/#[0-9a-fA-F]{3,8}\\b/]',
          message: 'Use a theme token instead of a raw hex colour.',
        },
      ],
    },
  },
];

export default config;
