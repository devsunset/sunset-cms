import { describe, expect, it } from 'vitest';

import type { GeoScoreSummary } from '../types';
import {
  distinctGrades,
  engineLabel,
  filterScores,
  formatRate,
  gradeTone,
  parseCsvPreview,
  prettyJsonLd,
  scorePercent,
  severityTone,
  tokenUsagePercent,
} from './geo-logic';

describe('scorePercent / gradeTone', () => {
  it('백분율을 0~100으로 제한한다', () => {
    expect(scorePercent(80, 100)).toBe(80);
    expect(scorePercent(120, 100)).toBe(100);
    expect(scorePercent(-5, 100)).toBe(0);
    expect(scorePercent(10, 0)).toBe(0);
    expect(scorePercent(Number.NaN, 100)).toBe(0);
  });

  it('등급 문자열을 우선하고 없으면 백분율로 톤을 정한다', () => {
    expect(gradeTone('A', 10)).toBe('excellent');
    expect(gradeTone('b', 10)).toBe('good');
    expect(gradeTone('F', 95)).toBe('poor');
    expect(gradeTone('', 90)).toBe('excellent');
    expect(gradeTone('', 60)).toBe('fair');
    expect(gradeTone('', 0)).toBe('unknown');
  });
});

describe('formatRate / tokenUsagePercent', () => {
  it('0~1 비율과 0~100 백분율을 모두 표시한다', () => {
    expect(formatRate(0.253)).toBe('25.3%');
    expect(formatRate(1)).toBe('100.0%');
    expect(formatRate(42.5)).toBe('42.5%');
    expect(formatRate(Number.NaN)).toBe('-');
  });

  it('한도가 없으면 null을 반환한다', () => {
    expect(tokenUsagePercent(500, 1000)).toBe(50);
    expect(tokenUsagePercent(1500, 1000)).toBe(100);
    expect(tokenUsagePercent(500, null)).toBeNull();
    expect(tokenUsagePercent(null, 1000)).toBeNull();
  });
});

const SCORES: GeoScoreSummary[] = [
  {
    contentId: 1,
    title: '주택담보대출 가이드',
    totalScore: 90,
    maxScore: 100,
    grade: 'A',
    evaluatedAt: '2026-12-20T00:00:00Z',
  },
  {
    contentId: 2,
    title: '예금 금리 비교',
    totalScore: 40,
    maxScore: 100,
    grade: 'D',
    evaluatedAt: '2026-12-26T00:00:00Z',
  },
  {
    contentId: 3,
    title: '대출 한도 계산',
    totalScore: 70,
    maxScore: 100,
    grade: 'B',
    evaluatedAt: '2026-12-24T00:00:00Z',
  },
];

describe('filterScores / distinctGrades', () => {
  it('제목·ID 검색과 등급 필터를 적용한다', () => {
    expect(
      filterScores(SCORES, '대출', '', 'score-desc').map((s) => s.contentId),
    ).toEqual([1, 3]);
    expect(
      filterScores(SCORES, '2', '', 'score-desc').map((s) => s.contentId),
    ).toEqual([2]);
    expect(
      filterScores(SCORES, '', 'B', 'score-desc').map((s) => s.contentId),
    ).toEqual([3]);
  });

  it('점수·최근순 정렬을 적용한다', () => {
    expect(
      filterScores(SCORES, '', '', 'score-asc').map((s) => s.contentId),
    ).toEqual([2, 3, 1]);
    expect(
      filterScores(SCORES, '', '', 'recent').map((s) => s.contentId),
    ).toEqual([2, 3, 1]);
  });

  it('등급 목록을 등장 순서로 모은다', () => {
    expect(distinctGrades(SCORES)).toEqual(['A', 'D', 'B']);
  });
});

describe('parseCsvPreview', () => {
  it('헤더와 데이터 행을 파싱한다', () => {
    const preview = parseCsvPreview(
      'engine,queryText,cited\nCHATGPT,대출 금리,true\nGEMINI,예금 비교,false\n',
    );
    expect(preview.headers).toEqual(['engine', 'queryText', 'cited']);
    expect(preview.totalRows).toBe(2);
    expect(preview.rows[0]).toEqual(['CHATGPT', '대출 금리', 'true']);
    expect(preview.errors).toEqual([]);
  });

  it('따옴표 안 쉼표·이스케이프·CRLF·BOM을 처리한다', () => {
    const preview = parseCsvPreview(
      '\uFEFFengine,queryText\r\nCHATGPT,"금리, 한도 ""비교"""\r\n',
    );
    expect(preview.totalRows).toBe(1);
    expect(preview.rows[0]).toEqual(['CHATGPT', '금리, 한도 "비교"']);
  });

  it('빈 CSV와 열 수 불일치를 오류로 알린다', () => {
    expect(parseCsvPreview('').errors.length).toBeGreaterThan(0);
    const preview = parseCsvPreview('a,b\n1\n');
    expect(preview.errors.some((e) => e.includes('열 수'))).toBe(true);
  });

  it('미리보기 행 수를 제한한다', () => {
    const csv = ['a', ...Array.from({ length: 10 }, (_, i) => String(i))].join(
      '\n',
    );
    const preview = parseCsvPreview(csv, 3);
    expect(preview.totalRows).toBe(10);
    expect(preview.rows).toHaveLength(3);
  });
});

describe('기타 표시 로직', () => {
  it('엔진 라벨을 변환하고 모르는 값은 그대로 둔다', () => {
    expect(engineLabel('PERPLEXITY')).toBe('Perplexity');
    expect(engineLabel('UNKNOWN_ENGINE')).toBe('UNKNOWN_ENGINE');
  });

  it('JSON-LD 문자열·객체를 보기 좋게 만든다', () => {
    expect(prettyJsonLd('{"@type":"Article"}')).toContain('"@type": "Article"');
    expect(prettyJsonLd({ '@type': 'FAQPage' })).toContain('FAQPage');
    expect(prettyJsonLd('not json')).toBe('not json');
    expect(prettyJsonLd(null)).toBe('');
  });

  it('심각도 톤을 분류한다', () => {
    expect(severityTone('ERROR')).toBe('error');
    expect(severityTone('warning')).toBe('warning');
    expect(severityTone('INFO')).toBe('info');
  });
});
