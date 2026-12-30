// 관리자 실제 화면 캡쳐: 로그인 후 메뉴 34종을 열어 캡쳐와 화면 텍스트를 남긴다.
// 실행: node capture-admin.mjs (관리자 FE 3101, 계정은 환경 변수)
import { chromium } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';

const base = process.env.FE_AUTHOR_URL ?? 'http://127.0.0.1:3101';
const userId = process.env.CAPTURE_USERID ?? 'admin';
const password = process.env.CAPTURE_PASSWORD;
if (!password) { console.error('CAPTURE_PASSWORD 환경 변수가 필요합니다.'); process.exit(1); }
const newPassword = process.env.CAPTURE_NEW_PASSWORD ?? password;
const outDir = process.env.CAPTURE_DIR ?? 'captures';
mkdirSync(outDir, { recursive: true });

const menus = [
  ['01-dashboard', '대시보드', '/admin'],
  ['02-stats-content', '콘텐츠 현황 통계', '/admin/stats/content'],
  ['03-stats-content-usage', '콘텐츠 이용 통계', '/admin/stats/content-usage'],
  ['04-stats-assets', '자산 활용 현황', '/admin/stats/assets'],
  ['05-content-contents', '콘텐츠 작성', '/admin/content/contents'],
  ['06-content-taxonomy', '콘텐츠 분류 관리', '/admin/content/taxonomy'],
  ['07-content-types', '콘텐츠 유형 관리', '/admin/content/types'],
  ['08-content-deploy', '콘텐츠 발행·취소 관리', '/admin/content/deploy'],
  ['09-content-approvers', '결재라인 설정', '/admin/content/approvers'],
  ['10-assets-list', '자산 조회', '/admin/assets/list'],
  ['11-assets-trash', '삭제 관리', '/admin/assets/trash'],
  ['12-assets-categories', '자산 분류 관리', '/admin/assets/categories/manage'],
  ['13-site-posts', '게시물 관리', '/admin/site/posts'],
  ['14-site-popups', '팝업 관리', '/admin/site/popups'],
  ['15-site-banners', '배너 관리', '/admin/site/banners'],
  ['16-site-tags', '태그 관리', '/admin/site/tags'],
  ['17-site-authors', '작성자 관리', '/admin/site/authors'],
  ['18-site-seo-geo', 'SEO/GEO 메타 설정', '/admin/site/seo-geo-settings'],
  ['19-geo', 'GEO 관리', '/admin/geo'],
  ['20-geo-citation', 'GEO 인용 추적', '/admin/geo?tab=citation'],
  ['21-geo-ai', 'GEO AI 글쓰기', '/admin/geo?tab=ai'],
  ['22-site-cache', '캐시 운영', '/admin/site/cache'],
  ['23-site-search', '검색 운영', '/admin/site/search-index'],
  ['24-system-users', '사용자 관리', '/admin/system/users'],
  ['25-system-requests', '계정 신청 관리', '/admin/system/requests'],
  ['26-system-rbac', '권한 관리', '/admin/system/rbac/menus'],
  ['27-system-code', '공통코드 관리', '/admin/system/code'],
  ['28-system-templates', '인박스 템플릿 관리', '/admin/system/templates'],
  ['29-system-groups', '그룹(테넌트) 관리', '/admin/system/groups'],
  ['30-logs-access', '접근 로그 조회', '/admin/logs/access'],
  ['31-logs-audit', '작업 로그 조회', '/admin/logs/audit-logs'],
  ['32-logs-export', '다운로드 사유 관리', '/admin/logs/export-download-logs'],
  ['33-notifications', '인박스 조회', '/admin/notifications'],
  ['34-site-css-themes', 'CSS 테마', '/admin/site/css-themes'],
];

const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await context.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));

await page.goto(base + '/login', { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(1000);
await page.screenshot({ path: `${outDir}/00-login.png` });
await page.locator('input[name="userId"]').fill(userId);
await page.locator('input[name="password"]').fill(password);
await page.getByRole('button', { name: '로그인', exact: true }).click();
await page.waitForTimeout(2500);
console.log('after login', page.url());
if (page.url().includes('change-password')) {
  const pw = page.locator('input[type="password"]');
  const count = await pw.count();
  console.log('change-password inputs', count);
  // 현재 비밀번호, 새 비밀번호, 확인 순서로 가정하고 라벨로 보정한다.
  for (let i = 0; i < count; i++) {
    const label = await pw.nth(i).evaluate((el) => {
      const id = el.id;
      const lab = id ? document.querySelector(`label[for="${id}"]`) : null;
      return (lab?.textContent ?? '') + ' ' + (el.getAttribute('placeholder') ?? '') + ' ' + (el.getAttribute('name') ?? '');
    });
    console.log('pw field', i, label);
    await pw.nth(i).fill(label.includes('현재') || label.includes('current') ? password : newPassword);
  }
  await page.screenshot({ path: `${outDir}/00-change-password.png` });
  const btn = page.getByRole('button', { name: /비밀번호 저장/ }).first();
  await btn.click();
  await page.waitForTimeout(1200);
  const confirm = page.getByRole('button', { name: '확인', exact: true });
  if (await confirm.count()) await confirm.first().click();
  await page.waitForTimeout(3500);
  console.log('after change', page.url());
  console.log((await page.locator('body').innerText()).slice(0, 500));
  await page.screenshot({ path: `${outDir}/00-after-change.png` });
  if (page.url().endsWith('/login')) {
    await page.locator('input[name="userId"]').fill(userId);
    await page.locator('input[name="password"]').fill(newPassword);
    await page.getByRole('button', { name: '로그인', exact: true }).click();
    await page.waitForTimeout(2500);
    console.log('after relogin', page.url());
  }
}

const results = [];
for (const [slug, label, path] of menus) {
  errors.length = 0;
  const res = await page.goto(base + path, { waitUntil: 'domcontentloaded' }).catch((e) => null);
  await page.waitForTimeout(1800);
  const text = await page.locator('body').innerText().catch(() => '');
  await page.screenshot({ path: `${outDir}/${slug}.png` });
  const ok = text.includes(label) && !page.url().includes('/login');
  results.push({ slug, label, path, url: page.url(), status: res?.status() ?? 0, ok, errors: [...errors], text: text.slice(0, 6000) });
  console.log(slug, res?.status() ?? 0, ok ? 'OK' : 'CHECK', page.url());
}
writeFileSync(`${outDir}/screens.json`, JSON.stringify(results, null, 2));
await browser.close();
console.log('done', results.filter((r) => r.ok).length, '/', results.length);
