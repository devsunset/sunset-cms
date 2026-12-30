import { useCallback, useMemo } from 'react';

import { buildContentColumns, includeDescendantsLabel, nodeInputClassName, nodeModalTitleByMode, normalizeDisplayPath, toSafePageSize } from '@/features/content/content/lib/model/ContentsPageShared';
import type { ContentResponse } from '@/features/content/types/types/content';
import { type SystemColumnDef } from '@/shared/lib/system-table';

import { useContentsPageModelActions } from './useContentsPageModelActions';
import { useContentsPageModelState } from './useContentsPageModelState';

export function useContentsPageModelDerivedView(state: ReturnType<typeof useContentsPageModelState>, actions: ReturnType<typeof useContentsPageModelActions>) {
  const { setPage, setPageSize, selectedSiteNodeId, setSelectedSiteNodeId, setFiltersExpanded, setSearchSeq, draftFilters, setDraftFilters, setAppliedFilters, editingNodeId, isCmsCreateFixedMode, setNodeDeleteModalOpen, setNodeDeleteCheckLoading, nodeDeleteConfirmText, setNodeDeleteConfirmText, nodeDeleteContext, setNodeDeleteContext, authSession, toast, refetchContents, includeDescendants, emptyFilters, siteNodes, homeRootNode, deleteSiteNode, siteNodeDeleteCheck, latestDeployReqByContentId, editingNodeDescendantsCount } = state;
  const { openRevisionPreview, getContentEditHref, canLinkContentToStudio, openLivePreview } = actions;
  const contentColumns = useMemo<SystemColumnDef<ContentResponse, unknown>[]>(
    () =>
      buildContentColumns({
        onLivePreview: openLivePreview,
        onRevisionPreview: openRevisionPreview,
        siteNodes,
        getContentEditHref,
        canLinkTitleToStudio: canLinkContentToStudio,
        latestDeployReqByContentId,
      }),
    [
      canLinkContentToStudio,
      getContentEditHref,
      latestDeployReqByContentId,
      openLivePreview,
      openRevisionPreview,
      siteNodes,
    ],
  );

  const openDeleteNodeModal = async (nodeId: number) => {
    setNodeDeleteCheckLoading(true);
    setNodeDeleteConfirmText('');
    try {
      const checkResult = await siteNodeDeleteCheck.mutateAsync(nodeId);
      if (!checkResult.success || checkResult.data == null) {
        toast({
          title: '노드 삭제 가능 여부를 확인하지 못했습니다',
          description:
            checkResult.message ?? '요청 처리 중 오류가 발생했습니다.',
          variant: 'destructive',
        });
        return;
      }
      const deleteInfo = checkResult.data;
      setNodeDeleteContext({
        id: deleteInfo.nodeId,
        name: deleteInfo.nodeName,
        url: normalizeDisplayPath(
          siteNodes.find((n) => n.id === deleteInfo.nodeId)?.path ?? '',
        ),
        descendantsCount: deleteInfo.descendantsCount,
        linkedContentsCount: deleteInfo.linkedContentsCount,
        deletable: deleteInfo.deletable,
        reason: deleteInfo.reason,
      });
      setNodeDeleteModalOpen(true);
    } catch (err) {
      const description =
        err instanceof Error
          ? err.message
          : '요청 처리 중 오류가 발생했습니다.';
      toast({
        title: '노드 삭제 가능 여부를 확인하지 못했습니다',
        description,
        variant: 'destructive',
      });
    } finally {
      setNodeDeleteCheckLoading(false);
    }
  };

  const closeDeleteNodeModal = () => {
    setNodeDeleteModalOpen(false);
    setNodeDeleteConfirmText('');
    setNodeDeleteContext(null);
  };

  const runDeleteNode = async () => {
    if (nodeDeleteContext == null) {
      return;
    }
    const expected = nodeDeleteContext.url.trim();
    if (nodeDeleteConfirmText.trim() !== expected) {
      toast({
        title: '확인 문구가 일치하지 않습니다',
        description: `URL "${expected}" 을(를) 정확히 입력해주세요.`,
        variant: 'warning',
      });
      return;
    }
    try {
      const result = await deleteSiteNode.mutateAsync(nodeDeleteContext.id);
      if (!result.success) {
        toast({
          title: '노드 삭제 실패',
          description: result.message ?? '요청 처리 중 오류가 발생했습니다.',
          variant: 'destructive',
        });
        return;
      }
      toast({
        title: '노드가 삭제되었습니다',
        variant: 'success',
      });
      closeDeleteNodeModal();
    } catch (err) {
      const description =
        err instanceof Error
          ? err.message
          : '요청 처리 중 오류가 발생했습니다.';
      toast({
        title: '노드 삭제 실패',
        description,
        variant: 'destructive',
      });
    }
  };
  const onPageSizeChange = (next: number) => {
    const safePageSize = toSafePageSize(next);
    setPage(0);
    setPageSize(safePageSize);
  };

  const applySearch = useCallback(() => {
    setPage(0);
    setAppliedFilters({
      id: draftFilters.id,
      q: draftFilters.q,
      title: draftFilters.title,
      slug: draftFilters.slug,
      author: draftFilters.author,
      status: draftFilters.status,
      serviceStatus: draftFilters.serviceStatus,
      serviceStatusAtFrom: draftFilters.serviceStatusAtFrom,
      serviceStatusAtTo: draftFilters.serviceStatusAtTo,
      workflowStatus: draftFilters.workflowStatus,
      workflowStatusAtFrom: draftFilters.workflowStatusAtFrom,
      workflowStatusAtTo: draftFilters.workflowStatusAtTo,
      serviceStatusActor: draftFilters.serviceStatusActor,
      workflowStatusActor: draftFilters.workflowStatusActor,
    });
    setSearchSeq((n) => n + 1);
  }, [draftFilters, setAppliedFilters, setPage, setSearchSeq]);

  const resetSearch = useCallback(() => {
    setPage(0);
    setDraftFilters(emptyFilters);
    setAppliedFilters(emptyFilters);
    setFiltersExpanded(false);
    setSearchSeq((n) => n + 1);
  }, [emptyFilters, setAppliedFilters, setDraftFilters, setFiltersExpanded, setPage, setSearchSeq]);

  const onSelectSiteNode = useCallback(
    (nodeId: number) => {
      const isSameSelected =
        selectedSiteNodeId === nodeId ||
        (selectedSiteNodeId == null && homeRootNode?.id === nodeId);
      setSelectedSiteNodeId(nodeId);
      setPage(0);
      // 트리에서 선택 시 상세조건은 항상 초기화(사용자가 노드 기준으로 다시 탐색).
      setDraftFilters(emptyFilters);
      setAppliedFilters(emptyFilters);
      setFiltersExpanded(false);
      setSearchSeq((n) => n + 1);
      if (isSameSelected) {
        refetchContents().catch(() => undefined);
      }
    },
    [emptyFilters, homeRootNode?.id, refetchContents, selectedSiteNodeId, setAppliedFilters, setDraftFilters, setFiltersExpanded, setPage, setSearchSeq, setSelectedSiteNodeId],
  );
  const includeDescendantsText = includeDescendantsLabel(includeDescendants);
  const nodeModalTitle = nodeModalTitleByMode(
    editingNodeId,
    isCmsCreateFixedMode,
  );
  const nodeFieldClassName = nodeInputClassName(false);
  const slugFieldClassName = useMemo(
    () => nodeInputClassName(editingNodeDescendantsCount > 0),
    [editingNodeDescendantsCount],
  );
  // 리프 모듈(개발 콘텐츠 구조 노드)은 시스템 구조 데이터라 전용 메뉴 권한이 없고
  // 백엔드(SiteNodeService)도 최고 관리자만 허용한다. 역할 비교를 유지한다.
  const canManageLeafModule = authSession?.user?.role === 'SUPER_ADMIN';

  return { contentColumns, openDeleteNodeModal, closeDeleteNodeModal, runDeleteNode, onPageSizeChange, applySearch, resetSearch, onSelectSiteNode, includeDescendantsText, nodeModalTitle, nodeFieldClassName, slugFieldClassName, canManageLeafModule };
}
