'use client';

/**
 * 자산 **상세·메타데이터 편집** 슬라이드/패널.
 *
 * - 탭: 기본/고급/태그/버전 — 스키마는 MIME별 `useAssetMetadataSchema`로 결정된다.
 * - 저장은 `useUpdateAsset`(PATCH). 권한·토스트는 RBAC·Toast 규칙 따름.
 * - `AssetVersionPanelSection`은 버전 탭 본문(같은 feature).
 */
import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import Image from 'next/image';

import { AssetVersionPanelSection } from '@/features/assets/asset/components/AssetVersionPanelSection';
import { useAssetMetadataSchema } from '@/features/assets/asset/hooks/useAssetMetadataSchema';
import { useUpdateAsset } from '@/features/assets/asset/hooks/useUpdateAsset';
import {
  formatVideoDuration,
  isVideoAsset,
  videoAssetInfo,
  videoPlaybackUrl,
  videoPosterUrl,
  videoProcessingLabel,
} from '@/features/assets/asset/lib/video-asset';
import { requestRenditionReprocess } from '@/features/assets/asset/services/assets';
import { type AssetResponse } from '@/features/assets/asset/types/asset';
import { fetchAssetCategories } from '@/features/assets/categories/services/asset-categories';
import type { AssetCategoryItem } from '@/features/assets/categories/types';
import { canPermission, useRbacSession } from '@/features/system/rbac/hooks/useRbacSession';
import { useToast } from '@/shared/components/toast/ToastProvider';
import { useToastMutationError } from '@/shared/hooks/useToastMutationError';
import { confirmAction } from '@/shared/lib/confirm-action';

import { AssetComplianceWorkflowSection } from './AssetComplianceWorkflow';
import type { AssetDetailPanelTabKey } from './AssetDetailPanelChrome';
import { AssetDetailPanelHeader, AssetDetailPanelTabStrip,AssetDetailsEditorFooter } from './AssetDetailPanelChrome';
import { AssetDetailsEditTabs,buildUpdateRequestBody, recordValueOf } from './AssetDetailsEditTabs';
import { AssetSchemaQueryStatusBanner,filterEditableSchemaFields, filterResolvedSchemaFields } from './AssetDetailsSchemaFields';
import { AssetPinnedKeyInfoSection } from './AssetPinnedKeyInfoSection';
import { AssetPreviewSection, buildPreviewOptions, buildPreviewUrl, buildVersionOriginalPreviewUrl, previewVariantLabel, RenditionFailureBanner,renditionFailureLastError } from './AssetPreviewSection';
import { AssetResizeDerivativeSection } from './AssetResizeDerivativeSection';
import { useEscapeToClose, useLockBodyScroll, useSyncAssetFormState } from './useAssetDetailsPanelState';


export type { AssetDetailPanelTabKey };


type AssetDetailsPanelProps = Readonly<{
  open: boolean;
  asset: AssetResponse | null;
  canEdit: boolean;
  canDelete: boolean;
  detailTab: AssetDetailPanelTabKey;
  onDetailTabChange: (tab: AssetDetailPanelTabKey) => void;
  onClose: () => void;
  onRequestDelete: () => void;
  /** 렌디션 재처리 성공 후 목록·상세 동기화용 */
  onRenditionReprocessSuccess?: () => void | Promise<void>;
  /** 심의 워크플로 성공 후 목록·상세 동기화용 */
  onWorkflowSuccess?: () => void | Promise<void>;
}>;

async function runRenditionReprocessFlow(input: {
  readonly assetLabelForActions: string;
  readonly assetId: number;
  readonly push: (msg: { title: string; variant: 'success' | 'destructive' }) => void;
  readonly onRenditionReprocessSuccess?: () => void | Promise<void>;
  readonly setReprocessPending: (v: boolean) => void;
}): Promise<void> {
  const ok = await confirmAction(`렌디션을 재처리하시겠습니까?\n자산: ${input.assetLabelForActions}`);
  if (!ok) {
    return;
  }
  input.setReprocessPending(true);
  try {
    await requestRenditionReprocess(input.assetId);
    input.push({ title: '렌디션 재처리를 요청했습니다.', variant: 'success' });
    await input.onRenditionReprocessSuccess?.();
  } catch (e) {
    const msg = e instanceof Error ? e.message : '알 수 없는 오류';
    input.push({ title: `렌디션 재처리 요청에 실패했습니다. ${msg}`, variant: 'destructive' });
  } finally {
    input.setReprocessPending(false);
  }
}

export function AssetDetailsPanel({
  open,
  asset,
  canEdit,
  canDelete,
  detailTab,
  onDetailTabChange,
  onClose,
  onRequestDelete,
  onRenditionReprocessSuccess,
  onWorkflowSuccess,
}: AssetDetailsPanelProps) {
  const { push } = useToast();
  const { session: rbacSession } = useRbacSession();
  const updateMutation = useUpdateAsset();

  const canVersionRead = canPermission(rbacSession, 'ASSET_VERSION', 'READ');
  const canRenditionReprocess = canPermission(rbacSession, 'ASSET_VERSION', 'UPDATE');
  const canResizeDerivative = canPermission(rbacSession, 'ASSET_EDIT', 'UPDATE');
  const canWorkflowEdit = canPermission(rbacSession, 'ASSET_EDIT', 'UPDATE');
  const canCompliance = canPermission(rbacSession, 'ASSET_COMPLIANCE', 'UPDATE');
  // 기술/커스텀 메타데이터 JSON·상태 보정은 시스템 데이터 범위라 백엔드도
  // 최고 관리자만 허용한다(AssetService). 메뉴 권한으로 위임하지 않는다.
  const isSuperAdmin = rbacSession?.superAdmin === true;

  const schemaQuery = useAssetMetadataSchema({
    mimeType: asset?.mimeType ?? undefined,
    enabled: open && asset != null && detailTab === 'metadata',
  });

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [altText, setAltText] = useState('');
  const [tagsText, setTagsText] = useState('');
  const [approvalStatus, setApprovalStatus] = useState('PENDING');
  const [processingState, setProcessingState] = useState('PROCESSED');
  const [categoryId, setCategoryId] = useState('');
  const [assetCategories, setAssetCategories] = useState<
    readonly AssetCategoryItem[]
  >([]);
  useEffect(() => {
    if (!open || asset == null) return;
    let active = true;
    void (async () => {
      try {
        const res = await fetchAssetCategories();
        if (active && res.success && Array.isArray(res.data)) {
          setAssetCategories(res.data);
        }
      } catch {
        // 목록을 못 불러와도 현재 분류 값은 그대로 유지해 저장 시 사라지지 않는다.
        if (active) setAssetCategories([]);
      }
    })();
    return () => {
      active = false;
    };
  }, [open, asset]);
  const [technicalJsonText, setTechnicalJsonText] = useState('{}');
  const [customJsonText, setCustomJsonText] = useState('{}');
  const [entered, setEntered] = useState(false);
  const [previewVariant, setPreviewVariant] = useState('original');
  const [previewFailed, setPreviewFailed] = useState(false);
  const [previewFocusVersionNo, setPreviewFocusVersionNo] = useState<number | null>(null);
  const [reprocessPending, setReprocessPending] = useState(false);
  const [schemaCustomDraft, setSchemaCustomDraft] = useState<Record<string, unknown>>({});
  const [schemaCustomTouched, setSchemaCustomTouched] = useState(false);

  useSyncAssetFormState({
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
  });
  useLockBodyScroll(open);
  useEscapeToClose(open, onClose);

  useEffect(() => {
    if (!open || asset == null) return;
    if (detailTab === 'versions' && !canVersionRead) {
      onDetailTabChange('metadata');
    }
  }, [open, asset, detailTab, canVersionRead, onDetailTabChange]);

  const isError = updateMutation.isError;
  useToastMutationError(isError, updateMutation.error, { title: '자산 수정에 실패했습니다' });

  const schemaFields = schemaQuery.data?.fields;
  const resolvedFields = useMemo(
    () => filterResolvedSchemaFields(schemaFields, detailTab),
    [schemaFields, detailTab],
  );
  const editableSchemaFields = useMemo(
    () => filterEditableSchemaFields(schemaFields, detailTab),
    [schemaFields, detailTab],
  );

  useEffect(() => {
    if (!open || asset == null) return;
    if (detailTab !== 'metadata') return;
    if (schemaCustomTouched) return;
    const draft: Record<string, unknown> = {};
    for (const f of editableSchemaFields) {
      const v = asset.customMetadata?.[f.fieldKey];
      if (v !== undefined) {
        draft[f.fieldKey] = v;
      }
    }
    setSchemaCustomDraft((prev) => {
      const prevKeys = Object.keys(prev);
      const nextKeys = Object.keys(draft);
      if (prevKeys.length !== nextKeys.length) {
        return draft;
      }
      for (const k of nextKeys) {
        if (!(k in prev)) return draft;
        if (recordValueOf(prev, k) !== recordValueOf(draft, k)) return draft;
      }
      return prev;
    });
  }, [open, asset, detailTab, editableSchemaFields, schemaCustomTouched]);

  if (!open || asset == null) return null;

  const mimeLower = (asset.mimeType ?? '').toLowerCase();
  const canImagePreview = mimeLower.startsWith('image/');
  const canVideoPreview = isVideoAsset(asset);
  const videoInfo = canVideoPreview ? videoAssetInfo(asset) : null;
  const previewOptions = buildPreviewOptions(asset);
  const rightPreviewUrl =
    previewFocusVersionNo == null
      ? buildPreviewUrl(canImagePreview, asset.id, previewVariant)
      : buildVersionOriginalPreviewUrl(asset.id, previewFocusVersionNo);
  const previewRightLabel =
    previewFocusVersionNo == null
      ? previewVariantLabel(previewOptions, previewVariant)
      : `v${previewFocusVersionNo} (과거 버전)`;
  const assetLabelForActions = asset.title?.trim() ? asset.title : asset.originalName;
  const renditionFailureErr = renditionFailureLastError(asset.technicalMetadata);

  const handleRenditionReprocess = () => {
    runRenditionReprocessFlow({
      assetLabelForActions,
      assetId: asset.id,
      push,
      onRenditionReprocessSuccess,
      setReprocessPending,
    }).catch(() => undefined);
  };

  const allKnownKeys = new Set<string>((schemaQuery.data?.fields ?? []).map((f) => f.fieldKey));
  const assetCustom = asset.customMetadata;
  const otherCustomEntries = Object.entries(assetCustom).filter(([k]) => !allKnownKeys.has(k));

  const submit = async () => {
    if (!canEdit) {
      push({ title: '수정 권한이 없습니다.', variant: 'warning' });
      return;
    }
    const { body, errorMessage } = buildUpdateRequestBody({
      isSuperAdmin,
      altText,
      title,
      description,
      tagsText,
      schemaCustomDraft,
      schemaCustomTouched,
      technicalJsonText,
      customJsonText,
      approvalStatus,
      processingState,
      categoryId,
    });
    if (errorMessage != null) {
      push({ title: errorMessage, variant: 'destructive' });
      return;
    }

    updateMutation.mutate(
      { id: asset.id, body },
      {
        onSuccess: () => {
          push({ title: '수정 완료', variant: 'success' });
          onClose();
        },
      },
    );
  };

  const showEditorFooter = detailTab === 'metadata' || (detailTab === 'compliance' && isSuperAdmin);

  return createPortal(
    <div className="fixed inset-x-0 bottom-0 top-14 z-[60] flex justify-start">
      <button
        type="button"
        className="absolute inset-0 bg-black/40"
        aria-label="패널 닫기"
        onClick={onClose}
      />
      <dialog
        open
        aria-labelledby="asset-detail-panel-title"
        aria-modal="true"
        className={`!fixed !inset-y-0 !left-0 !right-auto !m-0 !max-h-none z-[61] flex h-full w-full max-w-full flex-col border-0 bg-transparent p-0 lg:flex-row transition-transform duration-300 ease-out ${
          entered ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <section className="flex h-full w-full max-w-[min(100vw,36rem)] flex-col border-0 border-r border-slate-200 bg-white p-0 shadow-2xl">
          <AssetDetailPanelHeader asset={asset} onClose={onClose} />

          <div className="min-h-0 flex-1 overflow-y-auto">
            <AssetPreviewSection
              asset={asset}
              canImagePreview={canImagePreview || canVideoPreview}
              previewVariant={previewVariant}
              onSelectPreviewVariant={(v) => {
                setPreviewVariant(v);
                setPreviewFailed(false);
              }}
              previewFocusVersionNo={previewFocusVersionNo}
              onClearVersionPreview={() => setPreviewFocusVersionNo(null)}
            />

            <AssetPinnedKeyInfoSection
              asset={asset}
              canEdit={canEdit}
              updatePending={updateMutation.isPending}
              title={title}
              setTitle={setTitle}
              description={description}
              setDescription={setDescription}
              altText={altText}
              setAltText={setAltText}
              categoryId={categoryId}
              setCategoryId={setCategoryId}
              assetCategories={assetCategories}
            />

            <AssetResizeDerivativeSection
              asset={asset}
              canResize={canResizeDerivative}
              onSuccess={onRenditionReprocessSuccess}
            />

            {asset.processingState === 'FAILED' ? (
              <RenditionFailureBanner
                assetLabel={assetLabelForActions}
                assetId={asset.id}
                renditionErr={renditionFailureErr}
                isSuperAdmin={isSuperAdmin}
                canRenditionReprocess={canRenditionReprocess}
                reprocessPending={reprocessPending}
                onReprocess={handleRenditionReprocess}
              />
            ) : null}

            <div className="sticky top-0 z-10 bg-white">
              <AssetDetailPanelTabStrip
                detailTab={detailTab}
                onDetailTabChange={onDetailTabChange}
                canVersionRead={canVersionRead}
              />
            </div>

            <div className="px-4 py-4">
            {(() => {
              if (detailTab === 'versions') {
                return (
                  <AssetVersionPanelSection
                    assetId={asset.id}
                    assetLabel={asset.title?.trim() ? asset.title : asset.originalName}
                    canUseSharedImagePreview={canImagePreview}
                    previewFocusVersionNo={previewFocusVersionNo}
                    onFocusVersionPreview={(versionNo) => setPreviewFocusVersionNo(versionNo)}
                  />
                );
              }
              if (detailTab === 'compliance') {
                return (
                  <AssetComplianceWorkflowSection
                    assetId={asset.id}
                    workflowApprovalStatus={asset.approvalStatus ?? 'PENDING'}
                    canWorkflowEdit={canWorkflowEdit}
                    canCompliance={canCompliance}
                    isSuperAdmin={isSuperAdmin}
                    canEdit={canEdit}
                    updatePending={updateMutation.isPending}
                    approvalStatus={approvalStatus}
                    setApprovalStatus={setApprovalStatus}
                    processingState={processingState}
                    setProcessingState={setProcessingState}
                    onWorkflowSuccess={onWorkflowSuccess}
                    isDedicatedTab
                  />
                );
              }
              return (
                <>
                  <AssetSchemaQueryStatusBanner query={schemaQuery} />
                  <AssetDetailsEditTabs
                    asset={asset}
                    tagsText={tagsText}
                    setTagsText={setTagsText}
                    approvalStatus={approvalStatus}
                    setApprovalStatus={setApprovalStatus}
                    processingState={processingState}
                    setProcessingState={setProcessingState}
                    technicalJsonText={technicalJsonText}
                    setTechnicalJsonText={setTechnicalJsonText}
                    customJsonText={customJsonText}
                    setCustomJsonText={setCustomJsonText}
                    canEdit={canEdit}
                    isSuperAdmin={isSuperAdmin}
                    updatePending={updateMutation.isPending}
                    editableSchemaFields={editableSchemaFields}
                    schemaCustomDraft={schemaCustomDraft}
                    setSchemaCustomDraft={setSchemaCustomDraft}
                    setSchemaCustomTouched={setSchemaCustomTouched}
                    resolvedFields={resolvedFields}
                    assetCustom={assetCustom}
                    otherCustomEntries={otherCustomEntries}
                  />
                </>
              );
            })()}
            </div>
          </div>

          {showEditorFooter ? (
            <AssetDetailsEditorFooter
              canDelete={canDelete}
              updatePending={updateMutation.isPending}
              canEdit={canEdit}
              onRequestDelete={onRequestDelete}
              onSubmit={() => {
                submit().catch(() => undefined);
              }}
            />
          ) : null}
        </section>

        {canImagePreview || canVideoPreview ? (
          <section className="flex min-h-[40vh] flex-1 flex-col border-t border-slate-200 bg-slate-950/95 text-white lg:min-h-0 lg:border-l lg:border-t-0">
            <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
              <h3 className="text-sm font-medium">미리보기</h3>
              <span className="text-xs text-slate-300">
                {canVideoPreview ? (videoProcessingLabel(asset) ?? previewRightLabel) : previewRightLabel}
              </span>
            </div>
            {canVideoPreview && videoInfo ? (
              <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-3 overflow-auto p-4">
                <video
                  key={videoPlaybackUrl(asset)}
                  src={videoPlaybackUrl(asset)}
                  poster={videoPosterUrl(asset) ?? undefined}
                  controls
                  preload="metadata"
                  className="max-h-full w-full max-w-3xl rounded-md bg-black"
                  aria-label={title.trim() || asset.originalName}
                />
                <p className="text-center text-xs text-slate-300">
                  {[
                    formatVideoDuration(videoInfo.durationSeconds),
                    videoInfo.width && videoInfo.height ? `${videoInfo.width} × ${videoInfo.height}` : null,
                    videoInfo.videoCodec ? `비디오 ${videoInfo.videoCodec}` : null,
                    videoInfo.hasAudio ? `오디오 ${videoInfo.audioCodec ?? ''}`.trim() : '오디오 없음',
                    videoInfo.frameRate ? `${videoInfo.frameRate}fps` : null,
                  ]
                    .filter(Boolean)
                    .join(' · ') || '동영상 메타데이터를 추출하는 중입니다.'}
                </p>
              </div>
            ) : (
            <div className="flex min-h-0 flex-1 items-center justify-center overflow-auto p-4">
              {previewFailed || rightPreviewUrl == null ? (
                <p className="px-3 py-8 text-center text-sm text-slate-300">
                  선택한 미리보기를 불러올 수 없습니다.
                </p>
              ) : (
                <Image
                  key={`${previewFocusVersionNo ?? 'current'}-${previewVariant}`}
                  src={rightPreviewUrl}
                  alt={title.trim() || asset.originalName}
                  width={1920}
                  height={1080}
                  unoptimized
                  className="h-auto w-auto max-h-full max-w-full object-contain text-transparent"
                  onError={() => setPreviewFailed(true)}
                />
              )}
            </div>
            )}
          </section>
        ) : null}
      </dialog>
    </div>,
    document.body,
  );
}
