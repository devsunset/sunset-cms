import nextCoreWebVitals from 'eslint-config-next/core-web-vitals';
import prettierConfig from 'eslint-config-prettier/flat';

const unusedImportsPlugin = (await import('eslint-plugin-unused-imports'))
  .default;
const simpleImportSortPlugin = (
  await import('eslint-plugin-simple-import-sort')
).default;
const securityPluginModule = await import('eslint-plugin-security');
const securityPlugin = securityPluginModule.default ?? securityPluginModule;

const sonarjsPlugin = (await import('eslint-plugin-sonarjs')).default;
const eslintPluginUnicorn = (await import('eslint-plugin-unicorn')).default;

const eslintConfig = [
  {
    ignores: [
      '**/node_modules/**',
      '**/.next/**',
      '**/.next-dev/**',
      '**/dist/**',
      '**/build/**',
      '**/coverage/**',
      // cms-blocks codegen 산출물 (gitignore 대상, 수동 수정 금지)
      'packages/cms-blocks/src/generated/**',
      '**/test-results/**',
      '**/playwright-report/**',
    ],
  },
  // ESLint 10 / Next 16: FlatCompat(@eslint/eslintrc) 없이 네이티브 flat 설정을 쓴다.
  ...nextCoreWebVitals,
  prettierConfig,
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
      // jsx-a11y 플러그인은 eslint-config-next가 이미 등록하므로 재등록하지 않는다.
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
      /** Sonar S7735에 상응(동일 키는 SonarLint 전용). Unicorn으로 ESLint/CI에서 검출.
       *  Unicorn 81부터 복합 조건(`a && !b ? …`)까지 검출 범위가 넓어져
       *  기존 지점은 autofix로 긍정 조건 형태로 뒤집어 정리했다. */
      'unicorn/no-negated-condition': 'error',
      /**
       * Next 16 core-web-vitals에 새로 포함된 React Compiler 규칙.
       * 기존 코드의 effect 내 setState·ref 패턴 140여 곳이 한꺼번에 걸리며,
       * 이를 고치는 것은 동작 변경을 동반하는 별도 리팩터링이다.
       * 프론트 버전 갱신과 섞지 않기 위해 끄고, rules-of-hooks/exhaustive-deps는 유지한다.
       */
      'react-hooks/set-state-in-effect': 'off',
      'react-hooks/refs': 'off',
      'react-hooks/preserve-manual-memoization': 'off',
      'react-hooks/static-components': 'off',
      'react-hooks/immutability': 'off',
      'react-hooks/incompatible-library': 'off',
    },
  },
];

export default eslintConfig;
