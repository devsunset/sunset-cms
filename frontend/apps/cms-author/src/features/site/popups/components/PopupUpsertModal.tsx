'use client';

import { type Dispatch, type SetStateAction, useState } from 'react';

import { POPUP_CHANNEL_OPTIONS, POPUP_CONTENT_TYPE_OPTIONS } from '@/features/site/popups/lib/popup-form-constants';
import { AdminImageAssetPickerModal } from '@/shared/components/admin-pickers/AdminImageAssetPickerModal';
import { ContentPathPickerModal } from '@/shared/components/admin-pickers/ContentPathPickerModal';
import { AdminScrollableModalCard } from '@/shared/components/AdminScrollableModalCard';
import { SelectField, TextField } from '@/shared/components/FilterControls';
import { ModalShell } from '@/shared/components/ModalShell';
import { IconGrid, IconRotateCcw, IconSave, IconSearch, IconTrash } from '@/shared/components/ui-icons';
import { ADMIN_FORM_CONTROL_HEIGHT_CLASS } from '@/shared/lib/admin-form-control-height';

import { LexicalBodyEditor } from '@sunset/cms-blocks';
import { Button } from '@sunset/ui';

const DISMISS_POLICY_OPTIONS: readonly { value: string; label: string }[] = [
  { value: 'NONE', label: '사용 안함' },
  { value: 'ONE_DAY', label: '오늘 하루' },
  { value: 'DAYS', label: '지정 기간' },
  { value: 'UNTIL_END', label: '노출 종료일까지' },
];

export type PopupFormState = Readonly<Record<string, string>>;

type PopupUpsertModalProps = Readonly<{
  open: boolean;
  onClose: () => void;
  editingId: string | null;
  form: PopupFormState;
  setForm: Dispatch<SetStateAction<Record<string, string>>>;
  loading: boolean;
  onReset: () => void;
  onSubmit: () => void;
  onRemove: (() => void) | null;
}>;

export function PopupUpsertModal({
  open,
  onClose,
  editingId,
  form,
  setForm,
  loading,
  onReset,
  onSubmit,
  onRemove,
}: PopupUpsertModalProps) {
  const [contentPickerOpen, setContentPickerOpen] = useState(false);
  const [assetPickerOpen, setAssetPickerOpen] = useState(false);

  const contentType = form.contentType ?? 'HTML';

  const title = editingId == null ? '팝업 등록' : '팝업 수정';

  const footer = (
    <>
      {onRemove == null ? null : (
        <Button type="button" variant="destructive" onClick={onRemove} disabled={loading}>
          <IconTrash className="mr-1" />
          삭제
        </Button>
      )}
      <Button type="button" variant="outline" onClick={onReset} disabled={loading}>
        <IconRotateCcw className="mr-1" />
        초기화
      </Button>
      <Button type="button" onClick={onSubmit} disabled={loading}>
        <IconSave className="mr-1" />
        저장
      </Button>
    </>
  );

  return (
    <>
      <ModalShell open={open} onClose={onClose} innerClassName="w-[min(100vw-2rem,64rem)] max-w-[calc(100vw-2rem)]">
        <AdminScrollableModalCard title={title} onClose={onClose} footer={footer}>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <TextField
              label="제목"
              value={form.title ?? ''}
              onChange={(value) => setForm((p) => ({ ...p, title: value }))}
              placeholder="팝업 제목"
              labelSpanClassName="text-xs"
              required
            />
            <SelectField
              label="노출 채널"
              value={form.channel ?? 'WEB'}
              onChange={(value) => setForm((p) => ({ ...p, channel: value }))}
              options={[...POPUP_CHANNEL_OPTIONS]}
              required
            />
            <div className="md:col-span-2 space-y-1">
              <span className="flex items-start gap-1.5 text-xs">
                <span className="min-w-0 flex-1 font-medium text-slate-600">대상 경로 (공개 URL 경로)</span>
              </span>
              <p className="text-[11px] leading-snug text-slate-500">
                게시된 콘텐츠의 사이트 경로·슬러그 기준으로 맞춥니다. 아래에서 콘텐츠를 검색해 넣거나, 필요 시 값을 직접 다듬을 수 있습니다.
              </p>
              <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
                <div className="min-w-0 flex-1">
                  <TextField
                    label="공개 경로 값"
                    value={form.targetPath ?? ''}
                    onChange={(value) => setForm((p) => ({ ...p, targetPath: value }))}
                    placeholder="/section/page-slug"
                    labelSpanClassName="sr-only"
                    inputClassName={ADMIN_FORM_CONTROL_HEIGHT_CLASS}
                  />
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="inline-flex shrink-0 items-center gap-1.5"
                  onClick={() => setContentPickerOpen(true)}
                >
                  <IconSearch className="h-4 w-4" />
                  콘텐츠에서 찾기
                </Button>
              </div>
              {(form.targetPath ?? '').trim().length > 0 ? (
                <p className="text-xs leading-snug text-slate-600" aria-live="polite">
                  선택·적용된 경로:{' '}
                  <span className="break-all font-mono font-semibold text-slate-900">{form.targetPath.trim()}</span>
                </p>
              ) : null}
            </div>
            <SelectField
              label="팝업 본문 형태"
              value={contentType}
              onChange={(value) => setForm((p) => ({ ...p, contentType: value }))}
              options={[...POPUP_CONTENT_TYPE_OPTIONS]}
              required
            />
            <div className="rounded-md border border-slate-100 bg-slate-50/80 p-3 text-[11px] leading-relaxed text-slate-600 md:col-span-1">
              <strong className="text-slate-700">안내</strong>
              <ul className="mt-1 list-inside list-disc space-y-0.5">
                <li>
                  <strong>HTML</strong>: 에디터로 본문을 작성합니다. 이미지형이 아닐 때 권장됩니다.
                </li>
                <li>
                  <strong>IMAGE</strong>: 배너처럼 이미지·링크 중심일 때 선택하고, 아래 이미지 URL을 채웁니다.
                </li>
              </ul>
            </div>
            {contentType === 'HTML' ? (
              <div className="md:col-span-2">
                <span className="mb-1 block text-xs font-semibold text-slate-600">HTML 본문</span>
                <LexicalBodyEditor
                  value={form.bodyHtml ?? ''}
                  onChange={(nextHtml) => setForm((p) => ({ ...p, bodyHtml: nextHtml }))}
                />
              </div>
            ) : null}
            <div className="space-y-1 md:col-span-2">
              <span className="mb-1 block text-xs font-semibold text-slate-600">이미지</span>
              <p className="text-[11px] text-slate-500">자산 관리에 등록된 이미지를 고르면 공개 화면에서 그대로 열리는 공개 경로(/assets/…)가 채워집니다.</p>
              <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
                <div className="min-w-0 flex-1">
                  <TextField
                    label="이미지 URL"
                    value={form.imageUrl ?? ''}
                    onChange={(value) => setForm((p) => ({ ...p, imageUrl: value }))}
                    placeholder="/assets/…/파일명 또는 https://…"
                    labelSpanClassName="sr-only"
                    inputType="url"
                    inputClassName={ADMIN_FORM_CONTROL_HEIGHT_CLASS}
                  />
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="inline-flex shrink-0 items-center gap-1.5"
                  onClick={() => setAssetPickerOpen(true)}
                >
                  <IconGrid className="h-4 w-4" />
                  자산에서 선택
                </Button>
              </div>
            </div>
            <TextField
              label="링크 URL"
              value={form.linkUrl ?? ''}
              onChange={(value) => setForm((p) => ({ ...p, linkUrl: value }))}
              placeholder="https://…"
              labelSpanClassName="text-xs"
              inputType="url"
            />
            <SelectField
              label="다시보지않기 정책"
              value={form.dismissPolicy ?? 'NONE'}
              onChange={(value) => setForm((p) => ({ ...p, dismissPolicy: value }))}
              options={[...DISMISS_POLICY_OPTIONS]}
            />
            <TextField
              label="지정 기간(일)"
              value={form.dismissDays ?? ''}
              onChange={(value) => setForm((p) => ({ ...p, dismissDays: value }))}
              placeholder="1~30 (정책이 지정 기간일 때)"
              labelSpanClassName="text-xs"
            />
            <TextField
              label="우선순위"
              value={form.priority ?? ''}
              onChange={(value) => setForm((p) => ({ ...p, priority: value }))}
              placeholder="숫자"
              labelSpanClassName="text-xs"
            />
            <SelectField
              label="사용 여부"
              value={form.active ?? 'true'}
              onChange={(value) => setForm((p) => ({ ...p, active: value }))}
              options={[
                { value: 'true', label: '사용' },
                { value: 'false', label: '미사용' },
              ]}
            />
          </div>
        </AdminScrollableModalCard>
      </ModalShell>

      <ContentPathPickerModal
        open={contentPickerOpen}
        onClose={() => setContentPickerOpen(false)}
        onPick={(path) => setForm((p) => ({ ...p, targetPath: path }))}
      />
      <AdminImageAssetPickerModal
        open={assetPickerOpen}
        onClose={() => setAssetPickerOpen(false)}
        urlMode="publish"
        onPick={(url) => setForm((p) => ({ ...p, imageUrl: url }))}
      />
    </>
  );
}
