'use client';

/**
 * 자산 **상세·메타데이터 편집** 슬라이드/패널.
 *
 * - 탭: 기본/고급/태그/버전 — 스키마는 MIME별 `useAssetMetadataSchema`로 결정된다.
 * - 저장은 `useUpdateAsset`(PATCH). 권한·토스트는 RBAC·Toast 규칙 따름.
 * - `AssetVersionPanelSection`은 버전 탭 본문(같은 feature).
 */
import { type Dispatch, type SetStateAction, useMemo } from 'react';

import { parseTagsInput, schemaEnumOptionLabel } from '@/features/assets/asset/lib/asset-metadata-ui';
import { type AssetResponse, type AssetUpdateRequest } from '@/features/assets/asset/types/asset';

import { EditableSchemaField, formatOtherCustomPreValue,ReadonlyResolvedFieldsGrid, SchemaFieldForReadonly } from './AssetDetailsSchemaFields';

import { Input, Select } from '@sunset/ui';

export function buildUpdateRequestBody(params: {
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

export type AssetDetailsEditTabsProps = Readonly<{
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

export function patchSchemaDraftValue(
  setSchemaCustomTouched: Dispatch<SetStateAction<boolean>>,
  setSchemaCustomDraft: Dispatch<SetStateAction<Record<string, unknown>>>,
  key: string,
  value: unknown,
) {
  setSchemaCustomTouched(true);
  setSchemaCustomDraft((prev) => ({ ...prev, [key]: value }));
}

export function recordValueOf(record: Record<string, unknown>, key: string): unknown {
  const hit = Object.entries(record).find(([entryKey]) => entryKey === key);
  return hit?.[1];
}

export function parseCommaSeparatedList(input: string): string[] {
  return input
    .split(',')
    .map((x) => x.trim())
    .filter((x) => x.length > 0);
}

/** 메타정보 탭 본문 — 기존 basic/advanced/tags를 통합 */

/** 메타정보 탭 본문 — 기존 basic/advanced/tags를 통합 */
export function AssetDetailsEditTabs(p: AssetDetailsEditTabsProps) {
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
