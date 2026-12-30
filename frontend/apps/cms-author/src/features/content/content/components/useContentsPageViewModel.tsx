'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';

import { useSystemAdminHeaderSetActions } from '@/features/admin-layout/lib/context/SystemAdminHeaderActionsContext';
import { type ContentsPageModel } from '@/features/content/content/hooks/useContentsPageModel';
import {
  SERVICE_STATUS_LABELS,
  WORKFLOW_STATUS_SELECT_KEYS,
  workflowStatusLabel,
} from '@/features/content/content/lib/content-status';
import { deleteContent } from '@/features/content/content/services/content';
import {
  isDeployCancelApprovalInProgress,
  isDeployPublishApprovalInProgress,
} from '@/features/content/deploy/lib/deploy-approval-policy';
import { ensureApprovalLineForDeploy } from '@/features/content/deploy/lib/ensure-approval-line-for-deploy';
import { DEPLOY_QUEUE_STATUS_OPTIONS } from '@/features/content/deploy/types';
import {
  canPermission,
  useRbacSession,
} from '@/features/system/rbac/hooks/useRbacSession';
import { useToast } from '@/shared/components/toast/ToastProvider';
import { confirmAction } from '@/shared/lib/confirm-action';

import {
  buildSelectionColumn,
  CONTENTS_PAGE_COLLAPSED_KEY,
  toggleSelectedId,
} from './ContentsPageControls';

import { useQueryClient } from '@tanstack/react-query';

export function useContentsPageViewModel(props: Readonly<ContentsPageModel>) {
  const {
    page,
    pageSize,
    selectedSiteNodeId,
    effectiveSiteNodeId,
    onSelectSiteNode,
    setPage,
    nodeModalOpen,
    setNodeModalOpen,
    nodeForm,
    setNodeForm,
    isCmsCreateFixedMode,
    expandedNodeIds,
    setExpandedNodeIds,
    nodeDeleteModalOpen,
    nodeDeleteCheckLoading,
    nodeDeleteConfirmText,
    setNodeDeleteConfirmText,
    nodeDeleteContext,
    siteNodes,
    isLoading,
    listError,
    refetchContents,
    contents,
    total,
    totalPages,
    allowedBindingTypes,
    appScreenBindingOptions,
    appScreenBindingRefTrimmed,
    showLegacyUnknownAppScreen,
    showKnownAppScreenNotInSelect,
    selectedNode,
    selectedNodePath,
    getContentRowId,
    visibleTree,
    createSiteNode,
    updateSiteNode,
    deleteSiteNode,
    contentColumns,
    contentSorting,
    setContentSorting,
    openCreateModal,
    openEditModal,
    saveNode,
    openDeleteNodeModal,
    closeDeleteNodeModal,
    runDeleteNode,
    onPageSizeChange,
    includeDescendantsText,
    nodeModalTitle,
    nodeFieldClassName,
    slugFieldClassName,
    editingNodeDescendantsCount,
    canManageLeafModule,
    editingNodeId,
    canCreateSiteNodes,
    canUpdateSiteNodes,
    canDeleteSiteNodes,
    canCreateContentFlow,
    latestDeployReqByContentId,
    filtersExpanded,
    setFiltersExpanded,
    draftFilters,
    setDraftFilters,
    applySearch,
    resetSearch,
  } = props;
  const router = useRouter();
  const queryClient = useQueryClient();
  const { push: toast } = useToast();
  const [selectedContentIds, setSelectedContentIds] = useState<number[]>([]);
  const [deployModalOpen, setDeployModalOpen] = useState(false);
  const [deployWizardContentIds, setDeployWizardContentIds] = useState<
    number[]
  >([]);
  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [cancelTargetIds, setCancelTargetIds] = useState<number[]>([]);
  const [collapsed, setCollapsed] = useState(false);
  const setHeaderActions = useSystemAdminHeaderSetActions();
  const { session: rbacSession } = useRbacSession();
  const canRequestDeploy = canPermission(rbacSession, 'CONTENT', 'UPDATE');
  const canDeleteContent = canPermission(rbacSession, 'CONTENT', 'DELETE');
  const [deletingContents, setDeletingContents] = useState(false);

  useEffect(() => {
    try {
      setCollapsed(localStorage.getItem(CONTENTS_PAGE_COLLAPSED_KEY) === '1');
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(CONTENTS_PAGE_COLLAPSED_KEY, collapsed ? '1' : '0');
    } catch {
      // ignore
    }
  }, [collapsed]);

  useEffect(() => {
    // 사이트맵 접기/펼치기는 패널 내부에서만 제어한다.
    setHeaderActions(null);
    return () => setHeaderActions(null);
  }, [setHeaderActions]);

  const selectedContents = useMemo(() => {
    if (selectedContentIds.length === 0) return [];
    const byId = new Map(contents.map((c) => [c.id, c]));
    return selectedContentIds
      .map((id) => byId.get(id))
      .filter((c): c is (typeof contents)[number] => c != null);
  }, [contents, selectedContentIds]);
  const hasSingleSelectedContent = selectedContents.length === 1;

  const publishedSelectedIds = useMemo(() => {
    return selectedContents
      .filter((c) => (c.serviceStatus ?? '').trim() === 'PUBLISHED')
      .map((c) => c.id);
  }, [selectedContents]);

  /** 스튜디오 `computeDeployApprovalPolicy.saveBlocked` 와 동일: 즉시/예약 발행 결재 진행 중이면 추가 발행신청 제외 */
  const deployTargetIds = useMemo(() => {
    return selectedContentIds.filter((id) => {
      const req = latestDeployReqByContentId.get(id) ?? null;
      return !isDeployPublishApprovalInProgress(req);
    });
  }, [latestDeployReqByContentId, selectedContentIds]);

  /** 발행 취소/예약 취소 결재 진행 중이면 추가 발행취소 제외 */
  const cancelTargetEligibleIds = useMemo(() => {
    return publishedSelectedIds.filter((id) => {
      const req = latestDeployReqByContentId.get(id) ?? null;
      return !isDeployCancelApprovalInProgress(req);
    });
  }, [latestDeployReqByContentId, publishedSelectedIds]);

  const deployDisabledReason = useMemo(() => {
    if (selectedContentIds.length === 0) {
      return '콘텐츠를 선택해 주세요.';
    }
    if (deployTargetIds.length === 0) {
      return '선택한 항목은 모두 발행 승인이 진행 중(접수/결재중/처리중)입니다. 추가 발행 신청을 할 수 없습니다.';
    }
    return undefined;
  }, [deployTargetIds.length, selectedContentIds.length]);

  const cancelDisabledReason = useMemo(() => {
    if (selectedContentIds.length === 0) {
      return '콘텐츠를 선택해 주세요.';
    }
    if (publishedSelectedIds.length === 0) {
      return '발행(PUBLISHED) 상태 콘텐츠만 발행 취소를 신청할 수 있습니다.';
    }
    if (cancelTargetEligibleIds.length === 0) {
      return '선택한 발행 콘텐츠는 모두 발행 취소 승인이 진행 중입니다. 추가 신청을 할 수 없습니다.';
    }
    return undefined;
  }, [
    cancelTargetEligibleIds.length,
    publishedSelectedIds.length,
    selectedContentIds.length,
  ]);

  const openDeployWizardAfterApprovalCheck = useCallback(() => {
    void (async () => {
      if (!canRequestDeploy) {
        toast({ title: '발행 신청 권한이 없습니다.', variant: 'warning' });
        return;
      }
      if (selectedContentIds.length === 0) {
        return;
      }
      if (deployTargetIds.length === 0) {
        toast({
          title: '발행 신청 불가',
          description:
            '선택한 콘텐츠는 모두 발행 승인이 진행 중입니다. 결재가 완료된 뒤 다시 시도해 주세요.',
          variant: 'warning',
        });
        return;
      }
      if (deployTargetIds.length !== selectedContentIds.length) {
        toast({
          title: '일부 항목 제외',
          description:
            '발행 승인이 진행 중인 콘텐츠는 발행 신청 대상에서 제외됩니다.',
          variant: 'warning',
        });
      }
      try {
        const ok = await ensureApprovalLineForDeploy(router);
        if (ok) {
          setDeployWizardContentIds(deployTargetIds);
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
  }, [
    canRequestDeploy,
    deployTargetIds,
    router,
    selectedContentIds.length,
    toast,
  ]);
  const openCancelWizardAfterApprovalCheck = useCallback(() => {
    void (async () => {
      if (!canRequestDeploy) {
        toast({ title: '발행 취소 신청 권한이 없습니다.', variant: 'warning' });
        return;
      }
      if (publishedSelectedIds.length === 0) {
        toast({
          title: '발행 취소 불가',
          description:
            '발행(PUBLISHED) 상태의 콘텐츠만 발행 취소를 신청할 수 있습니다.',
          variant: 'warning',
        });
        return;
      }
      if (publishedSelectedIds.length !== selectedContentIds.length) {
        toast({
          title: '일부 항목 제외',
          description:
            '발행(PUBLISHED)이 아닌 콘텐츠는 발행 취소 대상에서 제외됩니다.',
          variant: 'warning',
        });
      }
      if (cancelTargetEligibleIds.length === 0) {
        toast({
          title: '발행 취소 불가',
          description:
            '선택한 발행 콘텐츠는 모두 발행 취소 승인이 진행 중입니다. 결재가 완료된 뒤 다시 시도해 주세요.',
          variant: 'warning',
        });
        return;
      }
      if (cancelTargetEligibleIds.length !== publishedSelectedIds.length) {
        toast({
          title: '일부 항목 제외',
          description:
            '발행 취소 승인이 진행 중인 콘텐츠는 대상에서 제외됩니다.',
          variant: 'warning',
        });
      }
      try {
        const ok = await ensureApprovalLineForDeploy(router);
        if (ok) {
          setCancelTargetIds(cancelTargetEligibleIds);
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
  }, [
    cancelTargetEligibleIds,
    canRequestDeploy,
    publishedSelectedIds,
    router,
    selectedContentIds.length,
    toast,
  ]);
  const deleteTargetIds = useMemo(() => {
    return selectedContents
      .filter((c) => (c.serviceStatus ?? '').trim() !== 'PUBLISHED')
      .filter((c) => {
        const req = latestDeployReqByContentId.get(c.id) ?? null;
        return !isDeployPublishApprovalInProgress(req);
      })
      .map((c) => c.id);
  }, [latestDeployReqByContentId, selectedContents]);

  const deleteDisabledReason = useMemo(() => {
    if (selectedContentIds.length === 0) return '콘텐츠를 선택해 주세요.';
    if (deleteTargetIds.length === 0) {
      return '선택한 콘텐츠는 발행 상태이거나 발행 승인이 진행 중이라 휴지통으로 이동할 수 없습니다.';
    }
    return undefined;
  }, [deleteTargetIds.length, selectedContentIds.length]);

  const onDeleteSelectedContents = useCallback(() => {
    void (async () => {
      if (!canDeleteContent || deleteTargetIds.length === 0) return;
      const excluded = selectedContentIds.length - deleteTargetIds.length;
      const ok = await confirmAction(
        `선택한 콘텐츠 ${deleteTargetIds.length}건을 휴지통으로 이동하시겠습니까? 휴지통에서 복원할 수 있습니다.` +
          (excluded > 0
            ? `\n발행 상태이거나 발행 승인 진행 중인 ${excluded}건은 제외됩니다.`
            : ''),
      );
      if (!ok) return;
      setDeletingContents(true);
      try {
        const results = await Promise.all(
          deleteTargetIds.map((id) => deleteContent(id)),
        );
        const failed = results.filter((r) => !r.success);
        if (failed.length > 0) {
          toast({
            title: '일부 콘텐츠 휴지통 이동 실패',
            description:
              failed[0]?.message ?? `${failed.length}건을 이동하지 못했습니다.`,
            variant: 'destructive',
          });
        } else {
          toast({
            title: `콘텐츠 ${deleteTargetIds.length}건을 휴지통으로 이동했습니다.`,
            variant: 'success',
          });
        }
        setSelectedContentIds((prev) =>
          prev.filter((id) => !deleteTargetIds.includes(id)),
        );
        await queryClient.invalidateQueries({ queryKey: ['author-contents'] });
        await queryClient.invalidateQueries({
          queryKey: ['author-contents-trash'],
        });
        await refetchContents();
      } catch (err) {
        toast({
          title: '콘텐츠 휴지통 이동 실패',
          description:
            err instanceof Error ? err.message : '요청에 실패했습니다.',
          variant: 'destructive',
        });
      } finally {
        setDeletingContents(false);
      }
    })();
  }, [
    canDeleteContent,
    deleteTargetIds,
    queryClient,
    refetchContents,
    selectedContentIds.length,
    toast,
  ]);

  const allSelected =
    contents.length > 0 && selectedContentIds.length === contents.length;
  const toggleAllSelection = useCallback(() => {
    setSelectedContentIds(allSelected ? [] : contents.map((c) => c.id));
  }, [allSelected, contents]);
  const toggleOneSelection = useCallback((id: number) => {
    setSelectedContentIds((prev) => toggleSelectedId(prev, id));
  }, []);

  const selectionColumn = useMemo(
    () =>
      buildSelectionColumn({
        contents,
        selectedIds: selectedContentIds,
        onToggleAll: toggleAllSelection,
        onToggleOne: toggleOneSelection,
      }),
    [contents, selectedContentIds, toggleAllSelection, toggleOneSelection],
  );

  const tableColumns = useMemo(
    () => [selectionColumn as any, ...contentColumns],
    [contentColumns, selectionColumn],
  );

  const serviceStatusOptions = useMemo(() => {
    return [
      { value: '', label: '전체' },
      ...Object.entries(SERVICE_STATUS_LABELS).map(([value, label]) => ({
        value,
        label,
      })),
    ];
  }, []);

  const statusOptions = useMemo(() => {
    return [
      { value: '', label: '전체' },
      ...DEPLOY_QUEUE_STATUS_OPTIONS.filter((o) => o.value !== ''),
    ];
  }, []);

  const workflowStatusOptions = useMemo(() => {
    return [
      { value: '', label: '전체' },
      ...WORKFLOW_STATUS_SELECT_KEYS.map((key) => ({
        value: key,
        label: workflowStatusLabel(key),
      })),
    ];
  }, []);

  return {
    selectedContentIds,
    setSelectedContentIds,
    deployModalOpen,
    setDeployModalOpen,
    deployWizardContentIds,
    setDeployWizardContentIds,
    cancelModalOpen,
    setCancelModalOpen,
    cancelTargetIds,
    setCancelTargetIds,
    collapsed,
    setCollapsed,
    page,
    pageSize,
    selectedSiteNodeId,
    effectiveSiteNodeId,
    onSelectSiteNode,
    setPage,
    nodeModalOpen,
    setNodeModalOpen,
    nodeForm,
    setNodeForm,
    isCmsCreateFixedMode,
    expandedNodeIds,
    setExpandedNodeIds,
    nodeDeleteModalOpen,
    nodeDeleteCheckLoading,
    nodeDeleteConfirmText,
    setNodeDeleteConfirmText,
    nodeDeleteContext,
    siteNodes,
    isLoading,
    listError,
    refetchContents,
    contents,
    total,
    totalPages,
    allowedBindingTypes,
    appScreenBindingOptions,
    appScreenBindingRefTrimmed,
    showLegacyUnknownAppScreen,
    showKnownAppScreenNotInSelect,
    selectedNode,
    selectedNodePath,
    getContentRowId,
    visibleTree,
    createSiteNode,
    updateSiteNode,
    deleteSiteNode,
    contentColumns,
    contentSorting,
    setContentSorting,
    openCreateModal,
    openEditModal,
    saveNode,
    openDeleteNodeModal,
    closeDeleteNodeModal,
    runDeleteNode,
    onPageSizeChange,
    includeDescendantsText,
    nodeModalTitle,
    nodeFieldClassName,
    slugFieldClassName,
    editingNodeDescendantsCount,
    canManageLeafModule,
    editingNodeId,
    canCreateSiteNodes,
    canUpdateSiteNodes,
    canDeleteSiteNodes,
    canCreateContentFlow,
    latestDeployReqByContentId,
    filtersExpanded,
    setFiltersExpanded,
    draftFilters,
    setDraftFilters,
    applySearch,
    resetSearch,
    toast,
    rbacSession,
    router,
    queryClient,
    setHeaderActions,
    canRequestDeploy,
    canDeleteContent,
    deleteTargetIds,
    deleteDisabledReason,
    deletingContents,
    onDeleteSelectedContents,
    selectedContents,
    hasSingleSelectedContent,
    publishedSelectedIds,
    deployTargetIds,
    cancelTargetEligibleIds,
    deployDisabledReason,
    cancelDisabledReason,
    openDeployWizardAfterApprovalCheck,
    openCancelWizardAfterApprovalCheck,
    allSelected,
    toggleAllSelection,
    toggleOneSelection,
    selectionColumn,
    tableColumns,
    serviceStatusOptions,
    statusOptions,
    workflowStatusOptions,
    props,
  };
}
