'use client';

/**
 * 자산 **상세·메타데이터 편집** 슬라이드/패널.
 *
 * - 탭: 기본/고급/태그/버전 — 스키마는 MIME별 `useAssetMetadataSchema`로 결정된다.
 * - 저장은 `useUpdateAsset`(PATCH). 권한·토스트는 RBAC·Toast 규칙 따름.
 * - `AssetVersionPanelSection`은 버전 탭 본문(같은 feature).
 */

import { usageRightsLabel } from '@/features/assets/asset/lib/asset-metadata-ui';
import { type AssetMetadataField, type AssetMetadataSchemaResolve } from '@/features/assets/asset/services/assets';

import { AssetDetailPanelTabKey } from './AssetDetailPanelChrome';

import { type UseQueryResult } from '@tanstack/react-query';

export type SchemaFieldForReadonly = Readonly<{
  fieldKey: string;
  label: string;
}>;

export type EditableSchemaField = Readonly<{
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

export function filterResolvedSchemaFields(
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

export function filterEditableSchemaFields(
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

/** 스키마 기반 읽기 전용 셀 — 중첩 삼항 분리(S3358) */
export function formatCustomMetadataCellValue(v: unknown): string {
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

export function formatSchemaReadonlyCellValue(fieldKey: string, v: unknown): string {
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

export function formatOtherCustomPreValue(v: unknown): string {
  if (v == null) {
    return '—';
  }
  if (typeof v === 'string') {
    return v;
  }
  return JSON.stringify(v, null, 2);
}

export function AssetSchemaQueryStatusBanner({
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
      <div className="mb-4 rounded-lg border border-border bg-muted p-3 text-xs text-red-700">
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

export function ReadonlyResolvedFieldsGrid({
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
