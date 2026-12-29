import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useTransition,
} from 'react';
import { useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';

import { useContentListWithNodeFilter } from '@/features/content/content/hooks/useContents';
import {
  useCreateSiteNode,
  useDeleteSiteNode,
  useSiteNodeDeleteCheck,
  useSiteNodeTree,
  useUpdateSiteNode,
} from '@/features/content/content/hooks/useSiteNode';
import {
  type ContentListFilters,
  emptyContentListFilters,
} from '@/features/content/content/lib/content-list-query-params';
import {
  allowedBindingTypesByRole,
  buildContentColumns,
  buildSiteNodePublicPathDisplay,
  buildVisibleTree,
  type ContentPageSizeOption,
  includeDescendantsLabel,
  initialNodeForm,
  isSiteTreeVisibleRole,
  nodeInputClassName,
  nodeModalTitleByMode,
  normalizeDisplayPath,
  PAGE_SIZE,
  TARGET_NAME_LABEL_BY_NODE_ROLE,
  toSafePageSize,
  validateNodeRequiredFields,
} from '@/features/content/content/model/contents-page-shared';
import { createDefaultMetadata } from '@/features/content/content/services/content-form';
import { useDeployRequestsByContentIds } from '@/features/content/deploy/hooks/useDeployRequestsByContentIds';
import type { DeployLatestRequestByContentRow } from '@/features/content/deploy/types';
import type { ContentResponse } from '@/features/content/types/content';
import type {
  SiteNode,
  SiteNodeUpsertRequest,
} from '@/features/content/types/site-node';
import {
  canPermission,
  useRbacSession,
} from '@/features/system/rbac/hooks/useRbacSession';
import { useToast } from '@/shared/components/toast/ToastProvider';
import { useToastQueryError } from '@/shared/hooks/useToastQueryError';
import { confirmAction } from '@/shared/lib/confirm-action';
import { type SystemColumnDef } from '@/shared/lib/system-table';
import { useTransitionGlobalLoading } from '@/shared/lib/use-transition-global-loading';

import { apiFetchJson, type ApiResponse } from '@sunset/api-common';
import {
  isKnownAppScreenBindingRef,
  listAppScreenBindingSelectOptions,
} from '@sunset/cms-pages';
import { useQueryClient } from '@tanstack/react-query';
import type { SortingState } from '@tanstack/react-table';

type ToastPush = ReturnType<typeof useToast>['push'];

type SaveNodeDependencies = Readonly<{
  siteNodes: readonly SiteNode[];
  editingNodeDescendantsCount: number;
  nodeForm: SiteNodeUpsertRequest;
  editingNodeId: number | null;
  ensureNodeRequiredFields: (params: {
    nameTrimmed: string;
    slugTrimmed: string;
    bindingRefTrimmed: string;
    bindingRefRequired: boolean;
  }) => boolean;
  saveLeafCmsContent: (params: {
    nameTrimmed: string;
    slugTrimmed: string;
    parentId: number | null;
  }) => Promise<void>;
  persistSiteNode: (params: {
    payload: SiteNodeUpsertRequest;
    targetId: number | null;
  }) => Promise<ApiResponse<SiteNode>>;
  applyFolderCreateUiFeedback: (createdNode: SiteNode) => void;
  setNodeModalOpen: (open: boolean) => void;
  toast: ToastPush;
}>;

async function fetchContentForCopy(params: {
  copySourceContentId: number;
  toast: ToastPush;
}): Promise<
  | {
      ok: true;
      metadata: Record<string, unknown> | null;
      contentTypeId: number | null;
    }
  | { ok: false }
> {
  const source = await apiFetchJson<ContentResponse>(
    `/api/admin/content/contents/${params.copySourceContentId}`,
  );
  if (source.success && source.data != null) {
    return {
      ok: true,
      metadata: source.data.metadata ?? null,
      contentTypeId: source.data.contentTypeId ?? null,
    };
  }
  params.toast({
    title: '콘텐츠 복사 실패',
    description: source.message ?? '원본 콘텐츠를 불러오지 못했습니다.',
    variant: 'warning',
  });
  return { ok: false };
}

function toastLeafCmsCreateFailure(params: {
  toast: ToastPush;
  isCopyMode: boolean;
  description: string;
  variant: 'warning' | 'destructive';
}) {
  params.toast({
    title: params.isCopyMode ? '콘텐츠 복사 실패' : '제작 콘텐츠 생성 실패',
    description: params.description,
    variant: params.variant,
  });
}

function cloneMetadataForCreate(
  metadata: Record<string, unknown> | null,
): Record<string, unknown> | null {
  if (metadata == null) {
    return null;
  }
  if (typeof structuredClone === 'function') {
    return structuredClone(metadata);
  }
  // structuredClone이 없는 런타임에서는 metadata를 수정하지 않으므로 그대로 전달한다.
  return metadata;
}

async function persistFolderOrModuleSiteNode(
  deps: SaveNodeDependencies,
  nameTrimmed: string,
  slugTrimmed: string,
  bindingRefTrimmed: string,
): Promise<void> {
  const bindingRefOut = bindingRefTrimmed.length > 0 ? bindingRefTrimmed : null;
  const payload: SiteNodeUpsertRequest = {
    ...deps.nodeForm,
    bindingRef: bindingRefOut,
    slugSegment: slugTrimmed,
    name: nameTrimmed,
  };
  try {
    const result = await deps.persistSiteNode({
      payload,
      targetId: deps.editingNodeId,
    });
    if (!result.success) {
      deps.toast({
        title: '노드 저장 실패',
        description: result.message ?? '요청 처리 중 오류가 발생했습니다.',
        variant: 'destructive',
      });
      return;
    }
    deps.toast({
      title:
        deps.editingNodeId == null
          ? '노드가 생성되었습니다'
          : '노드가 수정되었습니다',
      variant: 'success',
    });
    if (
      deps.editingNodeId == null &&
      deps.nodeForm.nodeRole === 'FOLDER' &&
      result.data != null
    ) {
      deps.applyFolderCreateUiFeedback(result.data);
    }
    deps.setNodeModalOpen(false);
  } catch (err) {
    const description =
      err instanceof Error ? err.message : '요청 처리 중 오류가 발생했습니다.';
    deps.toast({
      title: '노드 저장 실패',
      description,
      variant: 'destructive',
    });
  }
}

async function executeSaveNode(deps: SaveNodeDependencies): Promise<void> {
  const nameTrimmed = deps.nodeForm.name.trim();
  const slugTrimmed = deps.nodeForm.slugSegment.trim();
  const bindingRefTrimmed = deps.nodeForm.bindingRef?.trim() ?? '';
  const bindingRefRequired =
    deps.nodeForm.bindingType !== 'NONE' &&
    deps.nodeForm.nodeRole !== 'LEAF_CMS';
  const isRequiredFieldsValid = deps.ensureNodeRequiredFields({
    nameTrimmed,
    slugTrimmed,
    bindingRefTrimmed,
    bindingRefRequired,
  });
  if (!isRequiredFieldsValid) {
    return;
  }

  if (deps.editingNodeId != null && deps.editingNodeDescendantsCount > 0) {
    const editingNode = deps.siteNodes.find((n) => n.id === deps.editingNodeId);
    if (editingNode != null) {
      const oldUrlDisplay = normalizeDisplayPath(editingNode.path);
      const newUrlDisplay = buildSiteNodePublicPathDisplay(
        deps.siteNodes,
        deps.nodeForm.parentId,
        slugTrimmed,
      );
      if (oldUrlDisplay !== newUrlDisplay) {
        deps.toast({
          title: 'URL을 변경할 수 없습니다',
          description:
            '하위 노드 존재 시 URL (slug segment)은 변경할 수 없습니다.',
          variant: 'warning',
        });
        return;
      }
    }
  }

  const modeText = deps.editingNodeId == null ? '생성' : '수정';
  const targetName = nameTrimmed;
  const targetTypeText =
    deps.nodeForm.nodeRole === 'LEAF_CMS' ? '제작 콘텐츠' : '사이트 노드';
  const targetNameLabel =
    TARGET_NAME_LABEL_BY_NODE_ROLE[deps.nodeForm.nodeRole];
  const proceed = await confirmAction(
    `${targetTypeText}를 ${modeText}하시겠습니까?\n${targetNameLabel}: ${targetName}`,
  );
  if (!proceed) {
    return;
  }
  if (deps.nodeForm.nodeRole === 'LEAF_CMS') {
    await deps.saveLeafCmsContent({
      nameTrimmed,
      slugTrimmed,
      parentId: deps.nodeForm.parentId,
    });
    return;
  }
  await persistFolderOrModuleSiteNode(
    deps,
    nameTrimmed,
    slugTrimmed,
    bindingRefTrimmed,
  );
}

export function useContentsPageModel() {
  const { data: authSession } = useSession();
  const { session: rbacSession } = useRbacSession();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { push: toast } = useToast();
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState<ContentPageSizeOption>(PAGE_SIZE);
  const [selectedSiteNodeId, setSelectedSiteNodeId] = useState<number | null>(
    null,
  );
  const includeDescendants = true;
  const [filtersExpanded, setFiltersExpanded] = useState(false);
  const [searchSeq, setSearchSeq] = useState(0);
  const emptyFilters: ContentListFilters = useMemo(
    () => emptyContentListFilters(),
    [],
  );
  const [draftFilters, setDraftFilters] =
    useState<ContentListFilters>(emptyFilters);
  const [appliedFilters, setAppliedFilters] =
    useState<ContentListFilters>(emptyFilters);
  const [nodeModalOpen, setNodeModalOpen] = useState(false);
  const [editingNodeId, setEditingNodeId] = useState<number | null>(null);
  const [nodeForm, setNodeForm] =
    useState<SiteNodeUpsertRequest>(initialNodeForm());
  const [isCmsCreateFixedMode, setIsCmsCreateFixedMode] = useState(false);
  const [copySourceContentId, setCopySourceContentId] = useState<number | null>(
    null,
  );
  const [isPending, _startTransition] = useTransition();
  useTransitionGlobalLoading(isPending);
  const [expandedNodeIds, setExpandedNodeIds] = useState<ReadonlySet<number>>(
    () => new Set(),
  );
  const hasInitializedTreeExpansion = useRef(false);
  const [contentSorting, setContentSorting] = useState<SortingState>([]);
  const [nodeDeleteModalOpen, setNodeDeleteModalOpen] = useState(false);
  const [nodeDeleteCheckLoading, setNodeDeleteCheckLoading] = useState(false);
  const [nodeDeleteConfirmText, setNodeDeleteConfirmText] = useState('');
  const [nodeDeleteContext, setNodeDeleteContext] = useState<{
    id: number;
    name: string;
    url: string;
    descendantsCount: number;
    linkedContentsCount: number;
    deletable: boolean;
    reason: string | null;
  } | null>(null);
  const { data: siteNodeData, error: siteNodeError } = useSiteNodeTree();

  const siteNodes = useMemo(
    () => (siteNodeData?.success ? (siteNodeData.data ?? []) : []),
    [siteNodeData],
  );
  const homeRootNode = useMemo(() => {
    const root = siteNodes.find(
      (node) =>
        node.parentId == null &&
        (node.path === '' || node.path === '/' || node.path.trim() === ''),
    );
    return root ?? null;
  }, [siteNodes]);

  const effectiveSiteNodeId = useMemo(
    () => selectedSiteNodeId ?? homeRootNode?.id ?? null,
    [homeRootNode?.id, selectedSiteNodeId],
  );
  const contentFilterSiteNodeId = useMemo(() => {
    if (selectedSiteNodeId == null) {
      return null;
    }
    if (selectedSiteNodeId === homeRootNode?.id) {
      return null;
    }
    return selectedSiteNodeId;
  }, [homeRootNode, selectedSiteNodeId]);
  const contentServerSort = useMemo(() => {
    const first = contentSorting[0];
    if (first == null) {
      return null;
    }
    const sortBy =
      first.id === 'serviceStatusAt' || first.id === 'workflowStatusAt'
        ? 'updatedAt'
        : first.id;
    return { sortBy, sortDir: first.desc ? 'desc' : 'asc' } as const;
  }, [contentSorting]);

  const {
    data,
    isLoading,
    error,
    refetch: refetchContents,
  } = useContentListWithNodeFilter(
    page,
    pageSize,
    contentFilterSiteNodeId,
    includeDescendants,
    contentServerSort,
    appliedFilters,
    searchSeq,
  );
  const createSiteNode = useCreateSiteNode();
  const updateSiteNode = useUpdateSiteNode();
  const deleteSiteNode = useDeleteSiteNode();
  const siteNodeDeleteCheck = useSiteNodeDeleteCheck();

  useToastQueryError(error, { title: '콘텐츠 목록을 불러오지 못했습니다' });
  useToastQueryError(siteNodeError, {
    title: '사이트 노드를 불러오지 못했습니다',
  });

  const listData = data?.success ? data.data : null;
  const contents = useMemo(() => listData?.items ?? [], [listData]);
  const total = listData?.total ?? 0;
  const totalPages = pageSize > 0 ? Math.ceil(total / pageSize) || 1 : 1;

  const contentIds = useMemo(() => contents.map((c) => c.id), [contents]);
  const { data: deployReqRows } = useDeployRequestsByContentIds(
    contentIds,
    !isLoading && contentIds.length > 0,
  );
  const latestDeployReqByContentId = useMemo(() => {
    const map = new Map<number, DeployLatestRequestByContentRow>();
    for (const r of deployReqRows ?? []) {
      map.set(r.contentId, r);
    }
    return map;
  }, [deployReqRows]);
  const allowedBindingTypes = allowedBindingTypesByRole(nodeForm.nodeRole);
  const appScreenBindingOptions = useMemo(
    () => listAppScreenBindingSelectOptions(),
    [],
  );
  const appScreenOptionValues = useMemo(
    () => new Set(appScreenBindingOptions.map((o) => o.value)),
    [appScreenBindingOptions],
  );
  const appScreenBindingRefTrimmed = nodeForm.bindingRef?.trim() ?? '';
  const showLegacyUnknownAppScreen =
    nodeForm.bindingType === 'APP_SCREEN' &&
    appScreenBindingRefTrimmed.length > 0 &&
    !isKnownAppScreenBindingRef(appScreenBindingRefTrimmed);
  const showKnownAppScreenNotInSelect =
    nodeForm.bindingType === 'APP_SCREEN' &&
    appScreenBindingRefTrimmed.length > 0 &&
    isKnownAppScreenBindingRef(appScreenBindingRefTrimmed) &&
    !appScreenOptionValues.has(appScreenBindingRefTrimmed);
  const selectedNode = useMemo(() => {
    if (selectedSiteNodeId == null) {
      return homeRootNode;
    }
    return (
      siteNodes.find((node) => node.id === selectedSiteNodeId) ?? homeRootNode
    );
  }, [homeRootNode, selectedSiteNodeId, siteNodes]);
  const selectedNodePath =
    selectedNode == null ? '/' : normalizeDisplayPath(selectedNode.path);
  const getContentRowId = useCallback(
    (row: ContentResponse) => String(row.id),
    [],
  );

  const sortedNodes = useMemo(
    () =>
      [...siteNodes].sort((a, b) => {
        const so = a.sortOrder - b.sortOrder;
        if (so !== 0) return so;
        return a.name.localeCompare(b.name);
      }),
    [siteNodes],
  );

  const childrenByParentId = useMemo(() => {
    const map = new Map<number | null, SiteNode[]>();
    for (const n of sortedNodes) {
      const key = n.parentId ?? null;
      const arr = map.get(key);
      if (arr == null) {
        map.set(key, [n]);
        continue;
      }
      arr.push(n);
    }
    return map;
  }, [sortedNodes]);

  const rootNodes = useMemo(
    () => childrenByParentId.get(null) ?? [],
    [childrenByParentId],
  );
  const visibleRootNodes = useMemo(
    () => rootNodes.filter((n) => isSiteTreeVisibleRole(n.nodeRole)),
    [rootNodes],
  );
  const editingNodeDescendantsCount = useMemo(() => {
    if (editingNodeId == null) {
      return 0;
    }
    let count = 0;
    const queue: SiteNode[] = [
      ...(childrenByParentId.get(editingNodeId) ?? []),
    ];
    while (queue.length > 0) {
      const n = queue.shift();
      if (n == null) {
        continue;
      }
      count += 1;
      for (const c of childrenByParentId.get(n.id) ?? []) {
        queue.push(c);
      }
    }
    return count;
  }, [childrenByParentId, editingNodeId]);

  const visibleTree = useMemo(
    () => buildVisibleTree(childrenByParentId, expandedNodeIds),
    [childrenByParentId, expandedNodeIds],
  );

  useEffect(() => {
    if (selectedSiteNodeId == null) {
      return;
    }
    const node = siteNodes.find((n) => n.id === selectedSiteNodeId);
    if (node != null && !isSiteTreeVisibleRole(node.nodeRole)) {
      setSelectedSiteNodeId(null);
      setPage(0);
    }
  }, [siteNodes, selectedSiteNodeId]);

  useEffect(() => {
    if (hasInitializedTreeExpansion.current) {
      return;
    }
    if (visibleRootNodes.length === 0) {
      return;
    }
    const initial = new Set<number>();
    for (const r of visibleRootNodes) initial.add(r.id);
    setExpandedNodeIds(initial);
    hasInitializedTreeExpansion.current = true;
  }, [visibleRootNodes]);

  useEffect(() => {
    if (allowedBindingTypes.includes(nodeForm.bindingType)) {
      return;
    }
    const fallbackBindingType = allowedBindingTypes[0];
    setNodeForm((prev) => ({
      ...prev,
      bindingType: fallbackBindingType,
      bindingRef: fallbackBindingType === 'NONE' ? null : prev.bindingRef,
    }));
  }, [allowedBindingTypes, nodeForm.bindingType]);

  useEffect(() => {
    if (nodeModalOpen) {
      return;
    }
    setCopySourceContentId(null);
  }, [nodeModalOpen]);

  useEffect(() => {
    if (total === 0) return;
    if (page >= totalPages) {
      setPage(Math.max(0, totalPages - 1));
    }
  }, [page, total, totalPages]);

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
      slugSegment: node.slugSegment,
      nodeRole: role,
      bindingType,
      bindingRef: node.bindingRef,
      bindingParams: node.bindingParams,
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
  }, [draftFilters]);

  const resetSearch = useCallback(() => {
    setPage(0);
    setDraftFilters(emptyFilters);
    setAppliedFilters(emptyFilters);
    setFiltersExpanded(false);
    setSearchSeq((n) => n + 1);
  }, [emptyFilters]);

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
    [emptyFilters, homeRootNode?.id, refetchContents, selectedSiteNodeId],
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

  return {
    page,
    setPage,
    pageSize,
    setPageSize,
    selectedSiteNodeId,
    setSelectedSiteNodeId,
    effectiveSiteNodeId,
    canManageLeafModule,
    includeDescendants,
    nodeModalOpen,
    setNodeModalOpen,
    editingNodeId,
    nodeForm,
    setNodeForm,
    isCmsCreateFixedMode,
    isPending,
    expandedNodeIds,
    setExpandedNodeIds,
    contentSorting,
    setContentSorting,
    nodeDeleteModalOpen,
    nodeDeleteCheckLoading,
    nodeDeleteConfirmText,
    setNodeDeleteConfirmText,
    nodeDeleteContext,
    siteNodes,
    isLoading,
    listError: error,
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
    openCreateModal,
    openEditModal,
    saveNode,
    openDeleteNodeModal,
    closeDeleteNodeModal,
    runDeleteNode,
    onPageSizeChange,
    onSelectSiteNode,
    filtersExpanded,
    setFiltersExpanded,
    draftFilters,
    setDraftFilters,
    appliedFilters,
    applySearch,
    resetSearch,
    includeDescendantsText,
    nodeModalTitle,
    nodeFieldClassName,
    slugFieldClassName,
    editingNodeDescendantsCount,
    canCreateSiteNodes,
    canUpdateSiteNodes,
    canDeleteSiteNodes,
    canCreateContentFlow,
    canLinkContentToStudio,
    latestDeployReqByContentId,
  };
}

export type ContentsPageModel = ReturnType<typeof useContentsPageModel>;
