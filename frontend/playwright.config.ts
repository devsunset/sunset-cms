import { defineConfig, devices } from '@playwright/test';

/**
 * E2E 정본 설정 (frontend 루트). 스펙은 `tests/` 아래에 둔다.
 *
 * 실행 전 브라우저 설치가 필요하다: `npm run test:e2e:install`
 * (CI에서는 `npx playwright install --with-deps chromium`).
 * webServer가 cms-author dev 서버를 자동 기동하므로 별도 서버 실행은 필요 없다.
 * Author API는 기본적으로 화면 QA용 목(tests/helpers/mock-author-api.ts,
 * 실제 백엔드 계약 흉내 + 장애 주입)을 사용한다. 실제 백엔드로 실행하려면
 * AUTHOR_API_URL과 QA_FULLSTACK=1을 지정한다(목 미기동).
 */
const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? 'http://127.0.0.1:3001';

export default defineConfig({
  testDir: './tests',
  globalSetup: './tests/global-setup.ts',
  // 배치 B 실제 스택 스윕은 전용 설정(playwright.verify-b.config.ts)으로만 실행한다.
  testIgnore: '**/verify-b/**',
  timeout: 60_000,
  expect: { timeout: 10_000 },
  // 장애 주입 모드가 목 서버 전역 상태라 병렬 실행 시 케이스가 서로 간섭한다.
  workers: 1,
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    baseURL,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
  },
  webServer: process.env.PW_SKIP_WEBSERVER
    ? undefined
    : {
        command: 'npm run dev:author',
        url: `${baseURL}/login`,
        reuseExistingServer: !process.env.CI,
        timeout: 180_000,
        env: {
          // E2E 전용 더미 값. 실제 비밀값이 아니다.
          AUTH_SECRET: process.env.AUTH_SECRET ?? 'e2e-dummy-auth-secret-not-for-production',
          AUTH_URL: baseURL,
          // 기본은 화면 QA용 목 Author API(global-setup 기동). 실제 백엔드 주소가 아니다.
          AUTHOR_API_URL: process.env.AUTHOR_API_URL ?? 'http://127.0.0.1:18081',
        },
      },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
});
