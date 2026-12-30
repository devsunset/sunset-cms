// 공개 사이트 실제 화면 캡쳐 (테마 적용 전/후 비교용)
import { chromium } from '@playwright/test';
import { mkdirSync } from 'node:fs';
const base = process.env.FE_PUBLISH_URL ?? 'http://127.0.0.1:3100';
const outDir = process.env.CAPTURE_DIR ?? 'captures';
const tag = process.env.CAPTURE_TAG ?? 'publish';
mkdirSync(outDir, { recursive: true });
const pages = [
  ['home', '/'],
  ['overview', '/menu1/overview'],
  ['blocks', '/menu3/blocks'],
  ['operations', '/menu3/operations'],
  ['guide-css', '/menu3/operations/admin-guide-34-site-css-themes'],
  ['faq', '/menu4/faq'],
];
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
for (const [name, path] of pages) {
  const res = await page.goto(base + path, { waitUntil: 'domcontentloaded' }).catch(() => null);
  await page.waitForTimeout(1600);
  await page.screenshot({ path: `${outDir}/${tag}-${name}.png` });
  const text = await page.locator('body').innerText().catch(() => '');
  console.log(name, res?.status() ?? 0, text.slice(0, 80).replace(/\n/g, ' '));
}
await browser.close();
