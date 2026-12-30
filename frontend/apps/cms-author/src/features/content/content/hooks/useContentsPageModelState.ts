import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';

import { useContentListWithNodeFilter } from '@/features/content/content/hooks/useContents';
import { useCreateSiteNode, useDeleteSiteNode, useSiteNodeDeleteCheck, useSiteNodeTree, useUpdateSiteNode } from '@/features/content/content/hooks/useSiteNode';
import { type ContentListFilters, emptyContentListFilters } from '@/features/content/content/lib/content-list-query-params';
import { allowedBindingTypesByRole, buildVisibleTree, type ContentPageSizeOption, initialNodeForm, isSiteTreeVisibleRole, normalizeDisplayPath, PAGE_SIZE } from '@/features/content/content/lib/model/ContentsPageShared';
import { useDeployRequestsByContentIds } from '@/features/content/deploy/hooks/useDeployRequestsByContentIds';
import type { DeployLatestRequestByContentResponse } from '@/features/content/deploy/types';
import type { ContentResponse } from '@/features/content/types/types/content';
import type { SiteNode, SiteNodeUpsertRequest } from '@/features/content/types/types/site-node';
import { useRbacSession } from '@/features/system/rbac/hooks/useRbacSession';
import { useToast } from '@/shared/components/toast/ToastProvider';
import { useToastQueryError } from '@/shared/hooks/useToastQueryError';
import { useTransitionGlobalLoading } from '@/shared/lib/use-transition-global-loading';

import { isKnownAppScreenBindingRef, listAppScreenBindingSelectOptions } from '@sunset/cms-pages';
import { useQueryClient } from '@tanstack/react-query';
import type { SortingState } from '@tanstack/react-table';

export function useContentsPageModelState() {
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
    const map = new Map<number, DeployLatestRequestByContentResponse>();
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

  return { page, setPage, pageSize, setPageSize, selectedSiteNodeId, setSelectedSiteNodeId, filtersExpanded, setFiltersExpanded, searchSeq, setSearchSeq, draftFilters, setDraftFilters, appliedFilters, setAppliedFilters, nodeModalOpen, setNodeModalOpen, editingNodeId, setEditingNodeId, nodeForm, setNodeForm, isCmsCreateFixedMode, setIsCmsCreateFixedMode, copySourceContentId, setCopySourceContentId, isPending, _startTransition, expandedNodeIds, setExpandedNodeIds, contentSorting, setContentSorting, nodeDeleteModalOpen, setNodeDeleteModalOpen, nodeDeleteCheckLoading, setNodeDeleteCheckLoading, nodeDeleteConfirmText, setNodeDeleteConfirmText, nodeDeleteContext, setNodeDeleteContext, authSession, rbacSession, toast, siteNodeData, siteNodeError, data, isLoading, error, refetchContents, deployReqRows, router, queryClient, includeDescendants, emptyFilters, hasInitializedTreeExpansion, siteNodes, homeRootNode, effectiveSiteNodeId, contentFilterSiteNodeId, contentServerSort, createSiteNode, updateSiteNode, deleteSiteNode, siteNodeDeleteCheck, listData, contents, total, totalPages, contentIds, latestDeployReqByContentId, allowedBindingTypes, appScreenBindingOptions, appScreenOptionValues, appScreenBindingRefTrimmed, showLegacyUnknownAppScreen, showKnownAppScreenNotInSelect, selectedNode, selectedNodePath, getContentRowId, sortedNodes, childrenByParentId, rootNodes, visibleRootNodes, editingNodeDescendantsCount, visibleTree };
}
