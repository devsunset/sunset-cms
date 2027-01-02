'use client';

import { type Dispatch, type SetStateAction, useCallback, useEffect, useRef, useState } from 'react';

import { type ContentLocalDraftPayload, hasContentLocalDraftStorageKey, isContentLocalDraftExpired, isLocalDraftSyncedWithServer, readContentLocalDraft, saveContentLocalDraft } from '@/features/content/content/lib/content-local-draft';
import { buildMetadataFromForm } from '@/features/content/content/services/content-form';
import { parseCanvasBlocksExcludingStudio } from '@/features/content/studio/lib/map-studio-to-content-blocks';
import type { ContentFormValues, ContentResponse } from '@/features/content/types/types/content';
import { useUnsavedChangesGuard } from '@/shared/hooks/useUnsavedChangesGuard';
import { confirmAction } from '@/shared/lib/confirm-action';

import { cloneMetadataRecord } from './edit-content-studio-helpers';
import { useEditContentStudioState } from './useEditContentStudioState';

import type { ApiResponse } from '@sunset/api-common';
import { parseStudioBlocksFromMetadata, type StudioBlock, studioBlocksToContentBlocksForPreview, withStudioBlocksInMetadata } from '@sunset/cms-blocks';

export function useEditContentStudioActions(state: ReturnType<typeof useEditContentStudioState>) {
  const { setLocalContentOverride, studioBlocks, setStudioBlocks, setFormRemountKey, localDraftUiGeneration, setLocalDraftUiGeneration, toast, id, queryClient, draftValuesRef, draftDebounceRef, studioBlocksRef, idRef, contentRef, allowLocalDraftFlushRef, content, serverContent } = state;
  /** 자동저장(로컬 초안) 반영 전 편집이 있는지. 이탈 가드 판정에 쓴다. */
  const [hasPendingEdit, setHasPendingEdit] = useState(false);
  const flushDraftSave = useCallback(() => {
    setHasPendingEdit(false);
    const getVals = draftValuesRef.current;
    const c = contentRef.current;
    const blocks = studioBlocksRef.current;
    const cid = idRef.current;
    if (hasContentLocalDraftStorageKey(cid) && !allowLocalDraftFlushRef.current) {
      return;
    }
    if (getVals == null || c == null) {
      return;
    }
    let values: ContentFormValues;
    try {
      values = getVals();
    } catch {
      return;
    }
    const meta = c.metadata as Record<string, unknown> | null | undefined;
    const canvasBlocks = parseCanvasBlocksExcludingStudio(meta);
    const built = buildMetadataFromForm(values, canvasBlocks, meta);
    if (!built.ok) {
      return;
    }
    const nextMetadata = withStudioBlocksInMetadata(built.metadata, blocks);
    const payload = {
      contentId: cid,
      savedAt: new Date().toISOString(),
      serverUpdatedAt: c.updatedAt,
      metadata: nextMetadata,
      title: values.title,
      slug: values.slug?.trim() || null,
      siteNodeId: values.siteNodeId ?? null,
    };
    const stored = hasContentLocalDraftStorageKey(cid) ? readContentLocalDraft(cid) : null;
    /**
     * 키가 아직 없을 때만: 화면과 같으면 LS 키를 새로 만들지 않는다.
     */
    if (stored == null && isLocalDraftSyncedWithServer(payload, c)) {
      return;
    }
    const result = saveContentLocalDraft(payload);
    if (result.ok) {
      setLocalDraftUiGeneration((n) => n + 1);
    } else if (result.reason === 'quota') {
      toast({
        title: '로컬 편집본을 저장할 수 없습니다',
        description: '브라우저 저장 공간이 부족합니다.',
        variant: 'warning',
      });
    }
  }, [toast, allowLocalDraftFlushRef, contentRef, draftValuesRef, idRef, setLocalDraftUiGeneration, studioBlocksRef]);

  const flushDraftSaveRef = useRef(flushDraftSave);
  flushDraftSaveRef.current = flushDraftSave;

  const scheduleDraftSave = useCallback(() => {
    if (draftDebounceRef.current != null) {
      clearTimeout(draftDebounceRef.current);
    }
    draftDebounceRef.current = setTimeout(() => {
      draftDebounceRef.current = null;
      flushDraftSave();
    }, 1000);
  }, [flushDraftSave, draftDebounceRef]);

  /** 폼 필드 watch — allow 는 실제 제스처(이벤트 리스너)·저장·복구에서만 켠다. watch 는 LS flush 디바운스만 건다. */
  const scheduleDraftSaveFromUser = useCallback(() => {
    setHasPendingEdit(true);
    scheduleDraftSave();
  }, [scheduleDraftSave]);

  /** 캔버스는 서버 동기화가 `setStudioBlocks` 만 쓰므로, 여기로 오는 변경은 사용자 조작뿐 → 즉시 flush 허용 */
  const setStudioBlocksFromUser = useCallback<Dispatch<SetStateAction<StudioBlock[]>>>((action) => {
    allowLocalDraftFlushRef.current = true;
    setHasPendingEdit(true);
    setStudioBlocks(action);
  }, [allowLocalDraftFlushRef, setStudioBlocks]);

  useEffect(() => {
    return () => {
      if (draftDebounceRef.current != null) {
        clearTimeout(draftDebounceRef.current);
      }
    };
  }, [draftDebounceRef]);

  useEffect(() => {
    const onPageHide = () => {
      flushDraftSaveRef.current();
    };
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        flushDraftSaveRef.current();
      }
    };
    window.addEventListener('pagehide', onPageHide);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('pagehide', onPageHide);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  useEffect(() => {
    scheduleDraftSave();
  }, [studioBlocks, scheduleDraftSave]);

  /**
   * 로컬 초안을 편집기·React Query 캐시·LS 에 반영. **응급복구 버튼에서 확인 후에만** 호출.
   */
  const applyLocalDraftToEditor = useCallback(
    (
      draft: ContentLocalDraftPayload,
      baseContent: ContentResponse,
      options?: Readonly<{ silent?: boolean }>,
    ) => {
      const merged: ContentResponse = {
        ...baseContent,
        title: draft.title,
        slug: draft.slug,
        siteNodeId: draft.siteNodeId ?? null,
        metadata: cloneMetadataRecord(draft.metadata),
      };
      const parsed = parseStudioBlocksFromMetadata(merged.metadata as Record<string, unknown>);
      /**
       * 로컬 상태를 먼저 올린 뒤 `setQueryData` 한다. `flushSync`는 `useLayoutEffect` 등 라이프사이클 안에서
       * 호출할 수 없어(React가 이미 커밋 중) 사용하지 않는다 — 연속 setState는 React 18에서 배치된다.
       */
      allowLocalDraftFlushRef.current = true;
      setLocalContentOverride(merged);
      setStudioBlocks(parsed.blocks);
      setFormRemountKey((k) => k + 1);
      queryClient.setQueryData<ApiResponse<ContentResponse>>(['author-content', id], (prev) => {
        const base = prev?.success && prev.data != null ? prev.data : baseContent;
        return {
          success: true,
          code: prev?.code ?? 'OK',
          message: prev?.message ?? '',
          timestamp: prev?.timestamp ?? new Date().toISOString(),
          data: {
            ...base,
            title: merged.title,
            slug: merged.slug,
            siteNodeId: merged.siteNodeId ?? null,
            metadata: merged.metadata,
          },
        };
      });
      const reseed: ContentLocalDraftPayload = {
        contentId: id,
        savedAt: new Date().toISOString(),
        serverUpdatedAt: merged.updatedAt ?? baseContent.updatedAt ?? null,
        metadata: cloneMetadataRecord(merged.metadata as Record<string, unknown>),
        title: merged.title,
        slug: merged.slug,
        siteNodeId: merged.siteNodeId ?? null,
      };
      saveContentLocalDraft(reseed);
      setLocalDraftUiGeneration((n) => n + 1);
      if (options?.silent !== true) {
        toast({ title: '로컬 편집본을 불러왔습니다', variant: 'success' });
      }
    },
    [id, queryClient, toast, allowLocalDraftFlushRef, setFormRemountKey, setLocalContentOverride, setLocalDraftUiGeneration, setStudioBlocks],
  );

  const handleLocalDraftRestore = useCallback(async () => {
    const draft = readContentLocalDraft(id);
    if (draft == null) {
      return;
    }
    const titleLine = draft.title.trim().length > 0 ? draft.title.trim() : '제목 없음';
    const current = contentRef.current;
    const serverChanged =
      draft.serverUpdatedAt != null && current != null && draft.serverUpdatedAt !== current.updatedAt;
    const msg = serverChanged
      ? `저장된 글(제목): ${titleLine}\n\n로컬의 미저장 편집본을 불러옵니다. 서버에 이후 저장된 버전이 있을 수 있습니다.\n현재 화면의 작성 내용을 덮어쓰며 되돌릴 수 없습니다.\n\n진행하시겠습니까?`
      : `저장된 글(제목): ${titleLine}\n\n로컬의 미저장 편집본을 불러와 현재 화면의 작성 내용을 덮어씁니다.\n되돌릴 수 없습니다.\n\n진행하시겠습니까?`;
    if (!(await confirmAction(msg))) {
      return;
    }
    await queryClient.cancelQueries({ queryKey: ['author-content', id] });
    const baseContent = contentRef.current;
    if (baseContent == null) {
      return;
    }
    try {
      applyLocalDraftToEditor(draft, baseContent, { silent: false });
    } catch (e) {
      toast({
        title: '로컬 편집본을 불러오지 못했습니다',
        description: e instanceof Error ? e.message : '메타데이터 형식을 확인해 주세요.',
        variant: 'destructive',
      });
    }
  }, [applyLocalDraftToEditor, id, queryClient, toast, contentRef]);

  const getSubmitBlocks = useCallback(
    () => studioBlocksToContentBlocksForPreview(studioBlocks),
    [studioBlocks],
  );
  const getPreviewBlocks = useCallback(
    () => studioBlocksToContentBlocksForPreview(studioBlocks),
    [studioBlocks],
  );

  const localDraftForBadge = readContentLocalDraft(id);
  /**
   * 미저장 이탈 가드. 서버 저장본과 다른 로컬 초안(자동저장)이 있거나
   * 자동저장 반영 전 편집이 있으면 dirty로 본다. 저장 후에는 초안이
   * 서버본과 같아져 자동으로 풀린다.
   */
  const hasUnsavedChanges =
    hasPendingEdit ||
    (serverContent != null &&
      localDraftForBadge != null &&
      !isContentLocalDraftExpired(localDraftForBadge.savedAt) &&
      !isLocalDraftSyncedWithServer(localDraftForBadge, serverContent));
  useUnsavedChangesGuard(hasUnsavedChanges);

  const localDraftRestoreAvailable =
    localDraftUiGeneration >= 0 &&
    content != null &&
    hasContentLocalDraftStorageKey(id) &&
    localDraftForBadge != null &&
    !isContentLocalDraftExpired(localDraftForBadge.savedAt);
  return { flushDraftSave, flushDraftSaveRef, scheduleDraftSave, scheduleDraftSaveFromUser, setStudioBlocksFromUser, applyLocalDraftToEditor, handleLocalDraftRestore, getSubmitBlocks, getPreviewBlocks, localDraftForBadge, localDraftRestoreAvailable, hasUnsavedChanges };
}
