'use client';

import { type ReactNode } from 'react';

import { IconX } from '@/shared/components/ui-icons';

type AdminScrollableModalCardProps = Readonly<{
  title: string;
  onClose: () => void;
  /** 본문(폼 필드) — 세로 스크롤 구간 */
  children: ReactNode;
  /** 하단 고정 액션 버튼 행(없으면 푸터 영역 미표시) */
  footer?: ReactNode;
  /** 카드 최대 높이(기본: 긴 등록 폼) */
  maxHeightClassName?: string;
}>;

/**
 * 긴 폼 모달: 뷰포트 안 `max-height` + 본문 스크롤 + 푸터 고정으로 저장 버튼이 항상 보이게 한다.
 */
export function AdminScrollableModalCard({
  title,
  onClose,
  children,
  footer,
  maxHeightClassName = 'max-h-[min(92dvh,52rem)]',
}: AdminScrollableModalCardProps) {
  return (
    <div
      className={`flex w-full flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xl ring-1 ring-amber-500/15 ${maxHeightClassName}`}
    >
      <div className="flex shrink-0 items-center justify-between border-b border-slate-200/80 bg-slate-50/80 px-5 py-3.5">
        <h3 className="text-base font-extrabold tracking-tight text-slate-900">{title}</h3>
        <button
          type="button"
          className="inline-flex items-center justify-center rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
          onClick={onClose}
          aria-label="닫기"
        >
          <IconX className="h-5 w-5" />
        </button>
      </div>
      <div className="min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-contain scroll-pb-8 px-4 pb-8 pt-3">
        {children}
      </div>
      {footer == null ? null : (
        <div className="flex shrink-0 flex-wrap justify-end gap-2 border-t border-slate-100 bg-white px-4 py-3">
          {footer}
        </div>
      )}
    </div>
  );
}
