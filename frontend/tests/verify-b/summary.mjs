import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

const dir = path.join(process.cwd(), 'test-results', 'verify-b');
const resultsPath = path.join(dir, 'results.json');
if (!existsSync(resultsPath)) {
  console.log('VERIFY-B summary: results.json 없음 (스윕 미실행)');
  process.exit(0);
}
const results = JSON.parse(readFileSync(resultsPath, 'utf8'));
const totals = new Map();
let actions = 0;
for (const r of results) {
  for (const a of r.actions) {
    actions += 1;
    totals.set(a.classification, (totals.get(a.classification) ?? 0) + 1);
  }
}
console.log(
  `VERIFY-B TOTAL screens=${results.length} actions=${actions} ` +
    [...totals.entries()].map(([k, v]) => `${k}=${v}`).join(' '),
);
console.log('| app | 화면 | 동작 | 버튼 | 입력 | 링크 | 분류 요약 |');
console.log('|---|---|---|---|---|---|---|');
for (const r of results) {
  const counts = new Map();
  for (const a of r.actions) {
    counts.set(a.classification, (counts.get(a.classification) ?? 0) + 1);
  }
  const summary = [...counts.entries()].map(([k, v]) => `${k}:${v}`).join(' ');
  console.log(
    `| ${r.app} | ${r.route} | ${r.actions.length} | ${r.buttonsFound} | ${r.inputsFound} | ${r.linksFound} | ${summary} |`,
  );
}
const badKinds = ['http-5xx', 'page-error', 'load-failed', 'modal-not-closed', 'click-failed', 'input-failed', 'value-not-stuck', 'no-response'];
console.log('VERIFY-B DEFECT-CANDIDATES');
for (const r of results) {
  for (const a of r.actions) {
    if (badKinds.includes(a.classification)) {
      console.log(
        `- ${r.app} ${r.route} [${a.kind}] "${a.label}" -> ${a.classification} ${a.detail ?? ''}`,
      );
    }
  }
  for (const e of r.pageErrors ?? []) {
    console.log(`- ${r.app} ${r.route} pageerror: ${e}`);
  }
}
const crudPath = path.join(dir, 'crud-results.json');
if (existsSync(crudPath)) {
  const crud = JSON.parse(readFileSync(crudPath, 'utf8'));
  console.log('VERIFY-B CRUD');
  for (const c of crud) {
    console.log(
      `- ${c.screen} value=${c.value} ` +
        c.steps.map((s) => `${s.step}:${s.ok ? 'ok' : 'FAIL'}`).join(' '),
    );
    for (const s of c.steps.filter((x) => !x.ok)) {
      console.log(`  FAIL ${s.step} ${s.detail}`);
    }
  }
}
