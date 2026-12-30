'use client';

/**
 * 목록 **조건 필터**(Facet 집계와 연동). 부모가 `useAssetFacets`와 동일 스코프의 필터 상태를 넘긴다.
 * 데스크톱: 버튼 옆 팝오버(`role="dialog"`). 모바일: 하단 시트 + 배경 클릭으로 닫기.
 */
import { useEffect, useId, useRef, useState } from 'react';

import { ASSETS_LIST_COPYWRITING } from '@/features/assets/asset/lib/constants/assets-list-copywriting';
import type { AssetFacets } from '@/features/assets/asset/services/assets';
import { IconFilter, IconRotateCcw } from '@/shared/components/UiIcons';

import { Button, cn } from '@sunset/ui';

export type AssetFacetApprovalStatus = 'APPROVED' | 'REJECTED' | 'SUBMITTED' | 'NO_STATUS' | undefined;

export type AssetFacetFileType = 'IMAGES' | 'VIDEOS' | 'DOCUMENTS' | 'OTHER' | undefined;

export function FacetFilterInner(
  props: Readonly<{
    isLoading: boolean;
    data: AssetFacets | undefined;
    approvalStatus: AssetFacetApprovalStatus;
    fileType: AssetFacetFileType;
    mimeType: string | undefined;
    uploadedDateFrom: string | undefined;
    uploadedDateTo: string | undefined;
    toInclusiveYmd: (toExclusive: string | undefined) => string | undefined;
    onApprovalChange: (next: AssetFacetApprovalStatus) => void;
    onFileTypeChange: (next: AssetFacetFileType) => void;
    onMimeTypeChange: (next: string | undefined) => void;
    onUploadedDateRangeChange: (from: string | undefined, to: string | undefined) => void;
    onClear: () => void;
    showHeader: boolean;
    showClearButton?: boolean;
    /** 검색 패널 등에서 제목·부제를 바꿀 때 */
    headerTitleOverride?: string;
    /** 설정 시 화면에 부제로 표시(접근성용 `panelHint`와 중복 시 sr-only 생략) */
    headerSubtitleVisible?: string;
  }>,
) {
  const copy = ASSETS_LIST_COPYWRITING.facetFilter;
  const {
    isLoading,
    data,
    approvalStatus,
    fileType,
    mimeType,
    uploadedDateFrom,
    uploadedDateTo,
    toInclusiveYmd,
    onApprovalChange,
    onFileTypeChange,
    onMimeTypeChange,
    onUploadedDateRangeChange,
    onClear,
    showHeader,
    showClearButton = true,
    headerTitleOverride,
    headerSubtitleVisible,
  } = props;

  const headingText = headerTitleOverride ?? copy.panelTitle;
  const hintForScreenReader =
    headerSubtitleVisible != null && headerSubtitleVisible.length > 0 ? null : (
      <p className="sr-only">{copy.panelHint}</p>
    );

  const chipBtn = (active: boolean) =>
    cn(
      'inline-flex max-w-full min-h-0 items-center gap-1 rounded-md border px-2 py-0.5 text-left text-xs transition-colors',
      active
        ? 'border-foreground/40 bg-accent text-foreground'
        : 'border-slate-200/90 bg-white text-slate-700 hover:bg-slate-50',
    );

  return (
    <div className="flex max-h-[min(60vh,18rem)] flex-col">
      {showHeader ? (
        <div className="mb-2 flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2">
          <div className="min-w-0">
            <h3 className="text-xs font-semibold text-slate-800">{headingText}</h3>
            {headerSubtitleVisible != null && headerSubtitleVisible.length > 0 ? (
              <p className="mt-0.5 text-[11px] leading-snug text-slate-500">{headerSubtitleVisible}</p>
            ) : null}
            {hintForScreenReader}
          </div>
          {showClearButton ? (
            <Button
              variant="outline"
              size="sm"
              className="h-7 shrink-0 rounded-md px-2 text-xs"
              type="button"
              onClick={onClear}
            >
              <IconRotateCcw className="mr-1 h-4 w-4" aria-hidden />
              {copy.clearLabel}
            </Button>
          ) : null}
        </div>
      ) : null}
      {!showHeader && showClearButton ? (
        <div className="mb-2 flex shrink-0 justify-end border-b border-slate-100 pb-2">
          <Button
            variant="outline"
            size="sm"
            className="h-7 rounded-md px-2 text-xs"
            type="button"
            onClick={onClear}
          >
            <IconRotateCcw className="mr-1 h-4 w-4" aria-hidden />
            {copy.clearLabel}
          </Button>
        </div>
      ) : null}

      {isLoading ? (
        <div className="text-xs text-slate-500">집계 중…</div>
      ) : (
        <div className="min-h-0 flex-1 overflow-y-auto pr-0.5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div>
            <div className="mb-1 text-[11px] font-medium text-slate-500">상태</div>
            <div className="flex flex-wrap gap-1.5">
              {(data?.approvalStatus ?? []).map((it) => {
                const active = approvalStatus === it.value;
                return (
                  <button
                    key={it.value}
                    type="button"
                    className={chipBtn(active)}
                    onClick={() => {
                      const next = active
                        ? undefined
                        : (it.value as 'APPROVED' | 'REJECTED' | 'SUBMITTED' | 'NO_STATUS');
                      onApprovalChange(next);
                    }}
                  >
                    <span className="truncate" title={it.label}>{it.label}</span>
                    <span className="shrink-0 tabular-nums text-[10px] text-slate-500">{it.count}</span>
                  </button>
                );
              })}
            </div>
            </div>

            <div>
            <div className="mb-1 text-[11px] font-medium text-slate-500">유형</div>
            <div className="flex flex-wrap gap-1.5">
              {(data?.fileType ?? []).map((it) => {
                const active = fileType === it.value;
                return (
                  <button
                    key={it.value}
                    type="button"
                    className={chipBtn(active)}
                    onClick={() => {
                      const next = active
                        ? undefined
                        : (it.value as 'IMAGES' | 'VIDEOS' | 'DOCUMENTS' | 'OTHER');
                      onFileTypeChange(next);
                    }}
                  >
                    <span className="truncate" title={it.label}>{it.label}</span>
                    <span className="shrink-0 tabular-nums text-[10px] text-slate-500">{it.count}</span>
                  </button>
                );
              })}
            </div>
            </div>

            <div>
            <div className="mb-1 text-[11px] font-medium text-slate-500">MIME (Top)</div>
            <div className="flex flex-wrap gap-1.5">
              {(data?.mimeTypeTopN ?? []).map((it) => {
                const active = mimeType === it.value;
                return (
                  <button
                    key={it.value}
                    type="button"
                    className={chipBtn(active)}
                    onClick={() => {
                      const next = active ? undefined : it.value;
                      onMimeTypeChange(next);
                    }}
                  >
                    <span className="truncate" title={it.label}>{it.label}</span>
                    <span className="shrink-0 tabular-nums text-[10px] text-slate-500">{it.count}</span>
                  </button>
                );
              })}
            </div>
            </div>

            <div>
            <div className="mb-1 text-[11px] font-medium text-slate-500">업로드 기간</div>
            <div className="flex flex-wrap gap-1.5">
              {(data?.uploadedDateRangeBuckets ?? []).map((b) => {
                const nextToInclusive = toInclusiveYmd(b.to);
                const active = uploadedDateFrom === b.from && uploadedDateTo === nextToInclusive;
                return (
                  <button
                    key={b.value}
                    type="button"
                    className={chipBtn(active)}
                    onClick={() => {
                      if (active) {
                        onUploadedDateRangeChange(undefined, undefined);
                      } else {
                        onUploadedDateRangeChange(b.from, nextToInclusive);
                      }
                    }}
                  >
                    <span className="truncate" title={b.label}>{b.label}</span>
                    <span className="shrink-0 tabular-nums text-[10px] text-slate-500">{b.count}</span>
                  </button>
                );
              })}
            </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export function AssetFacetFilterPanel(
  props: Readonly<{
    facetsQuery: { isLoading: boolean; data?: AssetFacets };
    approvalStatus: AssetFacetApprovalStatus;
    fileType: AssetFacetFileType;
    mimeType: string | undefined;
    uploadedDateFrom: string | undefined;
    uploadedDateTo: string | undefined;
    toInclusiveYmd: (toExclusive: string | undefined) => string | undefined;
    onApprovalChange: (next: AssetFacetApprovalStatus) => void;
    onFileTypeChange: (next: AssetFacetFileType) => void;
    onMimeTypeChange: (next: string | undefined) => void;
    onUploadedDateRangeChange: (from: string | undefined, to: string | undefined) => void;
    onClearFacets: () => void;
    activeCount: number;
  }>,
) {
  const [open, setOpen] = useState(false);
  const [mobileUi, setMobileUi] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const panelId = useId();
  const copy = ASSETS_LIST_COPYWRITING.facetFilter;

  useEffect(() => {
    const mq = globalThis.matchMedia?.('(max-width: 1023px)');
    if (!mq) return;
    const apply = () => setMobileUi(mq.matches);
    apply();
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, []);

  useEffect(() => {
    if (!open || mobileUi) {
      return;
    }
    const onDocMouseDown = (e: MouseEvent) => {
      const el = rootRef.current;
      if (el != null && !el.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocMouseDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onDocMouseDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open, mobileUi]);

  useEffect(() => {
    if (!open || !mobileUi) {
      return;
    }
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open, mobileUi]);

  return (
    <>
      <div ref={rootRef} className="relative shrink-0">
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="rounded-lg"
          aria-expanded={open}
          aria-haspopup="dialog"
          aria-controls={open ? panelId : undefined}
          onClick={() => setOpen((v) => !v)}
        >
          <IconFilter className="mr-1 h-4 w-4" aria-hidden />
          <span>{copy.triggerLabel}</span>
          {props.activeCount > 0 ? (
            <span
              className={cn(
                'ml-1.5 inline-flex min-w-[1.125rem] items-center justify-center rounded-full bg-slate-800 px-1 py-0.5 text-[10px] font-semibold leading-none text-white',
              )}
            >
              {props.activeCount > 99 ? '99+' : props.activeCount}
            </span>
          ) : null}
        </Button>

        {!mobileUi && open ? (
          <dialog
            open
            id={panelId}
            aria-label={copy.panelTitle}
            className="absolute right-0 top-[calc(100%+0.375rem)] z-[60] m-0 w-[min(100vw-2rem,22rem)] max-w-none rounded-xl border border-slate-200 bg-white p-4 shadow-lg"
          >
            <FacetFilterInner
              isLoading={props.facetsQuery.isLoading}
              data={props.facetsQuery.data}
              approvalStatus={props.approvalStatus}
              fileType={props.fileType}
              mimeType={props.mimeType}
              uploadedDateFrom={props.uploadedDateFrom}
              uploadedDateTo={props.uploadedDateTo}
              toInclusiveYmd={props.toInclusiveYmd}
              onApprovalChange={props.onApprovalChange}
              onFileTypeChange={props.onFileTypeChange}
              onMimeTypeChange={props.onMimeTypeChange}
              onUploadedDateRangeChange={props.onUploadedDateRangeChange}
              onClear={props.onClearFacets}
              showHeader={false}
            />
          </dialog>
        ) : null}
      </div>

      {mobileUi && open ? (
        <div className="fixed inset-0 z-[65] lg:hidden">
          <button
            type="button"
            className="absolute inset-0 bg-black/40"
            aria-label={copy.closeSheet}
            onClick={() => setOpen(false)}
          />
          <dialog
            open
            id={panelId}
            aria-label={copy.panelTitle}
            aria-modal="true"
            className="absolute bottom-0 left-0 right-0 m-0 max-h-[min(88dvh,32rem)] max-w-none rounded-t-2xl border border-slate-200 bg-white p-4 pb-6 shadow-xl"
          >
            <div className="mx-auto mb-3 h-1.5 w-12 shrink-0 rounded-full bg-slate-200" aria-hidden="true" />
            <FacetFilterInner
              isLoading={props.facetsQuery.isLoading}
              data={props.facetsQuery.data}
              approvalStatus={props.approvalStatus}
              fileType={props.fileType}
              mimeType={props.mimeType}
              uploadedDateFrom={props.uploadedDateFrom}
              uploadedDateTo={props.uploadedDateTo}
              toInclusiveYmd={props.toInclusiveYmd}
              onApprovalChange={props.onApprovalChange}
              onFileTypeChange={props.onFileTypeChange}
              onMimeTypeChange={props.onMimeTypeChange}
              onUploadedDateRangeChange={props.onUploadedDateRangeChange}
              onClear={props.onClearFacets}
              showHeader
            />
          </dialog>
        </div>
      ) : null}
    </>
  );
}
