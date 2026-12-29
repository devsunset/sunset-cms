'use client';

/**
 * 자산 **상세·메타데이터 편집** 슬라이드/패널.
 *
 * - 탭: 기본/고급/태그/버전 — 스키마는 MIME별 `useAssetMetadataSchema`로 결정된다.
 * - 저장은 `useUpdateAsset`(PATCH). 권한·토스트는 RBAC·Toast 규칙 따름.
 * - `AssetVersionPanelSection`은 버전 탭 본문(같은 feature).
 */
import { useEffect, useMemo, useState } from 'react';

import type { AssetCategoryItem } from '@/features/assets/categories/types';
import { formatBytes } from '@/features/assets/constants/asset-upload-policy';
import { type AssetResponse } from '@/features/assets/types/asset';
import { IconChevronDown, IconChevronUp } from '@/shared/components/ui-icons';

import { approvalStatusDisplay } from './AssetComplianceWorkflow';
import { processingStateDisplay } from './AssetDetailPanelChrome';

import { Input, Select } from '@sunset/ui';

export function AssetPinnedKeyInfoSection({
  asset,
  canEdit,
  updatePending,
  title,
  setTitle,
  description,
  setDescription,
  altText,
  setAltText,
  categoryId,
  setCategoryId,
  assetCategories,
}: Readonly<{
  asset: AssetResponse;
  canEdit: boolean;
  updatePending: boolean;
  title: string;
  setTitle: (v: string) => void;
  description: string;
  setDescription: (v: string) => void;
  altText: string;
  setAltText: (v: string) => void;
  categoryId: string;
  setCategoryId: (v: string) => void;
  assetCategories: readonly AssetCategoryItem[];
}>) {
  const [keyInfoOpen, setKeyInfoOpen] = useState(false);
  const [resolvedDim, setResolvedDim] = useState<Readonly<{ w: number; h: number }> | null>(null);
  const sizeText = `${formatBytes(asset.fileSize)} (${asset.fileSize.toLocaleString()} bytes)`;
  const dimFromAsset = useMemo(
    () =>
      asset.width != null && asset.height != null && asset.width > 0 && asset.height > 0
        ? { w: asset.width, h: asset.height }
        : null,
    [asset.height, asset.width],
  );
  let dimText: string | null = null;
  if (dimFromAsset != null) {
    dimText = `${dimFromAsset.w} × ${dimFromAsset.h}px`;
  } else if (resolvedDim != null) {
    dimText = `${resolvedDim.w} × ${resolvedDim.h}px`;
  }
  // 원본 코드는 title로만 남기고 화면에는 한국어 라벨만 표시한다.
  const approvalText = asset.approvalStatus?.trim()
    ? approvalStatusDisplay(asset.approvalStatus)
    : '—';
  const processingText = asset.processingState?.trim()
    ? processingStateDisplay(asset.processingState)
    : '—';

  useEffect(() => {
    setResolvedDim(null);
    if (dimFromAsset != null) return;
    const mimeLower = (asset.mimeType ?? '').toLowerCase();
    const canProbeDim = mimeLower.startsWith('image/') && !mimeLower.includes('svg');
    if (canProbeDim) {
      let cancelled = false;
      const img = new globalThis.Image();
      img.onload = () => {
        if (cancelled) return;
        const w = img.naturalWidth;
        const h = img.naturalHeight;
        if (typeof w === 'number' && typeof h === 'number' && w > 0 && h > 0) {
          setResolvedDim({ w, h });
        }
      };
      img.onerror = () => {
        // ignore: 원본 URL 접근 불가/비이미지 등은 원본 크기 미표시로 유지
      };
      img.src = `/api/admin/assets/${asset.id}/original`;
      return () => {
        cancelled = true;
      };
    }
  }, [asset.id, asset.mimeType, dimFromAsset]);

  const approvalBadgeClass = (() => {
    const st = (asset.approvalStatus ?? '').trim().toUpperCase();
    if (st === 'APPROVED') return 'border-emerald-200 bg-emerald-50 text-emerald-800';
    if (st === 'REJECTED') return 'border-rose-200 bg-rose-50 text-rose-800';
    if (st === 'SUBMITTED') return 'border-amber-200 bg-amber-50 text-amber-900';
    return 'border-slate-200 bg-slate-50 text-slate-700';
  })();

  const processingBadgeClass = (() => {
    const st = (asset.processingState ?? '').trim().toUpperCase();
    if (st === 'PROCESSED') return 'border-emerald-200 bg-emerald-50 text-emerald-800';
    if (st === 'FAILED') return 'border-rose-200 bg-rose-50 text-rose-800';
    if (st === 'PROCESSING') return 'border-amber-200 bg-amber-50 text-amber-900';
    return 'border-slate-200 bg-slate-50 text-slate-700';
  })();

  const kvLabelClass = 'text-[11px] font-medium text-slate-500';
  const kvValueClass = 'mt-0.5 break-all text-sm font-semibold text-slate-900';
  const keyInfoRegionId = `asset-key-info-${asset.id}`;

  return (
    <div className="shrink-0 border-b border-slate-100 px-4 py-3">
      <div>
        <div className="flex items-center justify-between">
          <p className="text-sm font-semibold text-slate-900">표시 정보</p>
        </div>
        <div className="mt-2 grid gap-2 rounded-xl border border-slate-200 bg-slate-50/50 p-3">
          <div className="rounded-lg border border-slate-200 bg-white p-2.5">
            <div className={kvLabelClass}>제목</div>
            <Input
              className="mt-1 h-9 w-full rounded-md border border-slate-200 px-2 text-sm outline-none focus:ring-2 focus:ring-ring"
              value={title}
              maxLength={500}
              onChange={(e) => setTitle(e.target.value)}
              disabled={!canEdit || updatePending}
            />
            <p className="mt-1 text-right text-xs text-slate-500">{title.trim().length} / 500</p>
          </div>

          <div className="rounded-lg border border-slate-200 bg-white p-2.5">
            <div className={kvLabelClass}>설명</div>
            <textarea
              className="mt-1 w-full min-h-[3.5rem] rounded-md border border-slate-200 px-2 py-1.5 text-sm outline-none focus:ring-2 focus:ring-ring"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              disabled={!canEdit || updatePending}
            />
          </div>

          <div className="rounded-lg border border-slate-200 bg-white p-2.5">
            <div className={kvLabelClass}>대체 텍스트 (alt)</div>
            <textarea
              className="mt-1 w-full min-h-[3.5rem] rounded-md border border-slate-200 px-2 py-1.5 text-sm outline-none focus:ring-2 focus:ring-ring"
              value={altText}
              maxLength={500}
              onChange={(e) => setAltText(e.target.value)}
              disabled={!canEdit || updatePending}
            />
            <p className="mt-1 text-right text-xs text-slate-500">{altText.trim().length} / 500</p>
          </div>

          <div className="rounded-lg border border-slate-200 bg-white p-2.5">
            <label htmlFor={`asset-category-${asset.id}`} className={kvLabelClass}>
              자산 분류
            </label>
            <Select
              id={`asset-category-${asset.id}`}
              className="mt-1 h-9 w-full rounded-md border border-slate-200 px-2 text-sm outline-none focus:ring-2 focus:ring-ring"
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              disabled={!canEdit || updatePending}
            >
              <option value="">미분류</option>
              {assetCategories.map((category) => (
                <option
                  key={category.id}
                  value={String(category.id)}
                  disabled={!category.active && String(category.id) !== categoryId}
                >
                  {category.active ? category.name : `${category.name} (미사용)`}
                </option>
              ))}
              {categoryId.length > 0 &&
              !assetCategories.some((category) => String(category.id) === categoryId) ? (
                <option value={categoryId}>
                  {asset.categoryName ?? `분류 #${categoryId}`}
                </option>
              ) : null}
            </Select>
          </div>
        </div>
      </div>

      <div className="mt-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            className="inline-flex items-center gap-1.5 rounded-md px-1.5 py-1 text-sm font-semibold text-slate-900 hover:bg-slate-50"
            aria-expanded={keyInfoOpen}
            aria-controls={keyInfoRegionId}
            onClick={() => setKeyInfoOpen((v) => !v)}
          >
            기본정보
            {keyInfoOpen ? (
              <IconChevronUp className="h-4 w-4 text-slate-500" />
            ) : (
              <IconChevronDown className="h-4 w-4 text-slate-500" />
            )}
          </button>
          <div className="flex flex-wrap items-center justify-end gap-2">
            <span
              className={`inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-semibold ${approvalBadgeClass}`}
              title={asset.approvalStatus ?? undefined}
            >
              승인: {approvalText}
            </span>
            <span
              className={`inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-semibold ${processingBadgeClass}`}
              title={asset.processingState ?? undefined}
            >
              처리: {processingText}
            </span>
          </div>
        </div>

        {keyInfoOpen ? (
          <div
            id={keyInfoRegionId}
            className="mt-2 rounded-xl border border-slate-200 bg-slate-50/50 p-3"
          >
            <div className="grid gap-2 sm:grid-cols-2">
            <div className="rounded-lg border border-slate-200 bg-white p-2.5">
              <div className={kvLabelClass}>자산 ID</div>
              <div className={kvValueClass}>{asset.id}</div>
            </div>
            <div className="rounded-lg border border-slate-200 bg-white p-2.5">
              <div className={kvLabelClass}>저장소</div>
              <div className={kvValueClass}>{asset.groupCode ?? '—'}</div>
            </div>
            <div className="rounded-lg border border-slate-200 bg-white p-2.5 sm:col-span-2">
              <div className={kvLabelClass}>파일명</div>
              <div className={kvValueClass}>{asset.originalName}</div>
            </div>
            <div className="rounded-lg border border-slate-200 bg-white p-2.5 sm:col-span-2">
              <div className={kvLabelClass}>file_key</div>
              <div className={kvValueClass}>{asset.fileKey}</div>
            </div>
            <div className="rounded-lg border border-slate-200 bg-white p-2.5">
              <div className={kvLabelClass}>MIME 유형</div>
              <div className={kvValueClass}>{asset.mimeType ?? '—'}</div>
            </div>
            <div className="rounded-lg border border-slate-200 bg-white p-2.5">
              <div className={kvLabelClass}>파일 크기</div>
              <div className={kvValueClass}>{sizeText}</div>
            </div>
            <div className="rounded-lg border border-slate-200 bg-white p-2.5">
              <div className={kvLabelClass}>업로드일</div>
              <div className={kvValueClass}>{asset.uploadedDate ?? '—'}</div>
            </div>
            <div className="rounded-lg border border-slate-200 bg-white p-2.5">
              <div className={kvLabelClass}>원본 크기</div>
              <div className={kvValueClass}>{dimText ?? '—'}</div>
            </div>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
