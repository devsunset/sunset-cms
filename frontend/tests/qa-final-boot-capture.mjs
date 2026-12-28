// 최종 기동 캡쳐 검증: compose 스택 공개 기본 사이트를 390/768/1440 폭으로
// 캡쳐하고, 기본 메뉴 표시·가로 스크롤 없음·콘솔 에러/실패 요청 없음·
// 요소 잘림 없음을 확인한다.
// 실행: FE_PUBLISH_URL=http://localhost:3000 node tests/qa-final-boot-capture.mjs
import { chromium } from '@playwright/test';
import { mkdirSync } from 'node:fs';

const base = process.env.FE_PUBLISH_URL ?? 'http://localhost:3000';
const outDir = process.env.CAPTURE_DIR ?? '/tmp/final-boot-captures';
mkdirSync(outDir, { recursive: true });

const widths = [390, 768, 1440];
const pages = [
  { name: 'home', path: '/', expect: ['소개', '공지사항', '가이드', 'FAQ', '자료실'] },
  { name: 'list-notice', path: '/menu2', expect: ['공지사항', '공개 사이트 오픈 안내'] },
  { name: 'list-guide', path: '/menu3', expect: ['가이드', '처음 시작하기'] },
  { name: 'detail-page', path: '/menu1/about-sunset-cms', expect: ['SUNSET CMS 소개', '게시일'] },
  { name: 'detail-notice', path: '/menu2/service-opening', expect: ['공개 사이트 오픈 안내', '게시일'] },
  { name: 'detail-guide', path: '/menu3/getting-started', expect: ['처음 시작하기', '게시일', '이 가이드의 단계'] },
  { name: 'detail-faq', path: '/menu4/faq', expect: ['자주 묻는 질문', '게시일'] },
  { name: 'detail-article', path: '/menu5/brand-assets', expect: ['브랜드 자산과 디자인 기준', '게시일'] },
  { name: 'contents', path: '/contents', expect: ['전체 콘텐츠', 'SUNSET CMS 소개'] },
  { name: 'search', path: '/search', expect: ['통합검색', '추천 검색어'] },
];

let failures = 0;
const browser = await chromium.launch();
for (const width of widths) {
  const context = await browser.newContext({ viewport: { width, height: 900 } });
  const page = await context.newPage();
  const consoleErrors = [];
  const failedRequests = [];
  const externalFailures = [];
  page.on('pageerror', (e) => consoleErrors.push(String(e)));
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });
  page.on('requestfailed', (req) => {
    // 페이지 이동으로 취소된 프리페치는 실패가 아니다.
    if ((req.failure()?.errorText ?? '').includes('ERR_ABORTED')) return;
    const url = req.url();
    // Pretendard CDN 등 외부 리소스 실패는 시스템 폰트 폴백이 있어 경고로만 남긴다.
    if (url.startsWith(base)) failedRequests.push(`${req.method()} ${url}`);
    else externalFailures.push(url);
  });
  page.on('response', (res) => {
    if (res.status() >= 400 && res.url().startsWith(base)) {
      failedRequests.push(`HTTP ${res.status()} ${res.url()}`);
    }
  });

  for (const target of pages) {
    consoleErrors.length = 0;
    failedRequests.length = 0;
    externalFailures.length = 0;
    // 팝업 조회 등 주기 요청이 있어 networkidle은 끝나지 않을 수 있다.
    const res = await page.goto(base + target.path, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(1200);
    const status = res?.status() ?? 0;
    const metrics = await page.evaluate(() => {
      const scroller = document.querySelector('.subtle-scrollbar');
      const header = document.querySelector('header');
      // 잘림 휴리스틱: 뷰포트 오른쪽을 넘는 요소(가로 스크롤 컨테이너 내부 제외)
      const clipped = [];
      for (const el of document.querySelectorAll('main *')) {
        const rect = el.getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0) continue;
        if (rect.right <= window.innerWidth + 1) continue;
        let node = el.parentElement;
        let inScroller = false;
        while (node && node !== document.body) {
          const style = getComputedStyle(node);
          if (style.overflowX === 'auto' || style.overflowX === 'scroll') {
            inScroller = true;
            break;
          }
          node = node.parentElement;
        }
        if (!inScroller) {
          clipped.push(
            `${el.tagName.toLowerCase()}.${String(el.className).slice(0, 40)} right=${Math.round(rect.right)}`,
          );
          if (clipped.length >= 5) break;
        }
      }
      return {
        text: document.body.innerText,
        docOverflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        innerOverflow: scroller ? scroller.scrollWidth - scroller.clientWidth : 0,
        headerHeight: header ? Math.round(header.getBoundingClientRect().height) : 0,
        clipped,
        ariaCurrent: document.querySelectorAll('header [aria-current="page"]').length,
      };
    });
    await page.addStyleTag({
      content:
        'html,body{height:auto!important;overflow:visible!important}' +
        'body>div{height:auto!important}' +
        '.subtle-scrollbar{overflow:visible!important}',
    });
    await page.waitForTimeout(150);
    await page.screenshot({ path: `${outDir}/${target.name}-${width}.png`, fullPage: true });
    const problems = [];
    if (status !== 200) problems.push(`HTTP ${status}`);
    if (metrics.docOverflow > 1) problems.push(`문서 가로 스크롤 ${metrics.docOverflow}px`);
    if (metrics.innerOverflow > 1) problems.push(`내부 스크롤 영역 가로 넘침 ${metrics.innerOverflow}px`);
    if (metrics.clipped.length > 0) problems.push(`요소 잘림: ${metrics.clipped.join(' | ')}`);
    if (metrics.text.trim().length < 50) problems.push('본문 비어 있음');
    for (const phrase of target.expect) {
      if (!metrics.text.includes(phrase)) problems.push(`'${phrase}' 없음`);
    }
    if (metrics.text.includes('MENU1')) problems.push('MENU1 잔재');
    if (target.name.startsWith('detail-') && metrics.text.includes('게시됨')) {
      problems.push('게시됨 칩 잔재');
    }
    if (target.name !== 'home' && metrics.ariaCurrent === 0) {
      problems.push('헤더 aria-current 없음');
    }
    if (width === 390 && metrics.headerHeight > 130) {
      problems.push(`모바일 헤더 높이 ${metrics.headerHeight}px (130 초과)`);
    }
    // 외부 리소스(폰트 CDN) 로드 실패 콘솔 메시지는 폴백이 있어 제외한다.
    const resourceErrors = consoleErrors.filter((e) => e.includes('Failed to load resource'));
    const otherErrors = consoleErrors.filter((e) => !e.includes('Failed to load resource'));
    const unexplainedResourceErrors = resourceErrors.length - externalFailures.length - failedRequests.length;
    if (otherErrors.length > 0) problems.push(`콘솔 에러: ${otherErrors.join(' | ')}`);
    if (unexplainedResourceErrors > 0) {
      problems.push(`콘솔 리소스 에러 ${unexplainedResourceErrors}건 (실패 요청으로 설명되지 않음)`);
    }
    if (failedRequests.length > 0) problems.push(`실패 요청: ${failedRequests.join(' | ')}`);
    if (externalFailures.length > 0) {
      console.log(`WARN ${target.name} ${width}px 외부 리소스 실패(폴백 동작): ${externalFailures.join(' | ')}`);
    }
    if (problems.length > 0) {
      failures += 1;
      console.log(`FAIL ${target.name} ${width}px: ${problems.join(', ')}`);
    } else {
      console.log(
        `PASS ${target.name} ${width}px (본문 ${metrics.text.trim().length}자, 헤더 ${metrics.headerHeight}px)`,
      );
    }
  }
  await context.close();
}
await browser.close();
console.log(`qa-final-boot-capture failures=${failures}`);
process.exit(failures === 0 ? 0 : 1);
