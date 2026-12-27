/**
 * GEO 화면 순수 로직 — 점수·등급 표시, 인용률 포맷, CSV 미리보기 파싱, 필터.
 * React·네트워크 의존이 없어 Vitest로 직접 검증한다.
 */

import type { GeoScoreSummary } from '../types';

/** AI 답변 엔진 선택지 (질의 세트·인용 기록·필터 공통). */
export const CITATION_ENGINES: readonly { value: string; label: string }[] = [
  { value: 'CHATGPT', label: 'ChatGPT' },
  { value: 'PERPLEXITY', label: 'Perplexity' },
  { value: 'GEMINI', label: 'Gemini' },
  { value: 'CLAUDE', label: 'Claude' },
  { value: 'OTHER', label: '기타' },
];

export function engineLabel(engine: string): string {
  const found = CITATION_ENGINES.find((e) => e.value === engine);
  return found ? found.label : engine;
}

/** AI 글쓰기 작업 종류. 백엔드 task 문자열과 1:1로 맞춘다. */
export const AI_TASKS: readonly {
  value: string;
  label: string;
  description: string;
}[] = [
  {
    value: 'SUMMARY',
    label: 'AI 요약',
    description: 'AI 답변에 인용되기 좋은 핵심 요약을 만듭니다.',
  },
  {
    value: 'FAQ',
    label: 'FAQ 생성',
    description: '본문에서 자주 묻는 질문과 답변 쌍을 만듭니다.',
  },
  {
    value: 'TITLE',
    label: '제목 제안',
    description: '검색·AI 인용에 유리한 제목 후보를 만듭니다.',
  },
  {
    value: 'DRAFT',
    label: '초안 작성',
    description: '주제와 근거를 바탕으로 콘텐츠 초안을 만듭니다.',
  },
];

export function aiTaskLabel(task: string): string {
  const found = AI_TASKS.find((t) => t.value === task);
  return found ? found.label : task;
}

/** 0~100 백분율. maxScore가 0 이하이거나 비정상이면 0. */
export function scorePercent(score: number, maxScore: number): number {
  if (!Number.isFinite(score) || !Number.isFinite(maxScore) || maxScore <= 0) {
    return 0;
  }
  const pct = (score / maxScore) * 100;
  return Math.min(100, Math.max(0, Math.round(pct)));
}

export type GradeTone = 'excellent' | 'good' | 'fair' | 'poor' | 'unknown';

/** 등급 문자열(A~F, EXCELLENT 등)과 백분율을 함께 보고 색상 톤을 정한다. */
export function gradeTone(grade: string, percent: number): GradeTone {
  const g = grade.trim().toUpperCase();
  if (g === 'A' || g === 'A+' || g === 'EXCELLENT' || g === 'S')
    return 'excellent';
  if (g === 'B' || g === 'GOOD') return 'good';
  if (g === 'C' || g === 'FAIR' || g === 'NORMAL') return 'fair';
  if (g === 'D' || g === 'E' || g === 'F' || g === 'POOR' || g === 'LOW')
    return 'poor';
  if (percent >= 85) return 'excellent';
  if (percent >= 70) return 'good';
  if (percent >= 50) return 'fair';
  if (percent > 0) return 'poor';
  return 'unknown';
}

export const GRADE_TONE_CLASS: Readonly<Record<GradeTone, string>> = {
  excellent: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  good: 'bg-blue-100 text-blue-800 border-blue-200',
  fair: 'bg-amber-100 text-amber-800 border-amber-200',
  poor: 'bg-rose-100 text-rose-800 border-rose-200',
  unknown: 'bg-slate-100 text-slate-600 border-slate-200',
};

export const GRADE_BAR_CLASS: Readonly<Record<GradeTone, string>> = {
  excellent: 'bg-emerald-500',
  good: 'bg-blue-500',
  fair: 'bg-amber-500',
  poor: 'bg-rose-500',
  unknown: 'bg-slate-400',
};

/**
 * 인용률 포맷. 백엔드가 0~1 비율로 줄 수도, 0~100 백분율로 줄 수도 있어
 * 1 이하이면 비율로 해석한다(단, 정확히 1은 100%).
 */
export function formatRate(rate: number): string {
  if (!Number.isFinite(rate)) return '-';
  const pct = rate <= 1 ? rate * 100 : rate;
  return `${pct.toFixed(1)}%`;
}

export function ratePercent(rate: number): number {
  if (!Number.isFinite(rate)) return 0;
  const pct = rate <= 1 ? rate * 100 : rate;
  return Math.min(100, Math.max(0, pct));
}

/** 토큰 사용률(0~100). 한도가 없으면 null. */
export function tokenUsagePercent(
  used: number | null | undefined,
  limit: number | null | undefined,
): number | null {
  if (
    used == null ||
    limit == null ||
    !Number.isFinite(used) ||
    !Number.isFinite(limit) ||
    limit <= 0
  ) {
    return null;
  }
  return Math.min(100, Math.max(0, Math.round((used / limit) * 100)));
}

export function formatNumber(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) return '-';
  return value.toLocaleString('ko-KR');
}

/** ISO 날짜·시각을 `YYYY-MM-DD HH:mm`으로. 파싱 실패 시 원본 반환. */
export function formatDateTime(value: string | null | undefined): string {
  if (value == null || value.trim().length === 0) return '-';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** 점수 목록 검색(제목·콘텐츠 ID)·등급 필터·정렬. */
export function filterScores(
  scores: readonly GeoScoreSummary[],
  keyword: string,
  gradeFilter: string,
  sort: 'score-desc' | 'score-asc' | 'recent',
): GeoScoreSummary[] {
  const kw = keyword.trim().toLowerCase();
  const filtered = scores.filter((s) => {
    if (gradeFilter.length > 0 && s.grade !== gradeFilter) return false;
    if (kw.length === 0) return true;
    return (
      s.title.toLowerCase().includes(kw) || String(s.contentId).includes(kw)
    );
  });
  const sorted = [...filtered];
  if (sort === 'score-desc') {
    sorted.sort(
      (a, b) =>
        scorePercent(b.totalScore, b.maxScore) -
        scorePercent(a.totalScore, a.maxScore),
    );
  } else if (sort === 'score-asc') {
    sorted.sort(
      (a, b) =>
        scorePercent(a.totalScore, a.maxScore) -
        scorePercent(b.totalScore, b.maxScore),
    );
  } else {
    sorted.sort((a, b) =>
      (b.evaluatedAt ?? '').localeCompare(a.evaluatedAt ?? ''),
    );
  }
  return sorted;
}

/** 점수 목록에 등장하는 등급 목록(필터 옵션용, 등장 순서 유지). */
export function distinctGrades(scores: readonly GeoScoreSummary[]): string[] {
  const seen: string[] = [];
  for (const s of scores) {
    if (s.grade && !seen.includes(s.grade)) seen.push(s.grade);
  }
  return seen;
}

export type CsvPreview = Readonly<{
  headers: readonly string[];
  rows: readonly (readonly string[])[];
  totalRows: number;
  errors: readonly string[];
}>;

/**
 * CSV 가져오기 전 미리보기 파싱. 따옴표로 감싼 필드·이스케이프("")·CRLF를 처리한다.
 * 실제 적재 검증은 백엔드가 하며, 여기서는 행 수·헤더·명백한 오류만 알려준다.
 */
export function parseCsvPreview(text: string, maxPreviewRows = 5): CsvPreview {
  const errors: string[] = [];
  const records: string[][] = [];
  let field = '';
  let record: string[] = [];
  let inQuotes = false;
  const src = text.replace(/^\uFEFF/, '');

  const pushField = () => {
    record.push(field);
    field = '';
  };
  const pushRecord = () => {
    pushField();
    if (record.some((c) => c.trim().length > 0)) {
      records.push(record);
    }
    record = [];
  };

  for (let i = 0; i < src.length; i += 1) {
    const ch = src.charAt(i);
    if (inQuotes) {
      if (ch === '"') {
        if (src.charAt(i + 1) === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      pushField();
    } else if (ch === '\n') {
      pushRecord();
    } else if (ch !== '\r') {
      field += ch;
    }
  }
  if (inQuotes) {
    errors.push('닫히지 않은 따옴표가 있습니다.');
  }
  if (field.length > 0 || record.length > 0) {
    pushRecord();
  }

  if (records.length === 0) {
    return {
      headers: [],
      rows: [],
      totalRows: 0,
      errors: [...errors, 'CSV 내용이 비어 있습니다.'],
    };
  }
  const headers = records[0].map((h) => h.trim());
  const dataRows = records.slice(1);
  const badRow = dataRows.findIndex((r) => r.length !== headers.length);
  if (badRow >= 0) {
    errors.push(
      `${badRow + 2}행의 열 수(${dataRows.at(badRow)?.length ?? 0})가 헤더(${headers.length})와 다릅니다.`,
    );
  }
  return {
    headers,
    rows: dataRows.slice(0, maxPreviewRows),
    totalRows: dataRows.length,
    errors,
  };
}

/** JSON-LD 본문을 보기 좋게. 문자열이면 JSON 파싱을 시도하고 실패 시 원본 반환. */
export function prettyJsonLd(jsonLd: unknown): string {
  if (jsonLd == null) return '';
  if (typeof jsonLd === 'string') {
    try {
      return JSON.stringify(JSON.parse(jsonLd) as unknown, null, 2);
    } catch {
      return jsonLd;
    }
  }
  try {
    return JSON.stringify(jsonLd, null, 2);
  } catch {
    return String(jsonLd);
  }
}

/** 배포 준비 이슈 심각도 톤. */
export function severityTone(severity: string): 'error' | 'warning' | 'info' {
  const s = severity.trim().toUpperCase();
  if (s === 'ERROR' || s === 'BLOCKER' || s === 'CRITICAL' || s === 'HIGH')
    return 'error';
  if (s === 'WARNING' || s === 'WARN' || s === 'MEDIUM') return 'warning';
  return 'info';
}
