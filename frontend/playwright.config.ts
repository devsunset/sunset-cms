import { defineConfig, devices } from '@playwright/test';

/**
 * E2E 정본 설정 (frontend 루트). 스펙은 `tests/` 아래에 둔다.
 *
 * 실행 전 브라우저 설치가 필요하다: `npm run test:e2e:install`
 * (CI에서는 `npx playwright install --with-deps chromium`).
 * webServer가 cms-author dev 서버를 자동 기동하므로 별도 서버 실행은 필요 없다.
 * 백엔드(Author API) 없이 도는 스모크 스펙만 포함한다. 로그인 성공 등
 * 백엔드 연동 스펙은 실제 백엔드/시드 계정이 준비된 뒤 추가한다.
 */
const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? 'http://127.0.0.1:3001';

export default defineConfig({
  testDir: './tests',
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: true,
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
          // 백엔드 없이 도는 스모크 전용. 실제 Author API 주소가 아니다.
          AUTHOR_API_URL: process.env.AUTHOR_API_URL ?? 'http://127.0.0.1:9',
        },
      },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
});
