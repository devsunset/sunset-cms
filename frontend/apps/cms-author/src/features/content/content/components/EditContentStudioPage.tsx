'use client';

import {
  type Dispatch,
  type SetStateAction,
  use,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useTransition,
} from 'react';
import { useRouter } from 'next/navigation';

import { useSetAdminHeadingOverride } from '@/features/admin-layout/context/AdminHeadingOverrideContext';
import { useSystemAdminHeaderSetActions } from '@/features/admin-layout/context/SystemAdminHeaderActionsContext';
import { CONTENT_PREVIEW_DRAFT_KEY_PREFIX, ContentForm } from '@/features/content/content/components/ContentForm';
import { useContent } from '@/features/content/content/hooks/useContents';
import {
  clearContentLocalDraft,
  type ContentLocalDraftPayload,
  hasContentLocalDraftStorageKey,
  isContentLocalDraftExpired,
  isLocalDraftSyncedWithServer,
  readContentLocalDraft,
  saveContentLocalDraft,
} from '@/features/content/content/lib/content-local-draft';
import { openContentDiffInWindow } from '@/features/content/content/lib/content-review-windows';
import { workflowStatusBadgeClassName, workflowStatusLabel } from '@/features/content/content/lib/content-status';
import { deleteContent, updateContent } from '@/features/content/content/services/content';
import { buildMetadataFromForm, flattenMetadataForForm } from '@/features/content/content/services/content-form';
import { DeployWizardModal } from '@/features/content/deploy/components/DeployWizardModal';
import { useDeployRequestsByContentIds } from '@/features/content/deploy/hooks/useDeployRequestsByContentIds';
import { computeDeployApprovalPolicy } from '@/features/content/deploy/lib/deploy-approval-policy';
import { ensureApprovalLineForDeploy } from '@/features/content/deploy/lib/ensure-approval-line-for-deploy';
import { ContentStudioWorkspace } from '@/features/content/studio/components/ContentStudioWorkspace';
import { parseCanvasBlocksExcludingStudio } from '@/features/content/studio/lib/map-studio-to-content-blocks';
import type { ContentFormValues, ContentResponse } from '@/features/content/types/Content';
import { canPermission, useRbacSession } from '@/features/system/rbac/hooks/useRbacSession';
import { useToast } from '@/shared/components/toast/ToastProvider';
import { IconEye, IconSave, IconTrash, IconX } from '@/shared/components/ui-icons';
import { useToastQueryError } from '@/shared/hooks/useToastQueryError';
import { confirmAction } from '@/shared/lib/confirm-action';
import { runWithGlobalLoading } from '@/shared/lib/global-loading-store';
import { useTransitionGlobalLoading } from '@/shared/lib/use-transition-global-loading';

import type { ApiResponse } from '@sunset/api-common';
import {
  type AnyContentBlock as ContentBlock,
  parseStudioBlocksFromMetadata,
  type StudioBlock,
  studioBlocksToContentBlocksForPreview,
  withStudioBlocksInMetadata,
} from '@sunset/cms-blocks';
import { Button } from '@sunset/ui';
import { useQueryClient } from '@tanstack/react-query';

type EditContentStudioPageProps = Readonly<{
  params: Promise<{ id: string }>;
}>;

function cloneMetadataRecord(meta: Record<string, unknown>): Record<string, unknown> {
  return structuredClone(meta);
}

function isMetadataRecord(value: unknown): value is Record<string, unknown> {
  return value != null && typeof value === 'object' && !Array.isArray(value);
}

/** LS 키가 없을 때·저장 직후 재시드용 — 서버에서 받은 콘텐츠 스냅샷을 편집본 페이로드 형태로 맞춘다. */
function buildLocalDraftPayloadFromServerContent(body: ContentResponse, contentId: number): ContentLocalDraftPayload {
  const meta = body.metadata;
  const metadataRecord = isMetadataRecord(meta) ? cloneMetadataRecord(meta) : {};
  return {
    contentId,
    savedAt: new Date().toISOString(),
    serverUpdatedAt: body.updatedAt ?? null,
    metadata: metadataRecord,
    title: body.title,
    slug: body.slug ?? null,
    siteNodeId: body.siteNodeId ?? null,
  };
}

function HeaderSettingsIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-5 w-5"
      aria-hidden="true"
    >
      <path d="M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z" />
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.6 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.6a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9c.36 0 .71.05 1.04.15H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
    </svg>
  );
}

function useContentStudioHeaderActions(params: Readonly<{
  content: ContentResponse | null;
  contentQueryError: unknown;
  isLoading: boolean;
  id: number;
  canContentUpdate: boolean;
  isPending: boolean;
  openDeployWizardAfterApprovalCheck: () => void;
  openCancelWizardAfterApprovalCheck: () => void;
  openProperties: () => void;
  openPreview: () => void;
  setHeaderActions: (actions: React.ReactNode) => void;
  deployApprovalPills?: ReadonlyArray<Readonly<{ label: string; className: string }>> | null;
}>) {
  const {
    content,
    contentQueryError,
    isLoading,
    id,
    canContentUpdate,
    isPending,
    openDeployWizardAfterApprovalCheck,
    openCancelWizardAfterApprovalCheck,
    openProperties,
    openPreview,
    setHeaderActions,
    deployApprovalPills,
  } = params;
  useEffect(() => {
    if (isLoading || contentQueryError != null || content == null) {
      setHeaderActions(null);
      return;
    }
    const serviceStatusCode = content.serviceStatus ?? '';
    const isPublished = serviceStatusCode === 'PUBLISHED';
    const workflowStatusCode = (content.workflowStatus ?? '').trim();

    setHeaderActions(
      <div className="flex max-w-[calc(100vw-2rem)] flex-wrap items-center justify-start gap-2 [word-break:keep-all] sm:max-w-[22rem] sm:justify-end md:max-w-[24rem] lg:max-w-[30rem] xl:max-w-[56rem]">
        {(deployApprovalPills ?? []).map((p) => (
          <output
            key={`${p.label}:${p.className}`}
            className={`m-0 inline-flex h-8 shrink-0 items-center whitespace-nowrap justify-center rounded-full px-3 text-[11px] font-semibold ring-1 ring-inset shadow-sm ${p.className}`}
            aria-label={`발행요청 정보: ${p.label}`}
            title={`발행요청 정보: ${p.label}`}
          >
            {p.label}
          </output>
        ))}
        <output
          id="content-workflow-status-display"
          className={`m-0 inline-flex h-8 max-w-full shrink-0 items-center whitespace-nowrap justify-center rounded-full px-3 text-[11px] font-semibold ring-1 ring-inset shadow-sm ${workflowStatusBadgeClassName(
            workflowStatusCode,
          )}`}
          aria-label={`콘텐츠 워크플로 상태: ${workflowStatusLabel(workflowStatusCode)}`}
        >
          {workflowStatusLabel(workflowStatusCode)}
        </output>
        {canContentUpdate ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-9 shrink-0 whitespace-nowrap"
            disabled={isPending}
            onClick={openDeployWizardAfterApprovalCheck}
          >
            <IconSave className="mr-1" />
            발행신청
          </Button>
        ) : null}
        {canContentUpdate ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-9 shrink-0 whitespace-nowrap"
            disabled={isPending || !isPublished}
            title={isPublished ? undefined : '발행(PUBLISHED) 상태에서만 발행 취소를 신청할 수 있습니다.'}
            onClick={openCancelWizardAfterApprovalCheck}
          >
            <IconX className="mr-1" />
            발행취소
          </Button>
        ) : null}
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-9 shrink-0 whitespace-nowrap"
          disabled={isPending}
          onClick={() => {
            openContentDiffInWindow(id);
          }}
          aria-label="Diff 보기"
        >
          <IconEye className="mr-1" />
          Diff 보기
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-9 shrink-0 whitespace-nowrap"
          disabled={isPending}
          onClick={openProperties}
          aria-label="페이지 속성 및 메타정보"
        >
          <HeaderSettingsIcon />
          <span className="ml-2">속성</span>
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-9 shrink-0 whitespace-nowrap"
          disabled={isPending}
          data-testid="content-form-preview"
          onClick={openPreview}
        >
          <IconEye className="mr-1" />
          미리보기
        </Button>
      </div>,
    );
    return () => {
      setHeaderActions(null);
    };
  }, [
    canContentUpdate,
    content,
    contentQueryError,
    deployApprovalPills,
    id,
    isLoading,
    isPending,
    openCancelWizardAfterApprovalCheck,
    openDeployWizardAfterApprovalCheck,
    openPreview,
    openProperties,
    setHeaderActions,
  ]);
}

export default function EditContentStudioPage({ params }: EditContentStudioPageProps) { // NOSONAR
  const { id: idStr } = use(params);
  const id = Number(idStr);
  const router = useRouter();
  const queryClient = useQueryClient();
  /** 화면 데이터는 항상 서버 조회·refetch 기준. LS는 편집(및 저장 후 재기록)으로만 쓴다. */
  const [localContentOverride, setLocalContentOverride] = useState<ContentResponse | null>(null);
  const { data, isLoading, error: contentQueryError } = useContent(id, {
    refetchOnWindowFocus: false,
    /** 로컬 복구 오버라이드 중에는 mount refetch 경합 방지 */
    refetchOnMount: localContentOverride == null,
  });
  const [isPending, startTransition] = useTransition();
  useTransitionGlobalLoading(isPending);
  const { push: toast } = useToast();
  const { session: rbacSession } = useRbacSession();
  const canContentUpdate = canPermission(rbacSession, 'CONTENT', 'UPDATE');
  const canContentDelete = canPermission(rbacSession, 'CONTENT', 'DELETE');
  const notFoundToast = useRef(false);
  const layoutToolbarRef = useRef<{ openProperties: () => void; openPreview: () => void } | null>(null);
  const setHeaderActions = useSystemAdminHeaderSetActions();
  const setHeadingOverride = useSetAdminHeadingOverride();
  const [studioBlocks, setStudioBlocks] = useState<StudioBlock[]>([]);
  /** 스튜디오「템플릿 불러오기」만으로 유형을 쓸 때 저장 API에 넘길 ID (상단 드롭다운 없음) */
  const [contentTypeIdFromTemplate, setContentTypeIdFromTemplate] = useState<number | null>(null);
  const [formRemountKey, setFormRemountKey] = useState(0);
  const [localDraftUiGeneration, setLocalDraftUiGeneration] = useState(0);
  const [deployModalOpen, setDeployModalOpen] = useState(false);
  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const openDeployWizardAfterApprovalCheck = useCallback(() => {
    void (async () => {
      try {
        const ok = await ensureApprovalLineForDeploy(router);
        if (ok) {
          setDeployModalOpen(true);
        }
      } catch (e) {
        toast({
          title: '결재 라인 확인 실패',
          description: e instanceof Error ? e.message : '요청 실패',
          variant: 'warning',
        });
      }
    })();
  }, [router, toast]);
  const openCancelWizardAfterApprovalCheck = useCallback(() => {
    void (async () => {
      try {
        const ok = await ensureApprovalLineForDeploy(router);
        if (ok) {
          setCancelModalOpen(true);
        }
      } catch (e) {
        toast({
          title: '결재 라인 확인 실패',
          description: e instanceof Error ? e.message : '요청 실패',
          variant: 'warning',
        });
      }
    })();
  }, [router, toast]);
  const draftValuesRef = useRef<(() => ContentFormValues) | null>(null);
  const draftDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const studioBlocksRef = useRef(studioBlocks);
  studioBlocksRef.current = studioBlocks;
  const idRef = useRef(id);
  idRef.current = id;
  const contentRef = useRef<ContentResponse | null>(null);

  /**
   * LS 키가 있는 채로 재진입하면 서버로 맞춘 첫 flush 가 LS 를 덮어쓴다.
   * 키가 있으면 초기에는 flush 저장을 막고, 신뢰 입력(pointer/key/paste) 또는
   * 캔버스 `setStudioBlocksFromUser`·저장·복구 시에만 허용한다. 시간 지연 없음.
   */
  const allowLocalDraftFlushRef = useRef(true);
  const localDraftFlushGateDoneRef = useRef<{ id: number; done: boolean }>({ id: 0, done: false });

  useToastQueryError(contentQueryError, {
    title: '콘텐츠를 불러오지 못했습니다',
    enabled: id > 0,
  });

  const serverContent = data?.success ? data.data : null;
  const content = localContentOverride ?? serverContent;
  contentRef.current = content;

  const { data: deployReqRows } = useDeployRequestsByContentIds([id], id > 0 && !isLoading);
  const latestDeployReq = deployReqRows?.find((r) => r.contentId === id) ?? null;
  const deployApprovalPolicy = computeDeployApprovalPolicy(latestDeployReq);
  const isSaveBlockedByDeployApproval = deployApprovalPolicy.saveBlocked;
  const saveBlockedReason = deployApprovalPolicy.reason;
  const isDeleteBlockedByDeployApproval = isSaveBlockedByDeployApproval;

  const openProperties = useCallback(() => {
    layoutToolbarRef.current?.openProperties();
  }, []);
  const openPreview = useCallback(() => {
    layoutToolbarRef.current?.openPreview();
  }, []);

  useContentStudioHeaderActions({
    content,
    contentQueryError,
    isLoading,
    id,
    canContentUpdate,
    isPending,
    openDeployWizardAfterApprovalCheck,
    openCancelWizardAfterApprovalCheck,
    openProperties,
    openPreview,
    setHeaderActions,
    deployApprovalPills:
      latestDeployReq?.status && (deployApprovalPolicy.requestTypeLabel || deployApprovalPolicy.statusLabel)
        ? ([
            deployApprovalPolicy.requestTypeLabel
              ? {
                  label: deployApprovalPolicy.requestTypeLabel,
                  className: deployApprovalPolicy.requestTypePillClassName,
                }
              : null,
            deployApprovalPolicy.statusLabel
              ? { label: deployApprovalPolicy.statusLabel, className: deployApprovalPolicy.statusPillClassName }
              : null,
          ].filter(Boolean) as Array<{ label: string; className: string }>)
        : null,
  });

  /**
   * 진입 시 화면은 항상 서버(`useContent`) 기준으로 갱신.
   * `cms-author:content-local-draft:{id}` 는 **편집이 일어난 뒤**(flush) 또는 **저장 성공 후 재기록**·응급복구 시에만 쓴다 — 진입 시 서버로 LS 시드하지 않음.
   */
  useEffect(() => {
    setLocalContentOverride(null);
    setContentTypeIdFromTemplate(null);
  }, [id]);

  useLayoutEffect(() => {
    localDraftFlushGateDoneRef.current = { id, done: false };
    allowLocalDraftFlushRef.current = true;
  }, [id]);

  useLayoutEffect(() => {
    if (id <= 0 || isLoading || serverContent == null) {
      return;
    }
    const gate = localDraftFlushGateDoneRef.current;
    if (gate.id !== id) {
      localDraftFlushGateDoneRef.current = { id, done: false };
    }
    if (localDraftFlushGateDoneRef.current.done) {
      return;
    }
    localDraftFlushGateDoneRef.current.done = true;
    if (hasContentLocalDraftStorageKey(id)) {
      allowLocalDraftFlushRef.current = false;
    } else {
      allowLocalDraftFlushRef.current = true;
    }
  }, [id, isLoading, serverContent]);

  /**
   * LS 키가 있을 때 flush 차단을 풀기: watch()·프로그램 갱신은 무시하고, 사용자가 신뢰할 수 있는 입력만 허용.
   * `beforeinput` 은 초기/제어 컴포넌트 갱신에서 스스로 도는 경우가 있어 쓰지 않는다.
   */
  useEffect(() => {
    if (id <= 0 || isLoading || serverContent == null) {
      return;
    }
    if (!hasContentLocalDraftStorageKey(id)) {
      return;
    }
    if (allowLocalDraftFlushRef.current) {
      return;
    }
    const enable = (e: Event) => {
      if (e.isTrusted !== true) {
        return;
      }
      allowLocalDraftFlushRef.current = true;
      globalThis.removeEventListener('pointerdown', enable, true);
      globalThis.removeEventListener('keydown', enable, true);
      globalThis.removeEventListener('paste', enable, true);
    };
    globalThis.addEventListener('pointerdown', enable, { capture: true, passive: true });
    globalThis.addEventListener('keydown', enable, { capture: true, passive: true });
    globalThis.addEventListener('paste', enable, { capture: true, passive: true });
    return () => {
      globalThis.removeEventListener('pointerdown', enable, true);
      globalThis.removeEventListener('keydown', enable, true);
      globalThis.removeEventListener('paste', enable, true);
    };
  }, [id, isLoading, serverContent]);

  useLayoutEffect(() => {
    if (id <= 0) {
      return;
    }
    if (isLoading) {
      setHeadingOverride({ label: '콘텐츠 제작', description: '불러오는 중…' });
      return () => {
        setHeadingOverride(null);
      };
    }
    if (content == null) {
      setHeadingOverride(null);
      return () => {
        setHeadingOverride(null);
      };
    }
    setHeadingOverride({
      label: '콘텐츠 제작',
      description: content.title?.trim() ? content.title : '제목 없음',
    });
    return () => {
      setHeadingOverride(null);
    };
  }, [id, isLoading, content, setHeadingOverride]);

  useEffect(() => {
    if (content == null) {
      return;
    }
    /**
     * 로컬 초안 복구 시 `handleLocalDraftRestore`가 캔버스·쿼리 캐시를 맞춘 직후,
     * 이 effect가 서버 스냅샷 기준으로 다시 `setStudioBlocks` 하면 복구분이 지워질 수 있음.
     * 오버라이드가 있는 동안은 서버 metadata로 캔버스를 덮어쓰지 않는다.
     */
    if (localContentOverride != null) {
      return;
    }
    const parsed = parseStudioBlocksFromMetadata(content.metadata as Record<string, unknown>);
    setStudioBlocks(parsed.blocks);
  }, [content, localContentOverride]);

  useEffect(() => {
    if (isLoading || contentQueryError != null || content != null) {
      return;
    }
    if (data == null || data.success) {
      return;
    }
    if (notFoundToast.current) {
      return;
    }
    notFoundToast.current = true;
    toast({
      title: '콘텐츠를 찾을 수 없습니다',
      description: data.message ?? undefined,
      variant: 'destructive',
    });
  }, [isLoading, contentQueryError, content, data, toast]);

  const flushDraftSave = useCallback(() => {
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
  }, [toast]);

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
  }, [flushDraftSave]);

  /** 폼 필드 watch — allow 는 실제 제스처(이벤트 리스너)·저장·복구에서만 켠다. watch 는 LS flush 디바운스만 건다. */
  const scheduleDraftSaveFromUser = useCallback(() => {
    scheduleDraftSave();
  }, [scheduleDraftSave]);

  /** 캔버스는 서버 동기화가 `setStudioBlocks` 만 쓰므로, 여기로 오는 변경은 사용자 조작뿐 → 즉시 flush 허용 */
  const setStudioBlocksFromUser = useCallback<Dispatch<SetStateAction<StudioBlock[]>>>((action) => {
    allowLocalDraftFlushRef.current = true;
    setStudioBlocks(action);
  }, []);

  useEffect(() => {
    return () => {
      if (draftDebounceRef.current != null) {
        clearTimeout(draftDebounceRef.current);
      }
    };
  }, []);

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
    [id, queryClient, toast],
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
  }, [applyLocalDraftToEditor, id, queryClient, toast]);

  const getSubmitBlocks = useCallback(
    () => studioBlocksToContentBlocksForPreview(studioBlocks),
    [studioBlocks],
  );
  const getPreviewBlocks = useCallback(
    () => studioBlocksToContentBlocksForPreview(studioBlocks),
    [studioBlocks],
  );

  const localDraftForBadge = readContentLocalDraft(id);
  const localDraftRestoreAvailable =
    localDraftUiGeneration >= 0 &&
    content != null &&
    hasContentLocalDraftStorageKey(id) &&
    localDraftForBadge != null &&
    !isContentLocalDraftExpired(localDraftForBadge.savedAt);

  if (isLoading) {
    return <p className="p-8 text-muted-foreground">불러오는 중...</p>;
  }

  if (contentQueryError != null) {
    return <p className="p-8 text-muted-foreground">콘텐츠를 불러오지 못했습니다.</p>;
  }

  if (!content) {
    return <p className="p-8 text-muted-foreground">콘텐츠를 찾을 수 없습니다.</p>;
  }

  const serviceStatusCode = content.serviceStatus ?? '';
  const isDeleteBlockedByPublished = serviceStatusCode === 'PUBLISHED';
  const deleteDisabledReason = isDeleteBlockedByPublished
    ? '발행 상태가 발행이면 삭제할 수 없습니다. 발행 취소 후 삭제해 주세요.'
    : undefined;

  const onSubmit = async (values: ContentFormValues, _blocks: ContentBlock[]) => {
    if (isSaveBlockedByDeployApproval) {
      toast({
        title: '저장할 수 없습니다',
        description: saveBlockedReason,
        variant: 'warning',
      });
      return;
    }
    if (!(await confirmAction(`콘텐츠를 저장하시겠습니까?\n제목: ${values.title}`))) {
      return;
    }
    startTransition(async () => {
      const meta = content.metadata as Record<string, unknown> | null | undefined;
      const canvasBlocks = parseCanvasBlocksExcludingStudio(meta);
      const built = buildMetadataFromForm(values, canvasBlocks, meta);
      if (!built.ok) {
        toast({ title: built.message, variant: 'warning' });
        return;
      }
      const nextMetadata = withStudioBlocksInMetadata(built.metadata, studioBlocks);
      const prevMeta = content.metadata as Record<string, unknown> | null | undefined;
      const typeFromMeta =
        prevMeta != null && typeof prevMeta.contentTypeId === 'number' ? prevMeta.contentTypeId : null;
      const resolvedContentTypeId =
        content.contentTypeId ?? typeFromMeta ?? contentTypeIdFromTemplate ?? null;
      const result = await runWithGlobalLoading(() =>
        updateContent(id, {
          title: values.title,
          slug: values.slug?.trim() || null,
          metadata: nextMetadata,
          siteNodeId: values.siteNodeId ?? null,
          contentTypeId: resolvedContentTypeId,
          /** 명시적 저장 버튼 경로에서만 워크플로를 수정중으로 맞춤(자동 저장·로컬 드래프트와 구분). */
          status: 'EDITING_IN_PROGRESS',
        }),
      );
      if (!result.success) {
        const code = result.code ?? '';
        let variant: 'warning' | 'destructive' = 'destructive';
        if (code === 'NETWORK_ERROR' || code === 'CLIENT_ERROR') {
          variant = 'warning';
        }
        toast({
          title: '콘텐츠 수정 실패',
          description: result.message ?? '요청 처리 중 오류가 발생했습니다.',
          variant,
        });
        return;
      }

      toast({
        title: '콘텐츠가 저장되었습니다 (작업본)',
        variant: 'success',
      });

      setContentTypeIdFromTemplate(null);

      const serverBody = result.data != null && typeof result.data === 'object' ? (result.data as ContentResponse) : null;
      queryClient.setQueryData<ApiResponse<ContentResponse>>(['author-content', id], (prev) => {
        const base = prev?.success && prev.data != null ? prev.data : content;
        if (base == null) {
          return prev;
        }
        return {
          success: true,
          code: prev?.code ?? result.code ?? 'OK',
          message: prev?.message ?? result.message ?? '',
          timestamp: result.timestamp ?? prev?.timestamp ?? new Date().toISOString(),
          data: {
            ...base,
            ...serverBody,
            title: values.title,
            slug: values.slug?.trim() || null,
            siteNodeId: values.siteNodeId ?? null,
            contentTypeId: serverBody?.contentTypeId ?? resolvedContentTypeId ?? base.contentTypeId,
            metadata: nextMetadata,
            updatedAt: serverBody?.updatedAt ?? base.updatedAt,
          },
        };
      });

      await queryClient.invalidateQueries({ queryKey: ['author-contents'] });
      clearContentLocalDraft(id);
      allowLocalDraftFlushRef.current = true;
      const mergedForLocal: ContentResponse = {
        ...content,
        ...serverBody,
        title: values.title,
        slug: values.slug?.trim() || null,
        siteNodeId: values.siteNodeId ?? null,
        contentTypeId: serverBody?.contentTypeId ?? resolvedContentTypeId ?? content.contentTypeId,
        metadata: nextMetadata,
        updatedAt: serverBody?.updatedAt ?? content.updatedAt,
      };
      saveContentLocalDraft(buildLocalDraftPayloadFromServerContent(mergedForLocal, id));
      setLocalContentOverride(null);
      setLocalDraftUiGeneration((n) => n + 1);
    });
  };

  const onDelete = async () => {
    if (isDeleteBlockedByDeployApproval) {
      toast({
        title: '삭제할 수 없습니다',
        description: '발행 승인 요청이 진행 중(접수/결재중/처리중)인 콘텐츠는 삭제할 수 없습니다.',
        variant: 'warning',
      });
      return;
    }
    if (isDeleteBlockedByPublished) {
      toast({
        title: '발행 상태 콘텐츠는 삭제할 수 없습니다',
        description: '발행 취소 요청으로 상태 변경 후 삭제해 주세요.',
        variant: 'warning',
      });
      return;
    }
    const deleteTitle =
      content.title != null && content.title.trim().length > 0 ? content.title.trim() : '제목 없음';
    const confirmed = await confirmAction(`콘텐츠를 삭제하시겠습니까?\n제목: ${deleteTitle}`);
    if (!confirmed) {
      return;
    }
    startTransition(async () => {
      const result = await runWithGlobalLoading(() => deleteContent(id));
      if (!result.success) {
        toast({
          title: '콘텐츠 삭제 실패',
          description: result.message ?? '요청 처리 중 오류가 발생했습니다.',
          variant: 'destructive',
        });
        return;
      }
      toast({
        title: '콘텐츠가 삭제되었습니다',
        variant: 'success',
      });
      clearContentLocalDraft(id);
      await queryClient.cancelQueries({ queryKey: ['author-content', id] });
      queryClient.removeQueries({ queryKey: ['author-content', id] });
      await queryClient.invalidateQueries({ queryKey: ['author-contents'] });
      router.push('/admin/content/contents');
      router.refresh();
    });
  };

  const meta = content.metadata;
  const flat = flattenMetadataForForm(meta);
  const slugSegmentDefault = (content.slug ?? '').trim();
  const siteNodeIdForForm =
    content.siteNodeId != null &&
    Number.isFinite(content.siteNodeId) &&
    content.siteNodeId > 0
      ? content.siteNodeId
      : undefined;

  return (
    <div className="flex min-h-0 w-full min-w-0 flex-1 flex-col">
      <ContentForm
        key={`${content.id}-${formRemountKey}`}
        contentId={content.id}
        previewDraftStorageKey={`${CONTENT_PREVIEW_DRAFT_KEY_PREFIX}${content.id}`}
        draftValuesRef={draftValuesRef}
        onDraftFieldsChange={scheduleDraftSaveFromUser}
        defaultValues={{
          title: content.title,
          slug: slugSegmentDefault,
          siteNodeId: siteNodeIdForForm,
          ...flat,
        }}
        lockSiteNodeSelection
        onSubmit={onSubmit}
        onDelete={onDelete}
        deleteDisabled={isDeleteBlockedByPublished}
        deleteDisabledReason={deleteDisabledReason}
        submitLabel="저장"
        loading={isPending}
        layoutHeaderToolbarRef={layoutToolbarRef}
        hideReplacementFooter
        editorReplacement={
          <ContentStudioWorkspace
            contentStudioHistoryKey={`${content.id}-${formRemountKey}`}
            blocks={studioBlocks}
            setBlocks={setStudioBlocksFromUser}
            localDraftRestoreAvailable={localDraftRestoreAvailable}
            onLocalDraftRestoreClick={() => {
              void handleLocalDraftRestore();
            }}
            onTemplateContentTypeApplied={setContentTypeIdFromTemplate}
            canvasFooterActions={
              <>
                {isSaveBlockedByDeployApproval ? (
                  <p className="mr-auto text-xs font-semibold text-amber-700">
                    발행 신청 상태인 경우 저장/삭제가 불가합니다.
                  </p>
                ) : null}
                {canContentDelete ? (
                  <Button
                    type="button"
                    variant="destructive"
                    className="h-9 shrink-0 whitespace-nowrap"
                    disabled={isPending || isDeleteBlockedByPublished || isDeleteBlockedByDeployApproval}
                    title={(() => {
                      if (isDeleteBlockedByDeployApproval) {
                        return '발행 승인 요청이 진행 중인 콘텐츠는 삭제할 수 없습니다.';
                      }
                      if (isDeleteBlockedByPublished) {
                        return deleteDisabledReason ?? undefined;
                      }
                      return '콘텐츠 삭제';
                    })()}
                    onClick={() => {
                      void onDelete();
                    }}
                  >
                    <IconTrash className="mr-1" />
                    삭제
                  </Button>
                ) : null}
                {canContentUpdate ? (
                  <Button
                    type="submit"
                    className="h-9 shrink-0 whitespace-nowrap"
                    disabled={isPending || isSaveBlockedByDeployApproval}
                    data-testid="content-form-submit"
                    title={isSaveBlockedByDeployApproval ? (saveBlockedReason ?? '저장할 수 없습니다') : '저장하기'}
                  >
                    {isPending ? (
                      '처리 중...'
                    ) : (
                      <>
                        <IconSave className="mr-1" />
                        저장
                      </>
                    )}
                  </Button>
                ) : null}
              </>
            }
          />
        }
        getSubmitBlocks={getSubmitBlocks}
        getPreviewBlocks={getPreviewBlocks}
      />

      <DeployWizardModal
        open={deployModalOpen}
        onClose={() => setDeployModalOpen(false)}
        mode="DEPLOY"
        contentIds={[id]}
        onSubmitted={() => {
          // 헤더 pill(즉시 발행/접수 등)은 이 쿼리 결과에 의존한다.
          queryClient.invalidateQueries({ queryKey: ['deploy-request-by-content'] }).catch(() => undefined);
        }}
      />
      <DeployWizardModal
        open={cancelModalOpen}
        onClose={() => setCancelModalOpen(false)}
        mode="CANCEL"
        contentIds={[id]}
        onSubmitted={() => {
          queryClient.invalidateQueries({ queryKey: ['deploy-request-by-content'] }).catch(() => undefined);
        }}
      />

      {/* Diff는 새 창으로 연다 */}
    </div>
  );
}
