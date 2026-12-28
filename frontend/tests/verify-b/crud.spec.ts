import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import { test, type Page } from '@playwright/test';

/**
 * 배치 B: 핵심 화면 생성→확인→삭제 흐름을 실제 스택에서 UI로 실행한다.
 * 테스트 데이터(verify-b- 접두사)만 만들고 지운다. 실패해도 중단하지 않고
 * 단계별 결과를 기록한다 (결함 후보로 보고).
 */

const AUTHOR_BASE = process.env.VERIFY_AUTHOR_URL ?? 'http://localhost:3001';
const RESULT_DIR = path.join(process.cwd(), 'test-results', 'verify-b');
const STATE_FILE = path.join(RESULT_DIR, 'storage-state.json');
const RUN_ID = `verify-b-${Date.now().toString(36)}`;

interface CrudResult {
  screen: string;
  value: string;
  steps: Array<{ step: string; ok: boolean; detail: string }>;
}
const results: CrudResult[] = [];

function save() {
  mkdirSync(RESULT_DIR, { recursive: true });
  writeFileSync(
    path.join(RESULT_DIR, 'crud-results.json'),
    JSON.stringify(results, null, 2),
  );
}

async function fillVisibleInputs(page: Page, value: string): Promise<number> {
  const inputs = page.locator(
    '[role="dialog"] input:visible, [role="dialog"] textarea:visible, main input:visible, main textarea:visible',
  );
  const count = await inputs.count();
  let filled = 0;
  for (let i = 0; i < Math.min(count, 12); i += 1) {
    const loc = inputs.nth(i);
    const type = (await loc.getAttribute('type')) ?? 'text';
    if (['hidden', 'checkbox', 'radio', 'file', 'submit', 'button'].includes(type)) {
      continue;
    }
    if (await loc.isDisabled().catch(() => true)) continue;
    const current = await loc.inputValue().catch(() => '');
    if (current) continue;
    const placeholder = (await loc.getAttribute('placeholder')) ?? '';
    if (/검색|search/i.test(placeholder)) continue;
    let v = value;
    if (type === 'email') v = `${value}@example.com`;
    else if (type === 'url') v = `https://example.com/${value}`;
    else if (type === 'password') v = 'VerifyB!1234';
    else if (type === 'number') v = '1';
    else if (type === 'date') v = '2026-12-31';
    else if (type === 'datetime-local') v = '2026-12-31T10:00';
    const ok = await loc
      .fill(v, { timeout: 3_000 })
      .then(() => true)
      .catch(() => false);
    if (ok) filled += 1;
  }
  return filled;
}

async function pickFirstComboboxOptions(page: Page) {
  const combos = page.locator('[role="combobox"]:visible');
  const count = Math.min(await combos.count(), 4);
  for (let i = 0; i < count; i += 1) {
    const combo = combos.nth(i);
    const text = ((await combo.innerText().catch(() => '')) || '').trim();
    if (text && !/선택|select/i.test(text)) continue;
    await combo.click({ timeout: 3_000 }).catch(() => undefined);
    await page.waitForTimeout(400);
    const option = page.locator('[role="option"]:visible').first();
    await option.click({ timeout: 3_000 }).catch(() => undefined);
    await page.waitForTimeout(300);
    await page.keyboard.press('Escape').catch(() => undefined);
  }
}

async function toastTexts(page: Page): Promise<string[]> {
  return page.evaluate(() =>
    Array.from(document.querySelectorAll('output')).map((e) =>
      (e.textContent ?? '').trim().slice(0, 160),
    ),
  );
}

async function runCrud(
  browser: import('@playwright/test').Browser,
  screen: string,
  opts: { createButton?: RegExp; deleteAfter: boolean },
) {
  const value = `${RUN_ID}-${screen.split('/').pop()}`;
  const result: CrudResult = { screen, value, steps: [] };
  const step = (name: string, ok: boolean, detail = '') => {
    result.steps.push({ step: name, ok, detail });
    console.log(
      `VERIFY-B CRUD ${screen} ${name} ${ok ? 'ok' : 'FAIL'} ${detail}`,
    );
  };
  const ctx = await browser.newContext({ storageState: STATE_FILE });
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
  const fivexx: string[] = [];
  page.on('response', (res) => {
    if (res.status() >= 500) fivexx.push(`${res.status()} ${res.url()}`);
  });
  page.on('dialog', async (d) => {
    await d.accept().catch(() => undefined);
  });
  try {
    await page.goto(`${AUTHOR_BASE}${screen}`, {
      waitUntil: 'domcontentloaded',
      timeout: 45_000,
    });
    await page.waitForLoadState('networkidle', { timeout: 8_000 }).catch(() => undefined);
    step('load', fivexx.length === 0, fivexx.join(' | '));

    if (opts.createButton) {
      const btn = page.getByRole('button', { name: opts.createButton }).first();
      const clicked = await btn
        .click({ timeout: 5_000 })
        .then(() => true)
        .catch(() => false);
      step('open-create', clicked);
      await page.waitForTimeout(800);
    }

    await pickFirstComboboxOptions(page);
    const filled = await fillVisibleInputs(page, value);
    step('fill-form', filled > 0, `filled=${filled}`);

    const saveBtn = page
      .getByRole('button', { name: /^(저장|등록|생성|확인|추가|완료)$/ })
      .last();
    const saved = await saveBtn
      .click({ timeout: 5_000 })
      .then(() => true)
      .catch(() => false);
    step('submit', saved);
    await page.waitForTimeout(2_000);
    const toasts = await toastTexts(page);
    const bodyHas = await page.evaluate(
      (v) => (document.body?.innerText ?? '').includes(v),
      value,
    );
    step(
      'create-visible-or-toast',
      bodyHas || toasts.length > 0,
      `bodyHas=${bodyHas} toasts=${toasts.join(' | ')} url=${page.url()} 5xx=${fivexx.join(' | ')}`,
    );

    if (opts.deleteAfter && bodyHas) {
      // 목록으로 돌아가 테스트 데이터 행의 삭제 실행
      if (!page.url().endsWith(screen)) {
        await page.goto(`${AUTHOR_BASE}${screen}`, {
          waitUntil: 'domcontentloaded',
        });
        await page.waitForTimeout(1_200);
      }
      const row = page.locator('tr, li, [role="row"]').filter({ hasText: value }).first();
      const delBtn = row.getByRole('button', { name: /삭제/ }).first();
      const delClicked = await delBtn
        .click({ timeout: 5_000 })
        .then(() => true)
        .catch(() => false);
      step('delete-click', delClicked);
      await page.waitForTimeout(800);
      const confirmBtn = page
        .getByRole('button', { name: /^(삭제|확인)$/ })
        .last();
      await confirmBtn.click({ timeout: 3_000 }).catch(() => undefined);
      await page.waitForTimeout(1_500);
      const stillThere = await page.evaluate(
        (v) => (document.body?.innerText ?? '').includes(v),
        value,
      );
      step('delete-gone', !stillThere, `5xx=${fivexx.join(' | ')}`);
    }
  } catch (e) {
    step('exception', false, String(e).slice(0, 200));
  } finally {
    results.push(result);
    save();
    await ctx.close().catch(() => undefined);
  }
}

test.describe.configure({ mode: 'serial' });

const TARGETS: Array<{
  screen: string;
  createButton?: RegExp;
  deleteAfter: boolean;
}> = [
  { screen: '/admin/site/tags', createButton: /태그.*(추가|등록|생성)|추가|등록/, deleteAfter: true },
  { screen: '/admin/site/banners', createButton: /배너.*(추가|등록|생성)|추가|등록/, deleteAfter: true },
  { screen: '/admin/site/popups', createButton: /팝업.*(추가|등록|생성)|추가|등록/, deleteAfter: true },
  { screen: '/admin/system/code', createButton: /코드.*(추가|등록|생성)|추가|등록/, deleteAfter: true },
  { screen: '/admin/system/groups', createButton: /그룹.*(추가|등록|생성)|추가|등록/, deleteAfter: true },
  { screen: '/admin/content/types/new', deleteAfter: false },
  { screen: '/admin/system/users/new', deleteAfter: false },
  { screen: '/admin/content/contents/new', deleteAfter: false },
  { screen: '/admin/site/authors', createButton: /추가|등록|생성/, deleteAfter: true },
  { screen: '/admin/notifications', createButton: /추가|등록|생성|템플릿/, deleteAfter: true },
];

for (const target of TARGETS) {
  test(`crud ${target.screen}`, async ({ browser }) => {
    test.setTimeout(5 * 60_000);
    // sweep beforeAll이 만든 세션/시드가 전제다.
    readFileSync(STATE_FILE, 'utf8');
    await runCrud(browser, target.screen, target);
  });
}
