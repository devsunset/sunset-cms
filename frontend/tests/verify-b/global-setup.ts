import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import { chromium, expect } from '@playwright/test';

/**
 * 배치 B 전역 준비: API 로그인으로 시드 식별자 확보, UI 로그인으로
 * 브라우저 세션 저장, 관리자 화면 프로브(본문/모달/실패 응답 기록).
 */
const AUTHOR_BASE = process.env.VERIFY_AUTHOR_URL ?? 'http://localhost:3001';
const AUTHOR_API = process.env.VERIFY_AUTHOR_API ?? 'http://localhost:8081';
const ADMIN_ID = process.env.VERIFY_ADMIN_ID ?? 'admin';
const ADMIN_PW = process.env.VERIFY_ADMIN_PW ?? '';
const RESULT_DIR = path.join(process.cwd(), 'test-results', 'verify-b');
const STATE_FILE = path.join(RESULT_DIR, 'storage-state.json');
const SEED_FILE = path.join(RESULT_DIR, 'seed.json');

export default async function globalSetup() {
  mkdirSync(RESULT_DIR, { recursive: true });
  expect(ADMIN_PW, 'VERIFY_ADMIN_PW 환경 변수 필요').not.toBe('');
  const browser = await chromium.launch();
  try {
    const api = await browser.newContext();
    const loginRes = await api.request.post(`${AUTHOR_API}/api/auth/login`, {
      data: { userId: ADMIN_ID, password: ADMIN_PW, force: true },
    });
    expect(loginRes.ok(), `API 로그인 실패 HTTP ${loginRes.status()}`).toBeTruthy();

    let slug = '';
    let contentId = '';
    if (existsSync('/tmp/qa-e2e-slug')) {
      slug = readFileSync('/tmp/qa-e2e-slug', 'utf8').trim();
    }
    if (existsSync('/tmp/qa-e2e-content-id')) {
      contentId = readFileSync('/tmp/qa-e2e-content-id', 'utf8').trim();
    }
    if (!contentId) {
      const list = await api.request.get(
        `${AUTHOR_API}/api/content/contents?page=0&size=1`,
      );
      const body = (await list.json().catch(() => ({}))) as {
        data?: { content?: Array<{ id: number; slug: string }> };
      };
      const first = body.data?.content?.[0];
      if (first) {
        contentId = String(first.id);
        slug = slug || first.slug;
      }
    }
    expect(contentId, '시드 콘텐츠 ID를 찾지 못함').not.toBe('');
    expect(slug, '시드 콘텐츠 slug를 찾지 못함').not.toBe('');

    let typeId = '1';
    const types = await api.request.get(
      `${AUTHOR_API}/api/admin/content/types?page=0&size=1`,
    );
    const typesBody = (await types.json().catch(() => ({}))) as {
      data?: { content?: Array<{ id: number }> } | Array<{ id: number }>;
    };
    const typeList = Array.isArray(typesBody.data)
      ? typesBody.data
      : typesBody.data?.content;
    if (typeList?.[0]) typeId = String(typeList[0].id);

    let requestId = '1';
    const reqs = await api.request.get(
      `${AUTHOR_API}/api/admin/content/deploy?page=0&size=1`,
    );
    const reqsBody = (await reqs.json().catch(() => ({}))) as {
      data?: { content?: Array<{ id: number }> } | Array<{ id: number }>;
    };
    const reqList = Array.isArray(reqsBody.data)
      ? reqsBody.data
      : reqsBody.data?.content;
    if (reqList?.[0]) requestId = String(reqList[0].id);
    await api.close();

    writeFileSync(
      SEED_FILE,
      JSON.stringify({ contentId, slug, typeId, requestId }, null, 2),
    );
    console.log(
      `VERIFY-B seed contentId=${contentId} slug=${slug} typeId=${typeId} requestId=${requestId}`,
    );

    const ctx = await browser.newContext();
  await ctx.addInitScript(() => {
    const originalFetch = window.fetch.bind(window);
    window.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
      const url =
        typeof input === 'string'
          ? input
          : input instanceof Request
            ? input.url
            : input.href;
      if (url.includes('/api/auth/logout-author')) {
        return Promise.resolve(
          new Response('{}', {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          }),
        );
      }
      return originalFetch(input, init);
    };
  });
    const page = await ctx.newPage();
    await page.goto(`${AUTHOR_BASE}/login`, { waitUntil: 'domcontentloaded' });
    await page.getByPlaceholder('아이디를 입력하세요').fill(ADMIN_ID);
    await page.getByPlaceholder('비밀번호를 입력하세요').fill(ADMIN_PW);
    await page.getByRole('button', { name: '로그인', exact: true }).click();
    // 중복 세션 확인 모달이 뜨면 확인을 눌러 강제 로그인한다.
    const forceConfirm = page.getByRole('button', { name: '확인', exact: true });
    await forceConfirm
      .waitFor({ state: 'visible', timeout: 5_000 })
      .then(async () => {
        console.log('VERIFY-B force-login confirm shown');
        await forceConfirm.click();
      })
      .catch(() => undefined);
    await page.waitForURL(/\/admin/, { timeout: 30_000 });
    await page.waitForTimeout(2_000);
    // 세션 진단: 쿠키 이름/길이, JWT 페이로드 키, BFF 응답만 기록(값 출력 금지)
    const cookies = await ctx.cookies();
    console.log(
      'VERIFY-B cookies ' +
        cookies.map((c) => `${c.name}@${c.domain} len=${c.value.length}`).join(' '),
    );
    const sessionRes = await page.request.get(`${AUTHOR_BASE}/api/auth/session`);
    console.log(
      `VERIFY-B auth-session status=${sessionRes.status()} body=${(await sessionRes.text()).slice(0, 200)}`,
    );
    const bffRes = await page.request.get(
      `${AUTHOR_BASE}/api/admin/notifications/unread-count`,
    );
    console.log(
      `VERIFY-B bff unread-count status=${bffRes.status()} body=${(await bffRes.text()).slice(0, 200)}`,
    );
    await ctx.storageState({ path: STATE_FILE });
    console.log('VERIFY-B ui-login ok');

    // 관리자 화면 프로브: 본문이 실제로 렌더되는지, 모달/실패 응답이 있는지 기록
    for (const probePath of ['/admin', '/admin/geo', '/admin/site/tags']) {
      const bad: string[] = [];
      const onResponse = (res: import('@playwright/test').Response) => {
        if (res.status() >= 400) bad.push(`${res.status()} ${res.url()}`);
      };
      page.on('response', onResponse);
      await page.goto(`${AUTHOR_BASE}${probePath}`, {
        waitUntil: 'domcontentloaded',
      });
      await page
        .waitForLoadState('networkidle', { timeout: 10_000 })
        .catch(() => undefined);
      await page.waitForTimeout(1_500);
      page.off('response', onResponse);
      const info = await page.evaluate(() => ({
        url: location.href,
        dialogs: Array.from(
          document.querySelectorAll('[role="dialog"], dialog[open]'),
        ).map((e) => (e.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 300)),
        buttons: document.querySelectorAll('button').length,
        links: document.querySelectorAll('a[href]').length,
        text: (document.body?.innerText ?? '')
          .replace(/\s+/g, ' ')
          .trim()
          .slice(0, 500),
      }));
      console.log(
        `VERIFY-B probe ${probePath} url=${info.url} buttons=${info.buttons} links=${info.links} dialogs=${JSON.stringify(info.dialogs)} bad=${JSON.stringify(bad.slice(0, 10))} text=${info.text}`,
      );
      await page
        .screenshot({
          path: path.join(
            RESULT_DIR,
            `probe${probePath.replaceAll('/', '_')}.png`,
          ),
        })
        .catch(() => undefined);
    }
    await ctx.close();
  } finally {
    await browser.close();
  }
}
