'use client';

import { useEffect, useMemo, useState } from 'react';

import { StudioImageAssetPickerProvider } from '@/features/content/studio/components/inspector/StudioImageAssetPickerProvider';
import { ModalShell } from '@/shared/components/ModalShell';
import { IconCheck, IconX } from '@/shared/components/ui-icons';
import { confirmAction } from '@/shared/lib/confirm-action';

import {
  type AnyStudioBlock as StudioBlock,
  CmsBlockEditor,
  getBlockDefinition,
  replaceBlockData,
} from '@sunset/cms-blocks';
import { Button } from '@sunset/ui';

type BlockEditorModalProps = Readonly<{
  block: StudioBlock | null;
  open: boolean;
  onClose: () => void;
  onSave: (nextBlock: StudioBlock) => void;
}>;

export function BlockEditorModal({ block, open, onClose, onSave }: BlockEditorModalProps) {
  const definition = useMemo(() => {
    if (block == null) {
      return null;
    }
    return getBlockDefinition(block.type);
  }, [block]);

  const [draftData, setDraftData] = useState<unknown>(block?.data ?? null);

  useEffect(() => {
    setDraftData(block?.data ?? null);
  }, [block]);

  if (!open || block == null || draftData == null) {
    return null;
  }
  if (definition == null) {
    return null;
  }
  const initialDataJson = JSON.stringify(block.data);
  const draftDataJson = JSON.stringify(draftData);
  const dirty = initialDataJson !== draftDataJson;

  const requestClose = () => {
    if (!dirty) {
      onClose();
      return;
    }
    void (async () => {
      const confirmed = await confirmAction('저장하지 않은 변경사항이 있습니다.');
      if (confirmed) {
        onClose();
      }
    })();
  };

  const label = definition.label;
  const description = definition.description;
  if (label == null || description == null) {
    return null;
  }
  const modalSize = definition.editorModalSize ?? 'md';

  return (
    <ModalShell
      open={open}
      onClose={requestClose}
      ariaLabelledBy="studio-block-editor-title"
      innerClassName={modalSize === 'lg' ? 'w-full max-w-6xl' : 'w-full max-w-xl'}
    >
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
        <StudioImageAssetPickerProvider>
        <header className="mb-4 flex items-start justify-between gap-2">
          <div>
            <h2 id="studio-block-editor-title" className="text-base font-semibold text-slate-900">
              {label} 설정
            </h2>
            <p className="mt-1 text-xs text-slate-500">{description}</p>
          </div>
          <button
            type="button"
            className="rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-700"
            onClick={requestClose}
            title="닫기"
            aria-label="닫기"
          >
            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
              <path d="M6 6l12 12" strokeLinecap="round" />
              <path d="M18 6L6 18" strokeLinecap="round" />
            </svg>
          </button>
        </header>

        <CmsBlockEditor
          key={block.id}
          block={block}
          draftData={draftData}
          onChange={(next) => {
            setDraftData(next);
          }}
          loadingFallback={<div className="py-10 text-center text-sm text-slate-500">에디터를 불러오는 중…</div>}
          missingFallback={
            <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              에디터를 불러오지 못했습니다. 개발자 콘솔 로그를 확인해 주세요.
            </div>
          }
        />

        <footer className="mt-6 flex justify-end gap-2">
          <Button type="button" variant="outline" size="sm" title="취소" onClick={requestClose}>
            <IconX />
            취소
          </Button>
          <Button
            type="button"
            size="sm"
            title="확인"
            onClick={() => {
              onSave(replaceBlockData(block, draftData));
              onClose();
            }}
          >
            <IconCheck />
            확인
          </Button>
        </footer>
        </StudioImageAssetPickerProvider>
      </div>
    </ModalShell>
  );
}

