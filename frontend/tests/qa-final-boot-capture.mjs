// 최종 기동 캡쳐 검증: compose 스택 공개 기본 사이트를 390/768/1440 폭으로
// 캡쳐하고, 기본 메뉴 표시·가로 스크롤 없음·페이지 에러 없음을 확인한다.
// 실행: FE_PUBLISH_URL=http://localhost:3000 node tests/qa-final-boot-capture.mjs
import { chromium } from '@playwright/test';
import { mkdirSync } from 'node:fs';

const base = process.env.FE_PUBLISH_URL ?? 'http://localhost:3000';
const outDir = process.env.CAPTURE_DIR ?? '/tmp/final-boot-captures';
mkdirSync(outDir, { recursive: true });

const widths = [390, 768, 1440];
const pages = [
  { name: 'home', path: '/' },
  { name: 'list', path: '/menu3' },
  { name: 'detail', path: '/menu3/getting-started' },
];
const menuNames = ['소개', '공지사항', '가이드', 'FAQ', '자료실'];

let failures = 0;
const browser = await chromium.launch();
for (const width of widths) {
  const page = await browser.newPage({ viewport: { width, height: 900 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  for (const target of pages) {
    // 팝업 조회 등 주기 요청이 있어 networkidle은 끝나지 않을 수 있다.
    const res = await page.goto(base + target.path, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(1200);
    const status = res?.status() ?? 0;
    const text = await page.evaluate(() => document.body.innerText);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    await page.screenshot({ path: `${outDir}/${target.name}-${width}.png`, fullPage: true });
    const problems = [];
    if (status !== 200) problems.push(`HTTP ${status}`);
    if (overflow > 1) problems.push(`가로 스크롤 ${overflow}px`);
    if (text.trim().length < 50) problems.push('본문 비어 있음');
    if (target.name === 'home') {
      for (const name of menuNames) {
        if (!text.includes(name)) problems.push(`메뉴 '${name}' 없음`);
      }
      if (text.includes('MENU1')) problems.push('MENU1 잔재');
    }
    if (problems.length > 0) {
      failures += 1;
      console.log(`FAIL ${target.name} ${width}px: ${problems.join(', ')}`);
    } else {
      console.log(`PASS ${target.name} ${width}px (본문 ${text.trim().length}자)`);
    }
  }
  if (errors.length > 0) {
    failures += 1;
    console.log(`FAIL ${width}px 페이지 에러: ${errors.join(' | ')}`);
  }
  await page.close();
}
await browser.close();
console.log(`qa-final-boot-capture failures=${failures}`);
process.exit(failures === 0 ? 0 : 1);
