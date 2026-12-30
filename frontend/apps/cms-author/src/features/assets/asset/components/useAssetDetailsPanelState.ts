'use client';

/**
 * 자산 **상세·메타데이터 편집** 슬라이드/패널.
 *
 * - 탭: 기본/고급/태그/버전 — 스키마는 MIME별 `useAssetMetadataSchema`로 결정된다.
 * - 저장은 `useUpdateAsset`(PATCH). 권한·토스트는 RBAC·Toast 규칙 따름.
 * - `AssetVersionPanelSection`은 버전 탭 본문(같은 feature).
 */
import { useEffect } from 'react';

import { type AssetResponse } from '@/features/assets/asset/types/asset';


export function useLockBodyScroll(open: boolean) {
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);
}

export function useEscapeToClose(open: boolean, onClose: () => void) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    globalThis.addEventListener('keydown', onKey);
    return () => globalThis.removeEventListener('keydown', onKey);
  }, [open, onClose]);
}

export function useSyncAssetFormState(params: {
  open: boolean;
  asset: AssetResponse | null;
  setTitle: (v: string) => void;
  setDescription: (v: string) => void;
  setAltText: (v: string) => void;
  setTagsText: (v: string) => void;
  setApprovalStatus: (v: string) => void;
  setProcessingState: (v: string) => void;
  setCategoryId: (v: string) => void;
  setTechnicalJsonText: (v: string) => void;
  setCustomJsonText: (v: string) => void;
  setSchemaCustomDraft: (v: Record<string, unknown>) => void;
  setSchemaCustomTouched: (v: boolean) => void;
  setEntered: (v: boolean) => void;
  setPreviewVariant: (v: string) => void;
  setPreviewFailed: (v: boolean) => void;
  setPreviewFocusVersionNo: (v: number | null) => void;
}) {
  const {
    open,
    asset,
    setTitle,
    setDescription,
    setAltText,
    setTagsText,
    setApprovalStatus,
    setProcessingState,
    setCategoryId,
    setTechnicalJsonText,
    setCustomJsonText,
    setSchemaCustomDraft,
    setSchemaCustomTouched,
    setEntered,
    setPreviewVariant,
    setPreviewFailed,
    setPreviewFocusVersionNo,
  } = params;

  useEffect(() => {
    if (!open || asset == null) return;
    setTitle(asset.title?.trim() ? asset.title : asset.originalName);
    setDescription(asset.description ?? '');
    setAltText(asset.altText ?? '');
    setTagsText((asset.tags ?? []).join(', '));
    setApprovalStatus(asset.approvalStatus ?? 'PENDING');
    setProcessingState(asset.processingState ?? 'PROCESSED');
    setCategoryId(asset.categoryId == null ? '' : String(asset.categoryId));
    setTechnicalJsonText(JSON.stringify(asset.technicalMetadata ?? {}, null, 2));
    setCustomJsonText(JSON.stringify(asset.customMetadata ?? {}, null, 2));
    setSchemaCustomDraft({});
    setSchemaCustomTouched(false);
    setEntered(false);
    setPreviewVariant('original');
    setPreviewFailed(false);
    setPreviewFocusVersionNo(null);
    const id = requestAnimationFrame(() => setEntered(true));
    return () => cancelAnimationFrame(id);
  }, [
    open,
    asset,
    setTitle,
    setDescription,
    setAltText,
    setTagsText,
    setApprovalStatus,
    setProcessingState,
    setCategoryId,
    setTechnicalJsonText,
    setCustomJsonText,
    setSchemaCustomDraft,
    setSchemaCustomTouched,
    setEntered,
    setPreviewVariant,
    setPreviewFailed,
    setPreviewFocusVersionNo,
  ]);
}
