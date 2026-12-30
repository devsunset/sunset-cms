import { useCallback } from 'react';

import { initialNodeForm, isSiteTreeVisibleRole, validateNodeRequiredFields } from '@/features/content/content/lib/model/ContentsPageShared';
import { createDefaultMetadata } from '@/features/content/content/services/content-form';
import type { ContentResponse } from '@/features/content/types/types/content';
import type { SiteNode, SiteNodeUpsertRequest } from '@/features/content/types/types/site-node';
import { canPermission } from '@/features/system/rbac/hooks/useRbacSession';

import { cloneMetadataForCreate, executeSaveNode,fetchContentForCopy, toastLeafCmsCreateFailure } from './contents-page-model-helpers';
import { useContentsPageModelState } from './useContentsPageModelState';

import { apiFetchJson, type ApiResponse } from '@sunset/api-common';

export function useContentsPageModelActions(state: ReturnType<typeof useContentsPageModelState>) {
  const { setPage, setSelectedSiteNodeId, setNodeModalOpen, editingNodeId, setEditingNodeId, nodeForm, setNodeForm, setIsCmsCreateFixedMode, copySourceContentId, setCopySourceContentId, _startTransition, setExpandedNodeIds, rbacSession, toast, router, queryClient, siteNodes, createSiteNode, updateSiteNode, editingNodeDescendantsCount } = state;
  const openCreateModal = (
    parentId: number | null = null,
    options?: {
      cmsFixed?: boolean;
      presetName?: string;
      copyFromContentId?: number | null;
    },
  ) => {
    const cmsFixed = options?.cmsFixed === true;
    const presetName = (options?.presetName ?? '').trim();
    const copyFromContentId = options?.copyFromContentId ?? null;
    setEditingNodeId(null);
    setIsCmsCreateFixedMode(cmsFixed);
    setCopySourceContentId(copyFromContentId);
    if (cmsFixed) {
      setNodeForm({
        ...initialNodeForm(parentId),
        nodeRole: 'LEAF_CMS',
        bindingType: 'CMS_CONTENT',
        name: presetName.length > 0 ? presetName : '',
      });
    } else {
      setNodeForm({
        ...initialNodeForm(parentId),
        name: presetName.length > 0 ? presetName : '',
      });
    }
    setNodeModalOpen(true);
  };

  const openEditModal = (id: number) => {
    const node = siteNodes.find((n) => n.id === id);
    if (!node || !isSiteTreeVisibleRole(node.nodeRole)) return;
    const role = node.nodeRole as SiteNodeUpsertRequest['nodeRole'];
    const bindingType =
      node.bindingType as SiteNodeUpsertRequest['bindingType'];
    setEditingNodeId(id);
    setIsCmsCreateFixedMode(false);
    setNodeForm({
      parentId: node.parentId,
      name: node.name,
      slugSegment: node.slugSegment ?? '',
      nodeRole: role,
      bindingType,
      bindingRef: node.bindingRef,
      bindingParams: node.bindingParams,
      nameI18n: node.nameI18n ?? null,
      status: node.status as SiteNodeUpsertRequest['status'],
      sortOrder: node.sortOrder,
    });
    setNodeModalOpen(true);
  };

  const saveLeafCmsContent = async (params: {
    nameTrimmed: string;
    slugTrimmed: string;
    parentId: number | null;
  }) => {
    // B안: slug는 마지막 세그먼트만 저장. 중복은 동일 부모 사이트 노드(siteNodeId) 범위에서만 검사한다.
    const sourceId = copySourceContentId;
    const isCopyMode = sourceId != null;
    let createResult: ApiResponse<ContentResponse>;
    try {
      const copyInfo = isCopyMode
        ? await fetchContentForCopy({ copySourceContentId: sourceId, toast })
        : ({
            ok: true,
            metadata: createDefaultMetadata(),
            contentTypeId: null,
          } as const);
      if (!copyInfo.ok) {
        return;
      }

      const metadata = isCopyMode
        ? cloneMetadataForCreate(copyInfo.metadata)
        : copyInfo.metadata;
      const contentTypeId = isCopyMode ? copyInfo.contentTypeId : undefined;

      createResult = await apiFetchJson<ContentResponse>(
        '/api/admin/content/contents',
        {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: params.nameTrimmed,
            slug: params.slugTrimmed.length > 0 ? params.slugTrimmed : null,
            metadata,
            siteNodeId: params.parentId,
            ...(isCopyMode ? { contentTypeId: contentTypeId ?? null } : {}),
          }),
        },
      );
    } catch (err) {
      const description =
        err instanceof Error
          ? err.message
          : '요청 처리 중 오류가 발생했습니다.';
      toastLeafCmsCreateFailure({
        toast,
        isCopyMode,
        description,
        variant: 'destructive',
      });
      return;
    }
    if (!createResult.success) {
      toastLeafCmsCreateFailure({
        toast,
        isCopyMode,
        description:
          createResult.message ?? '요청 처리 중 오류가 발생했습니다.',
        variant: 'destructive',
      });
      return;
    }
    const createdId = createResult.data?.id;
    toast({
      title: isCopyMode
        ? '콘텐츠가 복사되었습니다'
        : '제작 콘텐츠가 생성되었습니다',
      variant: 'success',
    });
    if (createdId != null) {
      // 목록 갱신은 기다리지 않음 — 바로 편집(스튜디오)으로 이동. 돌아왔을 때 목록이 맞도록 캐시만 비동기 무효화.
      void queryClient.invalidateQueries({ queryKey: ['author-contents'] });
      void queryClient.invalidateQueries({
        queryKey: ['author-content', createdId],
      });
      router.push(`/admin/content/contents/studio/${createdId}`);
      router.refresh();
      return;
    }
    if (params.parentId != null) {
      setSelectedSiteNodeId(params.parentId);
      setPage(0);
    }
    await queryClient.invalidateQueries({
      queryKey: ['author-contents'],
    });
    setNodeModalOpen(false);
    await queryClient.refetchQueries({
      queryKey: ['author-contents'],
      type: 'active',
    });
  };

  const applyFolderCreateUiFeedback = (createdNode: SiteNode) => {
    setSelectedSiteNodeId(createdNode.id);
    setPage(0);
    setExpandedNodeIds((prev) => {
      const next = new Set(prev);
      if (createdNode.parentId != null) {
        next.add(createdNode.parentId);
      }
      next.add(createdNode.id);
      return next;
    });
  };

  const ensureNodeRequiredFields = (params: {
    nameTrimmed: string;
    slugTrimmed: string;
    bindingRefTrimmed: string;
    bindingRefRequired: boolean;
  }): boolean => {
    const requiredError = validateNodeRequiredFields(params);
    if (requiredError == null) {
      return true;
    }
    toast({
      title: '필수 입력값 누락',
      description: requiredError,
      variant: 'warning',
    });
    return false;
  };

  const persistSiteNode = async (params: {
    payload: SiteNodeUpsertRequest;
    targetId: number | null;
  }) => {
    if (params.targetId == null) {
      return createSiteNode.mutateAsync(params.payload);
    }
    return updateSiteNode.mutateAsync({
      id: params.targetId,
      payload: params.payload,
    });
  };

  const saveNode = async () => {
    await executeSaveNode({
      siteNodes,
      editingNodeDescendantsCount,
      nodeForm,
      editingNodeId,
      ensureNodeRequiredFields,
      saveLeafCmsContent,
      persistSiteNode,
      applyFolderCreateUiFeedback,
      setNodeModalOpen,
      toast,
    });
  };

  const openRevisionPreview = useCallback((content: ContentResponse) => {
    const contentId = content.id;
    const previewUrl = `/admin/content/contents/preview/revision-master/${contentId}`;
    window.open(
      previewUrl,
      `content-preview-revision-${contentId}`,
      'popup=yes,width=1360,height=900,menubar=no,toolbar=no,location=no,status=no,scrollbars=yes,resizable=yes',
    );
  }, []);

  const getContentEditHref = useCallback(
    (id: number) => `/admin/content/contents/studio/${id}`,
    [],
  );

  /** POST `/api/content/site-nodes` — 사이트 노드 신규 생성 */
  const canCreateSiteNodes = canPermission(rbacSession, 'CONTENT', 'CREATE');
  /** PUT `/api/content/site-nodes/{id}` — 노드 수정(편집 모달 저장) */
  const canUpdateSiteNodes = canPermission(rbacSession, 'CONTENT', 'UPDATE');
  const canDeleteSiteNodes = canPermission(rbacSession, 'CONTENT', 'DELETE');
  /** POST `/api/content/contents` 신규 콘텐츠 + LEAF 노드 생성(POST) 모두 필요 */
  const canCreateContent = canPermission(rbacSession, 'CONTENT', 'CREATE');
  const canLinkContentToStudio = canPermission(
    rbacSession,
    'CONTENT',
    'UPDATE',
  );
  /** 「콘텐츠 제작」= 노드·콘텐츠 신규 생성 흐름 전부 POST 기준 */
  const canCreateContentFlow = canCreateContent && canCreateSiteNodes;

  const openLivePreview = useCallback((content: ContentResponse) => {
    const contentId = content.id;
    const slug = (content.slug ?? '').trim();
    /** Author에서는 보통 slug가 있음 → `by-slug/.../live`(cms_content 마스터)로 연다. slug 없을 때만 id 전용 폴백. */
    const previewUrl =
      slug.length > 0
        ? `/admin/content/contents/preview/live/${encodeURIComponent(slug)}`
        : `/admin/content/contents/preview/live-master/${contentId}`;
    window.open(
      previewUrl,
      `content-preview-live-${contentId}`,
      'popup=yes,width=1360,height=900,menubar=no,toolbar=no,location=no,status=no,scrollbars=yes,resizable=yes',
    );
  }, []);
  return { openCreateModal, openEditModal, saveLeafCmsContent, applyFolderCreateUiFeedback, ensureNodeRequiredFields, persistSiteNode, saveNode, openRevisionPreview, getContentEditHref, canCreateSiteNodes, canUpdateSiteNodes, canDeleteSiteNodes, canCreateContent, canLinkContentToStudio, canCreateContentFlow, openLivePreview };
}
