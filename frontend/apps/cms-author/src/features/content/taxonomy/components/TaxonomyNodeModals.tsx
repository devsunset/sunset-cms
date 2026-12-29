'use client';

import { type Dispatch, type SetStateAction } from 'react';

import { FormFieldLabel } from '@/shared/components/field-label';
import { ModalShell } from '@/shared/components/ModalShell';
import { IconEye, IconPlus, IconSave, IconTrash, IconX } from '@/shared/components/ui-icons';

import { normalizeTaxonomyNodeCodeInput } from '../lib/taxonomy-node-code';
import { applyNormalizedInputWhenNotComposing,SelectedNode } from './taxonomy-page-helpers';

import { Button, Input } from '@sunset/ui';

export function EditTaxonomyNodeModal(props: Readonly<{
  open: boolean;
  onClose: () => void;
  draft: SelectedNode | null;
  setDraft: Dispatch<SetStateAction<SelectedNode | null>>;
  onSave: () => void;
  canSave: boolean;
  saving: boolean;
  codeFeedback: string | null;
  deleting: boolean;
  canHardDelete: boolean | null;
  onHardDelete: () => void;
  deletePreview: { childCount: number; mappingCount: number } | null;
  canDelete: boolean;
}>) {
  const titleId = 'taxonomy-edit-node-modal-title';
  const d = props.draft;
  return (
    <ModalShell
      open={props.open && d != null}
      onClose={props.onClose}
      ariaLabelledBy={titleId}
      innerClassName="w-full max-w-2xl rounded-xl border border-slate-200 bg-white p-5 shadow-xl"
    >
      {d == null ? null : (
        <div className="space-y-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 id={titleId} className="text-base font-semibold text-slate-900">
                분류 속성
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                {d.name} <span className="text-slate-400">({d.code})</span>
              </p>
            </div>
            <Button type="button" variant="outline" size="sm" className="h-8 w-8 p-0" onClick={props.onClose} aria-label="닫기">
              <IconX className="h-4 w-4" />
            </Button>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <div>
              <label htmlFor="taxonomy-edit-code" className="mb-1 block">
                <FormFieldLabel required>코드</FormFieldLabel>
              </label>
              <Input
                id="taxonomy-edit-code"
                value={d.code}
                onChange={(e) =>
                  applyNormalizedInputWhenNotComposing(
                    e,
                    normalizeTaxonomyNodeCodeInput,
                    (v) => props.setDraft({ ...d, code: v }),
                  )
                }
                onBlur={(e) =>
                  props.setDraft({ ...d, code: normalizeTaxonomyNodeCodeInput(e.target.value) })
                }
                autoComplete="off"
              />
              <p className="mt-1 text-xs text-slate-500">대문자 영문(A–Z)과 밑줄(_)만 입력할 수 있습니다.</p>
              {props.codeFeedback ? <p className="mt-1 text-xs text-red-600">{props.codeFeedback}</p> : null}
            </div>
            <div>
              <label htmlFor="taxonomy-edit-name" className="mb-1 block">
                <FormFieldLabel required>표시명</FormFieldLabel>
              </label>
              <Input
                id="taxonomy-edit-name"
                value={d.name}
                onChange={(e) => props.setDraft({ ...d, name: e.target.value })}
              />
            </div>
            <div className="md:col-span-2">
              <p className="mb-1 text-sm font-medium text-slate-700">상태</p>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant={d.enabled ? 'default' : 'outline'}
                  onClick={() => props.setDraft({ ...d, enabled: true })}
                >
                  <IconEye className="mr-1 h-4 w-4" /> 활성
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={d.enabled ? 'outline' : 'default'}
                  onClick={() => props.setDraft({ ...d, enabled: false })}
                >
                  <IconX className="mr-1 h-4 w-4" /> 비활성
                </Button>
                <span className="text-xs text-slate-500">자식 수: {d.childCount.toLocaleString('ko-KR')}</span>
              </div>
            </div>
          </div>

          <div>
            <label htmlFor="taxonomy-edit-desc" className="mb-1 block">
              <FormFieldLabel required={false}>설명 (선택)</FormFieldLabel>
            </label>
            <textarea
              id="taxonomy-edit-desc"
              className="min-h-[6rem] w-full resize-y rounded-md border border-slate-200 bg-white p-2 text-sm"
              value={d.description ?? ''}
              onChange={(e) => props.setDraft({ ...d, description: e.target.value })}
            />
          </div>

          <div className="flex justify-end gap-2 pt-1">
            {props.canDelete ? (
              <Button
                type="button"
                variant="destructive"
                disabled={props.deleting}
                onClick={props.onHardDelete}
              >
                <IconTrash className="mr-1 h-4 w-4" /> 삭제
              </Button>
            ) : null}
            <Button type="button" disabled={!props.canSave || props.saving} onClick={props.onSave}>
              <IconSave className="mr-1 h-4 w-4" /> 저장
            </Button>
          </div>
        </div>
      )}
    </ModalShell>
  );
}

export function CreateTaxonomyNodeModal(props: Readonly<{
  open: boolean;
  onClose: () => void;
  parentId: number | null;
  code: string;
  name: string;
  setCode: (v: string) => void;
  setName: (v: string) => void;
  onSubmit: () => void;
  canSubmit: boolean;
  codeFeedback: string | null;
}>) {
  const titleId = 'taxonomy-create-modal-title';
  return (
    <ModalShell
      open={props.open}
      onClose={props.onClose}
      ariaLabelledBy={titleId}
      innerClassName="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-5 shadow-xl"
    >
      <div className="space-y-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 id={titleId} className="text-base font-semibold text-slate-900">
              {props.parentId == null ? '루트 분류 추가' : '하위 분류 추가'}
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              {props.parentId == null ? '새 루트 분류를 생성합니다.' : '선택한 분류의 하위 분류를 생성합니다.'}
            </p>
          </div>
          <Button type="button" variant="outline" size="sm" className="h-8 w-8 p-0" onClick={props.onClose} aria-label="닫기">
            <IconX className="h-4 w-4" />
          </Button>
        </div>

        <div className="space-y-3">
        <div>
          <label htmlFor="taxonomy-create-code" className="mb-1 block">
            <FormFieldLabel required>코드</FormFieldLabel>
          </label>
          <Input
            id="taxonomy-create-code"
            value={props.code}
            onChange={(e) =>
              applyNormalizedInputWhenNotComposing(
                e,
                normalizeTaxonomyNodeCodeInput,
                props.setCode,
              )
            }
            onBlur={(e) => props.setCode(normalizeTaxonomyNodeCodeInput(e.target.value))}
            placeholder="예: CATEGORY_NEWS"
            autoComplete="off"
          />
          <p className="mt-1 text-xs text-slate-500">대문자 영문(A–Z)과 밑줄(_)만 입력할 수 있습니다.</p>
          {props.codeFeedback ? <p className="mt-1 text-xs text-red-600">{props.codeFeedback}</p> : null}
        </div>
        <div>
          <label htmlFor="taxonomy-create-name" className="mb-1 block">
            <FormFieldLabel required>표시명</FormFieldLabel>
          </label>
          <Input
            id="taxonomy-create-name"
            value={props.name}
            onChange={(e) => props.setName(e.target.value)}
            placeholder="예: 뉴스"
          />
        </div>
      </div>

        <div className="flex items-center justify-end gap-2 pt-1">
          <Button type="button" disabled={!props.canSubmit} onClick={props.onSubmit}>
            <IconPlus className="mr-1 h-4 w-4" /> 생성
          </Button>
        </div>
      </div>
    </ModalShell>
  );
}
