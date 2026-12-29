'use client';

import { type Dispatch, type SetStateAction } from 'react';

import { FormFieldLabel } from '@/shared/components/field-label';
import { ModalShell } from '@/shared/components/ModalShell';
import { IconEye, IconPlus, IconSave, IconTrash, IconX } from '@/shared/components/ui-icons';

import type { TaxonomyGroup } from '../types';
import { applyNormalizedInputWhenNotComposing, normalizeTaxonomyGroupCodeInput } from './taxonomy-page-helpers';

import { Button, Input } from '@sunset/ui';

export function CreateTaxonomyGroupModal(props: Readonly<{
  open: boolean;
  onClose: () => void;
  code: string;
  name: string;
  description: string;
  enabled: boolean;
  setCode: (v: string) => void;
  setName: (v: string) => void;
  setDescription: (v: string) => void;
  setEnabled: (v: boolean) => void;
  onSubmit: () => void;
  canSubmit: boolean;
  submitting: boolean;
  codeInvalid: boolean;
}>) {
  const titleId = 'taxonomy-create-group-modal-title';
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
              분류 그룹 추가
            </h2>
            <p className="mt-1 text-sm text-slate-500">새 택소노미 그룹(별도 트리)을 만듭니다.</p>
          </div>
          <Button type="button" variant="outline" size="sm" className="h-8 w-8 p-0" onClick={props.onClose} aria-label="닫기">
            <IconX className="h-4 w-4" />
          </Button>
        </div>
        <div className="space-y-3">
          <div>
            <label htmlFor="taxonomy-group-code" className="mb-1 block">
              <FormFieldLabel required>그룹 코드</FormFieldLabel>
            </label>
            <Input
              id="taxonomy-group-code"
              value={props.code}
              onChange={(e) =>
                applyNormalizedInputWhenNotComposing(
                  e,
                  normalizeTaxonomyGroupCodeInput,
                  props.setCode,
                )
              }
              onBlur={(e) => props.setCode(normalizeTaxonomyGroupCodeInput(e.target.value))}
              placeholder="예: REGION, TOPIC2"
              autoComplete="off"
            />
            <p className="mt-1 text-xs text-slate-500">대문자·숫자·밑줄(_)만 허용됩니다.</p>
            {props.codeInvalid && props.code.length > 0 ? (
              <p className="mt-1 text-xs text-red-600">코드 형식을 확인하세요. (1~64자)</p>
            ) : null}
          </div>
          <div>
            <label htmlFor="taxonomy-group-name" className="mb-1 block">
              <FormFieldLabel required>표시명</FormFieldLabel>
            </label>
            <Input id="taxonomy-group-name" value={props.name} onChange={(e) => props.setName(e.target.value)} placeholder="예: 지역 분류" />
          </div>
          <div>
            <label htmlFor="taxonomy-group-desc" className="mb-1 block">
              <FormFieldLabel required={false}>설명 (선택)</FormFieldLabel>
            </label>
            <textarea
              id="taxonomy-group-desc"
              className="min-h-[4rem] w-full resize-y rounded-md border border-slate-200 bg-white p-2 text-sm"
              value={props.description}
              onChange={(e) => props.setDescription(e.target.value)}
            />
          </div>
          <div>
            <p className="mb-1 text-sm font-medium text-slate-700">상태</p>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                size="sm"
                variant={props.enabled ? 'default' : 'outline'}
                onClick={() => props.setEnabled(true)}
              >
                <IconEye className="mr-1 h-4 w-4" /> 활성
              </Button>
              <Button
                type="button"
                size="sm"
                variant={props.enabled ? 'outline' : 'default'}
                onClick={() => props.setEnabled(false)}
              >
                <IconX className="mr-1 h-4 w-4" /> 비활성
              </Button>
            </div>
          </div>
        </div>
        <div className="flex justify-end gap-2 pt-1">
          <Button type="button" disabled={!props.canSubmit || props.submitting} onClick={props.onSubmit}>
            <IconPlus className="mr-1 h-4 w-4" /> 추가
          </Button>
        </div>
      </div>
    </ModalShell>
  );
}

export function EditTaxonomyGroupModal(props: Readonly<{
  open: boolean;
  onClose: () => void;
  draft: TaxonomyGroup | null;
  setDraft: Dispatch<SetStateAction<TaxonomyGroup | null>>;
  onSave: () => void;
  canSave: boolean;
  saving: boolean;
  codeInvalid: boolean;
  onHardDelete: () => void;
  deleting: boolean;
  canDelete: boolean;
}>) {
  const titleId = 'taxonomy-edit-group-modal-title';
  const d = props.draft;
  return (
    <ModalShell
      open={props.open && d != null}
      onClose={props.onClose}
      ariaLabelledBy={titleId}
      innerClassName="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-5 shadow-xl"
    >
      {d == null ? null : (
        <div className="space-y-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 id={titleId} className="text-base font-semibold text-slate-900">
                그룹 수정
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                현재 그룹: {d.name} <span className="text-slate-400">({d.code})</span>
              </p>
            </div>
            <Button type="button" variant="outline" size="sm" className="h-8 w-8 p-0" onClick={props.onClose} aria-label="닫기">
              <IconX className="h-4 w-4" />
            </Button>
          </div>

          <div className="space-y-3">
            <div>
              <label htmlFor="taxonomy-group-edit-code" className="mb-1 block">
                <FormFieldLabel required>그룹 코드</FormFieldLabel>
              </label>
              <Input
                id="taxonomy-group-edit-code"
                value={d.code}
                onChange={(e) =>
                  applyNormalizedInputWhenNotComposing(
                    e,
                    normalizeTaxonomyGroupCodeInput,
                    (v) => props.setDraft({ ...d, code: v }),
                  )
                }
                onBlur={(e) => props.setDraft({ ...d, code: normalizeTaxonomyGroupCodeInput(e.target.value) })}
                autoComplete="off"
              />
              {props.codeInvalid && d.code.length > 0 ? (
                <p className="mt-1 text-xs text-red-600">코드 형식을 확인하세요. (1~64자)</p>
              ) : null}
            </div>
            <div>
              <label htmlFor="taxonomy-group-edit-name" className="mb-1 block">
                <FormFieldLabel required>표시명</FormFieldLabel>
              </label>
              <Input
                id="taxonomy-group-edit-name"
                value={d.name}
                onChange={(e) => props.setDraft({ ...d, name: e.target.value })}
              />
            </div>
            <div>
              <label htmlFor="taxonomy-group-edit-desc" className="mb-1 block">
                <FormFieldLabel required={false}>설명 (선택)</FormFieldLabel>
              </label>
              <textarea
                id="taxonomy-group-edit-desc"
                className="min-h-[4rem] w-full resize-y rounded-md border border-slate-200 bg-white p-2 text-sm"
                value={d.description ?? ''}
                onChange={(e) => props.setDraft({ ...d, description: e.target.value })}
              />
            </div>
            <div>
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
              </div>
            </div>
          </div>

          <div className="flex flex-wrap justify-end gap-2 pt-1">
            {props.canDelete ? (
              <Button type="button" variant="destructive" disabled={props.deleting} onClick={props.onHardDelete}>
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
