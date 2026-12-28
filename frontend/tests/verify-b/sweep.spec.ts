import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import { test, type Page } from '@playwright/test';

import { AUTHOR_SCREENS, PUBLISH_SCREENS, type ScreenDef } from './routes';

/**
 * 배치 B: author 57 + publish 5 화면을 실제 스택(DB/Redis/ES 포함)에 붙여
 * 버튼·입력·모달을 실행하고 클릭 결과를 분류한다.
 *
 * 분류: navigation / modal-open / toast / dom-change / confirm-shown /
 *       no-response / http-5xx / page-error / click-failed
 * 파괴적 라벨(삭제·탈퇴·초기화 등)과 로그아웃은 클릭하지 않고 skipped로 기록한다
 * (삭제 동작은 crud.spec.ts에서 테스트 데이터로만 실행).
 * 결과는 test-results/verify-b/results.json + 콘솔 VERIFY-B 라인으로 남긴다.
 */

const AUTHOR_BASE = process.env.VERIFY_AUTHOR_URL ?? 'http://localhost:3001';
const PUBLISH_BASE = process.env.VERIFY_PUBLISH_URL ?? 'http://localhost:3000';
const RESULT_DIR = path.join(process.cwd(), 'test-results', 'verify-b');
const STATE_FILE = path.join(RESULT_DIR, 'storage-state.json');
const ADMIN_ID = process.env.VERIFY_ADMIN_ID ?? 'admin';
const ADMIN_PW = process.env.VERIFY_ADMIN_PW ?? '';

async function relogin(page: Page): Promise<boolean> {
  try {
    await page.goto(`${AUTHOR_BASE}/login`, { waitUntil: 'domcontentloaded' });
    await page.getByPlaceholder('아이디를 입력하세요').fill(ADMIN_ID);
    await page.getByPlaceholder('비밀번호를 입력하세요').fill(ADMIN_PW);
    await page.getByRole('button', { name: '로그인', exact: true }).click();
    const forceConfirm = page.getByRole('button', { name: '확인', exact: true });
    await forceConfirm
      .waitFor({ state: 'visible', timeout: 4_000 })
      .then(async () => forceConfirm.click())
      .catch(() => undefined);
    await page.waitForURL(/\/admin/, { timeout: 20_000 });
    return true;
  } catch {
    return false;
  }
}
const SEED_FILE = path.join(RESULT_DIR, 'seed.json');

const DESTRUCTIVE =
  /삭제|탈퇴|초기화|영구|폐기|비우기|로그아웃|강제\s*종료|purge|delete|remove/i;
const MAX_CLICKS_PER_SCREEN = 60;
const MAX_SAME_LABEL = 5;
const MAX_INPUTS_PER_SCREEN = 10;

interface ActionResult {
  kind: 'button' | 'input' | 'modal-close' | 'load';
  label: string;
  classification: string;
  detail?: string;
}
interface ScreenResult {
  app: string;
  route: string;
  path: string;
  finalUrl: string;
  loadStatus: number | null;
  load5xx: string[];
  pageErrors: string[];
  buttonsFound: number;
  inputsFound: number;
  linksFound: number;
  skippedDestructive: number;
  skippedDuplicate: number;
  skippedOverCap: number;
  actions: ActionResult[];
}

const results: ScreenResult[] = [];

function saveResults() {
  mkdirSync(RESULT_DIR, { recursive: true });
  writeFileSync(
    path.join(RESULT_DIR, 'results.json'),
    JSON.stringify(results, null, 2),
  );
}

interface Seed {
  contentId: string;
  slug: string;
  typeId: string;
  requestId: string;
}

function readSeed(): Seed {
  return JSON.parse(readFileSync(SEED_FILE, 'utf8')) as Seed;
}

function fillPath(p: string, seed: Seed): string {
  return p
    .replace('{contentId}', seed.contentId)
    .replace('{slug}', seed.slug)
    .replace('{typeId}', seed.typeId)
    .replace('{requestId}', seed.requestId);
}

async function snapshot(page: Page) {
  return page.evaluate(() => {
    const dialogs = document.querySelectorAll(
      '[role="dialog"], dialog[open]',
    ).length;
    const toasts = Array.from(document.querySelectorAll('output')).map((e) =>
      (e.textContent ?? '').trim().slice(0, 120),
    );
    const alerts = Array.from(
      document.querySelectorAll('[role="alert"]'),
    ).map((e) => (e.textContent ?? '').trim().slice(0, 120));
    return {
      url: location.href,
      textLen: (document.body?.innerText ?? '').length,
      textHash: Array.from(document.body?.innerText ?? '').reduce(
        (h, c) => (h * 31 + c.charCodeAt(0)) >>> 0,
        7,
      ),
      dialogs,
      toasts,
      alerts,
      title: document.title,
    };
  });
}

async function collectControls(page: Page) {
  return page.evaluate(() => {
    const visible = (el: Element) => {
      const r = (el as HTMLElement).getBoundingClientRect();
      const s = getComputedStyle(el as HTMLElement);
      return (
        r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none'
      );
    };
    const label = (el: Element) =>
      (
        el.getAttribute('aria-label') ??
        (el as HTMLElement).innerText ??
        el.getAttribute('title') ??
        ''
      )
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 60);
    const buttons = Array.from(
      document.querySelectorAll('button, [role="button"], [role="tab"], [role="combobox"], [role="switch"], [role="checkbox"], [role="menuitem"]'),
    )
      .filter(visible)
      .map((el, domIndex) => ({
        domIndex,
        label: label(el) || '(이름 없음)',
        disabled:
          (el as HTMLButtonElement).disabled === true ||
          el.getAttribute('aria-disabled') === 'true',
      }));
    const inputs = Array.from(document.querySelectorAll('input, textarea'))
      .filter(visible)
      .map((el, domIndex) => {
        const i = el as HTMLInputElement;
        return {
          domIndex,
          type: i.type ?? 'text',
          placeholder: i.placeholder ?? '',
          ariaLabel: i.getAttribute('aria-label') ?? '',
          name: i.name ?? '',
          disabled: i.disabled,
          readOnly: i.readOnly,
        };
      });
    const links = Array.from(document.querySelectorAll('a[href]')).filter(visible)
      .length;
    return { buttons, inputs, links };
  });
}

/** 새로 연 화면에서 같은 요소를 찾아 data-verify-target 표시를 붙인다. */
async function markTarget(
  page: Page,
  kind: 'button' | 'input',
  domIndex: number,
  label: string,
): Promise<boolean> {
  return page.evaluate(
    ({ kind: k, domIndex: idx, label: want }) => {
      const visible = (el: Element) => {
        const r = (el as HTMLElement).getBoundingClientRect();
        const s = getComputedStyle(el as HTMLElement);
        return (
          r.width > 0 &&
          r.height > 0 &&
          s.visibility !== 'hidden' &&
          s.display !== 'none'
        );
      };
      const labelOf = (el: Element) =>
        (
          el.getAttribute('aria-label') ??
          (el as HTMLElement).innerText ??
          el.getAttribute('title') ??
          ''
        )
          .replace(/\s+/g, ' ')
          .trim()
          .slice(0, 60) || '(이름 없음)';
      const selector =
        k === 'button'
          ? 'button, [role="button"], [role="tab"], [role="combobox"], [role="switch"], [role="checkbox"], [role="menuitem"]'
          : 'input, textarea';
      const els = Array.from(document.querySelectorAll(selector)).filter(visible);
      let target: Element | undefined = els[idx];
      if (k === 'button' && (!target || labelOf(target) !== want)) {
        target = els.find((el) => labelOf(el) === want);
      }
      if (!target) return false;
      target.setAttribute('data-verify-target', '1');
      return true;
    },
    { kind, domIndex, label },
  );
}

test.describe.configure({ mode: 'serial' });

async function sweepScreen(
  browser: import('@playwright/test').Browser,
  screen: ScreenDef,
) {
  const seed = readSeed();
  const base = screen.app === 'author' ? AUTHOR_BASE : PUBLISH_BASE;
  const targetPath = fillPath(screen.path, seed);
  const url = `${base}${targetPath}`;
  const result: ScreenResult = {
    app: screen.app,
    route: screen.route,
    path: targetPath,
    finalUrl: '',
    loadStatus: null,
    load5xx: [],
    pageErrors: [],
    buttonsFound: 0,
    inputsFound: 0,
    linksFound: 0,
    skippedDestructive: 0,
    skippedDuplicate: 0,
    skippedOverCap: 0,
    actions: [],
  };

  const ctx = await browser.newContext(
    screen.auth ? { storageState: STATE_FILE } : {},
  );
  // UnloadLogoutListener가 pagehide(전체 페이지 이동 포함)에서 logout-author를
  // 호출해 세션을 끊으므로, 스윕 중에는 그 요청만 차단한다(결함 후보로 별도 보고).
  // page.route는 unload keepalive 요청을 잡지 못해 fetch 스텁으로 막는다.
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
  let confirmShown = false;
  page.on('dialog', async (d) => {
    confirmShown = true;
    await d.dismiss().catch(() => undefined);
  });
  page.on('download', async (dl) => {
    await dl.cancel().catch(() => undefined);
  });
  const pageErrors: string[] = [];
  page.on('pageerror', (e) => pageErrors.push(String(e).slice(0, 200)));

  const gotoScreen = async () => {
    const fivexx: string[] = [];
    const onResponse = (res: import('@playwright/test').Response) => {
      if (res.status() >= 500) fivexx.push(`${res.status()} ${res.url()}`);
    };
    page.on('response', onResponse);
    let status: number | null = null;
    try {
      const res = await page.goto(url, {
        waitUntil: 'domcontentloaded',
        timeout: 45_000,
      });
      status = res?.status() ?? null;
      await page.waitForLoadState('networkidle', { timeout: 4_000 }).catch(() => undefined);
      await page.waitForTimeout(600);
    } finally {
      page.off('response', onResponse);
    }
    return { status, fivexx };
  };

  try {
    let load = await gotoScreen();
    if (screen.auth && page.url().includes('/login')) {
      const ok = await relogin(page);
      result.actions.push({
        kind: 'load',
        label: 'session-expired-relogin',
        classification: ok ? 'relogin-ok' : 'relogin-failed',
      });
      if (ok) load = await gotoScreen();
    }
    result.loadStatus = load.status;
    result.load5xx = load.fivexx;
    result.finalUrl = page.url();
    // 로드 직후 모달이 떠 있으면 기록하고 닫은 뒤 컨트롤을 수집한다.
    const loadDialogs = await page.evaluate(() =>
      Array.from(document.querySelectorAll('[role="dialog"], dialog[open]')).map(
        (e) => (e.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 300),
      ),
    );
    if (loadDialogs.length > 0) {
      result.actions.push({
        kind: 'load',
        label: 'modal-on-load',
        classification: 'modal-on-load',
        detail: loadDialogs.join(' | '),
      });
      await page.keyboard.press('Escape');
      await page.waitForTimeout(500);
      const stillOpen = await page.evaluate(
        () =>
          document.querySelectorAll('[role="dialog"], dialog[open]').length,
      );
      if (stillOpen > 0) {
        const dismiss = page
          .getByRole('button', { name: /^(확인|닫기|취소)$/ })
          .last();
        await dismiss.click({ timeout: 3_000 }).catch(() => undefined);
        await page.waitForTimeout(800);
      }
    }
    const bodySnippet = await page.evaluate(() =>
      (document.body?.innerText ?? '').replace(/\s+/g, ' ').trim().slice(0, 240),
    );
    const controls = await collectControls(page);
    result.buttonsFound = controls.buttons.length;
    result.inputsFound = controls.inputs.length;
    result.linksFound = controls.links;
    result.actions.push({
      kind: 'load',
      label: targetPath,
      classification:
        load.fivexx.length > 0
          ? 'http-5xx'
          : load.status !== null && load.status >= 400
            ? `http-${load.status}`
            : 'ok',
      detail: `final=${result.finalUrl} buttons=${controls.buttons.length} inputs=${controls.inputs.length} links=${controls.links} text=${bodySnippet}`,
    });

    // 입력 실행: 텍스트/검색 입력에 값 입력 + 검색이면 Enter
    const textInputs = controls.inputs
      .filter(
        (i) =>
          !i.disabled &&
          !i.readOnly &&
          ['text', 'search', 'email', 'url', 'tel', 'number', ''].includes(i.type),
      )
      .slice(0, MAX_INPUTS_PER_SCREEN);
    for (const input of textInputs) {
      const label =
        input.placeholder || input.ariaLabel || input.name || input.type;
      await gotoScreen();
      const fivexx: string[] = [];
      const onResponse = (res: import('@playwright/test').Response) => {
        if (res.status() >= 500) fivexx.push(`${res.status()} ${res.url()}`);
      };
      page.on('response', onResponse);
      let classification = 'ok';
      let detail = '';
      try {
        const marked = await markTarget(page, 'input', input.domIndex, label);
        if (!marked) throw new Error('입력 요소를 다시 찾지 못함');
        const loc = page.locator('[data-verify-target="1"]');
        await loc.scrollIntoViewIfNeeded({ timeout: 3_000 }).catch(() => undefined);
        await loc.fill(input.type === 'number' ? '1' : 'verify-b', { timeout: 5_000 });
        const value = await loc.inputValue().catch(() => '');
        if (value !== (input.type === 'number' ? '1' : 'verify-b')) {
          classification =
            value === '' && input.placeholder
              ? 'value-not-stuck'
              : 'value-formatted';
          detail = `value=${value}`;
        }
        if (/검색|search/i.test(label) || input.type === 'search') {
          await loc.press('Enter');
          await page.waitForTimeout(1_200);
          detail += ` after-enter url=${page.url()}`;
        }
      } catch (e) {
        classification = 'input-failed';
        detail = String(e).slice(0, 160);
      } finally {
        page.off('response', onResponse);
      }
      if (fivexx.length > 0) {
        classification = 'http-5xx';
        detail += ` ${fivexx.join(' | ')}`;
      }
      result.actions.push({ kind: 'input', label, classification, detail });
    }

    // 버튼 클릭 스윕: 매 클릭 전 화면을 새로 열어 상태 오염을 막는다.
    const labelCounts = new Map<string, number>();
    const clickTargets: Array<{ label: string; domIndex: number }> = [];
    for (const b of controls.buttons) {
      if (b.disabled) continue;
      if (DESTRUCTIVE.test(b.label)) {
        result.skippedDestructive += 1;
        continue;
      }
      const n = (labelCounts.get(b.label) ?? 0) + 1;
      labelCounts.set(b.label, n);
      if (n > MAX_SAME_LABEL) {
        result.skippedDuplicate += 1;
        continue;
      }
      if (clickTargets.length >= MAX_CLICKS_PER_SCREEN) {
        result.skippedOverCap += 1;
        continue;
      }
      clickTargets.push({ label: b.label, domIndex: b.domIndex });
    }

    for (const { label, domIndex } of clickTargets) {
      await gotoScreen();
      const before = await snapshot(page);
      const fivexx: string[] = [];
      const onResponse = (res: import('@playwright/test').Response) => {
        if (res.status() >= 500) fivexx.push(`${res.status()} ${res.url()}`);
      };
      page.on('response', onResponse);
      confirmShown = false;
      const errorsBefore = pageErrors.length;
      let classification = 'no-response';
      let detail = '';
      try {
        let marked = await markTarget(page, 'button', domIndex, label);
        if (!marked) {
          await page.waitForTimeout(1_800);
          marked = await markTarget(page, 'button', domIndex, label);
        }
        if (!marked) throw new Error('버튼 요소를 다시 찾지 못함');
        const loc = page.locator('[data-verify-target="1"]');
        await loc.scrollIntoViewIfNeeded({ timeout: 3_000 }).catch(() => undefined);
        await loc.click({ timeout: 5_000 });
        await page.waitForTimeout(1_000);
        const after = await snapshot(page);
        const newToasts = after.toasts.filter((t) => !before.toasts.includes(t));
        const newAlerts = after.alerts.filter((t) => !before.alerts.includes(t));
        if (fivexx.length > 0) {
          classification = 'http-5xx';
          detail = fivexx.join(' | ');
        } else if (pageErrors.length > errorsBefore) {
          classification = 'page-error';
          detail = pageErrors[pageErrors.length - 1];
        } else if (after.url !== before.url) {
          classification = 'navigation';
          detail = after.url;
        } else if (after.dialogs > before.dialogs) {
          classification = 'modal-open';
          // 모달 닫기 실행 (Esc → 닫기/취소 버튼)
          await page.keyboard.press('Escape');
          await page.waitForTimeout(500);
          let closed = (await snapshot(page)).dialogs <= before.dialogs;
          if (!closed) {
            const closeBtn = page
              .getByRole('button', { name: /닫기|취소/ })
              .last();
            await closeBtn.click({ timeout: 3_000 }).catch(() => undefined);
            await page.waitForTimeout(500);
            closed = (await snapshot(page)).dialogs <= before.dialogs;
          }
          result.actions.push({
            kind: 'modal-close',
            label,
            classification: closed ? 'ok' : 'modal-not-closed',
          });
        } else if (newToasts.length > 0) {
          classification = 'toast';
          detail = newToasts.join(' | ');
        } else if (newAlerts.length > 0) {
          classification = 'validation-message';
          detail = newAlerts.join(' | ');
        } else if (confirmShown) {
          classification = 'confirm-shown';
        } else if (after.textHash !== before.textHash) {
          classification = 'dom-change';
        }
      } catch (e) {
        classification =
          fivexx.length > 0 ? 'http-5xx' : 'click-failed';
        detail = `${page.url()} ${(fivexx.join(' | ') || String(e))}`.slice(0, 260);
      } finally {
        page.off('response', onResponse);
      }
      result.actions.push({ kind: 'button', label, classification, detail });
    }
  } catch (e) {
    result.actions.push({
      kind: 'load',
      label: targetPath,
      classification: 'load-failed',
      detail: String(e).slice(0, 200),
    });
  } finally {
    result.pageErrors = pageErrors;
    results.push(result);
    saveResults();
    const counts = new Map<string, number>();
    for (const a of result.actions) {
      counts.set(a.classification, (counts.get(a.classification) ?? 0) + 1);
    }
    console.log(
      `VERIFY-B screen ${screen.app} ${screen.route} actions=${result.actions.length} ` +
        `buttons=${result.buttonsFound} inputs=${result.inputsFound} links=${result.linksFound} ` +
        `skippedDestructive=${result.skippedDestructive} skippedDup=${result.skippedDuplicate} ` +
        `skippedCap=${result.skippedOverCap} ` +
        [...counts.entries()].map(([k, v]) => `${k}=${v}`).join(' '),
    );
    await ctx.close().catch(() => undefined);
  }
}

for (const screen of [...AUTHOR_SCREENS, ...PUBLISH_SCREENS]) {
  test(`sweep ${screen.app} ${screen.route}`, async ({ browser }) => {
    test.setTimeout(15 * 60_000);
    await sweepScreen(browser, screen);
  });
}

test.afterAll(() => {
  saveResults();
  const totalActions = results.reduce((s, r) => s + r.actions.length, 0);
  const bad = results.flatMap((r) =>
    r.actions
      .filter((a) =>
        ['http-5xx', 'page-error', 'load-failed', 'modal-not-closed'].includes(
          a.classification,
        ),
      )
      .map((a) => `${r.app} ${r.route} [${a.kind}] ${a.label} -> ${a.classification} ${a.detail ?? ''}`),
  );
  console.log(
    `VERIFY-B summary screens=${results.length} actions=${totalActions} defects=${bad.length}`,
  );
  for (const b of bad) console.log(`VERIFY-B DEFECT ${b}`);
});
