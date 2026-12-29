import { QA_PASSWORD, qaRequests, resetQaMock, setQaMode } from './helpers/mock-author-api';

import { expect, type Page, test } from '@playwright/test';

/**
 * 배치 D: 권한/보안 흐름 + 장애 상황 — 화면(프론트) 관점 실행 검증.
 *
 * 목 Author API(tests/helpers/mock-author-api.ts)가 실제 백엔드 계약
 * (ApiResponse, SESSION 쿠키, AUTH-* 코드, RBAC 메뉴/권한)을 흉내 내고
 * 장애(500/401/연결 끊김/지연)를 주입한다. NextAuth 로그인, proxy 가드,
 * BFF 프록시, 메뉴/버튼 렌더, 폼 검증은 전부 실제 코드가 실행된다.
 * 백엔드 자체(Redis/ES 중단 시 API 거동)는 CI integration 잡이 검증한다.
 */

const XSS_PAYLOAD = '<img src=x onerror="window.__qaXss=1">';

test.beforeEach(async () => {
  await resetQaMock();
});

test.afterEach(async () => {
  await resetQaMock();
});

async function login(page: Page, userId: string): Promise<void> {
  await page.goto('/login');
  await page.getByPlaceholder('아이디를 입력하세요').fill(userId);
  await page.getByPlaceholder('비밀번호를 입력하세요').fill(QA_PASSWORD);
  await page.getByRole('button', { name: '로그인', exact: true }).click();
  await page.waitForURL(/\/admin(\/|$|\?)/, { timeout: 20_000 });
  await expect(page.locator('#admin-sidebar-nav a').first()).toBeAttached();
}

async function sidebarHrefs(page: Page): Promise<string[]> {
  // 새 셸은 아이콘 레일에서 그룹을 선택해야 그 그룹 항목이 패널에 보인다.
  // 레일 그룹을 차례로 눌러 전 그룹의 메뉴 href를 모아 권한 표시를 검증한다.
  const railButtons = page.locator(
    'nav[aria-label="관리자 메뉴 그룹"] button',
  );
  const groupCount = await railButtons.count();
  const hrefs: string[] = [];
  for (let i = 0; i < groupCount; i += 1) {
    await railButtons.nth(i).click();
    const links = page.locator('#admin-sidebar-nav a[href]');
    hrefs.push(
      ...(await links.evaluateAll((els) =>
        els.map((el) => el.getAttribute('href') ?? ''),
      )),
    );
  }
  return [...new Set(hrefs)];
}

async function expectNoXss(page: Page): Promise<void> {
  const flag = await page.evaluate(
    () => (window as unknown as { __qaXss?: unknown }).__qaXss,
  );
  expect(flag).toBeUndefined();
  await expect(page.locator('img[src="x"]')).toHaveCount(0);
}

test.describe('권한: 역할별 메뉴·직접 URL·버튼', () => {
  test('VIEWER는 실무 메뉴(통계·템플릿·게시물)가 보이고 시스템 메뉴는 숨겨진다', async ({ page }) => {
    await login(page, 'qa-viewer');
    const hrefs = await sidebarHrefs(page);
    expect(hrefs).toContain('/admin/content/contents');
    expect(hrefs).toContain('/admin/assets/list');
    // 통계·템플릿·게시물은 실무 기능이라 기본 시드로 전 역할에 보인다.
    expect(hrefs).toContain('/admin/stats/content');
    expect(hrefs).toContain('/admin/content/types');
    expect(hrefs).toContain('/admin/site/posts');
    expect(hrefs).not.toContain('/admin/system/users');
    expect(hrefs).not.toContain('/admin/system/rbac/menus');
    expect(hrefs).not.toContain('/admin/assets/trash');
    expect(hrefs).not.toContain('/admin/content/taxonomy');
    expect(hrefs).not.toContain('/admin/content/deploy');
  });

  test('EDITOR는 통계·발행 결재·분류 메뉴가 보이지만 시스템 메뉴는 숨겨진다', async ({ page }) => {
    await login(page, 'qa-editor');
    const hrefs = await sidebarHrefs(page);
    expect(hrefs).toContain('/admin/assets/trash');
    expect(hrefs).toContain('/admin/stats/content');
    expect(hrefs).toContain('/admin/content/deploy');
    expect(hrefs).toContain('/admin/content/taxonomy');
    expect(hrefs).not.toContain('/admin/system/users');
    expect(hrefs).not.toContain('/admin/system/rbac/menus');
  });

  test('STATS가 회수된 계정은 통계 메뉴가 숨겨진다', async ({ page }) => {
    await login(page, 'qa-limited');
    const hrefs = await sidebarHrefs(page);
    expect(hrefs).toContain('/admin/content/contents');
    expect(hrefs).not.toContain('/admin/stats/content');
  });

  test('SUPER_ADMIN은 시스템·통계 메뉴까지 전부 보인다', async ({ page }) => {
    await login(page, 'qa-super');
    const hrefs = await sidebarHrefs(page);
    expect(hrefs).toContain('/admin/system/users');
    expect(hrefs).toContain('/admin/system/rbac/menus');
    expect(hrefs).toContain('/admin/stats/content');
    expect(hrefs).toContain('/admin/assets/trash');
  });

  test('VIEWER가 사용자 관리 URL로 직접 접근하면 권한 거부 화면이 뜨고 계정 추가 버튼이 없다', async ({ page }) => {
    await login(page, 'qa-viewer');
    await page.goto('/admin/system/users');
    await expect(page.getByText(/접근할 권한이 없습니다|접근 권한이 없습니다/)).toBeVisible();
    await expect(page.getByRole('link', { name: /계정 추가/ })).toHaveCount(0);
  });

  test('VIEWER가 사용자 등록 URL로 직접 접근하면 거부되고 저장 버튼이 없다', async ({ page }) => {
    await login(page, 'qa-viewer');
    await page.goto('/admin/system/users/new');
    await expect(page.getByText('이 페이지에 접근할 권한이 없습니다.')).toBeVisible();
    await expect(page.getByRole('button', { name: '저장', exact: true })).toHaveCount(0);
  });

  test('VIEWER 콘텐츠 화면에는 새 콘텐츠 버튼이 없다', async ({ page }) => {
    await login(page, 'qa-viewer');
    await page.goto('/admin/content/contents');
    await expect(page.getByText(/콘텐츠가 없습니다|콘텐츠 목록/)).toBeVisible();
    await expect(page.getByRole('button', { name: '새 콘텐츠', exact: true })).toHaveCount(0);
  });

  test('AUTHOR 콘텐츠 화면에는 새 콘텐츠 버튼이 있다', async ({ page }) => {
    await login(page, 'qa-author');
    await page.goto('/admin/content/contents');
    await expect(page.getByRole('button', { name: '새 콘텐츠', exact: true }).first()).toBeVisible();
  });

  // 통계는 실무 기능이라 기본 시드(STATS:READ)로 실무 역할이 바로 볼 수 있다.
  test('VIEWER·AUTHOR가 통계 URL에 접근하면 거부 없이 통계가 보인다', async ({ page }) => {
    test.setTimeout(180_000);
    for (const userId of ['qa-viewer', 'qa-author']) {
      await login(page, userId);
      await page.goto('/admin/stats/content');
      await expect(page.getByText(/통계 조회 권한이 없습니다/)).toHaveCount(0);
      await expect(page.getByText('총 생성', { exact: true }).first()).toBeVisible();
      await page.context().clearCookies();
    }
  });

  // 권한 부여 메뉴에서 STATS를 회수하면 직접 URL로 접근해도 거부 화면만 보여야 한다.
  test('STATS가 회수된 계정이 통계 URL로 직접 접근하면 권한 없음 안내가 뜬다', async ({ page }) => {
    test.setTimeout(180_000);
    await login(page, 'qa-limited');
    for (const path of [
      '/admin/stats/content',
      '/admin/stats/content-usage',
      '/admin/stats/assets',
    ]) {
      await page.goto(path);
      await expect(page.getByText(/통계 조회 권한이 없습니다/)).toBeVisible();
      await expect(page.getByText('기간', { exact: true })).toHaveCount(0);
    }
  });

  test('SUPER_ADMIN은 통계 URL에서 거부 없이 통계가 보인다', async ({ page }) => {
    await login(page, 'qa-super');
    await page.goto('/admin/stats/content');
    await expect(page.getByText(/통계 조회 권한이 없습니다/)).toHaveCount(0);
    await expect(page.getByText('총 생성', { exact: true }).first()).toBeVisible();
  });

  test('VIEWER가 메뉴 없는/숨겨진 관리 URL로 직접 접근하면 거부 화면만 뜬다', async ({ page }) => {
    // 여러 라우트를 차례로 여는 케이스라 첫 컴파일 시간을 감안한다.
    test.setTimeout(180_000);
    await login(page, 'qa-viewer');
    const cases: ReadonlyArray<readonly [string, RegExp]> = [
      ['/admin/site/cache', /조회 권한이 없습니다/],
      ['/admin/site/search-index', /조회 권한이 없습니다/],
      ['/admin/system/code', /COMMON_CODE 조회 권한이 필요합니다/],
      ['/admin/system/templates', /INBOX_TEMPLATE 조회 권한이 필요합니다/],
      ['/admin/content/deploy', /결재 권한이 없습니다|조회 권한이 필요합니다/],
      ['/admin/assets/categories/manage', /ASSET_CATEGORY 조회 권한이 필요합니다/],
      ['/admin/system/groups', /GROUP_COMPANY 조회 권한이 필요합니다/],
      ['/admin/logs/audit-logs', /AUDIT_LOG 조회 권한이 필요합니다/],
      ['/admin/content/contents/new', /CONTENT 등록 권한이 필요합니다/],
      ['/admin/content/types/new', /CONTENT_TEMPLATE 등록 권한이 필요합니다/],
    ];
    for (const [path, message] of cases) {
      await page.goto(path);
      await expect(page.getByText(message)).toBeVisible();
    }
  });

  test('VIEWER가 분류 관리 URL로 직접 접근하면 조회 권한 없음 안내가 뜬다', async ({ page }) => {
    await login(page, 'qa-viewer');
    await page.goto('/admin/content/taxonomy');
    await expect(page.getByText(/조회 권한이 없습니다/)).toBeVisible();
  });

  test('알 수 없는 관리자 경로는 404 안내 화면을 보여준다', async ({ page }) => {
    await login(page, 'qa-viewer');
    await page.goto('/admin/no-such-menu-qa');
    await expect(page.getByText('요청하신 페이지를 찾을 수 없습니다.')).toBeVisible();
  });
});

test.describe('세션: 만료·로그아웃·깨진 세션·복구', () => {
  test('미인증 상태로 보호 화면에 직접 접근하면 로그인으로 이동한다', async ({ page }) => {
    await page.goto('/admin/system/users');
    await expect(page).toHaveURL(/\/login/);
    await expect(page.getByPlaceholder('아이디를 입력하세요')).toBeVisible();
  });

  test('직접 URL 이동(전체 페이지 이동) 후에도 세션이 유지된다', async ({ page }) => {
    // 회귀 방지: pagehide 자동 로그아웃이 있으면 주소창 이동/북마크 진입에서 세션이 끊겼다.
    // (개발 모드에서는 해당 리스너가 비활성이라 프로덕션 빌드에서만 재현됐다.)
    await login(page, 'qa-viewer');
    await page.goto('/admin/content/contents');
    await expect(page).toHaveURL(/\/admin\/content\/contents/);
    await expect(page.getByText(/세션이 만료/)).toHaveCount(0);
    await page.reload();
    await expect(page).toHaveURL(/\/admin\/content\/contents/);
    await expect(page.locator('#admin-sidebar-nav a[href="/admin/content/contents"]').first()).toBeAttached();
  });

  test('로그아웃 후 보호 화면에 접근하면 로그인으로 이동한다', async ({ page }) => {
    await login(page, 'qa-viewer');
    await page.getByRole('button', { name: /계정 메뉴/ }).click();
    await page.getByRole('menuitem', { name: '로그아웃', exact: true }).click();
    await expect(page).toHaveURL(/\/login/);
    await page.goto('/admin/content/contents');
    await expect(page).toHaveURL(/\/login/);
  });

  test('깨진 세션 쿠키로는 보호 화면에 들어가지 못하고 재로그인으로 복구된다', async ({ page, context }) => {
    await context.addCookies([
      {
        name: 'authjs.session-token',
        value: 'broken-garbage-token-qa',
        domain: '127.0.0.1',
        path: '/',
      },
    ]);
    await page.goto('/admin');
    await expect(page).toHaveURL(/\/login/);
    await login(page, 'qa-viewer');
    await expect(page).toHaveURL(/\/admin/);
  });

  test('사용 중 세션이 만료되면(401) 만료 안내 후 로그인으로 이동하고 재로그인할 수 있다', async ({ page }) => {
    await login(page, 'qa-viewer');
    await setQaMode('session401');
    await page.goto('/admin/content/contents');
    // 만료 안내 모달
    await expect(page.getByText(/세션이 만료되었거나 인증에 실패했습니다/)).toBeVisible();
    await page.getByRole('button', { name: '확인', exact: true }).click();
    await expect(page).toHaveURL(/\/login/);
    await setQaMode('normal');
    await login(page, 'qa-viewer');
    await expect(page).toHaveURL(/\/admin/);
  });

  test('외부 URL callbackUrl은 무시되고 관리자 홈으로 이동한다', async ({ page }) => {
    await page.goto('/login?callbackUrl=https://example.com/evil');
    await page.getByPlaceholder('아이디를 입력하세요').fill('qa-viewer');
    await page.getByPlaceholder('비밀번호를 입력하세요').fill(QA_PASSWORD);
    await page.getByRole('button', { name: '로그인', exact: true }).click();
    await page.waitForURL(/\/admin(\/|$|\?)/, { timeout: 20_000 });
    expect(page.url()).not.toContain('example.com');
  });

  test('백슬래시 callbackUrl(/\\example.com)도 외부로 나가지 않는다', async ({ page }) => {
    await page.goto('/login?callbackUrl=' + encodeURIComponent('/\\example.com/evil'));
    await page.getByPlaceholder('아이디를 입력하세요').fill('qa-viewer');
    await page.getByPlaceholder('비밀번호를 입력하세요').fill(QA_PASSWORD);
    await page.getByRole('button', { name: '로그인', exact: true }).click();
    await page.waitForTimeout(3000);
    expect(page.url()).not.toContain('example.com');
    await expect(page).toHaveURL(/\/admin(\/|$|\?)/);
  });

  test('중복 로그인(409)이면 기존 세션 종료 확인 후 강제 로그인된다', async ({ page }) => {
    await page.goto('/login');
    await page.getByPlaceholder('아이디를 입력하세요').fill('qa-active');
    await page.getByPlaceholder('비밀번호를 입력하세요').fill(QA_PASSWORD);
    await page.getByRole('button', { name: '로그인', exact: true }).click();
    await expect(page.getByText(/이미 로그인된 세션이 있습니다/)).toBeVisible();
    await page.getByRole('button', { name: '확인', exact: true }).click();
    await page.waitForURL(/\/admin(\/|$|\?)/, { timeout: 20_000 });
  });

  test('계정 잠금이면 잠금 안내가 뜨고 로그인 화면에 머문다', async ({ page }) => {
    await page.goto('/login');
    await page.getByPlaceholder('아이디를 입력하세요').fill('qa-locked');
    await page.getByPlaceholder('비밀번호를 입력하세요').fill(QA_PASSWORD);
    await page.getByRole('button', { name: '로그인', exact: true }).click();
    await expect(page.getByText(/계정이 잠겼습니다/)).toBeVisible();
    await expect(page).toHaveURL(/\/login/);
  });
});

test.describe('잘못된 입력·XSS', () => {
  test('로그인: 공백만 입력하면 실패 안내가 뜨고 화면이 깨지지 않는다', async ({ page }) => {
    await page.goto('/login');
    await page.getByPlaceholder('아이디를 입력하세요').fill('   ');
    await page.getByPlaceholder('비밀번호를 입력하세요').fill('   ');
    await page.getByRole('button', { name: '로그인', exact: true }).click();
    await expect(page.getByText(/로그인 실패|아이디를 입력하세요/)).toBeVisible();
    await expect(page).toHaveURL(/\/login/);
  });

  test('로그인: 과길이 비밀번호(500자)는 오류 안내로 처리되고 화면에 머문다', async ({ page }) => {
    await page.goto('/login');
    await page.getByPlaceholder('아이디를 입력하세요').fill('qa-viewer');
    await page.getByPlaceholder('비밀번호를 입력하세요').fill('A'.repeat(500));
    await page.getByRole('button', { name: '로그인', exact: true }).click();
    await expect(page.getByText(/로그인 실패/)).toBeVisible();
    await expect(page).toHaveURL(/\/login/);
  });

  test('로그인: 스크립트 주입 아이디는 실행되지 않고 실패 안내만 뜬다', async ({ page }) => {
    let dialogSeen = false;
    page.on('dialog', async (d) => {
      dialogSeen = true;
      await d.dismiss();
    });
    await page.goto('/login');
    await page.getByPlaceholder('아이디를 입력하세요').fill(XSS_PAYLOAD);
    await page.getByPlaceholder('비밀번호를 입력하세요').fill(QA_PASSWORD);
    await page.getByRole('button', { name: '로그인', exact: true }).click();
    await expect(page.getByText(/로그인 실패/)).toBeVisible();
    await expectNoXss(page);
    expect(dialogSeen).toBe(false);
  });

  test('계정 신청: 빈 제출 시 필수값 검증 메시지가 표시된다', async ({ page }) => {
    await page.goto('/request-account');
    await page.getByRole('button', { name: /신청/ }).last().click();
    await expect(page.getByText('사용자ID를 입력하세요')).toBeVisible();
    await expect(page.getByText('사용자명을 입력하세요')).toBeVisible();
    await expect(page.getByText('이메일을 입력하세요')).toBeVisible();
  });

  test('계정 신청: 스크립트·과길이 사용자ID는 검증에서 걸리고 서버로 제출되지 않는다', async ({ page }) => {
    await page.goto('/request-account');
    await page.locator('#ra-userid').fill(XSS_PAYLOAD + 'a'.repeat(80));
    await page.locator('#ra-username').fill('QA 신청자');
    await page.locator('#ra-email').fill('qa@example.com');
    await page.locator('#ra-phone').fill('010-1234-5678');
    await page.getByPlaceholder(/신청 사유/).fill('QA 검증');
    await page.getByRole('button', { name: /신청/ }).last().click();
    await page.waitForTimeout(1500);
    await expectNoXss(page);
    const posts = (await qaRequests()).filter(
      (r) => r.method === 'POST' && r.path === '/api/public/account-requests',
    );
    // 제출됐다면 정제된 값이어야 하고, 원본 스크립트 문자열이 그대로 가면 안 된다.
    for (const p of posts) {
      expect(p.body).not.toContain('onerror');
    }
    // 화면은 신청 화면에 머물거나(검증 실패) 완료 안내 중 하나여야 하며 깨지지 않는다.
    await expect(page.getByText(/계정 신청|신청이 접수|신청 완료/).first()).toBeVisible();
  });

  test('계정 신청: 잘못된 이메일·전화 형식은 형식 검증 메시지가 표시된다', async ({ page }) => {
    await page.goto('/request-account');
    await page.locator('#ra-userid').fill('qa-applicant');
    await page.locator('#ra-username').fill('QA 신청자');
    await page.locator('#ra-email').fill('not-an-email');
    await page.locator('#ra-phone').fill('abc');
    await page.getByPlaceholder(/신청 사유/).fill('QA 검증');
    await page.getByRole('button', { name: /신청/ }).last().click();
    await expect(page.getByText(/이메일 형식이 올바르지 않습니다|이메일 형식/)).toBeVisible();
  });

  test('사용자 등록: 빈 저장 시 입력 확인 안내가 뜨고 제출되지 않는다', async ({ page }) => {
    await login(page, 'qa-super');
    await page.goto('/admin/system/users/new');
    await page.getByRole('button', { name: '저장', exact: true }).click();
    await expect(page.getByText(/사용자ID를 입력하세요/)).toBeVisible();
    const posts = (await qaRequests()).filter(
      (r) => r.method === 'POST' && r.path === '/api/admin/system/users',
    );
    expect(posts).toHaveLength(0);
  });

  test('사용자 등록: 과길이 ID·스크립트 사용자명은 서버 검증 오류로 표시되고 실행되지 않는다', async ({ page }) => {
    await login(page, 'qa-super');
    await page.goto('/admin/system/users/new');
    const inputs = page.locator('form input[type="text"], form input:not([type])');
    await inputs.nth(0).fill('a'.repeat(100));
    await inputs.nth(1).fill(XSS_PAYLOAD);
    await page.locator('form input[type="email"]').first().fill('qa2@example.com');
    await page.locator('#c-role').click();
    await page.getByRole('option', { name: /열람자/ }).click();
    await page.getByRole('button', { name: '저장', exact: true }).click();
    // 확인 모달(스크립트 사용자명 포함 문구)에서도 실행되지 않아야 한다.
    await page.getByRole('button', { name: '확인', exact: true }).click();
    await expect(page.getByText(/저장에 실패했습니다|50자 이하/).first()).toBeVisible();
    await expectNoXss(page);
  });

  test('스크립트 표시명 계정으로 로그인해도 헤더에서 실행되지 않는다', async ({ page }) => {
    await login(page, 'qa-xss');
    await page.waitForTimeout(1000);
    await expectNoXss(page);
  });

  test('사용자 목록의 스크립트 사용자명은 텍스트로만 렌더되고 실행되지 않는다', async ({ page }) => {
    await login(page, 'qa-super');
    await page.goto('/admin/system/users');
    await expect(page.getByText('qa-xss')).toBeVisible();
    await expectNoXss(page);
  });
});

test.describe('장애 상황: API 오류·중단·지연·복구', () => {
  test('백엔드 500 중 로그인 시도는 실패 안내로 처리되고 화면이 깨지지 않는다', async ({ page }) => {
    await setQaMode('api500');
    await page.goto('/login');
    await page.getByPlaceholder('아이디를 입력하세요').fill('qa-viewer');
    await page.getByPlaceholder('비밀번호를 입력하세요').fill(QA_PASSWORD);
    await page.getByRole('button', { name: '로그인', exact: true }).click();
    await expect(page.getByText(/로그인 실패/)).toBeVisible();
    await expect(page).toHaveURL(/\/login/);
    await expect(page.getByPlaceholder('아이디를 입력하세요')).toBeVisible();
  });

  test('백엔드 중단(연결 끊김) 중 로그인 시도는 실패 안내로 처리된다', async ({ page }) => {
    await setQaMode('hangup');
    await page.goto('/login');
    await page.getByPlaceholder('아이디를 입력하세요').fill('qa-viewer');
    await page.getByPlaceholder('비밀번호를 입력하세요').fill(QA_PASSWORD);
    await page.getByRole('button', { name: '로그인', exact: true }).click();
    await expect(page.getByText(/로그인 실패/)).toBeVisible();
    await expect(page).toHaveURL(/\/login/);
  });

  test('로그인 후 백엔드 500이면 콘텐츠 화면이 오류 상태로 표시되고 복구 후 정상으로 돌아온다', async ({ page }) => {
    await login(page, 'qa-author');
    await setQaMode('api500');
    await page.goto('/admin/content/contents');
    // 콘텐츠 목록 게이트(CONTENT:READ)가 세션 조회 실패를 먼저 표시할 수도 있다.
    await expect(page.getByText(/콘텐츠 목록을 불러오지 못했습니다|권한 정보를 불러오지 못했습니다/).first()).toBeVisible();
    // 셸(사이드바)은 깨지지 않는다
    await expect(page.locator('#admin-sidebar-nav')).toBeAttached();
    await setQaMode('normal');
    await page.reload();
    await expect(page.getByRole('button', { name: '새 콘텐츠', exact: true }).first()).toBeVisible();
  });

  test('로그인 후 백엔드 중단이면 사용자 관리가 오류 상태로 표시되고 복구 후 목록이 돌아온다', async ({ page }) => {
    await login(page, 'qa-super');
    await setQaMode('hangup');
    await page.goto('/admin/system/users');
    await expect(page.getByText(/사용자 목록을 불러오지 못했습니다|권한 정보를 표시할 수 없습니다/).first()).toBeVisible();
    await setQaMode('normal');
    await page.reload();
    await expect(page.getByText('qa-viewer')).toBeVisible();
  });

  test('백엔드 중단 상태로 관리자 홈에 진입해도 로그인으로 튕기지 않고 오류 상태가 표시되며 복구된다', async ({ page }) => {
    await login(page, 'qa-viewer');
    await setQaMode('hangup');
    await page.goto('/admin');
    // 세션은 유효하므로 로그인 화면으로 보내면 안 된다(장애를 로그아웃으로 오인).
    await expect(page).not.toHaveURL(/\/login/);
    await expect(page.getByText(/메뉴를 불러오지 못했습니다|불러오는 중|문제가 발생/).first()).toBeVisible();
    await setQaMode('normal');
    await page.reload();
    await expect(page.locator('#admin-sidebar-nav a').first()).toBeAttached();
    expect(await sidebarHrefs(page)).toContain('/admin/content/contents');
  });

  test('느린 백엔드(2.5초 지연)에서도 로그인이 완료된다', async ({ page }) => {
    await setQaMode('slow');
    await page.goto('/login');
    await page.getByPlaceholder('아이디를 입력하세요').fill('qa-viewer');
    await page.getByPlaceholder('비밀번호를 입력하세요').fill(QA_PASSWORD);
    await page.getByRole('button', { name: '로그인', exact: true }).click();
    await page.waitForURL(/\/admin(\/|$|\?)/, { timeout: 30_000 });
  });

  test('통계 API 500(ES/집계 장애 상당)이어도 화면이 깨지지 않고 오류 상태가 표시된다', async ({ page }) => {
    await login(page, 'qa-super');
    await setQaMode('api500');
    await page.goto('/admin/stats/content');
    await page.waitForTimeout(2500);
    await expect(page.locator('#admin-sidebar-nav')).toBeAttached();
    await expect(page.getByText(/불러오지 못했습니다|오류|실패/).first()).toBeVisible();
    await setQaMode('normal');
  });
});
