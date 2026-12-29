'use client';

/**
 * 자산 목록·저장소 탐색·검색·Facet·상세가 한 화면에 모여 있다.
 *
 * 읽는 순서(데이터 흐름):
 * 1. URL `searchParams` ↔ 로컬 필터 상태 동기화(새로고침·공유 링크 대응).
 * 2. 저장소 그룹·연·월·일 + Facet + 검색어 → `useAssets` / `useAssetFacets`에 같은 스코프로 전달.
 * 3. 왼쪽 레일: `useAssetFolders` 결과를 `buildEffectiveTree`로 트리 UI용 구조로 변환.
 * 4. 본문: 그리드·리스트, 선택 시 일괄 작업, 카드 클릭 시 상세 `AssetDetailsPanel`.
 *
 * API·쿼리스트링 의미는 `services/assets.ts`, React Query 키는 `hooks/useAssets.ts` 등과 대응한다.
 */
import { type ReactNode } from 'react';

import { IconCheck, IconChevronUp, IconRotateCcw, IconX } from '@/shared/components/ui-icons';
import { codeLabel } from '@/shared/lib/status-labels';


export type ToastVariant = 'success' | 'warning' | 'destructive';


export const COUNT_BADGE_BASE =
  'inline-flex min-w-7 items-center justify-center rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600';

export const COUNT_BADGE_ACTIVE = 'bg-blue-100 text-blue-700';

export type ApprovalBadgeSpec = Readonly<{
  label: string;
  className: string;
  Icon: (p: Readonly<{ className?: string }>) => ReactNode;
}>;

export function approvalBadgeSpec(
  statusRaw: string | null | undefined,
): ApprovalBadgeSpec {
  const s = (statusRaw ?? '').trim().toUpperCase();
  if (s === 'APPROVED') {
    return {
      label: '승인',
      className: 'border-emerald-200 bg-emerald-50 text-emerald-700',
      Icon: (p) => <IconCheck className={p.className} />,
    };
  }
  if (s === 'SUBMITTED') {
    return {
      label: '상신',
      className: 'border-indigo-200 bg-indigo-50 text-indigo-700',
      Icon: (p) => <IconChevronUp className={p.className} />,
    };
  }
  if (s === 'REJECTED') {
    return {
      label: '반려',
      className: 'border-rose-200 bg-rose-50 text-rose-700',
      Icon: (p) => <IconX className={p.className} />,
    };
  }
  if (s === 'PENDING' || s === '') {
    return {
      label: '대기',
      className: 'border-slate-200 bg-slate-50 text-slate-700',
      Icon: (p) => <IconRotateCcw className={p.className} />,
    };
  }
  return {
    label: statusRaw?.trim() ? codeLabel(statusRaw) : '기타',
    className: 'border-slate-200 bg-white text-slate-700',
    Icon: (p) => <IconRotateCcw className={p.className} />,
  };
}

export function ApprovalStatusBadge(
  props: Readonly<{ status: string | null | undefined; size?: 'sm' | 'xs' }>,
) {
  const spec = approvalBadgeSpec(props.status);
  const size = props.size ?? 'sm';
  const cls =
    size === 'xs' ? 'h-6 gap-1 px-2 text-[11px]' : 'h-7 gap-1.5 px-2.5 text-xs';
  return (
    <span
      className={`inline-flex items-center rounded-full border ${spec.className} ${cls} font-medium`}
      aria-label={`승인 상태: ${spec.label}`}
      title={props.status ?? undefined}
    >
      {spec.Icon({ className: size === 'xs' ? 'h-3.5 w-3.5' : 'h-4 w-4' })}
      <span>{spec.label}</span>
    </span>
  );
}
