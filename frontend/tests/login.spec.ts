import { expect, test } from '@playwright/test';

/**
 * cms-author 로그인 화면 스모크 E2E.
 * 백엔드(Author API) 없이 검증 가능한 범위만 다룬다:
 * 화면 렌더, 클라이언트 폼 검증, 미인증 보호 경로 리다이렉트.
 */
test.describe('cms-author 로그인 화면', () => {
  test('로그인 폼이 렌더링된다', async ({ page }) => {
    await page.goto('/login');

    await expect(page.getByText('로그인', { exact: true }).first()).toBeVisible();
    await expect(page.getByPlaceholder('아이디를 입력하세요')).toBeVisible();
    await expect(page.getByPlaceholder('비밀번호를 입력하세요')).toBeVisible();
    await expect(page.getByRole('button', { name: '로그인', exact: true })).toBeVisible();
    await expect(page.getByRole('link', { name: /계정 신청/ })).toBeVisible();
  });

  test('빈 폼 제출 시 검증 메시지를 표시하고 로그인 화면에 머문다', async ({ page }) => {
    await page.goto('/login');

    await page.getByRole('button', { name: '로그인', exact: true }).click();

    await expect(page.getByText('아이디를 입력하세요').last()).toBeVisible();
    await expect(page.getByText('비밀번호를 입력하세요')).toBeVisible();
    await expect(page).toHaveURL(/\/login/);
  });

  test('미인증 상태로 /admin에 접근하면 로그인 화면으로 이동한다', async ({ page }) => {
    await page.goto('/admin');

    await expect(page).toHaveURL(/\/login/);
    await expect(page.getByPlaceholder('아이디를 입력하세요')).toBeVisible();
  });
});
