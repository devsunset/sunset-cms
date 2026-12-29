import { workflowStatusLabel } from '@/features/content/content/lib/content-status';
import type {
  ContentRevisionResponse,
} from '@/features/content/types/content';

/**
 * 예약 발행·만료·리비전 UI 공용 로직.
 *
 * 서버는 타임존 없는 LocalDateTime을 받는다. 운영자 브라우저의 로컬 시각을
 * 그대로 보내며(서버와 같은 시간대 운영 전제), 화면 표시는 로컬 기준으로 한다.
 */

function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

/** 서버 ISO 문자열 → `datetime-local` 입력값(로컬 기준). 없거나 잘못되면 ''. */
export function toDatetimeLocalValue(
  iso: string | null | undefined,
): string {
  if (iso == null || iso.trim().length === 0) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return (
    `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}` +
    `T${pad2(date.getHours())}:${pad2(date.getMinutes())}`
  );
}

/** `datetime-local` 입력값 → 서버 전송용 ISO local date-time(초 포함). */
export function fromDatetimeLocalValue(value: string): string | null {
  const trimmed = value.trim();
  if (trimmed.length === 0) return null;
  const date = new Date(trimmed);
  if (Number.isNaN(date.getTime())) return null;
  return (
    `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}` +
    `T${pad2(date.getHours())}:${pad2(date.getMinutes())}:${pad2(date.getSeconds())}`
  );
}

function parseTime(value: string | null | undefined): number | null {
  if (value == null || value.trim().length === 0) return null;
  const time = new Date(value).getTime();
  return Number.isNaN(time) ? null : time;
}

/**
 * 예약 발행 시각 검증. 서버 규칙(미래 시각, 만료보다 이전)을 먼저 알린다.
 * 문제가 없으면 null.
 */
export function validateScheduleValue(
  value: string,
  expiresAtIso: string | null | undefined,
  now: Date = new Date(),
): string | null {
  const scheduled = parseTime(fromDatetimeLocalValue(value));
  if (scheduled == null) return '예약 발행 시각을 지정하세요.';
  if (scheduled <= now.getTime()) {
    return '예약 발행 시각은 현재보다 이후여야 합니다.';
  }
  const expires = parseTime(expiresAtIso);
  if (expires != null && expires <= scheduled) {
    return '만료 시각이 예약 발행 시각보다 이후여야 합니다. 만료 시각을 먼저 조정하세요.';
  }
  return null;
}

/**
 * 만료 시각 검증. 빈 값은 "해제"라 허용한다. 문제가 없으면 null.
 */
export function validateExpiresValue(
  value: string,
  scheduledPublishAtIso: string | null | undefined,
  now: Date = new Date(),
): string | null {
  if (value.trim().length === 0) return null;
  const expires = parseTime(fromDatetimeLocalValue(value));
  if (expires == null) return '만료 시각 형식이 올바르지 않습니다.';
  if (expires <= now.getTime()) {
    return '만료 시각은 현재보다 이후여야 합니다.';
  }
  const scheduled = parseTime(scheduledPublishAtIso);
  if (scheduled != null && expires <= scheduled) {
    return '만료 시각이 예약 발행 시각보다 이후여야 합니다.';
  }
  return null;
}

/** 현재 예약 중인 리비전(있으면). 목록은 버전 최신순으로 온다. */
export function findScheduledRevision(
  revisions: readonly ContentRevisionResponse[],
): ContentRevisionResponse | null {
  return (
    revisions.find(
      (revision) =>
        revision.workflowStatus === 'SCHEDULED' &&
        revision.scheduledPublishAt != null,
    ) ?? null
  );
}

export type RevisionFieldDiffRow = Readonly<{
  label: string;
  from: string;
  to: string;
  changed: boolean;
}>;

function displayValue(value: string | null | undefined): string {
  return value != null && value.trim().length > 0 ? value : '—';
}

function displayDateTime(value: string | null | undefined): string {
  if (value == null || value.trim().length === 0) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return (
    `${date.getFullYear()}.${pad2(date.getMonth() + 1)}.${pad2(date.getDate())} ` +
    `${pad2(date.getHours())}:${pad2(date.getMinutes())}`
  );
}

/** 두 리비전의 주요 필드 비교 행(본문 메타데이터는 별도 JSON Diff로 본다). */
export function diffRevisionFields(
  from: ContentRevisionResponse,
  to: ContentRevisionResponse,
): RevisionFieldDiffRow[] {
  const rows: Array<Readonly<{ label: string; from: string; to: string }>> = [
    { label: '제목', from: displayValue(from.title), to: displayValue(to.title) },
    { label: '슬러그', from: displayValue(from.slug), to: displayValue(to.slug) },
    {
      label: '워크플로 상태',
      from: workflowStatusLabel(from.workflowStatus),
      to: workflowStatusLabel(to.workflowStatus),
    },
    {
      label: '버전',
      from: from.version === null || from.version === undefined ? '—' : `v${from.version}`,
      to: to.version === null || to.version === undefined ? '—' : `v${to.version}`,
    },
    {
      label: '예약 발행 시각',
      from: displayDateTime(from.scheduledPublishAt),
      to: displayDateTime(to.scheduledPublishAt),
    },
    {
      label: '만료 시각',
      from: displayDateTime(from.expiresAt),
      to: displayDateTime(to.expiresAt),
    },
    {
      label: '수정 시각',
      from: displayDateTime(from.updatedAt),
      to: displayDateTime(to.updatedAt),
    },
  ];
  return rows.map((row) => ({ ...row, changed: row.from !== row.to }));
}

/** 비교 선택 두 건을 오래된 쪽(from)·새 쪽(to)으로 정렬한다. */
export function orderRevisionPair(
  a: ContentRevisionResponse,
  b: ContentRevisionResponse,
): readonly [ContentRevisionResponse, ContentRevisionResponse] {
  const versionA = a.version ?? 0;
  const versionB = b.version ?? 0;
  if (versionA !== versionB) return versionA < versionB ? [a, b] : [b, a];
  return a.id < b.id ? [a, b] : [b, a];
}
