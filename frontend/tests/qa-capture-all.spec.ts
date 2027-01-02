import { mkdirSync, writeFileSync } from 'node:fs';

import { QA_PASSWORD, resetQaMock } from './helpers/mock-author-api';

import { expect, test } from '@playwright/test';

/**
 * 관리자 전 메뉴 캡쳐 검수 (목 Author API 기준).
 * 실행: npx playwright test tests/qa-capture-all.spec.ts
 * 결과: frontend/captures-admin/ 아래 PNG + screens.json
 */
const ROUTES = [
  '/admin',
  '/admin/stats/content',
  '/admin/stats/content-usage',
  '/admin/stats/assets',
  '/admin/content/contents',
  '/admin/content/taxonomy',
  '/admin/content/types',
  '/admin/content/deploy',
  '/admin/content/approvers',
  '/admin/assets/list',
  '/admin/assets/trash',
  '/admin/assets/categories/manage',
  '/admin/site/posts',
  '/admin/site/popups',
  '/admin/site/banners',
  '/admin/site/tags',
  '/admin/site/authors',
  '/admin/site/seo-geo-settings',
  '/admin/geo',
  '/admin/geo?tab=citation',
  '/admin/geo?tab=ai',
  '/admin/site/cache',
  '/admin/site/search-index',
  '/admin/site/css-themes',
  '/admin/site/branding',
  '/admin/site/quality-check',
  '/admin/site/consent',
  '/admin/site/embed',
  '/admin/site/cdn',
  '/admin/system/users',
  '/admin/system/requests',
  '/admin/system/rbac/menus',
  '/admin/system/code',
  '/admin/system/templates',
  '/admin/system/groups',
  '/admin/system/backup',
  '/admin/system/health',
  '/admin/system/api-tokens',
  '/admin/system/identity',
  '/admin/system/site-settings',
  '/admin/logs/access',
  '/admin/logs/audit-logs',
  '/admin/logs/export-download-logs',
  '/admin/notifications',
];

test('관리자 전 메뉴 캡쳐', async ({ page }) => {
  test.setTimeout(600_000);
  const outDir = 'captures-admin';
  mkdirSync(outDir, { recursive: true });
  await resetQaMock();
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/login');
  await page.screenshot({ path: `${outDir}/00-login.png` });
  await page.getByPlaceholder('아이디를 입력하세요').fill('qa-super');
  await page.getByPlaceholder('비밀번호를 입력하세요').fill(QA_PASSWORD);
  await page.getByRole('button', { name: '로그인', exact: true }).click();
  await page.waitForURL(/\/admin/, { timeout: 120_000, waitUntil: 'domcontentloaded' });

  const results: Array<Record<string, unknown>> = [];
  for (const [i, route] of ROUTES.entries()) {
    const slug = `${String(i + 1).padStart(2, '0')}-${route.replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '')}`;
    const errors: string[] = [];
    const onError = (e: Error) => errors.push(String(e));
    page.on('pageerror', onError);
    const res = await page.goto(route, { waitUntil: 'domcontentloaded' }).catch(() => null);
    await page.waitForTimeout(2500);
    const text = await page.locator('body').innerText().catch(() => '');
    const hScroll = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
    );
    await page.screenshot({ path: `${outDir}/${slug}.png` });
    page.off('pageerror', onError);
    results.push({
      route,
      status: res?.status() ?? 0,
      url: page.url(),
      redirectedToLogin: page.url().includes('/login'),
      horizontalScroll: hScroll,
      errors,
      textHead: text.slice(0, 200),
    });
    console.log(slug, res?.status() ?? 0, page.url(), errors.length ? `ERR ${errors[0]}` : '');
  }
  writeFileSync(`${outDir}/screens.json`, JSON.stringify(results, null, 2));
  expect(results.filter((r) => r.redirectedToLogin)).toHaveLength(0);
});
