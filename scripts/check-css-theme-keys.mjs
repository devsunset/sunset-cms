#!/usr/bin/env node
/**
 * CSS 테마 키 누락 CI 검사.
 *
 * 단일 기준은 frontend/packages/cms-theme/src/css-theme-keys.ts다.
 * - 토큰(--sunset-*)이 공개 CSS에 기본값으로 정의되고 실제로 참조되는지
 * - 블록 20종·영역·화면 선택자가 공개 화면 소스에 실제로 붙어 있는지
 * - 관리자 가이드가 계약을 그대로 가져다 쓰는지(목록 복제 금지)
 * - 샘플 7종 이름·CSS 본문이 관리자(sample-themes.ts)와 백엔드
 *   시드(V4+V8+V10 마이그레이션)에서 글자까지 같은지, 허용 키만 쓰는지
 * - 테마 미적용 기본값이 계약 기본값과 같아 기존 화면이 유지되는지
 *
 * 사용법: node scripts/check-css-theme-keys.mjs (저장소 루트 기준)
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const errors = [];
const fail = (message) => errors.push(message);

function read(path) {
  return readFileSync(join(ROOT, path), 'utf8');
}

function walk(dir, extensions) {
  const out = [];
  for (const entry of readdirSync(join(ROOT, dir))) {
    const path = join(dir, entry);
    if (statSync(join(ROOT, path)).isDirectory()) {
      if (entry === 'node_modules' || entry === '.next') continue;
      out.push(...walk(path, extensions));
    } else if (extensions.some((ext) => entry.endsWith(ext))) {
      out.push(path);
    }
  }
  return out;
}

function readAll(paths) {
  return paths.map((path) => read(path)).join('\n');
}

// 1) 계약 파싱
const contract = read('frontend/packages/cms-theme/src/css-theme-keys.ts');
const tokenDefs = [
  ...contract.matchAll(
    /\{\s*key:\s*'(--sunset-[a-z0-9-]+)',[^}]*?defaultValue:\s*(?:'([^']*)'|"([^"]*)")/g,
  ),
].map((match) => ({ key: match[1], defaultValue: match[2] ?? match[3] }));
const selectors = [
  ...contract.matchAll(/selector:\s*'(\.sunset-(?:block|region|screen)-[a-z0-9-]+)'/g),
].map((match) => match[1]);
const blockSelectors = selectors.filter((s) => s.startsWith('.sunset-block-'));
const regionSelectors = selectors.filter((s) =>
  s.startsWith('.sunset-region-'),
);
const screenSelectors = selectors.filter((s) =>
  s.startsWith('.sunset-screen-'),
);
if (tokenDefs.length < 30) fail(`토큰 키가 너무 적습니다: ${tokenDefs.length}개`);
if (blockSelectors.length !== 20)
  fail(`블록 키는 20종이어야 합니다: ${blockSelectors.length}종`);
for (const required of [
  '.sunset-region-header',
  '.sunset-region-footer',
  '.sunset-region-gnb',
  '.sunset-region-lnb',
  '.sunset-region-main',
  '.sunset-region-article',
  '.sunset-region-banner',
  '.sunset-region-popup',
]) {
  if (!regionSelectors.includes(required))
    fail(`필수 영역 키 누락: ${required}`);
}
if (screenSelectors.length < 8)
  fail(`화면 키가 너무 적습니다: ${screenSelectors.length}종`);
for (const required of ['.sunset-screen-not-found', '.sunset-screen-error']) {
  if (!screenSelectors.includes(required))
    fail(`필수 화면 키 누락: ${required}`);
}

// 2) 토큰 기본값 정의 + 실제 참조
const themeCss = readAll([
  'frontend/packages/cms-theme/src/styles/sunset-design.css',
  'frontend/packages/cms-theme/src/styles/article.css',
  'frontend/apps/cms-publish/src/styles/globals.css',
]);
const publishSource = readAll(
  walk('frontend/apps/cms-publish/src', ['.ts', '.tsx', '.css']),
);
const pagesSource = readAll(walk('frontend/packages/cms-pages/src', ['.tsx']));
const blocksSource = readAll(
  walk('frontend/packages/cms-blocks/src', ['.ts', '.tsx', '.css']),
);
const publicSource = [publishSource, pagesSource, blocksSource, themeCss].join(
  '\n',
);
for (const { key } of tokenDefs) {
  if (!themeCss.includes(`${key}:`))
    fail(`토큰 기본값 정의 누락: ${key} (sunset-design/article/publish globals)`);
  if (!publicSource.includes(`var(${key}`))
    fail(`토큰이 공개 화면에서 참조되지 않습니다: ${key}`);
}

// 테마 미적용 회귀: 공개 기본값이 계약 기본값과 같아야 기존 화면이 유지된다.
const publishGlobals = read('frontend/apps/cms-publish/src/styles/globals.css');
for (const { key, defaultValue } of tokenDefs) {
  const match = publishGlobals.match(
    new RegExp(`${key.replaceAll('-', '\\-')}:\\s*([^;]+);`),
  );
  if (match && match[1].trim() !== defaultValue.trim()) {
    fail(
      `공개 기본값이 계약과 다릅니다(미적용 시 화면 변경): ${key} = ${match[1].trim()} (계약 ${defaultValue})`,
    );
  }
}

// 3) 영역·화면 선택자가 공개 소스에 실제로 붙어 있는지
for (const selector of [...regionSelectors, ...screenSelectors]) {
  const className = selector.slice(1);
  if (!publicSource.includes(className))
    fail(`선택자가 공개 화면에 없습니다: ${selector}`);
}

// 4) 블록 20종: 레지스트리 타입 -> 클래스 변환이 계약과 일치하고
//    렌더러가 루트 클래스 + data-sunset-block을 붙이는지
const manifests = read('frontend/packages/cms-blocks/src/generated/manifests.ts');
const typesMatch = manifests.match(/types:\s*\[([^\]]+)\]/);
const blockTypes = typesMatch
  ? [...typesMatch[1].matchAll(/'([A-Z_]+)'/g)].map((m) => m[1])
  : [];
if (blockTypes.length !== 20)
  fail(`블록 레지스트리 타입이 20종이 아닙니다: ${blockTypes.length}종`);
for (const type of blockTypes) {
  const className = `sunset-block-${type.toLowerCase().replaceAll('_', '-')}`;
  if (!blockSelectors.includes(`.${className}`))
    fail(`블록 타입 ${type}의 키가 계약에 없습니다: .${className}`);
}
for (const renderer of [
  'frontend/packages/cms-blocks/src/publish/ContentBlockRenderer.tsx',
  'frontend/packages/cms-blocks/src/publish/ClientContentBlockRenderer.tsx',
  'frontend/packages/cms-blocks/src/Dynamic.tsx',
]) {
  const source = read(renderer);
  // 래퍼 div가 아니라 실제 루트 요소에 붙이는 루트 계약(rootProps)인지 본다.
  if (!source.includes('sunsetBlockRootProps'))
    fail(`블록 루트 키를 붙이지 않습니다: ${renderer}`);
}

const blockRoot = read('frontend/packages/cms-blocks/src/publish/block-root.ts');
if (!blockRoot.includes('data-sunset-block') || !blockRoot.includes('sunset-block-'))
  fail('블록 루트 계약(block-root.ts)에 클래스/data 속성이 없습니다');

// 5) 관리자 가이드가 계약을 그대로 쓰는지(목록 복제 금지)
const guide = read(
  'frontend/apps/cms-author/src/features/site/css-themes/lib/css-theme-guide.ts',
);
for (const name of [
  'CSS_THEME_BLOCK_SELECTORS',
  'CSS_THEME_REGION_SELECTORS',
  'CSS_THEME_SCREEN_SELECTORS',
]) {
  if (!guide.includes(name)) fail(`가이드가 계약을 가져오지 않습니다: ${name}`);
}
const adminKeys = read(
  'frontend/apps/cms-author/src/features/site/css-themes/lib/css-theme-keys.ts',
);
if (!adminKeys.includes('CSS_THEME_TOKEN_DEFS'))
  fail('관리자 키 목록이 계약(CSS_THEME_TOKEN_DEFS)을 가져오지 않습니다');

// 6) 샘플 7종: 이름 순서·본문 동일성·허용 키만 사용
const EXPECTED_SAMPLE_NAMES = [
  '기본',
  '딥 네이비 기업형',
  '웜 페이퍼 매거진형',
  '모노크롬 미니멀형',
  '하이 콘트라스트 접근성형',
  '프리미엄 금융 포털형',
  '디지털 뱅킹형',
];
const sampleTs = read(
  'frontend/apps/cms-author/src/features/site/css-themes/lib/sample-themes.ts',
);
const adminSamples = [
  ...sampleTs.matchAll(
    /name:\s*['"]([^'"]+)['"],\s*\n\s*description:\s*['"]([^'"]+)['"],\s*\n\s*cssText:\s*`([\s\S]*?)`,/g,
  ),
].map((m) => ({ name: m[1], description: m[2], css: m[3] }));
// 시드 샘플은 V4(5종)와 V8(금융 샘플 2종)에서 순서대로 모은다.
const seedSamples = [];
for (const migration of [
  'V4__css_theme.sql',
  'V8__css_theme_finance_samples.sql',
]) {
  const seedSql = read(
    `backend/cms-infra/src/main/resources/db/migration/${migration}`,
  );
  seedSamples.push(
    ...[...seedSql.matchAll(/\('([^']+)',\s*'([^']+)',\s*\$css\$([\s\S]*?)\$css\$\)/g)].map(
      (m) => ({ name: m[1], description: m[2], css: m[3] }),
    ),
  );
}
// 이후 마이그레이션이 시드 샘플을 덧붙이거나(V6 등) 통째로 교체하는
// 경우(V10 금융형 고도화)까지 적용한 최종 본문으로 비교한다.
const migrationDir = 'backend/cms-infra/src/main/resources/db/migration';
const migrationFiles = readdirSync(join(ROOT, migrationDir))
  .filter((file) => /^V\d+__.*\.sql$/.test(file))
  .sort(
    (a, b) =>
      Number.parseInt(a.slice(1), 10) - Number.parseInt(b.slice(1), 10),
  );
for (const file of migrationFiles) {
  const version = Number.parseInt(file.slice(1), 10);
  if (version < 5) continue;
  const sql = read(`${migrationDir}/${file}`);
  for (const m of sql.matchAll(
    /css_body \|\| E'\\n([\s\S]*?)\\n'[\s\S]*?WHERE name = '([^']+)'/g,
  )) {
    const target = seedSamples.find((sample) => sample.name === m[2]);
    if (target) target.css += `\n${m[1]}\n`;
  }
  // 교체형 갱신: VALUES ('이름', '설명', $css$본문$css$) 행으로 기존
  // 시드 샘플을 덮는 마이그레이션은 최종 설명·본문으로 반영한다.
  if (version >= 10) {
    for (const m of sql.matchAll(
      /\('([^']+)',\s*'([^']+)',\s*\$css\$([\s\S]*?)\$css\$\)/g,
    )) {
      const target = seedSamples.find((sample) => sample.name === m[1]);
      if (target) {
        target.description = m[2];
        target.css = m[3];
      }
    }
  }
}
if (adminSamples.length !== 7)
  fail(`관리자 샘플이 7종이 아닙니다: ${adminSamples.length}종`);
if (seedSamples.length !== 7)
  fail(`백엔드 시드 샘플이 7종이 아닙니다: ${seedSamples.length}종`);
EXPECTED_SAMPLE_NAMES.forEach((name, index) => {
  if (adminSamples[index]?.name !== name)
    fail(`관리자 샘플 ${index + 1}번 이름이 다릅니다: ${adminSamples[index]?.name} != ${name}`);
  if (seedSamples[index]?.name !== name)
    fail(`시드 샘플 ${index + 1}번 이름이 다릅니다: ${seedSamples[index]?.name} != ${name}`);
  if (adminSamples[index] && seedSamples[index]) {
    if (adminSamples[index].css !== seedSamples[index].css)
      fail(`샘플 CSS 본문이 관리자/시드에서 다릅니다: ${name}`);
    if (adminSamples[index].description !== seedSamples[index].description)
      fail(`샘플 설명이 관리자/시드에서 다릅니다: ${name}`);
  }
});
const knownTokens = new Set(tokenDefs.map((def) => def.key));
const knownSelectors = new Set(selectors.map((s) => s.slice(1)));
for (const sample of adminSamples) {
  const css = sample.css.replace(/\/\*[\s\S]*?\*\//g, '');
  for (const match of css.matchAll(/(--[a-zA-Z][a-zA-Z0-9-]*)\s*:/g)) {
    if (!knownTokens.has(match[1]))
      fail(`샘플 '${sample.name}'이 허용되지 않은 토큰을 씁니다: ${match[1]}`);
  }
  for (const match of css.matchAll(/\.(-?[_a-zA-Z][_a-zA-Z0-9-]*)/g)) {
    if (match[1].startsWith('sunset-') && !knownSelectors.has(match[1]))
      fail(`샘플 '${sample.name}'이 허용되지 않은 선택자를 씁니다: .${match[1]}`);
  }
  // Zen Garden 조건: 토큰만이 아니라 영역·블록 선택자로 레이아웃을 바꾼다.
  const regionCount = [...css.matchAll(/\.sunset-region-/g)].length;
  const blockCount = [...css.matchAll(/\.sunset-block-/g)].length;
  if (sample.name !== '기본' && (regionCount < 4 || blockCount < 4)) {
    fail(
      `샘플 '${sample.name}'의 영역/블록 선택자가 부족합니다: 영역 ${regionCount}, 블록 ${blockCount}`,
    );
  }
}

if (errors.length > 0) {
  console.error(`CSS 테마 키 검사 실패 (${errors.length}건):`);
  for (const error of errors) console.error(`- ${error}`);
  process.exit(1);
}
console.log(
  `CSS 테마 키 검사 통과: 토큰 ${tokenDefs.length}개, 블록 ${blockSelectors.length}종, 영역 ${regionSelectors.length}종, 화면 ${screenSelectors.length}종, 샘플 7종 동일성 확인`,
);
