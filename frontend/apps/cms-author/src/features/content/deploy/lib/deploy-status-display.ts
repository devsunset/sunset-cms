import {
  DEPLOY_QUEUE_REQUEST_TYPE_OPTIONS,
  DEPLOY_QUEUE_STATUS_OPTIONS,
} from '@/features/content/deploy/types';
import { codeLabel } from '@/shared/lib/status-labels';

export function deployRequestTypeLabel(code: string): string {
  const hit = DEPLOY_QUEUE_REQUEST_TYPE_OPTIONS.find((o) => o.value === code);
  return hit?.label ?? codeLabel(code);
}

/** 발행 취소·예약 취소 결재 — 라이브(마스터) 기준이며 Diff 비교 대상이 아님 */
export function isDeployCancelFlow(requestType: string): boolean {
  const t = requestType.trim().toUpperCase();
  return t === 'CANCEL' || t === 'SCHEDULE_CANCEL';
}

export function deployStatusLabel(code: string): string {
  const hit = DEPLOY_QUEUE_STATUS_OPTIONS.find((o) => o.value === code);
  // COMPLETED처럼 옵션에 없는 상태도 영문 코드 대신 한국어 라벨로 표시한다.
  return hit?.label ?? codeLabel(code);
}

export function deployRequestTypePillClassName(code: string): string {
  const klassByType: Record<string, string> = {
    DEPLOY: 'bg-accent text-foreground ring-border',
    // status(PROCESSING=violet)와 겹치지 않게 blue 계열 사용
    SCHEDULE_DEPLOY: 'bg-accent text-foreground ring-foreground/30',
    CANCEL: 'bg-accent text-foreground ring-border',
    // status 톤과 겹치지 않게 pink 계열 사용
    SCHEDULE_CANCEL: 'bg-accent text-foreground ring-border',
  };
  // eslint-disable-next-line security/detect-object-injection -- key is server enum code
  return klassByType[code] ?? 'bg-slate-50 text-slate-700 ring-slate-200';
}

export function deployStatusPillClassName(code: string): string {
  // DeployQueueSummaryCards 톤(amber/sky/emerald/rose/stone/violet/green/orange)과 동일하게 맞춤.
  const klassByStatus: Record<string, string> = {
    SUBMITTED: 'bg-muted text-amber-800 ring-border',
    IN_REVIEW: 'bg-accent text-foreground ring-border',
    APPROVED: 'bg-muted text-emerald-800 ring-border',
    REJECTED: 'bg-muted text-rose-800 ring-border',
    CANCELLED: 'bg-stone-50 text-stone-800 ring-stone-200',
    PROCESSING: 'bg-accent text-foreground ring-border',
    DONE: 'bg-muted text-emerald-800 ring-border',
    FAILED: 'bg-muted text-orange-800 ring-orange-200',
  };
  // eslint-disable-next-line security/detect-object-injection -- key is server enum code
  return klassByStatus[code] ?? 'bg-slate-50 text-slate-700 ring-slate-200';
}

