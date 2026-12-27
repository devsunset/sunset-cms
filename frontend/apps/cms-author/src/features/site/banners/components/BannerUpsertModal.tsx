'use client';

import { type Dispatch, type SetStateAction, useState } from 'react';

import { BANNER_TARGET_WINDOW_OPTIONS } from '@/features/site/banners/lib/banner-form-constants';
import { AdminImageAssetPickerModal } from '@/shared/components/admin-pickers/AdminImageAssetPickerModal';
import { ContentPathPickerModal } from '@/shared/components/admin-pickers/ContentPathPickerModal';
import { AdminScrollableModalCard } from '@/shared/components/AdminScrollableModalCard';
import { SelectField, TextField } from '@/shared/components/FilterControls';
import { ModalShell } from '@/shared/components/ModalShell';
import { IconGrid, IconRotateCcw, IconSave, IconSearch, IconTrash } from '@/shared/components/ui-icons';
import { ADMIN_FORM_CONTROL_HEIGHT_CLASS } from '@/shared/lib/admin-form-control-height';

import { LexicalBodyEditor } from '@sunset/cms-blocks';
import { Button } from '@sunset/ui';

export type BannerFormState = Readonly<Record<string, string>>;

type BannerUpsertModalProps = Readonly<{
  open: boolean;
  onClose: () => void;
  editingId: string | null;
  form: BannerFormState;
  setForm: Dispatch<SetStateAction<Record<string, string>>>;
  loading: boolean;
  onReset: () => void;
  onSubmit: () => void;
  onRemove: (() => void) | null;
}>;

export function BannerUpsertModal({
  open,
  onClose,
  editingId,
  form,
  setForm,
  loading,
  onReset,
  onSubmit,
  onRemove,
}: BannerUpsertModalProps) {
  const [contentPickerOpen, setContentPickerOpen] = useState(false);
  const [assetPickerOpen, setAssetPickerOpen] = useState(false);

  const title = editingId == null ? '배너 등록' : '배너 수정';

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
              placeholder="배너 제목"
              labelSpanClassName="text-xs"
              required
            />
            <div className="space-y-1">
              <TextField
                label="노출 슬롯 코드 (배치 코드)"
                value={form.placementCode ?? ''}
                onChange={(value) => setForm((p) => ({ ...p, placementCode: value }))}
                placeholder="예: HOME_HERO"
                labelSpanClassName="text-xs"
                required
              />
              <p className="text-[11px] leading-snug text-slate-500">
                퍼블리시·블록에서 이 코드로 배너를 조회합니다. 운영 정책과 맞는 영문·숫자·밑줄 조합을 씁니다.
              </p>
            </div>
            <div className="md:col-span-2 space-y-1">
              <span className="mb-1 block text-xs font-semibold text-slate-600">링크 URL</span>
              <p className="text-[11px] leading-snug text-slate-500">
                클릭 시 이동할 주소입니다. 콘텐츠 공개 경로를 그대로 쓰려면 아래에서 검색해 넣고, 필요하면 절대 URL로 바꿉니다.
              </p>
              <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
                <div className="min-w-0 flex-1">
                  <TextField
                    label="URL"
                    value={form.linkUrl ?? ''}
                    onChange={(value) => setForm((p) => ({ ...p, linkUrl: value }))}
                    placeholder="https://… 또는 /path"
                    labelSpanClassName="sr-only"
                    inputType="text"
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
                  콘텐츠에서 경로 넣기
                </Button>
              </div>
              {(form.linkUrl ?? '').trim().length > 0 ? (
                <p className="text-xs leading-snug text-slate-600" aria-live="polite">
                  적용된 링크·경로:{' '}
                  <span className="break-all font-mono font-semibold text-slate-900">{form.linkUrl.trim()}</span>
                </p>
              ) : null}
            </div>
            <div className="md:col-span-2">
              <span className="mb-1 block text-xs font-semibold text-slate-600">HTML 본문</span>
              <p className="text-[11px] text-slate-500">이미지 배너가 아닌 경우에만 사용합니다. 아트 디렉션이 있다면 이미지 + 링크를 권장합니다.</p>
              <div className="mt-1">
                <LexicalBodyEditor
                  value={form.bodyHtml ?? ''}
                  onChange={(nextHtml) => setForm((p) => ({ ...p, bodyHtml: nextHtml }))}
                />
              </div>
            </div>
            <div className="space-y-1 md:col-span-2">
              <span className="mb-1 block text-xs font-semibold text-slate-600">배너 이미지</span>
              <p className="text-[11px] text-slate-500">자산 관리에 등록된 이미지를 고르면 Author 프록시 경로가 채워집니다.</p>
              <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
                <div className="min-w-0 flex-1">
                  <TextField
                    label="이미지 URL"
                    value={form.imageUrl ?? ''}
                    onChange={(value) => setForm((p) => ({ ...p, imageUrl: value }))}
                    placeholder="/api/admin/assets/…/original"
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
              {(form.imageUrl ?? '').trim().length > 0 ? (
                <p className="text-xs leading-snug text-slate-600" aria-live="polite">
                  적용된 이미지 URL:{' '}
                  <span className="break-all font-mono font-semibold text-slate-900">{form.imageUrl.trim()}</span>
                </p>
              ) : null}
            </div>
            <SelectField
              label="링크 열기 방식"
              value={form.targetWindow ?? 'SELF'}
              onChange={(value) => setForm((p) => ({ ...p, targetWindow: value }))}
              options={[...BANNER_TARGET_WINDOW_OPTIONS]}
              required
            />
            <TextField
              label="정렬순서"
              value={form.sortOrder ?? ''}
              onChange={(value) => setForm((p) => ({ ...p, sortOrder: value }))}
              placeholder="낮을수록 먼저 (숫자)"
              labelSpanClassName="text-xs"
            />
            <div className="md:col-span-2">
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
          </div>
        </AdminScrollableModalCard>
      </ModalShell>

      <ContentPathPickerModal
        open={contentPickerOpen}
        onClose={() => setContentPickerOpen(false)}
        onPick={(path) => setForm((p) => ({ ...p, linkUrl: path }))}
      />
      <AdminImageAssetPickerModal
        open={assetPickerOpen}
        onClose={() => setAssetPickerOpen(false)}
        onPick={(url) => setForm((p) => ({ ...p, imageUrl: url }))}
      />
    </>
  );
}
