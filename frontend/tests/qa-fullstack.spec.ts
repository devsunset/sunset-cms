import { expect, type Page, test } from '@playwright/test';

/**
 * 실제 백엔드 연동 화면 검증 (CI integration 잡 전용).
 *
 * 전제: qa-e2e.sh core가 bootstrap 관리자 비밀번호를 변경하고
 * qa-viewer/qa-author 계정을 시드한 상태이며, cms-author 프론트가
 * 실제 Author API(8081)를 바라보고 실행 중이다.
 * QA_FULLSTACK=1이 아니면 전부 건너뛴다(목 기반 스펙과 분리).
 */
const FULLSTACK = process.env.QA_FULLSTACK === '1';
// qa-e2e.sh core가 설정하는 CI 전용 더미 비밀번호(실제 비밀값 아님).
const QA_PW = process.env.QA_FULLSTACK_PASSWORD ?? 'CiE2e!Passw0rd';

test.skip(!FULLSTACK, 'QA_FULLSTACK=1에서만 실행');

async function login(page: Page, userId: string): Promise<void> {
  await page.goto('/login');
  await page.getByPlaceholder('아이디를 입력하세요').fill(userId);
  await page.getByPlaceholder('비밀번호를 입력하세요').fill(QA_PW);
  await page.getByRole('button', { name: '로그인', exact: true }).click();
  // qa-e2e API 로그인 세션이 남아 있으면 중복 로그인 확인이 뜰 수 있다.
  const confirm = page.getByRole('button', { name: '확인', exact: true });
  await confirm.click({ timeout: 5_000 }).catch(() => undefined);
  await page.waitForURL(/\/admin(\/|$|\?)/, { timeout: 30_000 });
  await expect(page.locator('#admin-sidebar-nav a').first()).toBeAttached();
}

async function sidebarHrefs(page: Page): Promise<string[]> {
  // 새 셸은 아이콘 레일에서 그룹을 선택해야 그 그룹 항목이 패널에 보인다.
  const railButtons = page.locator('nav[aria-label="관리자 메뉴 그룹"] button');
  const groupCount = await railButtons.count();
  const hrefs: string[] = [];
  for (let i = 0; i < groupCount; i += 1) {
    await railButtons.nth(i).click();
    hrefs.push(
      ...(await page
        .locator('#admin-sidebar-nav a[href]')
        .evaluateAll((els) => els.map((el) => el.getAttribute('href') ?? ''))),
    );
  }
  return [...new Set(hrefs)];
}

test.describe('실백엔드 권한·세션 화면', () => {
  test('VIEWER 메뉴에 시스템 관리가 없고 직접 URL 접근이 거부된다', async ({ page }) => {
    await login(page, 'qa-viewer');
    expect(await sidebarHrefs(page)).not.toContain('/admin/system/users');
    await page.goto('/admin/system/users');
    await expect(page.getByText(/이 페이지에 접근할 권한이 없습니다/)).toBeVisible();
    await expect(page.getByRole('link', { name: /계정 추가/ })).toHaveCount(0);
  });

  test('AUTHOR 콘텐츠 화면에 콘텐츠 제작 버튼이 있다', async ({ page }) => {
    await login(page, 'qa-author');
    await page.goto('/admin/content/contents');
    // 실백엔드는 목록이 비어 있지 않아 빈 상태의 '새 콘텐츠' 버튼이 없다.
    // 노드 행의 '콘텐츠 제작'이 실제 생성 진입점이다.
    await expect(page.getByRole('button', { name: '콘텐츠 제작', exact: true }).first()).toBeVisible();
  });

  test('관리자 메뉴에 사용자 관리가 보이고 목록이 조회된다', async ({ page }) => {
    await login(page, 'admin');
    expect(await sidebarHrefs(page)).toContain('/admin/system/users');
    await page.goto('/admin/system/users');
    await expect(page.getByText('qa-viewer')).toBeVisible();
  });

  test('로그아웃 후 보호 화면 접근 시 로그인으로 이동한다', async ({ page }) => {
    await login(page, 'qa-viewer');
    await page.getByRole('button', { name: /계정 메뉴/ }).click();
    await page.getByRole('menuitem', { name: '로그아웃', exact: true }).click();
    await expect(page).toHaveURL(/\/login/);
    await page.goto('/admin/content/contents');
    await expect(page).toHaveURL(/\/login/);
  });

  test('스크립트 주입 아이디 로그인은 실행 없이 실패 안내만 뜬다', async ({ page }) => {
    await page.goto('/login');
    await page.getByPlaceholder('아이디를 입력하세요').fill('<img src=x onerror="window.__qaXss=1">');
    await page.getByPlaceholder('비밀번호를 입력하세요').fill(QA_PW);
    await page.getByRole('button', { name: '로그인', exact: true }).click();
    await expect(page.getByText(/로그인 실패/)).toBeVisible();
    const flag = await page.evaluate(
      () => (window as unknown as { __qaXss?: unknown }).__qaXss,
    );
    expect(flag).toBeUndefined();
  });
});
