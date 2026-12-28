import { defineConfig, devices } from '@playwright/test';

/**
 * 배치 B 전 화면 동작 검증 전용 설정.
 * 실제 스택(author/publish API + DB/Redis/ES + 프론트)이 이미 떠 있는
 * 환경(CI verify-b 워크플로)에서만 실행한다. webServer를 띄우지 않는다.
 */
export default defineConfig({
  testDir: './tests/verify-b',
  globalSetup: './tests/verify-b/global-setup.ts',
  timeout: 15 * 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [['list'], ['json', { outputFile: 'test-results/verify-b/playwright.json' }]],
  use: {
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'verify-b',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
});
