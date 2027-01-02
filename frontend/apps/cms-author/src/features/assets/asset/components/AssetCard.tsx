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
import { type MouseEvent, useEffect, useState } from 'react';

import { AssetSingleSelectionOverlay } from '@/features/assets/asset/components/AssetSingleSelectionOverlay';
import { DocumentTypeIcon } from '@/features/assets/asset/components/DocumentTypeIcon';
import { formatBytes } from '@/features/assets/asset/lib/constants/asset-upload-policy';
import {
  formatVideoDuration,
  isVideoAsset,
  videoAssetInfo,
  videoProcessingLabel,
} from '@/features/assets/asset/lib/video-asset';
import { type AssetResponse } from '@/features/assets/asset/types/asset';

import { ApprovalStatusBadge } from './AssetsPageBadges';


export function AssetCard({
  asset,
  selected,
  onAssetActivate,
  suppressOpenClick = false,
  showSingleOverlay,
  onOpenDetailsFromCard,
  onDeleteSelectedForCard,
}: Readonly<{
  asset: AssetResponse;
  selected: boolean;
  onAssetActivate: (e: MouseEvent, asset: AssetResponse) => void;
  /** 마퀴 드래그 직후 클릭 오동작 방지 */
  suppressOpenClick?: boolean;
  showSingleOverlay: boolean;
  onOpenDetailsFromCard: () => void;
  onDeleteSelectedForCard: () => void | Promise<void>;
}>) {
  const mimeLower = (asset.mimeType ?? '').toLowerCase();
  const isImage = mimeLower.startsWith('image/');
  const isVideo = isVideoAsset(asset);
  const videoInfo = isVideo ? videoAssetInfo(asset) : null;
  const videoDuration = formatVideoDuration(videoInfo?.durationSeconds ?? null);
  const [previewTier, setPreviewTier] = useState<
    'rendition' | 'original' | 'failed'
  >('rendition');

  useEffect(() => {
    setPreviewTier('rendition');
  }, [asset.id, asset.mimeType]);

  const uploadWebpVariant = (() => {
    const raw = asset.technicalMetadata?.derivatives;
    if (!Array.isArray(raw)) return null;
    const pickVariantByKey = (
      predicate: (key: string) => boolean,
    ): string | null => {
      for (const item of raw) {
        if (typeof item !== 'object' || item === null) continue;
        const rec = item as { key?: unknown };
        if (typeof rec.key !== 'string' || !rec.key.includes('/')) continue;
        if (!predicate(rec.key)) continue;
        const last = rec.key.split('/').pop();
        if (last != null && last.length > 0) return last;
      }
      return null;
    };
    const thumbWebp = pickVariantByKey((k) => k.endsWith('/thumbnail.webp'));
    if (thumbWebp) return thumbWebp;
    const thumbJpg = pickVariantByKey((k) => k.endsWith('/thumbnail.jpg'));
    if (thumbJpg) return thumbJpg;
    for (const item of raw) {
      if (typeof item !== 'object' || item === null) continue;
      const rec = item as { kind?: unknown; key?: unknown };
      if (
        rec.kind === 'upload_webp' &&
        typeof rec.key === 'string' &&
        rec.key.includes('/')
      ) {
        const last = rec.key.split('/').pop();
        if (last != null && last.length > 0) return last;
      }
    }
    return null;
  })();

  const cardSizes = '(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw';
  const webpThumbUrl =
    uploadWebpVariant == null
      ? null
      : `/api/admin/assets/${asset.id}/renditions/${encodeURIComponent(uploadWebpVariant)}`;

  return (
    <div className="group relative w-full">
      <button
        type="button"
        className={`relative w-full cursor-pointer rounded-lg border border-border bg-card p-3 text-left outline-none transition-colors hover:border-input focus-visible:ring-2 focus-visible:ring-ring ${
          selected ? 'ring-2 ring-foreground/30' : ''
        }`}
        data-asset-id={asset.id}
        aria-label={`자산 선택: ${asset.title?.trim() ? asset.title : asset.originalName}`}
        disabled={suppressOpenClick}
        onClick={(e) => {
          if (suppressOpenClick) return;
          onAssetActivate(e, asset);
        }}
      >
        <div className="relative isolate overflow-hidden rounded-lg bg-slate-50">
          {/* 미디어는 z-0, 오버레이는 별도 층 — 선택/포커스 링이 있어도 배지 SVG가 이미지 아래로 깔리지 않게 함 */}
          <div className="relative z-0">
            {(isImage || (isVideo && webpThumbUrl != null)) && previewTier !== 'failed' ? (
              <picture>
                {webpThumbUrl == null ? null : (
                  <source
                    type="image/webp"
                    srcSet={webpThumbUrl}
                    sizes={cardSizes}
                  />
                )}
                {/* 세션 쿠키 기반 /api/admin/assets/... 프록시(302) 경로 — next/image 도메인 설정보다 단순 */}
                <img
                  src={
                    previewTier === 'rendition' && webpThumbUrl != null
                      ? webpThumbUrl
                      : `/api/admin/assets/${asset.id}/original`
                  }
                  alt=""
                  aria-hidden="true"
                  className="h-36 w-full object-cover text-transparent"
                  loading="lazy"
                  onError={() => {
                    if (previewTier === 'rendition') setPreviewTier('original');
                    else if (previewTier === 'original')
                      setPreviewTier('failed');
                  }}
                />
              </picture>
            ) : (
              <DocumentTypeIcon
                mimeType={asset.mimeType}
                aria-label={asset.altText ?? asset.title ?? asset.originalName}
              />
            )}
          </div>
          <div className="pointer-events-none absolute inset-0 z-10">
            <div className="absolute left-2 top-2 rounded-md bg-background/90 px-2 py-0.5 text-[11px] font-medium text-slate-700 shadow-sm ring-1 ring-black/10">
              {asset.uploadedDate}
            </div>
            <div className="absolute right-2 top-2 drop-shadow-[0_1px_2px_rgba(0,0,0,0.45)]">
              <ApprovalStatusBadge status={asset.approvalStatus} size="xs" />
            </div>
            {isVideo ? (
              <div className="absolute bottom-2 right-2 rounded-md bg-black/70 px-2 py-0.5 text-[11px] font-medium text-white">
                {videoDuration ?? videoProcessingLabel(asset) ?? '동영상'}
              </div>
            ) : null}
          </div>
        </div>

        <div className="mt-3 text-left">
          <h2
            className="truncate text-sm font-medium"
            title={asset.title?.trim() ? asset.title : asset.originalName}
          >
            {asset.title?.trim() ? asset.title : asset.originalName}
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            {formatBytes(asset.fileSize)}
          </p>
        </div>
      </button>
      <AssetSingleSelectionOverlay
        variant="card"
        asset={asset}
        show={showSingleOverlay}
        onOpenDetails={onOpenDetailsFromCard}
        onDelete={onDeleteSelectedForCard}
      />
    </div>
  );
}
