'use client';

/**
 * 자산 **상세·메타데이터 편집** 슬라이드/패널.
 *
 * - 탭: 기본/고급/태그/버전 — 스키마는 MIME별 `useAssetMetadataSchema`로 결정된다.
 * - 저장은 `useUpdateAsset`(PATCH). 권한·토스트는 RBAC·Toast 규칙 따름.
 * - `AssetVersionPanelSection`은 버전 탭 본문(같은 feature).
 */

import { type AssetResponse } from '@/features/assets/asset/types/asset';
import { IconRotateCcw } from '@/shared/components/UiIcons';

import { Button } from '@sunset/ui';

export type PreviewOption = Readonly<{ variant: string; label: string }>;

export function appendDerivativePreviewOptions(
  derivatives: unknown,
  out: PreviewOption[],
  seen: Set<string>,
): void {
  if (!Array.isArray(derivatives)) {
    return;
  }
  for (const d of derivatives) {
    if (typeof d !== 'object' || d === null) {
      continue;
    }
    const rec = d as Record<string, unknown>;
    const key = rec.key;
    if (typeof key !== 'string' || !key.includes('/')) {
      continue;
    }
    const last = key.split('/').pop() ?? '';
    if (!last || seen.has(last)) {
      continue;
    }
    seen.add(last);
    const kind = rec.kind;
    const w = rec.width;
    const h = rec.height;
    let label = last;
    if (kind === 'upload_webp') {
      label = 'WebP 사본';
    } else if (kind === 'video_poster') {
      label = '포스터 썸네일';
    } else if (kind === 'video_playback') {
      label = '재생용 MP4';
    } else if (typeof w === 'number' && typeof h === 'number') {
      label = `${w} × ${h}`;
    }
    out.push({ variant: last, label });
  }
}

export function appendRenditionPreviewOptions(renditions: unknown, out: PreviewOption[], seen: Set<string>): void {
  // rendition profile(pc/mobile) 변형은 현재 미사용.
  if (renditions == null || out == null || seen == null) {
    return;
  }
}

export function buildPreviewOptions(asset: AssetResponse): PreviewOption[] {
  const out: PreviewOption[] = [{ variant: 'original', label: '원본' }];
  const seen = new Set<string>(['original']);
  const tech = asset.technicalMetadata;
  if (tech == null || typeof tech !== 'object' || Array.isArray(tech)) {
    return out;
  }
  appendDerivativePreviewOptions(tech.derivatives, out, seen);
  appendRenditionPreviewOptions(tech.renditions, out, seen);
  return out;
}

export function buildPreviewUrl(
  canImagePreview: boolean,
  assetId: number,
  previewVariant: string,
): string | null {
  if (!canImagePreview) return null;
  if (previewVariant === 'original') return `/api/admin/assets/${assetId}/original`;
  const enc = encodeURIComponent(previewVariant);
  return `/api/admin/assets/${assetId}/renditions/${enc}`;
}

/** 버전 탭에서 선택한 과거 버전 원본 — 현재 마스터와 동일하게 302 스토리지 URL */

/** 버전 탭에서 선택한 과거 버전 원본 — 현재 마스터와 동일하게 302 스토리지 URL */
export function buildVersionOriginalPreviewUrl(assetId: number, versionNo: number): string {
  return `/api/admin/assets/${assetId}/versions/${versionNo}/original`;
}

export function previewVariantLabel(options: readonly PreviewOption[], previewVariant: string): string {
  const hit = options.find((o) => o.variant === previewVariant);
  return hit == null ? previewVariant : hit.label;
}

/** 렌디션 실패 시 서버가 `technical_metadata.processor.lastError`에 남긴 요약 */

/** 렌디션 실패 시 서버가 `technical_metadata.processor.lastError`에 남긴 요약 */
export function renditionFailureLastError(technical: Record<string, unknown> | undefined): string | null {
  if (technical == null) return null;
  const proc = technical.processor;
  if (typeof proc !== 'object' || proc === null || Array.isArray(proc)) return null;
  const lastError = (proc as Record<string, unknown>).lastError;
  return typeof lastError === 'string' && lastError.trim().length > 0 ? lastError.trim() : null;
}

export function AssetPreviewSection({
  asset,
  canImagePreview,
  previewVariant,
  onSelectPreviewVariant,
  previewFocusVersionNo,
  onClearVersionPreview,
}: Readonly<{
  asset: AssetResponse;
  canImagePreview: boolean;
  previewVariant: string;
  onSelectPreviewVariant: (v: string) => void;
  previewFocusVersionNo: number | null;
  onClearVersionPreview: () => void;
}>) {
  if (!canImagePreview) return null;

  const previewOptions = buildPreviewOptions(asset);

  const selectPreviewVariant = (next: string) => {
    onClearVersionPreview();
    onSelectPreviewVariant(next);
  };

  return (
    <div className="shrink-0 border-b border-slate-100 px-4 py-3">
      {previewFocusVersionNo == null ? null : (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-md border border-border bg-muted px-2.5 py-2 text-xs text-foreground">
          <span>
            과거 버전 <strong className="font-semibold">v{previewFocusVersionNo}</strong> 미리보기 — 오른쪽 패널에 표시됩니다.
          </span>
          <button
            type="button"
            className="inline-flex shrink-0 items-center gap-1 rounded-md border border-border bg-white px-2 py-0.5 text-xs font-medium text-foreground hover:bg-muted"
            onClick={() => {
              onClearVersionPreview();
              onSelectPreviewVariant('original');
            }}
          >
            <IconRotateCcw className="h-3.5 w-3.5" />
            현재 원본으로
          </button>
        </div>
      )}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs font-medium text-slate-700">미리보기</p>
        <div className="min-w-0 max-w-full overflow-x-auto">
          <div className="flex w-max min-w-0 flex-nowrap items-center gap-1 pb-0.5">
            {previewOptions.map((opt) => (
              <button
                key={opt.variant}
                type="button"
                className={`shrink-0 rounded-md border px-2 py-1 text-xs ${
                  previewVariant === opt.variant
                    ? 'border-slate-300 bg-slate-100 text-slate-900'
                    : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
                aria-pressed={previewVariant === opt.variant}
                onClick={() => selectPreviewVariant(opt.variant)}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>
      {asset.processingState === 'PROCESSING' ? (
        <p className="mt-2 text-xs text-amber-700">
          처리 중: 동영상 포스터·재생용 사본 또는 렌디션 생성이 끝나면 미리보기가 표시됩니다.
        </p>
      ) : null}
    </div>
  );
}

export function RenditionFailureBanner({
  assetLabel,
  assetId,
  renditionErr,
  isSuperAdmin,
  canRenditionReprocess,
  reprocessPending,
  onReprocess,
}: Readonly<{
  assetLabel: string;
  assetId: number;
  renditionErr: string | null;
  isSuperAdmin: boolean;
  canRenditionReprocess: boolean;
  reprocessPending: boolean;
  onReprocess: () => void;
}>) {
  return (
    <div className="shrink-0 border-b border-slate-100 px-4 py-3">
      <div className="space-y-2">
        <p className="text-xs text-red-700">
          렌디션 처리에 실패했습니다. 문제가 계속되면 관리자에게 문의하세요.
        </p>
        {isSuperAdmin && renditionErr != null ? (
          <details className="rounded-md border border-slate-200 bg-slate-50/90 px-2 py-1.5 text-xs text-slate-700">
            <summary className="cursor-pointer select-none font-medium text-slate-800">
              기술 상세 (SUPER_ADMIN)
            </summary>
            <pre className="mt-2 max-h-40 overflow-auto whitespace-pre-wrap break-words font-mono text-xs text-slate-600">
              {renditionErr}
            </pre>
          </details>
        ) : null}
        {canRenditionReprocess ? (
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="rounded-lg"
              disabled={reprocessPending}
              onClick={onReprocess}
            >
              <IconRotateCcw className="mr-1 h-4 w-4" aria-hidden />
              {reprocessPending ? '요청 중…' : '렌디션 재처리'}
            </Button>
            <span className="text-xs text-slate-500">
              자산 ID {assetId} · {assetLabel}
            </span>
          </div>
        ) : null}
      </div>
    </div>
  );
}
