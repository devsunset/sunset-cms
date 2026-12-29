'use client';

import type { Dispatch, SetStateAction } from 'react';

import {
  allowedBindingTypesByRole,
  bindingRefHelpText,
  bindingRefPlaceholder,
  bindingTypeLabel,
  isValidSlugSegment,
  NODE_ROLE_LABELS,
  normalizeDisplayPath,
  normalizeSlugSegmentInput,
} from '@/features/content/content/model/contents-page-shared';
import type { SiteNode, SiteNodeUpsertRequest } from '@/features/content/types/site-node';
import { FormFieldLabel } from '@/shared/components/field-label';
import { ModalShell } from '@/shared/components/ModalShell';
import { IconSave, IconX } from '@/shared/components/ui-icons';

import { Button, cn,Input, Select } from '@sunset/ui';

function SlugFieldHelpText({
  slugLockedByDescendants,
  slugInvalid,
}: Readonly<{ slugLockedByDescendants: boolean; slugInvalid: boolean }>) {
  if (slugLockedByDescendants) {
    return (
      <p className="text-xs text-slate-500">
        하위 노드 존재 시 URL (slug segment)은 변경할 수 없습니다.
      </p>
    );
  }
  if (slugInvalid) {
    return (
      <p className="text-xs text-destructive">
        URL (slug segment)은 소문자/숫자/대시(-)만 허용되며, 대시는 연속/양끝에 올 수 없습니다.
      </p>
    );
  }
  return (
    <p className="text-xs text-slate-500">
      소문자/숫자/대시(-)만 입력됩니다. 다른 문자는 자동으로 제거됩니다.
    </p>
  );
}

function computeSiteNodeFormValidation(nodeForm: SiteNodeUpsertRequest) {
  const nameTrimmed = nodeForm.name.trim();
  const slugTrimmed = nodeForm.slugSegment.trim();
  const bindingRefTrimmed = nodeForm.bindingRef?.trim() ?? '';
  const bindingRefRequired =
    nodeForm.bindingType !== 'NONE' && nodeForm.nodeRole !== 'LEAF_CMS';
  const slugInvalid = slugTrimmed.length > 0 && !isValidSlugSegment(slugTrimmed);
  const requiredInvalid =
    nameTrimmed.length === 0
    || slugTrimmed.length === 0
    || (bindingRefRequired && bindingRefTrimmed.length === 0);
  return { nameTrimmed, slugTrimmed, bindingRefTrimmed, bindingRefRequired, slugInvalid, requiredInvalid };
}

function SiteNodeBindingRefFields({
  nodeForm,
  setNodeForm,
  nodeFieldClassName,
  appScreenBindingOptions,
  appScreenBindingRefTrimmed,
  showLegacyUnknownAppScreen,
  showKnownAppScreenNotInSelect,
}: Readonly<{
  nodeForm: SiteNodeUpsertRequest;
  setNodeForm: Dispatch<SetStateAction<SiteNodeUpsertRequest>>;
  nodeFieldClassName: string;
  appScreenBindingOptions: ReadonlyArray<{ value: string; label: string }>;
  appScreenBindingRefTrimmed: string;
  showLegacyUnknownAppScreen: boolean;
  showKnownAppScreenNotInSelect: boolean;
}>) {
  if (nodeForm.nodeRole === 'LEAF_CMS' || nodeForm.bindingType === 'NONE') {
    return null;
  }
  const help = bindingRefHelpText(nodeForm.bindingType);
  return (
    <label className="space-y-1 md:col-span-6">
      <FormFieldLabel required>바인딩 값</FormFieldLabel>
      {nodeForm.bindingType === 'APP_SCREEN' ? (
        <Select
          className={nodeFieldClassName}
          value={nodeForm.bindingRef ?? ''}
          required
          onChange={(e) =>
            setNodeForm((p) => ({
              ...p,
              bindingRef: e.target.value.length > 0 ? e.target.value : null,
            }))
          }
        >
          <option value="">바인딩 화면 선택</option>
          {showLegacyUnknownAppScreen ? (
            <option value={appScreenBindingRefTrimmed}>
              {appScreenBindingRefTrimmed} (등록되지 않은 키)
            </option>
          ) : null}
          {showKnownAppScreenNotInSelect ? (
            <option value={appScreenBindingRefTrimmed}>
              {appScreenBindingRefTrimmed} (시드/예약 — 목록에서 선택하지 않음)
            </option>
          ) : null}
          {appScreenBindingOptions.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </Select>
      ) : (
        <Input
          className={nodeFieldClassName}
          placeholder={bindingRefPlaceholder(nodeForm.bindingType)}
          value={nodeForm.bindingRef ?? ''}
          required
          onChange={(e) => setNodeForm((p) => ({ ...p, bindingRef: e.target.value }))}
        />
      )}
      {help.length > 0 ? <p className="text-xs text-slate-500">{help}</p> : null}
    </label>
  );
}

export type SiteNodeFormModalProps = Readonly<{
  open: boolean;
  onClose: () => void;
  nodeModalTitle: string;
  nodeForm: SiteNodeUpsertRequest;
  setNodeForm: Dispatch<SetStateAction<SiteNodeUpsertRequest>>;
  isCmsCreateFixedMode: boolean;
  allowedBindingTypes: ReadonlyArray<SiteNodeUpsertRequest['bindingType']>;
  appScreenBindingOptions: ReadonlyArray<{ value: string; label: string }>;
  appScreenBindingRefTrimmed: string;
  showLegacyUnknownAppScreen: boolean;
  showKnownAppScreenNotInSelect: boolean;
  siteNodes: readonly SiteNode[];
  nodeFieldClassName: string;
  /** 트리 기준 하위 노드 수(전체 하위). SLUG 잠금·안내용 */
  childSiteNodesCount: number;
  slugFieldClassName: string;
  createPending: boolean;
  updatePending: boolean;
  onSave: () => void;
  /** POST 신규면 CREATE, PUT 수정이면 UPDATE 권한과 일치 */
  canSaveNode: boolean;
  canManageLeafModule: boolean;
}>;

export function SiteNodeFormModal({
  open,
  onClose,
  nodeModalTitle,
  nodeForm,
  setNodeForm,
  isCmsCreateFixedMode,
  allowedBindingTypes,
  appScreenBindingOptions,
  appScreenBindingRefTrimmed,
  showLegacyUnknownAppScreen,
  showKnownAppScreenNotInSelect,
  siteNodes,
  nodeFieldClassName,
  childSiteNodesCount,
  slugFieldClassName,
  createPending,
  updatePending,
  onSave,
  canSaveNode,
  canManageLeafModule,
}: SiteNodeFormModalProps) {
  const validation = computeSiteNodeFormValidation(nodeForm);
  const slugLockedByDescendants = childSiteNodesCount > 0;

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      ariaLabelledBy="site-node-form-title"
      innerClassName="w-full max-w-3xl"
    >
      <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-lg">
        <h3 id="site-node-form-title" className="text-base font-semibold text-slate-900">
          {nodeModalTitle}
        </h3>
        <div className="mt-4 grid gap-3 md:grid-cols-6">
          <label className="space-y-1 md:col-span-3">
            <span className="block text-xs font-medium text-slate-600">노드 유형</span>
            <Select
              className={nodeFieldClassName}
              value={nodeForm.nodeRole}
              disabled={isCmsCreateFixedMode}
              onChange={(e) =>
                setNodeForm((p) => {
                  const nextRole = e.target.value as SiteNodeUpsertRequest['nodeRole'];
                  const nextAllowedBindingTypes = allowedBindingTypesByRole(nextRole);
                  const nextBindingType = nextAllowedBindingTypes.includes(p.bindingType)
                    ? p.bindingType
                    : nextAllowedBindingTypes[0];
                  return {
                    ...p,
                    nodeRole: nextRole,
                    bindingType: nextBindingType,
                    bindingRef: nextBindingType === 'NONE' ? null : p.bindingRef,
                  };
                })
              }
            >
              {isCmsCreateFixedMode ? (
                <option value="LEAF_CMS">{NODE_ROLE_LABELS.LEAF_CMS}</option>
              ) : (
                <>
                  <option value="LEAF_CMS">{NODE_ROLE_LABELS.LEAF_CMS}</option>
                  <option value="FOLDER">{NODE_ROLE_LABELS.FOLDER}</option>
                  {canManageLeafModule ? (
                    <option value="LEAF_MODULE">{NODE_ROLE_LABELS.LEAF_MODULE}</option>
                  ) : null}
                </>
              )}
            </Select>
          </label>

          <label className="space-y-1 md:col-span-3">
            <FormFieldLabel required>바인딩 유형</FormFieldLabel>
            <Select
              className={nodeFieldClassName}
              value={nodeForm.bindingType}
              required
              onChange={(e) =>
                setNodeForm((p) => {
                  const nextBindingType = e.target.value as SiteNodeUpsertRequest['bindingType'];
                  return {
                    ...p,
                    bindingType: nextBindingType,
                    bindingRef: nextBindingType === 'NONE' ? null : p.bindingRef,
                  };
                })
              }
            >
              {allowedBindingTypes.map((bindingType) => (
                <option key={bindingType} value={bindingType}>
                  {bindingTypeLabel(bindingType)}
                </option>
              ))}
            </Select>
          </label>

          <label className="space-y-1 md:col-span-3">
            <FormFieldLabel required>
              {nodeForm.nodeRole === 'FOLDER' ? '경로명' : '콘텐츠 제목'}
            </FormFieldLabel>
            <Input
              className={nodeFieldClassName}
              placeholder={nodeForm.nodeRole === 'FOLDER' ? '경로명' : '콘텐츠 제목'}
              value={nodeForm.name}
              required
              onChange={(e) => setNodeForm((p) => ({ ...p, name: e.target.value }))}
            />
          </label>

          <label className="space-y-1 md:col-span-3">
            <FormFieldLabel required>URL (slug segment)</FormFieldLabel>
            <Input
              className={cn(slugFieldClassName, slugLockedByDescendants && 'disabled:opacity-100')}
              placeholder="slug-segment"
              value={nodeForm.slugSegment}
              aria-invalid={!slugLockedByDescendants && validation.slugInvalid}
              disabled={slugLockedByDescendants}
              required={!slugLockedByDescendants}
              title={
                slugLockedByDescendants
                  ? '하위 노드 존재 시 URL (slug segment)은 변경할 수 없습니다.'
                  : undefined
              }
              onChange={(e) =>
                setNodeForm((p) => ({ ...p, slugSegment: normalizeSlugSegmentInput(e.target.value) }))
              }
              onBlur={(e) =>
                setNodeForm((p) => ({ ...p, slugSegment: normalizeSlugSegmentInput(e.target.value) }))
              }
            />
            <SlugFieldHelpText
              slugLockedByDescendants={slugLockedByDescendants}
              slugInvalid={validation.slugInvalid}
            />
          </label>

          <label className="space-y-1 md:col-span-6">
            <FormFieldLabel required={false} className="text-xs font-medium text-slate-500">
              부모 경로
            </FormFieldLabel>
            <Select
              title="생성 시에는 트리에서 선택한 부모가 적용되며, 수정 시에는 부모 경로를 바꿀 수 없습니다."
              className={cn(
                'h-10 w-full cursor-not-allowed rounded-md border border-slate-200 bg-slate-100 px-3 text-sm text-slate-600',
                'disabled:text-slate-600 disabled:opacity-100',
              )}
              value={nodeForm.parentId ?? ''}
              disabled
            >
              <option value="">/(root) (Home)</option>
              {siteNodes.map((n) => (
                <option key={n.id} value={n.id}>
                  {normalizeDisplayPath(n.path)}
                </option>
              ))}
            </Select>
          </label>

          <SiteNodeBindingRefFields
            nodeForm={nodeForm}
            setNodeForm={setNodeForm}
            nodeFieldClassName={nodeFieldClassName}
            appScreenBindingOptions={appScreenBindingOptions}
            appScreenBindingRefTrimmed={appScreenBindingRefTrimmed}
            showLegacyUnknownAppScreen={showLegacyUnknownAppScreen}
            showKnownAppScreenNotInSelect={showKnownAppScreenNotInSelect}
          />
        </div>
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            <IconX className="mr-1" />
            취소
          </Button>
          <Button
            disabled={
              !canSaveNode ||
              createPending ||
              updatePending ||
              validation.requiredInvalid ||
              validation.slugInvalid
            }
            onClick={onSave}
          >
            <IconSave className="mr-1" />
            저장
          </Button>
        </div>
      </div>
    </ModalShell>
  );
}
