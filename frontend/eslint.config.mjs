import { FlatCompat } from '@eslint/eslintrc';

const unusedImportsPlugin = (await import('eslint-plugin-unused-imports'))
  .default;
const simpleImportSortPlugin = (
  await import('eslint-plugin-simple-import-sort')
).default;
const jsxA11yPlugin = (await import('eslint-plugin-jsx-a11y')).default;
const securityPluginModule = await import('eslint-plugin-security');
const securityPlugin = securityPluginModule.default ?? securityPluginModule;

const sonarjsPlugin = (await import('eslint-plugin-sonarjs')).default;
const eslintPluginUnicorn = (await import('eslint-plugin-unicorn')).default;

const compat = new FlatCompat({
  baseDirectory: import.meta.dirname,
});

const eslintConfig = [
  {
    ignores: [
      '**/node_modules/**',
      '**/.next/**',
      '**/dist/**',
      '**/build/**',
      '**/coverage/**',
      // cms-blocks codegen 산출물 (gitignore 대상, 수동 수정 금지)
      'packages/cms-blocks/src/generated/**',
      '**/test-results/**',
      '**/playwright-report/**',
    ],
  },
  ...compat.extends('next/core-web-vitals', 'prettier'),
  securityPlugin.configs.recommended,
  {
    settings: {
      next: {
        rootDir: ['apps/cms-author', 'apps/cms-publish'],
      },
    },
    plugins: {
      'unused-imports': unusedImportsPlugin,
      'simple-import-sort': simpleImportSortPlugin,
      'jsx-a11y': jsxA11yPlugin,
      security: securityPlugin,
      /** SonarJS 규칙 중 팀이 선택한 항목만 ESLint에 탑재(전체 `recommended`는 기존 코드 대량 위반 유발). */
      sonarjs: sonarjsPlugin,
      unicorn: eslintPluginUnicorn,
    },
    rules: {
      'unused-imports/no-unused-imports': 'error',
      'unused-imports/no-unused-vars': [
        'warn',
        {
          vars: 'all',
          varsIgnorePattern: '^_',
          args: 'after-used',
          argsIgnorePattern: '^_',
        },
      ],
      'simple-import-sort/imports': [
        'error',
        {
          groups: [
            ['^react$', '^react', '^next', '^[a-z]'],
            ['^@/'],
            [
              String.raw`^\.\.(?!/?$)`,
              String.raw`^\.\./?$`,
              String.raw`^\./(?=.*/)(?!/?$)`,
              String.raw`^\.(?!/?$)`,
              String.raw`^\./?$`,
            ],
          ],
        },
      ],
      'simple-import-sort/exports': 'error',
      'jsx-a11y/anchor-is-valid': 'off',
      '@next/next/no-html-link-for-pages': 'off',
      /** Sonar S3358 — eslint-plugin-sonarjs `no-nested-conditional` */
      'sonarjs/no-nested-conditional': 'error',
      /** Sonar S7735에 상응(동일 키는 SonarLint 전용). Unicorn으로 ESLint/CI에서 검출. */
      'unicorn/no-negated-condition': 'error',
    },
  },
];

export default eslintConfig;
