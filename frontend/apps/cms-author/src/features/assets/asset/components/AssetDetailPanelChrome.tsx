'use client';

/**
 * 자산 **상세·메타데이터 편집** 슬라이드/패널.
 *
 * - 탭: 기본/고급/태그/버전 — 스키마는 MIME별 `useAssetMetadataSchema`로 결정된다.
 * - 저장은 `useUpdateAsset`(PATCH). 권한·토스트는 RBAC·Toast 규칙 따름.
 * - `AssetVersionPanelSection`은 버전 탭 본문(같은 feature).
 */

import { History, Info, ShieldCheck } from 'lucide-react';

import { ASSET_CUSTOM_METADATA_KEYS, type AssetResponse } from '@/features/assets/asset/types/asset';
import { IconSave, IconTrash, IconX } from '@/shared/components/UiIcons';

import { Button } from '@sunset/ui';

export type AssetDetailPanelTabKey = 'metadata' | 'compliance' | 'versions';

export function processingStateDisplay(value: string): string {
  switch (value) {
    case 'PROCESSED':
      return '처리 완료';
    case 'PROCESSING':
      return '처리 중';
    case 'FAILED':
      return '처리 실패';
    default:
      return value;
  }
}

export function AssetDetailPanelHeader({
  asset,
  onClose,
}: Readonly<{
  asset: AssetResponse;
  onClose: () => void;
}>) {
  return (
    <div className="flex shrink-0 items-start justify-between gap-3 border-b border-slate-100 px-4 py-3">
      <div className="min-w-0">
        <h2 id="asset-detail-panel-title" className="text-base font-semibold text-slate-900">
          세부 정보
        </h2>
        <p className="mt-1 truncate text-sm text-slate-600" title={asset.title?.trim() ? asset.title : asset.originalName}>{asset.title?.trim() ? asset.title : asset.originalName}</p>
        {typeof asset.customMetadata?.[ASSET_CUSTOM_METADATA_KEYS.uploadFolderPath] === 'string' &&
        String(asset.customMetadata[ASSET_CUSTOM_METADATA_KEYS.uploadFolderPath]).length > 0 ? (
          <p className="mt-1 break-all text-xs text-slate-500">
            업로드 폴더(상대): {String(asset.customMetadata[ASSET_CUSTOM_METADATA_KEYS.uploadFolderPath])}
          </p>
        ) : null}
        {typeof asset.customMetadata?.[ASSET_CUSTOM_METADATA_KEYS.mobileSourceKey] === 'string' &&
        String(asset.customMetadata[ASSET_CUSTOM_METADATA_KEYS.mobileSourceKey]).length > 0 ? (
          <p className="mt-1 text-xs text-slate-600">
            모바일 미리보기: 전용 업로드 파일 사용
            {typeof asset.customMetadata?.[ASSET_CUSTOM_METADATA_KEYS.mobileSourceOriginalName] === 'string' &&
            String(asset.customMetadata[ASSET_CUSTOM_METADATA_KEYS.mobileSourceOriginalName]).length > 0
              ? ` (${String(asset.customMetadata[ASSET_CUSTOM_METADATA_KEYS.mobileSourceOriginalName])})`
              : ''}
          </p>
        ) : null}
      </div>
      <Button variant="outline" size="sm" className="shrink-0 rounded-lg" onClick={onClose}>
        <IconX className="mr-1 h-4 w-4" aria-hidden />
        닫기
      </Button>
    </div>
  );
}

export function AssetDetailsEditorFooter({
  canDelete,
  updatePending,
  canEdit,
  onRequestDelete,
  onSubmit,
}: Readonly<{
  canDelete: boolean;
  updatePending: boolean;
  canEdit: boolean;
  onRequestDelete: () => void;
  onSubmit: () => void;
}>) {
  return (
    <div className="flex shrink-0 items-center justify-between gap-2 border-t border-slate-100 px-4 py-3">
      <div className="flex gap-2">
        {canDelete ? (
          <Button
            variant="destructive"
            size="sm"
            className="rounded-lg"
            disabled={updatePending}
            onClick={onRequestDelete}
          >
            <IconTrash className="mr-1 h-4 w-4" aria-hidden />
            삭제
          </Button>
        ) : null}
      </div>
      <Button size="sm" className="rounded-lg" disabled={!canEdit || updatePending} onClick={onSubmit}>
        <IconSave className="mr-1 h-4 w-4" aria-hidden />
        {updatePending ? '저장 중…' : '저장'}
      </Button>
    </div>
  );
}

export function AssetDetailPanelTabStrip({
  detailTab,
  onDetailTabChange,
  canVersionRead,
}: Readonly<{
  detailTab: AssetDetailPanelTabKey;
  onDetailTabChange: (tab: AssetDetailPanelTabKey) => void;
  canVersionRead: boolean;
}>) {
  const baseTabClass =
    'inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';
  const activeTabClass = 'border-slate-300 bg-slate-900 text-white';
  const inactiveTabClass = 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50';
  return (
    <div className="flex shrink-0 flex-wrap items-center gap-2 border-b border-slate-200 bg-white px-4 py-2.5">
      <button
        type="button"
        aria-current={detailTab === 'metadata' ? 'page' : undefined}
        className={`${baseTabClass} ${detailTab === 'metadata' ? activeTabClass : inactiveTabClass}`}
        onClick={() => onDetailTabChange('metadata')}
      >
        <Info className="h-3.5 w-3.5" aria-hidden />
        메타정보
      </button>
      <button
        type="button"
        aria-current={detailTab === 'compliance' ? 'page' : undefined}
        className={`${baseTabClass} ${detailTab === 'compliance' ? activeTabClass : inactiveTabClass}`}
        onClick={() => onDetailTabChange('compliance')}
      >
        <ShieldCheck className="h-3.5 w-3.5" aria-hidden />
        심의
      </button>
      {canVersionRead ? (
        <button
          type="button"
          aria-current={detailTab === 'versions' ? 'page' : undefined}
          className={`${baseTabClass} ${detailTab === 'versions' ? activeTabClass : inactiveTabClass}`}
          onClick={() => onDetailTabChange('versions')}
        >
          <History className="h-3.5 w-3.5" aria-hidden />
          버전
        </button>
      ) : null}
    </div>
  );
}

/**
 * AEM Assets view의 “세부 정보” 패널에 가깝게: 전체 화면 모달 대신 좌측 고정 패널 + 백드롭.
 */
