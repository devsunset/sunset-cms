import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

const rootDir = path.dirname(fileURLToPath(import.meta.url));

/**
 * 단위 테스트는 소스 옆에 `*.test.ts(x)` 로 둔다 (apps/packages 공통).
 * `@sunset/*` 워크스페이스 패키지는 package.json main이 TS 소스를 가리키므로
 * 별도 빌드 없이 그대로 import 된다. cms-blocks의 generated 매니페스트는
 * 루트 `pretest` 스크립트(codegen)가 생성한다.
 */
export default defineConfig({
  esbuild: {
    jsx: 'automatic',
  },
  resolve: {
    alias: {
      '@': path.join(rootDir, 'apps/cms-author/src'),
    },
  },
  test: {
    environment: 'jsdom',
    include: ['apps/**/src/**/*.test.{ts,tsx}', 'packages/**/src/**/*.test.{ts,tsx}'],
    setupFiles: ['./vitest.setup.ts'],
  },
});
