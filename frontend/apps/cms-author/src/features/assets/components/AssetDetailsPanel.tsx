'use client';

/**
 * 자산 **상세·메타데이터 편집** 슬라이드/패널.
 *
 * - 탭: 기본/고급/태그/버전 — 스키마는 MIME별 `useAssetMetadataSchema`로 결정된다.
 * - 저장은 `useUpdateAsset`(PATCH). 권한·토스트는 RBAC·Toast 규칙 따름.
 * - `AssetVersionPanelSection`은 버전 탭 본문(같은 feature).
 */
import { type Dispatch, type SetStateAction, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import Image from 'next/image';

import { fetchAssetCategories } from '@/features/assets/categories/services/asset-categories';
import type { AssetCategoryItem } from '@/features/assets/categories/types';
import { AssetVersionPanelSection } from '@/features/assets/components/AssetVersionPanelSection';
import { formatBytes } from '@/features/assets/constants/asset-upload-policy';
import { useAssetMetadataSchema } from '@/features/assets/hooks/useAssetMetadataSchema';
import { useUpdateAsset } from '@/features/assets/hooks/useUpdateAsset';
import { parseTagsInput, schemaEnumOptionLabel, usageRightsLabel } from '@/features/assets/lib/assetMetadataUi';
import { assetsKeys } from '@/features/assets/queryKeys';
import {
  approveAssetWorkflow,
  type AssetApprovalLogResponse,
  type AssetMetadataField,
  type AssetMetadataSchemaResolve,
  getAssetWorkflowLogs,
  rejectAssetWorkflow,
  requestRenditionReprocess,
  resizeAssetDerivative,
  submitAssetWorkflow,
  withdrawAssetWorkflow,
} from '@/features/assets/services/assets';
import {
  ASSET_CUSTOM_METADATA_KEYS,
  type AssetResponse,
  type AssetUpdateRequest,
} from '@/features/assets/types/asset';
import { canPermission, useRbacSession } from '@/features/system/rbac/hooks/useRbacSession';
import { useToast } from '@/shared/components/toast/ToastProvider';
import {
  IconCheck,
  IconChevronDown,
  IconChevronUp,
  IconRotateCcw,
  IconSave,
  IconTrash,
  IconX,
} from '@/shared/components/ui-icons';
import { useToastMutationError } from '@/shared/hooks/useToastMutationError';
import { confirmAction } from '@/shared/lib/confirm-action';

import { Button, Input, Select } from '@sunset/ui';
import {
  useMutation,
  useQuery,
  useQueryClient,
  type UseQueryResult,
} from '@tanstack/react-query';

export type AssetDetailPanelTabKey = 'metadata' | 'compliance' | 'versions';

type PreviewOption = Readonly<{ variant: string; label: string }>;

type SchemaFieldForReadonly = Readonly<{
  fieldKey: string;
  label: string;
}>;

type EditableSchemaField = Readonly<{
  tabKey: string;
  fieldKey: string;
  label: string;
  fieldType: string;
  required: boolean;
  readOnly: boolean;
  enumValues: string[];
  placeholder?: string | null;
  helpText?: string | null;
}>;

function filterResolvedSchemaFields(
  fields: readonly AssetMetadataField[] | undefined,
  detailTab: AssetDetailPanelTabKey,
): SchemaFieldForReadonly[] {
  if (detailTab !== 'metadata') {
    return [];
  }
  const list = fields ?? [];
  const out: SchemaFieldForReadonly[] = [];
  for (const f of list) {
    if (typeof f.fieldKey !== 'string' || f.fieldKey.trim().length === 0) {
      continue;
    }
    if (f.readOnly !== true) {
      continue;
    }
    const t = (f.tabKey ?? '').toUpperCase();
    if (t === 'BASIC' || t === 'ADVANCED' || t === 'TAGS') {
      out.push({ fieldKey: f.fieldKey, label: f.label });
    }
  }
  return out;
}

function filterEditableSchemaFields(
  fields: readonly AssetMetadataField[] | undefined,
  detailTab: AssetDetailPanelTabKey,
): EditableSchemaField[] {
  if (detailTab !== 'metadata') {
    return [];
  }
  const list = fields ?? [];
  const out: EditableSchemaField[] = [];
  for (const f of list) {
    if (typeof f.fieldKey !== 'string' || f.fieldKey.trim().length === 0) continue;
    if (f.readOnly === true) continue;
    const t = (f.tabKey ?? '').toUpperCase();
    if (t !== 'BASIC' && t !== 'ADVANCED' && t !== 'TAGS') continue;
    out.push({
      tabKey: String(f.tabKey ?? ''),
      fieldKey: f.fieldKey,
      label: f.label,
      fieldType: f.fieldType,
      required: f.required,
      readOnly: f.readOnly,
      enumValues: f.enumValues ?? [],
      placeholder: f.placeholder ?? null,
      helpText: f.helpText ?? null,
    });
  }
  return out;
}

/** 스키마 기반 읽기 전용 셀 — 중첩 삼항 분리(S3358) */
function formatCustomMetadataCellValue(v: unknown): string {
  if (v == null) {
    return '—';
  }
  if (typeof v === 'string') {
    return v;
  }
  if (Array.isArray(v)) {
    return v.join(', ');
  }
  if (typeof v === 'number' || typeof v === 'boolean') {
    return String(v);
  }
  return JSON.stringify(v);
}

function formatSchemaReadonlyCellValue(fieldKey: string, v: unknown): string {
  if (fieldKey === 'usageRights') {
    if (typeof v === 'string' && v.trim().length > 0) {
      return `${usageRightsLabel(v)} (${v})`;
    }
    if (Array.isArray(v) && v.length > 0) {
      const parts = v.filter((x) => typeof x === 'string').map((x) => `${usageRightsLabel(x)} (${x})`);
      return parts.length > 0 ? parts.join(', ') : '—';
    }
  }
  return formatCustomMetadataCellValue(v);
}

function formatOtherCustomPreValue(v: unknown): string {
  if (v == null) {
    return '—';
  }
  if (typeof v === 'string') {
    return v;
  }
  return JSON.stringify(v, null, 2);
}

function AssetSchemaQueryStatusBanner({
  query,
}: Readonly<{
  query: UseQueryResult<AssetMetadataSchemaResolve, Error>;
}>) {
  if (query.isLoading) {
    return (
      <div className="mb-4 rounded-lg border border-slate-100 bg-slate-50/80 p-3 text-xs text-slate-600">
        메타데이터 스키마 로딩 중…
      </div>
    );
  }
  if (query.isError) {
    return (
      <div className="mb-4 rounded-lg border border-red-200 bg-red-50/50 p-3 text-xs text-red-700">
        메타데이터 스키마를 불러오지 못했습니다.
      </div>
    );
  }
  if (query.data) {
    const d = query.data;
    return (
      <div className="mb-4 rounded-lg border border-slate-100 bg-slate-50/80 p-3 text-xs text-slate-600">
        <p>
          <span className="font-medium text-slate-800">스키마</span> {d.title}{' '}
          <span className="text-slate-400">
            ({d.schemaKey} · v{d.version})
          </span>
        </p>
      </div>
    );
  }
  return null;
}

function AssetPinnedKeyInfoSection({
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

function ReadonlyResolvedFieldsGrid({
  fields,
  assetCustom,
  variant,
}: Readonly<{
  fields: readonly SchemaFieldForReadonly[];
  assetCustom: Record<string, unknown>;
  variant: 'basic' | 'tags';
}>) {
  if (fields.length === 0) {
    return null;
  }
  const wrapClass =
    variant === 'basic'
      ? 'sm:col-span-2 rounded-lg border border-slate-200 bg-white p-3'
      : 'rounded-lg border border-slate-200 bg-white p-3';
  return (
    <div className={wrapClass}>
      <p className="text-xs font-semibold text-slate-900">스키마 기반 메타데이터(읽기 전용)</p>
      <div className="mt-2 grid gap-2 sm:grid-cols-2">
        {fields.map((f) => {
          const v = assetCustom[f.fieldKey];
          const text = formatSchemaReadonlyCellValue(f.fieldKey, v);
          return (
            <div key={f.fieldKey} className="rounded-lg border border-slate-100 bg-slate-50/60 p-2">
              <p className="text-[11px] font-medium text-slate-700">{f.label}</p>
              <p className="mt-1 break-words text-xs text-slate-700">{text}</p>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function approvalStatusDisplay(value: string): string {
  switch (value) {
    case 'PENDING':
      return '대기';
    case 'SUBMITTED':
      return '심의 대기';
    case 'APPROVED':
      return '승인';
    case 'REJECTED':
      return '반려';
    default:
      return value;
  }
}

function workflowActionLabel(action: string): string {
  switch (action) {
    case 'SUBMIT':
      return '상신';
    case 'APPROVE':
      return '승인';
    case 'REJECT':
      return '반려';
    case 'WITHDRAW':
      return '상신 취소';
    default:
      return action;
  }
}

function formatWorkflowLogTime(iso: string): string {
  const d = Date.parse(iso);
  if (Number.isNaN(d)) {
    return iso;
  }
  return new Date(d).toLocaleString('ko-KR');
}

function appendDerivativePreviewOptions(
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
    } else if (typeof w === 'number' && typeof h === 'number') {
      label = `${w} × ${h}`;
    }
    out.push({ variant: last, label });
  }
}

function appendRenditionPreviewOptions(renditions: unknown, out: PreviewOption[], seen: Set<string>): void {
  // rendition profile(pc/mobile) 변형은 현재 미사용.
  if (renditions == null || out == null || seen == null) {
    return;
  }
}

function ComplianceWorkflowLogSection({
  logsQuery,
  logs,
}: Readonly<{
  logsQuery: UseQueryResult<AssetApprovalLogResponse[], Error>;
  logs: AssetApprovalLogResponse[];
}>) {
  return (
    <div className="mt-3 border-t border-slate-100 pt-3">
      <p className="text-xs font-medium text-slate-700">이력</p>
      {logsQuery.isLoading ? <p className="mt-2 text-xs text-slate-500">불러오는 중…</p> : null}
      {logsQuery.isError ? (
        <p className="mt-2 text-xs text-red-600">이력을 불러오지 못했습니다.</p>
      ) : null}
      {!logsQuery.isLoading && !logsQuery.isError && logs.length === 0 ? (
        <p className="mt-2 text-xs text-slate-500">기록된 심의 이력이 없습니다.</p>
      ) : null}
      {logs.length > 0 ? (
        <ul className="mt-2 max-h-40 space-y-2 overflow-y-auto">
          {logs.map((row: AssetApprovalLogResponse) => (
            <li key={row.id} className="rounded-md border border-slate-100 bg-slate-50/80 px-2 py-1.5">
              <p className="text-xs text-slate-500">{formatWorkflowLogTime(row.createdAt)}</p>
              <p className="mt-0.5 text-xs text-slate-800">
                <span className="font-medium">{workflowActionLabel(row.action)}</span>
                {row.fromStatus == null || row.toStatus == null ? null : (
                  <span className="text-slate-500">
                    {' '}
                    ({row.fromStatus} → {row.toStatus})
                  </span>
                )}
                <span className="text-slate-500"> · 사용자 #{row.actorUserId}</span>
              </p>
              {row.comment != null && row.comment.trim().length > 0 ? (
                <p className="mt-1 whitespace-pre-wrap text-xs text-slate-600">{row.comment}</p>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

function ComplianceWorkflowActionButtons({
  assetId,
  canSubmit,
  canWithdraw,
  canApproveReject,
  busy,
  rejectDraft,
  setRejectDraft,
  submitMut,
  withdrawMut,
  approveMut,
  rejectMut,
}: Readonly<{
  assetId: number;
  canSubmit: boolean;
  canWithdraw: boolean;
  canApproveReject: boolean;
  busy: boolean;
  rejectDraft: string;
  setRejectDraft: (v: string) => void;
  submitMut: { mutate: () => void; isPending: boolean };
  withdrawMut: { mutate: () => void; isPending: boolean };
  approveMut: { mutate: () => void; isPending: boolean };
  rejectMut: { mutate: () => void; isPending: boolean };
}>) {
  return (
    <div className="mt-3 flex flex-wrap gap-2">
      {canSubmit ? (
        <Button
          type="button"
          size="sm"
          variant="outline"
          className="rounded-lg"
          disabled={busy}
          onClick={() => {
            confirmAction('심의에 상신하시겠습니까?').then((ok) => {
              if (ok) submitMut.mutate();
            });
          }}
        >
          <IconChevronUp className="mr-1 h-4 w-4" aria-hidden />
          {submitMut.isPending ? '처리 중…' : '심의 상신'}
        </Button>
      ) : null}
      {canWithdraw ? (
        <Button
          type="button"
          size="sm"
          variant="outline"
          className="rounded-lg"
          disabled={busy}
          onClick={() => {
            confirmAction('상신을 취소하고 대기 상태로 되돌리시겠습니까?').then((ok) => {
              if (ok) withdrawMut.mutate();
            });
          }}
        >
          <IconRotateCcw className="mr-1 h-4 w-4" aria-hidden />
          {withdrawMut.isPending ? '처리 중…' : '상신 취소'}
        </Button>
      ) : null}
      {canApproveReject ? (
        <>
          <Button
            type="button"
            size="sm"
            className="rounded-lg"
            disabled={busy}
            onClick={() => {
              confirmAction('이 자산을 심의 승인하시겠습니까?').then((ok) => {
                if (ok) approveMut.mutate();
              });
            }}
          >
            <IconCheck className="mr-1 h-4 w-4" aria-hidden />
            {approveMut.isPending ? '처리 중…' : '승인'}
          </Button>
          <div className="flex w-full min-w-[12rem] flex-col gap-1 sm:w-auto sm:min-w-[14rem]">
            <label className="text-xs font-medium text-slate-600" htmlFor={`asset-reject-${assetId}`}>
              반려 사유 (선택)
            </label>
            <textarea
              id={`asset-reject-${assetId}`}
              className="min-h-[3rem] rounded-lg border border-slate-200 px-2 py-1.5 text-xs outline-none focus:ring-2 focus:ring-ring"
              value={rejectDraft}
              disabled={busy}
              onChange={(e) => setRejectDraft(e.target.value)}
              placeholder="내부 기록용"
            />
            <Button
              type="button"
              size="sm"
              variant="destructive"
              className="rounded-lg"
              disabled={busy}
              onClick={() => {
                confirmAction('이 자산을 심의 반려하시겠습니까?').then((ok) => {
                  if (ok) rejectMut.mutate();
                });
              }}
            >
              <IconX className="mr-1 h-4 w-4" aria-hidden />
              {rejectMut.isPending ? '처리 중…' : '반려'}
            </Button>
          </div>
        </>
      ) : null}
    </div>
  );
}

function AssetComplianceWorkflowSection({
  assetId,
  workflowApprovalStatus,
  canWorkflowEdit,
  canCompliance,
  isSuperAdmin,
  canEdit,
  updatePending,
  approvalStatus,
  setApprovalStatus,
  processingState,
  setProcessingState,
  onWorkflowSuccess,
  isDedicatedTab,
}: Readonly<{
  assetId: number;
  workflowApprovalStatus: string;
  canWorkflowEdit: boolean;
  canCompliance: boolean;
  isSuperAdmin: boolean;
  canEdit: boolean;
  updatePending: boolean;
  approvalStatus: string;
  setApprovalStatus: (v: string) => void;
  processingState: string;
  setProcessingState: (v: string) => void;
  onWorkflowSuccess?: () => void | Promise<void>;
  /** 심의 전용 탭일 때만 true — 빈 화면 대신 안내 문구 표시 */
  isDedicatedTab: boolean;
}>) {
  const { push } = useToast();
  const queryClient = useQueryClient();
  const [rejectDraft, setRejectDraft] = useState('');

  const st = workflowApprovalStatus.trim().toUpperCase();
  const canSubmit = canWorkflowEdit && (st === 'PENDING' || st === 'REJECTED');
  const canWithdraw = canWorkflowEdit && st === 'SUBMITTED';
  const canApproveReject = canCompliance && st === 'SUBMITTED';

  const logsQuery = useQuery({
    queryKey: assetsKeys.approvalLogs(assetId),
    queryFn: () => getAssetWorkflowLogs(assetId),
    enabled: assetId > 0 && isDedicatedTab,
  });

  const afterSuccess = async () => {
    await queryClient.invalidateQueries({ queryKey: assetsKeys.approvalLogs(assetId) });
    await onWorkflowSuccess?.();
  };

  const submitMut = useMutation({
    mutationFn: () => submitAssetWorkflow(assetId),
    onSuccess: async () => {
      push({ title: '심의 상신되었습니다.', variant: 'success' });
      await afterSuccess();
    },
    onError: (e: unknown) => {
      const msg = e instanceof Error ? e.message : '심의 상신에 실패했습니다.';
      push({ title: msg, variant: 'destructive' });
    },
  });

  const withdrawMut = useMutation({
    mutationFn: () => withdrawAssetWorkflow(assetId),
    onSuccess: async () => {
      push({ title: '상신이 취소되었습니다.', variant: 'success' });
      await afterSuccess();
    },
    onError: (e: unknown) => {
      const msg = e instanceof Error ? e.message : '상신 취소에 실패했습니다.';
      push({ title: msg, variant: 'destructive' });
    },
  });

  const approveMut = useMutation({
    mutationFn: () => approveAssetWorkflow(assetId),
    onSuccess: async () => {
      push({ title: '심의 승인되었습니다.', variant: 'success' });
      await afterSuccess();
    },
    onError: (e: unknown) => {
      const msg = e instanceof Error ? e.message : '심의 승인에 실패했습니다.';
      push({ title: msg, variant: 'destructive' });
    },
  });

  const rejectMut = useMutation({
    mutationFn: () => rejectAssetWorkflow(assetId, { comment: rejectDraft.trim() || null }),
    onSuccess: async () => {
      setRejectDraft('');
      push({ title: '심의 반려되었습니다.', variant: 'success' });
      await afterSuccess();
    },
    onError: (e: unknown) => {
      const msg = e instanceof Error ? e.message : '심의 반려에 실패했습니다.';
      push({ title: msg, variant: 'destructive' });
    },
  });

  const busy =
    submitMut.isPending ||
    withdrawMut.isPending ||
    approveMut.isPending ||
    rejectMut.isPending;

  const showActions = canSubmit || canWithdraw || canApproveReject;
  const logs = logsQuery.data ?? [];
  const showBlock = showActions || logs.length > 0 || logsQuery.isLoading || logsQuery.isError;

  if (!showBlock && !isDedicatedTab) {
    return null;
  }

  return (
    <div
      className={`rounded-lg border border-slate-200 bg-white p-3 text-xs text-slate-700 shadow-sm ${
        isDedicatedTab ? '' : 'mb-4'
      }`}
    >
      <p className="text-sm font-semibold text-slate-900">자산 검토</p>
      <p className="mt-1 text-[11px] text-slate-500">
        상신/취소는 편집 권한, 승인·반려는 검토 권한입니다. 슈퍼 관리자는 고급 탭에서 긴급 보정할 수 있습니다.
      </p>

      {isSuperAdmin ? (
        <div className="mt-3 rounded-lg border border-slate-200 bg-slate-50/60 p-3">
          <p className="text-xs font-medium text-slate-700">SUPER_ADMIN 보정</p>
          <p className="mt-1 text-xs text-slate-500">
            워크플로 액션과 별개로 상태를 직접 보정합니다. 변경 후 저장 버튼으로 반영하세요.
          </p>
          <div className="mt-2 grid gap-3 sm:grid-cols-2">
            <label>
              <span className="block text-xs font-medium text-slate-700">승인 상태</span>
              <Select
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2 py-2 text-sm outline-none focus:ring-2 focus:ring-ring"
                value={approvalStatus}
                onChange={(e) => setApprovalStatus(e.target.value)}
                disabled={!canEdit || updatePending}
              >
                <option value="PENDING">대기 (PENDING)</option>
                <option value="SUBMITTED">심의 대기 (SUBMITTED)</option>
                <option value="APPROVED">승인 (APPROVED)</option>
                <option value="REJECTED">반려 (REJECTED)</option>
              </Select>
            </label>
            <label>
              <span className="block text-xs font-medium text-slate-700">처리 상태</span>
              <Select
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2 py-2 text-sm outline-none focus:ring-2 focus:ring-ring"
                value={processingState}
                onChange={(e) => setProcessingState(e.target.value)}
                disabled={!canEdit || updatePending}
              >
                <option value="PROCESSED">처리 완료 (PROCESSED)</option>
                <option value="PROCESSING">처리 중 (PROCESSING)</option>
                <option value="FAILED">처리 실패 (FAILED)</option>
              </Select>
            </label>
          </div>
        </div>
      ) : null}

      {showActions ? (
        <ComplianceWorkflowActionButtons
          assetId={assetId}
          canSubmit={canSubmit}
          canWithdraw={canWithdraw}
          canApproveReject={canApproveReject}
          busy={busy}
          rejectDraft={rejectDraft}
          setRejectDraft={setRejectDraft}
          submitMut={submitMut}
          withdrawMut={withdrawMut}
          approveMut={approveMut}
          rejectMut={rejectMut}
        />
      ) : null}

      <ComplianceWorkflowLogSection logsQuery={logsQuery} logs={logs} />
    </div>
  );
}

function processingStateDisplay(value: string): string {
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

function useLockBodyScroll(open: boolean) {
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);
}

function useEscapeToClose(open: boolean, onClose: () => void) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    globalThis.addEventListener('keydown', onKey);
    return () => globalThis.removeEventListener('keydown', onKey);
  }, [open, onClose]);
}

function useSyncAssetFormState(params: {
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

function buildPreviewOptions(asset: AssetResponse): PreviewOption[] {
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

function buildPreviewUrl(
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
function buildVersionOriginalPreviewUrl(assetId: number, versionNo: number): string {
  return `/api/admin/assets/${assetId}/versions/${versionNo}/original`;
}

function previewVariantLabel(options: readonly PreviewOption[], previewVariant: string): string {
  const hit = options.find((o) => o.variant === previewVariant);
  return hit == null ? previewVariant : hit.label;
}

/** 렌디션 실패 시 서버가 `technical_metadata.processor.lastError`에 남긴 요약 */
function renditionFailureLastError(technical: Record<string, unknown> | undefined): string | null {
  if (technical == null) return null;
  const proc = technical.processor;
  if (typeof proc !== 'object' || proc === null || Array.isArray(proc)) return null;
  const lastError = (proc as Record<string, unknown>).lastError;
  return typeof lastError === 'string' && lastError.trim().length > 0 ? lastError.trim() : null;
}

function AssetPreviewSection({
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
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-md border border-amber-200/80 bg-amber-50/90 px-2.5 py-2 text-xs text-amber-950">
          <span>
            과거 버전 <strong className="font-semibold">v{previewFocusVersionNo}</strong> 미리보기 — 오른쪽 패널에 표시됩니다.
          </span>
          <button
            type="button"
            className="shrink-0 rounded-md border border-amber-300/90 bg-white px-2 py-0.5 text-xs font-medium text-amber-950 hover:bg-amber-100/80"
            onClick={() => {
              onClearVersionPreview();
              onSelectPreviewVariant('original');
            }}
          >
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
          처리 중: 렌디션 생성이 끝나면 최적화 미리보기가 표시될 수 있습니다.
        </p>
      ) : null}
    </div>
  );
}

function AssetResizeDerivativeSection({
  asset,
  canResize,
  onSuccess,
}: Readonly<{
  asset: AssetResponse;
  canResize: boolean;
  onSuccess?: () => void | Promise<void>;
}>) {
  const { push } = useToast();
  const [targetWidthPx, setTargetWidthPx] = useState('');
  const [outputFormat, setOutputFormat] = useState<'original' | 'webp'>('original');
  const [pending, setPending] = useState(false);
  const [panelOpen, setPanelOpen] = useState(false);

  const mimeLower = (asset.mimeType ?? '').toLowerCase();
  const isRasterImage = mimeLower.startsWith('image/') && !mimeLower.includes('svg');

  if (!canResize || !isRasterImage) {
    return null;
  }

  const naturalW = asset.width;
  /** 원본 가로 1px 이하면 더 작은 정수 가로가 없어 리사이즈 불가 */
  if (naturalW != null && naturalW > 0 && naturalW <= 1) {
    return null;
  }

  const maxInputWidth =
    naturalW != null && naturalW > 1 ? Math.min(8192, naturalW - 1) : 8192;

  const parsedTargetW = Number.parseInt(targetWidthPx.trim(), 10);
  const widthInRange =
    Number.isFinite(parsedTargetW) && parsedTargetW >= 1 && parsedTargetW <= 8192;
  const belowOriginalWhenKnown =
    naturalW == null || naturalW <= 0 || parsedTargetW < naturalW;
  const widthValidForSubmit = widthInRange && belowOriginalWhenKnown;
  const showBelowOriginalHint =
    naturalW != null &&
    naturalW > 1 &&
    widthInRange &&
    !belowOriginalWhenKnown;

  const handleSubmit = () => {
    void (async () => {
      const n = Number.parseInt(targetWidthPx.trim(), 10);
      if (!Number.isFinite(n) || n < 1 || n > 8192) {
        push({ title: '가로 폭은 1~8192 사이 정수로 입력하세요.', variant: 'destructive' });
        return;
      }
      if (naturalW != null && naturalW > 0 && n >= naturalW) {
        push({
          title: '가로는 원본 가로보다 작은 정수여야 합니다.',
          variant: 'destructive',
        });
        return;
      }
      const fmtLabel = outputFormat === 'webp' ? '최적화' : '원본 포멧';
      const confirmBody = `리사이징을 저장합니다.\n가로 ${n}px, ${fmtLabel}`;
      const ok = await confirmAction(confirmBody);
      if (!ok) return;
      setPending(true);
      try {
        await resizeAssetDerivative(asset.id, { targetWidthPx: n, outputFormat });
        push({ title: '리사이징이 저장되었습니다.', variant: 'success' });
        setTargetWidthPx('');
        await onSuccess?.();
      } catch (e) {
        push({
          title: '리사이즈 저장에 실패했습니다.',
          description: e instanceof Error ? e.message : undefined,
          variant: 'destructive',
        });
      } finally {
        setPending(false);
      }
    })();
  };

  return (
    <div className="shrink-0 border-b border-slate-100 px-4 py-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          className="inline-flex items-center gap-1.5 rounded-md px-1.5 py-1 text-sm font-semibold text-slate-900 hover:bg-slate-50"
          aria-expanded={panelOpen}
          aria-controls={`asset-resize-${asset.id}`}
          onClick={() => setPanelOpen((v) => !v)}
        >
          리사이징
          {panelOpen ? (
            <IconChevronUp className="h-4 w-4 text-slate-500" />
          ) : (
            <IconChevronDown className="h-4 w-4 text-slate-500" />
          )}
        </button>
      </div>

      {panelOpen ? (
        <div
          id={`asset-resize-${asset.id}`}
          className="mt-2 rounded-xl border border-slate-200 bg-slate-50/50 p-3"
        >
          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-end">
            <label className="block min-w-[8rem] flex-1">
              <span className="block text-xs font-medium text-slate-600">가로(px)</span>
            <Input
                type="number"
                min={1}
                max={maxInputWidth}
                inputMode="numeric"
                className="mt-0.5 w-full rounded-md border border-slate-200 px-2 py-1.5 text-sm"
                value={targetWidthPx}
                disabled={pending}
                onChange={(e) => setTargetWidthPx(e.target.value)}
                placeholder={`예: ${maxInputWidth}px 이하`}
              />
              {showBelowOriginalHint ? (
                <p className="mt-1 text-xs text-amber-800">
                  원본 가로({naturalW}px)보다 작은 값만 저장할 수 있습니다.
                </p>
              ) : null}
            </label>
            <label className="block sm:w-[9rem]">
              <span className="block text-xs font-medium text-slate-600">저장 형식</span>
              <Select
                className="mt-0.5 h-9 w-full rounded-md border border-slate-200 bg-white px-2 text-sm outline-none focus:ring-2 focus:ring-ring"
                value={outputFormat}
                disabled={pending}
                onChange={(e) => setOutputFormat(e.target.value as 'original' | 'webp')}
              >
                <option value="original">원본 포멧</option>
                <option value="webp">최적화</option>
              </Select>
            </label>
            <Button
              type="button"
              size="sm"
              className="rounded-lg sm:shrink-0"
              disabled={pending || targetWidthPx.trim().length === 0 || !widthValidForSubmit}
              onClick={handleSubmit}
            >
              <IconSave className="mr-1 h-4 w-4" aria-hidden />
              {pending ? '저장 중…' : '저장'}
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function RenditionFailureBanner({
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

function buildUpdateRequestBody(params: {
  isSuperAdmin: boolean;
  altText: string;
  title: string;
  description: string;
  tagsText: string;
  schemaCustomDraft: Record<string, unknown>;
  schemaCustomTouched: boolean;
  technicalJsonText: string;
  customJsonText: string;
  approvalStatus: string;
  processingState: string;
  categoryId: string;
}): { body: AssetUpdateRequest; errorMessage: string | null } {
  const tags = parseTagsInput(params.tagsText);
  const body: AssetUpdateRequest = {
    altText: params.altText.trim(),
    title: params.title.trim(),
    description: params.description,
    tags,
    categoryId:
      params.categoryId.trim().length > 0
        ? Number.parseInt(params.categoryId, 10)
        : null,
    clearCategory: params.categoryId.trim().length === 0,
  };

  if (!params.isSuperAdmin) {
    if (params.schemaCustomTouched) {
      body.customMetadata = params.schemaCustomDraft;
    }
    return { body, errorMessage: null };
  }

  let technicalMetadata: Record<string, unknown>;
  let customMetadata: Record<string, unknown>;
  try {
    technicalMetadata =
      params.technicalJsonText.trim() === ''
        ? {}
        : (JSON.parse(params.technicalJsonText) as Record<string, unknown>);
    customMetadata =
      params.customJsonText.trim() === '' ? {} : (JSON.parse(params.customJsonText) as Record<string, unknown>);
  } catch {
    return { body, errorMessage: '기술/커스텀 메타데이터 JSON 형식을 확인하세요.' };
  }

  body.technicalMetadata = technicalMetadata;
  if (params.schemaCustomTouched) {
    const customMetadataMap = new Map(Object.entries(customMetadata));
    for (const [k, v] of Object.entries(params.schemaCustomDraft)) {
      if (v == null) {
        customMetadataMap.delete(k);
      } else {
        customMetadataMap.set(k, v);
      }
    }
    customMetadata = Object.fromEntries(customMetadataMap);
  }
  body.customMetadata = customMetadata;
  body.approvalStatus = params.approvalStatus;
  body.processingState = params.processingState;
  return { body, errorMessage: null };
}

type AssetDetailsEditTabsProps = Readonly<{
  asset: AssetResponse;
  tagsText: string;
  setTagsText: Dispatch<SetStateAction<string>>;
  approvalStatus: string;
  setApprovalStatus: Dispatch<SetStateAction<string>>;
  processingState: string;
  setProcessingState: Dispatch<SetStateAction<string>>;
  technicalJsonText: string;
  setTechnicalJsonText: Dispatch<SetStateAction<string>>;
  customJsonText: string;
  setCustomJsonText: Dispatch<SetStateAction<string>>;
  canEdit: boolean;
  isSuperAdmin: boolean;
  updatePending: boolean;
  editableSchemaFields: readonly EditableSchemaField[];
  schemaCustomDraft: Record<string, unknown>;
  setSchemaCustomDraft: Dispatch<SetStateAction<Record<string, unknown>>>;
  setSchemaCustomTouched: Dispatch<SetStateAction<boolean>>;
  resolvedFields: readonly SchemaFieldForReadonly[];
  assetCustom: Record<string, unknown>;
  otherCustomEntries: ReadonlyArray<readonly [string, unknown]>;
}>;

function patchSchemaDraftValue(
  setSchemaCustomTouched: Dispatch<SetStateAction<boolean>>,
  setSchemaCustomDraft: Dispatch<SetStateAction<Record<string, unknown>>>,
  key: string,
  value: unknown,
) {
  setSchemaCustomTouched(true);
  setSchemaCustomDraft((prev) => ({ ...prev, [key]: value }));
}

function recordValueOf(record: Record<string, unknown>, key: string): unknown {
  const hit = Object.entries(record).find(([entryKey]) => entryKey === key);
  return hit?.[1];
}

function parseCommaSeparatedList(input: string): string[] {
  return input
    .split(',')
    .map((x) => x.trim())
    .filter((x) => x.length > 0);
}

/** 메타정보 탭 본문 — 기존 basic/advanced/tags를 통합 */
function AssetDetailsEditTabs(p: AssetDetailsEditTabsProps) {
  const schemaFieldMap = useMemo(() => {
    const m = new Map<string, EditableSchemaField>();
    for (const f of p.editableSchemaFields) {
      m.set(f.fieldKey, f);
    }
    return m;
  }, [p.editableSchemaFields]);

  const orderedSchemaFields = useMemo(() => {
    const order = ['author', 'reviewNote', 'qualityGrade', 'usageRights', 'shootDate', 'campaign'];
    const out: EditableSchemaField[] = [];
    for (const key of order) {
      const hit = schemaFieldMap.get(key);
      if (hit) out.push(hit);
    }
    return out;
  }, [schemaFieldMap]);

  const renderSchemaFields = (fields: readonly EditableSchemaField[]) => ( // NOSONAR - schema-driven form renderer
    <div className="grid gap-4 sm:grid-cols-2">
      {fields.map((f) => { // NOSONAR - schema field type branching is intentional
        const key = f.fieldKey;
        const t = (f.fieldType ?? '').trim().toUpperCase();
        const raw = recordValueOf(p.schemaCustomDraft, key);
        const label = (
          <span className="block text-sm font-medium text-slate-800">
            {f.label}
            {f.required ? <span className="text-rose-600"> *</span> : null}
          </span>
        );
        const patch = (value: unknown) => patchSchemaDraftValue(p.setSchemaCustomTouched, p.setSchemaCustomDraft, key, value);
        const disabled = !p.canEdit || p.updatePending;

        if (t === 'TEXTAREA') {
          return (
            <label key={key} className="sm:col-span-2">
              {label}
              <textarea
                className="mt-1 w-full min-h-[4.5rem] rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring"
                value={typeof raw === 'string' ? raw : ''}
                disabled={disabled}
                placeholder={f.placeholder ?? undefined}
                onChange={(e) => patch(e.target.value)}
              />
            </label>
          );
        }
        if (t === 'SELECT') {
          const v = typeof raw === 'string' ? raw : '';
          return (
            <label key={key}>
              {label}
              <Select
                className="mt-1 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm outline-none focus:ring-2 focus:ring-ring"
                value={v}
                disabled={disabled}
                onChange={(e) => patch(e.target.value)}
              >
                <option value="">선택…</option>
                {(f.enumValues ?? []).map((opt) => (
                  <option key={opt} value={opt}>
                    {schemaEnumOptionLabel(f.fieldKey, opt)}
                  </option>
                ))}
              </Select>
            </label>
          );
        }
        if (t === 'DATE') {
          const v = typeof raw === 'string' ? raw : '';
          return (
            <label key={key}>
              {label}
              <Input
                type="date"
                className="mt-1 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm outline-none focus:ring-2 focus:ring-ring"
                value={v}
                disabled={disabled}
                onChange={(e) => patch(e.target.value)}
              />
            </label>
          );
        }
        if (t === 'NUMBER') {
          const v = typeof raw === 'number' ? String(raw) : '';
          return (
            <label key={key}>
              {label}
              <Input
                type="number"
                className="mt-1 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm outline-none focus:ring-2 focus:ring-ring"
                value={v}
                disabled={disabled}
                placeholder={f.placeholder ?? undefined}
                onChange={(e) => {
                  const s = e.target.value;
                  if (s.trim().length === 0) patch(null);
                  else patch(Number(s));
                }}
              />
            </label>
          );
        }
        if (t === 'BOOLEAN') {
          let v = '';
          if (typeof raw === 'boolean') v = raw ? 'true' : 'false';
          return (
            <label key={key}>
              {label}
              <Select
                className="mt-1 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm outline-none focus:ring-2 focus:ring-ring"
                value={v}
                disabled={disabled}
                onChange={(e) => {
                  const s = e.target.value;
                  if (s === '') patch(null);
                  else patch(s === 'true');
                }}
              >
                <option value="">선택…</option>
                <option value="true">true</option>
                <option value="false">false</option>
              </Select>
            </label>
          );
        }
        if (t === 'MULTISELECT') {
          const v = Array.isArray(raw) ? raw.join(', ') : '';
          return (
            <label key={key} className="sm:col-span-2">
              {label}
              <Input
                className="mt-1 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm outline-none focus:ring-2 focus:ring-ring"
                value={v}
                disabled={disabled}
                placeholder={f.placeholder ?? '쉼표로 구분'}
                onChange={(e) => {
                  const list = parseCommaSeparatedList(e.target.value);
                  patch(list.length > 0 ? list : null);
                }}
              />
            </label>
          );
        }
        return (
          <label key={key}>
            {label}
            <Input
              className="mt-1 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm outline-none focus:ring-2 focus:ring-ring"
              value={typeof raw === 'string' ? raw : ''}
              disabled={disabled}
              placeholder={f.placeholder ?? undefined}
              onChange={(e) => patch(e.target.value)}
            />
          </label>
        );
      })}
    </div>
  );

  return (
    <div className="space-y-4">
      {p.editableSchemaFields.length > 0 ? (
        <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-4">
          <p className="text-sm font-semibold text-slate-900">스키마 기반 메타데이터</p>
          <div className="mt-3">{renderSchemaFields(orderedSchemaFields)}</div>
        </div>
      ) : null}

      <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-4">
        <label className="block">
          <span className="block text-sm font-semibold text-slate-900">태그</span>
          <span className="mt-1 block text-xs text-slate-500">쉼표로 구분 (Tab으로 빠르게 추가 가능)</span>
          <Input
            className="mt-2 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring"
            value={p.tagsText}
            onChange={(e) => p.setTagsText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key !== 'Tab' || e.shiftKey) return;
              const v = e.currentTarget.value;
              const trimmed = v.trimEnd();
              if (trimmed.length === 0) return;
              if (trimmed.endsWith(',')) {
                e.preventDefault();
                p.setTagsText(`${trimmed} `);
                return;
              }
              const lastComma = trimmed.lastIndexOf(',');
              const lastToken = lastComma >= 0 ? trimmed.slice(lastComma + 1) : trimmed;
              if (lastToken.trim().length === 0) {
                return;
              }
              e.preventDefault();
              p.setTagsText(`${trimmed}, `);
            }}
            disabled={!p.canEdit || p.updatePending}
            placeholder="banner, main, marketing"
          />
        </label>
      </div>

      <ReadonlyResolvedFieldsGrid fields={p.resolvedFields} assetCustom={p.assetCustom} variant="basic" />

      {p.otherCustomEntries.length > 0 ? (
        <details className="rounded-lg border border-slate-100 bg-slate-50/40 p-3">
          <summary className="cursor-pointer text-xs font-medium text-slate-700">
            기타 custom_metadata ({p.otherCustomEntries.length})
          </summary>
          <div className="mt-2 space-y-2">
            {p.otherCustomEntries.map(([k, v]) => (
              <div key={k} className="rounded-lg border border-slate-100 bg-white p-2">
                <p className="text-[11px] font-medium text-slate-700">{k}</p>
                <pre className="mt-1 whitespace-pre-wrap break-words text-xs text-slate-700">
                  {formatOtherCustomPreValue(v)}
                </pre>
              </div>
            ))}
          </div>
        </details>
      ) : null}

      <details className="rounded-lg border border-slate-200 bg-white p-3 text-xs text-slate-700 shadow-sm">
        <summary className="cursor-pointer select-none text-sm font-semibold text-slate-900">고급</summary>
        <div className="mt-3 grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2 rounded-lg border border-slate-100 bg-slate-50/80 p-3 text-xs text-slate-600">
            <p>
              <span className="font-medium text-slate-800">SHA-256</span> {p.asset.checksumSha256 ?? '—'}
            </p>
            <p className="mt-1">
              <span className="font-medium text-slate-800">메타데이터 수정 시각</span>{' '}
              <span className="text-slate-500">(metadata_updated_at)</span> {p.asset.metadataUpdatedAt ?? '—'}
            </p>
            <p className="mt-1">
              <span className="font-medium text-slate-800">생성일시</span>{' '}
              <span className="text-slate-500">(created_at)</span> {p.asset.createdAt ?? '—'}
            </p>
            <p className="mt-1">
              <span className="font-medium text-slate-800">수정일시</span>{' '}
              <span className="text-slate-500">(updated_at)</span> {p.asset.updatedAt ?? '—'}
            </p>
            <p className="mt-1">
              <span className="font-medium text-slate-800">최근 수정자 ID</span>{' '}
              <span className="text-slate-500">(last_modified_by)</span>{' '}
              {p.asset.lastModifiedBy == null ? '—' : String(p.asset.lastModifiedBy)}
            </p>
          </div>

          {/* SUPER_ADMIN 상태 보정 UI는 심의 탭으로 이동 */}

          <label className="sm:col-span-2">
            <span className="block text-sm font-medium text-slate-800">기술 메타데이터 (JSON, SUPER_ADMIN)</span>
            <textarea
              className="mt-1 w-full min-h-[8rem] rounded-lg border border-slate-200 px-3 py-2 font-mono text-xs outline-none focus:ring-2 focus:ring-ring"
              value={p.technicalJsonText}
              onChange={(e) => p.setTechnicalJsonText(e.target.value)}
              disabled={!p.isSuperAdmin || !p.canEdit || p.updatePending}
            />
          </label>
          <label className="sm:col-span-2">
            <span className="block text-sm font-medium text-slate-800">커스텀 메타데이터 (JSON, SUPER_ADMIN)</span>
            <textarea
              className="mt-1 w-full min-h-[8rem] rounded-lg border border-slate-200 px-3 py-2 font-mono text-xs outline-none focus:ring-2 focus:ring-ring"
              value={p.customJsonText}
              onChange={(e) => p.setCustomJsonText(e.target.value)}
              disabled={!p.isSuperAdmin || !p.canEdit || p.updatePending}
            />
          </label>
          {p.isSuperAdmin ? null : (
            <p className="sm:col-span-2 text-xs text-slate-500">
              상태/JSON 등 고급 메타데이터는 SUPER_ADMIN만 수정할 수 있습니다.
            </p>
          )}
        </div>
      </details>
    </div>
  );
}

function AssetDetailPanelHeader({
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

function AssetDetailsEditorFooter({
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

function AssetDetailPanelTabStrip({
  detailTab,
  onDetailTabChange,
  canVersionRead,
}: Readonly<{
  detailTab: AssetDetailPanelTabKey;
  onDetailTabChange: (tab: AssetDetailPanelTabKey) => void;
  canVersionRead: boolean;
}>) {
  const baseTabClass =
    'rounded-full border px-3 py-1.5 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';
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
        메타정보
      </button>
      <button
        type="button"
        aria-current={detailTab === 'compliance' ? 'page' : undefined}
        className={`${baseTabClass} ${detailTab === 'compliance' ? activeTabClass : inactiveTabClass}`}
        onClick={() => onDetailTabChange('compliance')}
      >
        심의
      </button>
      {canVersionRead ? (
        <button
          type="button"
          aria-current={detailTab === 'versions' ? 'page' : undefined}
          className={`${baseTabClass} ${detailTab === 'versions' ? activeTabClass : inactiveTabClass}`}
          onClick={() => onDetailTabChange('versions')}
        >
          버전
        </button>
      ) : null}
    </div>
  );
}

/**
 * AEM Assets view의 “세부 정보” 패널에 가깝게: 전체 화면 모달 대신 좌측 고정 패널 + 백드롭.
 */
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
              canImagePreview={canImagePreview}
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

        {canImagePreview ? (
          <section className="flex min-h-[40vh] flex-1 flex-col border-t border-slate-200 bg-slate-950/95 text-white lg:min-h-0 lg:border-l lg:border-t-0">
            <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
              <h3 className="text-sm font-medium">미리보기</h3>
              <span className="text-xs text-slate-300">{previewRightLabel}</span>
            </div>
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
          </section>
        ) : null}
      </dialog>
    </div>,
    document.body,
  );
}
