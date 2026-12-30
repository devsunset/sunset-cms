'use client';

import {
  use,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useTransition,
} from 'react';
import { useRouter } from 'next/navigation';

import { useSetAdminHeadingOverride } from '@/features/admin-layout/lib/context/AdminHeadingOverrideContext';
import { useSystemAdminHeaderSetActions } from '@/features/admin-layout/lib/context/SystemAdminHeaderActionsContext';
import { useContent } from '@/features/content/content/hooks/useContents';
import { hasContentLocalDraftStorageKey } from '@/features/content/content/lib/content-local-draft';
import { useDeployRequestsByContentIds } from '@/features/content/deploy/hooks/useDeployRequestsByContentIds';
import { computeDeployApprovalPolicy } from '@/features/content/deploy/lib/deploy-approval-policy';
import { ensureApprovalLineForDeploy } from '@/features/content/deploy/lib/ensure-approval-line-for-deploy';
import type {
  ContentFormValues,
  ContentResponse,
} from '@/features/content/types/types/content';
import {
  canPermission,
  useRbacSession,
} from '@/features/system/rbac/hooks/useRbacSession';
import { useToast } from '@/shared/components/toast/ToastProvider';
import { useToastQueryError } from '@/shared/hooks/useToastQueryError';
import { useTransitionGlobalLoading } from '@/shared/lib/use-transition-global-loading';

import { useContentStudioHeaderActions } from './useContentStudioHeaderActions';

import {
  parseStudioBlocksFromMetadata,
  type StudioBlock,
} from '@sunset/cms-blocks';
import { useQueryClient } from '@tanstack/react-query';

export type EditContentStudioPageProps = Readonly<{
  params: Promise<{ id: string }>;
}>;

export function useEditContentStudioState({
  params,
}: EditContentStudioPageProps) {
  const { id: idStr } = use(params);
  const id = Number(idStr);
  const router = useRouter();
  const queryClient = useQueryClient();
  /** 화면 데이터는 항상 서버 조회·refetch 기준. LS는 편집(및 저장 후 재기록)으로만 쓴다. */
  const [localContentOverride, setLocalContentOverride] =
    useState<ContentResponse | null>(null);
  const {
    data,
    isLoading,
    error: contentQueryError,
  } = useContent(id, {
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
  const layoutToolbarRef = useRef<{
    openProperties: () => void;
    openPreview: () => void;
  } | null>(null);
  const setHeaderActions = useSystemAdminHeaderSetActions();
  const setHeadingOverride = useSetAdminHeadingOverride();
  const [studioBlocks, setStudioBlocks] = useState<StudioBlock[]>([]);
  /** 스튜디오「템플릿 불러오기」만으로 유형을 쓸 때 저장 API에 넘길 ID (상단 드롭다운 없음) */
  const [contentTypeIdFromTemplate, setContentTypeIdFromTemplate] = useState<
    number | null
  >(null);
  const [formRemountKey, setFormRemountKey] = useState(0);
  const [localDraftUiGeneration, setLocalDraftUiGeneration] = useState(0);
  const [deployModalOpen, setDeployModalOpen] = useState(false);
  const [lifecycleModalOpen, setLifecycleModalOpen] = useState(false);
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
  const localDraftFlushGateDoneRef = useRef<{ id: number; done: boolean }>({
    id: 0,
    done: false,
  });

  useToastQueryError(contentQueryError, {
    title: '콘텐츠를 불러오지 못했습니다',
    enabled: id > 0,
  });

  const serverContent = data?.success ? data.data : null;
  const content = localContentOverride ?? serverContent;
  contentRef.current = content;

  const { data: deployReqRows } = useDeployRequestsByContentIds(
    [id],
    id > 0 && !isLoading,
  );
  const latestDeployReq =
    deployReqRows?.find((r) => r.contentId === id) ?? null;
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
  const openLifecycle = useCallback(() => {
    setLifecycleModalOpen(true);
  }, []);
  const onSaveFromHeader = useCallback(() => {
    document
      .querySelector<HTMLFormElement>('form[data-content-form]')
      ?.requestSubmit();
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
    openLifecycle,
    setHeaderActions,
    onSave: onSaveFromHeader,
    saveBlocked: isSaveBlockedByDeployApproval,
    deployInProgress: deployApprovalPolicy.publishInProgress,
    cancelInProgress: deployApprovalPolicy.cancelInProgress,
    deployApprovalPills:
      latestDeployReq?.status &&
      (deployApprovalPolicy.requestTypeLabel ||
        deployApprovalPolicy.statusLabel)
        ? ([
            deployApprovalPolicy.requestTypeLabel
              ? {
                  label: deployApprovalPolicy.requestTypeLabel,
                  className: deployApprovalPolicy.requestTypePillClassName,
                }
              : null,
            deployApprovalPolicy.statusLabel
              ? {
                  label: deployApprovalPolicy.statusLabel,
                  className: deployApprovalPolicy.statusPillClassName,
                }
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
    globalThis.addEventListener('pointerdown', enable, {
      capture: true,
      passive: true,
    });
    globalThis.addEventListener('keydown', enable, {
      capture: true,
      passive: true,
    });
    globalThis.addEventListener('paste', enable, {
      capture: true,
      passive: true,
    });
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
      label: content.title?.trim() ? content.title : '제목 없음',
      description: '콘텐츠 제작',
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
    const parsed = parseStudioBlocksFromMetadata(
      content.metadata as Record<string, unknown>,
    );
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

  return {
    localContentOverride,
    setLocalContentOverride,
    isPending,
    startTransition,
    studioBlocks,
    setStudioBlocks,
    contentTypeIdFromTemplate,
    setContentTypeIdFromTemplate,
    formRemountKey,
    setFormRemountKey,
    localDraftUiGeneration,
    setLocalDraftUiGeneration,
    deployModalOpen,
    setDeployModalOpen,
    lifecycleModalOpen,
    setLifecycleModalOpen,
    cancelModalOpen,
    setCancelModalOpen,
    idStr,
    data,
    isLoading,
    contentQueryError,
    toast,
    rbacSession,
    deployReqRows,
    id,
    router,
    queryClient,
    canContentUpdate,
    canContentDelete,
    notFoundToast,
    layoutToolbarRef,
    setHeaderActions,
    setHeadingOverride,
    openDeployWizardAfterApprovalCheck,
    openCancelWizardAfterApprovalCheck,
    draftValuesRef,
    draftDebounceRef,
    studioBlocksRef,
    idRef,
    contentRef,
    allowLocalDraftFlushRef,
    localDraftFlushGateDoneRef,
    serverContent,
    content,
    latestDeployReq,
    deployApprovalPolicy,
    isSaveBlockedByDeployApproval,
    saveBlockedReason,
    isDeleteBlockedByDeployApproval,
    openProperties,
    openPreview,
    openLifecycle,
  };
}
