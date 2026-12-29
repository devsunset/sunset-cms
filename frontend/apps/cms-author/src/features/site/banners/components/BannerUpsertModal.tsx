'use client';

import { type Dispatch, type SetStateAction, useState } from 'react';

import {
  BANNER_LOCALE_OPTIONS,
  BANNER_TARGET_DEVICE_OPTIONS,
  BANNER_TARGET_VISITOR_OPTIONS,
  BANNER_TARGET_WINDOW_OPTIONS,
} from '@/features/site/banners/lib/banner-form-constants';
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
            <SelectField
              label="노출 언어"
              value={form.locale ?? ''}
              onChange={(value) => setForm((p) => ({ ...p, locale: value }))}
              options={[...BANNER_LOCALE_OPTIONS]}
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
            <div className="md:col-span-2 space-y-3 border-t border-slate-200 pt-4">
              <div>
                <h3 className="text-sm font-semibold text-slate-800">개인화 노출 조건</h3>
                <p className="mt-1 text-[11px] leading-snug text-slate-500">
                  조건을 비우면 모두에게 노출됩니다. 시간은 방문자 현지 시각 기준이며,
                  시작이 종료보다 크면 자정을 넘는 구간(예: 22~2시)으로 봅니다.
                </p>
              </div>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                <SelectField
                  label="방문자 유형"
                  value={form.targetVisitor ?? ''}
                  onChange={(value) => setForm((p) => ({ ...p, targetVisitor: value }))}
                  options={[...BANNER_TARGET_VISITOR_OPTIONS]}
                />
                <SelectField
                  label="기기"
                  value={form.targetDevice ?? ''}
                  onChange={(value) => setForm((p) => ({ ...p, targetDevice: value }))}
                  options={[...BANNER_TARGET_DEVICE_OPTIONS]}
                />
                <TextField
                  label="노출 시작 시각 (0~23, 비우면 제한 없음)"
                  value={form.targetHourFrom ?? ''}
                  onChange={(value) => setForm((p) => ({ ...p, targetHourFrom: value }))}
                  placeholder="예: 9"
                  labelSpanClassName="text-xs"
                />
                <TextField
                  label="노출 종료 시각 (0~23, 비우면 제한 없음)"
                  value={form.targetHourTo ?? ''}
                  onChange={(value) => setForm((p) => ({ ...p, targetHourTo: value }))}
                  placeholder="예: 18"
                  labelSpanClassName="text-xs"
                />
                <div className="md:col-span-2">
                  <TextField
                    label="노출 요일 (0=일 ~ 6=토, 쉼표 구분, 비우면 매일)"
                    value={form.targetWeekdays ?? ''}
                    onChange={(value) => setForm((p) => ({ ...p, targetWeekdays: value }))}
                    placeholder="예: 1,2,3,4,5 (평일)"
                    labelSpanClassName="text-xs"
                  />
                </div>
              </div>
            </div>
            <div className="md:col-span-2 space-y-3 border-t border-slate-200 pt-4">
              <div>
                <h3 className="text-sm font-semibold text-slate-800">A/B 테스트</h3>
                <p className="mt-1 text-[11px] leading-snug text-slate-500">
                  같은 노출 슬롯에 같은 그룹 코드를 가진 배너끼리 변형 후보가 되며,
                  방문자별로 가중치 비율에 따라 하나만 노출됩니다. 전 변형이
                  최소 노출 수(기본 변형별 1,000회)에 도달하면 CTR이 가장 높은
                  변형이 자동으로 승자 고정(가중치 100)됩니다. 노출·클릭·상태는
                  배너 목록 하단 성과 표에서 확인할 수 있습니다.
                </p>
              </div>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                <TextField
                  label="A/B 그룹 코드"
                  value={form.abGroup ?? ''}
                  onChange={(value) => setForm((p) => ({ ...p, abGroup: value }))}
                  placeholder="예: home-hero-2026"
                  labelSpanClassName="text-xs"
                />
                <TextField
                  label="변형 이름"
                  value={form.abVariant ?? ''}
                  onChange={(value) => setForm((p) => ({ ...p, abVariant: value }))}
                  placeholder="예: A"
                  labelSpanClassName="text-xs"
                />
                <TextField
                  label="노출 비율 가중치 (0~100)"
                  value={form.abWeight ?? ''}
                  onChange={(value) => setForm((p) => ({ ...p, abWeight: value }))}
                  placeholder="예: 50"
                  labelSpanClassName="text-xs"
                />
              </div>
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
        urlMode="publish"
        onPick={(url) => setForm((p) => ({ ...p, imageUrl: url }))}
      />
    </>
  );
}
