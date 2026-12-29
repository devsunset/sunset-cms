import { codeLabel } from '@/shared/lib/status-labels';

export const SERVICE_STATUS_LABELS: Record<string, string> = {
  UNPUBLISHED: '미발행',
  PUBLISHED: '발행',
  ARCHIVED: '보관',
};

export const WORKFLOW_STATUS_LABELS: Record<string, string> = {
  DRAFT: '초안',
  EDITING_IN_PROGRESS: '수정중',
  /** 활성 작업본은 있으나, 마지막 결재 반영 후 변경 사항이 없는 상태 */
  APPLIED: '반영완료',
  PENDING_APPROVAL: '승인 대기',
  REJECTED: '반려',
  SCHEDULED: '예약 발행',
  CANCELLED: '취소',
  MERGED: '발행 반영',
  SUPERSEDED: '대체됨',
};

export const SERVICE_STATUS_PREVIEW_TEXT: Record<string, string> = {
  UNPUBLISHED: '아직 사용자에게 노출되지 않은 상태입니다.\n검수/발행 전 내부 작성 단계입니다.',
  PUBLISHED: '발행 완료되어 사용자에게 노출 중인 상태입니다.',
  ARCHIVED: '운영 목록에서 보관 처리된 상태입니다. 기본 노출 대상에서 제외됩니다.',
};

export const WORKFLOW_STATUS_PREVIEW_TEXT: Record<string, string> = {
  DRAFT: '한 번도 발행되지 않은 초안 상태입니다.',
  EDITING_IN_PROGRESS: '저장된 작업본(활성 리비전)이 존재합니다.',
  APPLIED: '최근 결재 반영이 완료되어, 작업본이 라이브와 동일한 상태입니다.',
};

export function serviceStatusLabel(status: string | null | undefined): string {
  if (status == null || status.length === 0) {
    return '-';
  }
  switch (status) {
    case 'UNPUBLISHED':
      return SERVICE_STATUS_LABELS.UNPUBLISHED;
    case 'PUBLISHED':
      return SERVICE_STATUS_LABELS.PUBLISHED;
    case 'ARCHIVED':
      return SERVICE_STATUS_LABELS.ARCHIVED;
    default:
      // GENERAL 등 매핑에 없는 코드도 영문 원문 대신 한국어 라벨로 표시한다.
      return codeLabel(status);
  }
}

/** 워크플로 상태 배지 색상 (목록·편집 툴바 공통, 테이블 배지와 동일 팔레트). */
export function workflowStatusBadgeClassName(status: string | null | undefined): string {
  if (status == null || status.length === 0) {
    return 'bg-muted text-foreground border border-border';
  }
  switch (status) {
    case 'DRAFT':
      return 'bg-muted text-foreground border border-border';
    case 'EDITING_IN_PROGRESS':
      return 'bg-muted text-foreground border border-border';
    case 'APPLIED':
      return 'bg-muted text-foreground border border-border';
    case 'SCHEDULED':
      return 'bg-amber-100 text-amber-900 border border-amber-300';
    case 'PENDING_APPROVAL':
      return 'bg-sky-100 text-sky-900 border border-sky-300';
    default:
      // 미정의 코드는 알림·배지를 '수정중'과 동일 톤으로 표시(결재 상태는 Deploy 플로우가 담당).
      return 'bg-muted text-foreground border border-border';
  }
}

export function workflowStatusLabel(status: string | null | undefined): string {
  if (status == null || status.length === 0) {
    return '-';
  }
  switch (status) {
    case 'DRAFT':
      return WORKFLOW_STATUS_LABELS.DRAFT;
    case 'EDITING_IN_PROGRESS':
      return WORKFLOW_STATUS_LABELS.EDITING_IN_PROGRESS;
    case 'APPLIED':
      return WORKFLOW_STATUS_LABELS.APPLIED;
    case 'PENDING_APPROVAL':
      return WORKFLOW_STATUS_LABELS.PENDING_APPROVAL;
    case 'REJECTED':
      return WORKFLOW_STATUS_LABELS.REJECTED;
    case 'SCHEDULED':
      return WORKFLOW_STATUS_LABELS.SCHEDULED;
    case 'CANCELLED':
      return WORKFLOW_STATUS_LABELS.CANCELLED;
    case 'MERGED':
      return WORKFLOW_STATUS_LABELS.MERGED;
    case 'SUPERSEDED':
      return WORKFLOW_STATUS_LABELS.SUPERSEDED;
    default:
      return codeLabel(status);
  }
}

/** 편집 화면 워크플로 상태 셀렉트 옵션 순서 */
export const WORKFLOW_STATUS_SELECT_KEYS = [
  'DRAFT',
  'EDITING_IN_PROGRESS',
  'APPLIED',
] as const;

/** 옵션 라벨 중 최장 글자 수 + 여백(임시 UI, 셀렉트 화살표·패딩) */
export function workflowStatusSelectWidthCh(): number {
  let maxChars = 0;
  for (const key of WORKFLOW_STATUS_SELECT_KEYS) {
    const label = workflowStatusLabel(key);
    const len = [...label].length;
    if (len > maxChars) {
      maxChars = len;
    }
  }
  return maxChars + 4;
}
