'use client';

import { useEffect, useMemo, useRef, useState } from 'react';

import { useSystemAdminHeaderSetActions } from '@/features/admin-layout/lib/context/SystemAdminHeaderActionsContext';
import { canPermission, useRbacSession } from '@/features/system/rbac/hooks/useRbacSession';
import { useToast } from '@/shared/components/toast/ToastProvider';

import { isValidTaxonomyNodeCode, normalizeTaxonomyNodeCodeInput, TAXONOMY_NODE_CODE_INVALID_MSG } from '../lib/taxonomy-node-code';
import { createTaxonomyGroup, createTaxonomyNode, deleteTaxonomyGroup, deleteTaxonomyNode, fetchTaxonomyGroups, fetchTaxonomyNodeDeleteCheck, fetchTaxonomyRoot, moveTaxonomyNode, updateTaxonomyGroup, updateTaxonomyNode } from '../services/content-taxonomies';
import type { TaxonomyGroup, TaxonomyNodeUpsert, TaxonomyTreeNode } from '../types';
import { buildSelectedNodePathText, pickDefaultGroupId, safeFetchTaxonomyContents,SelectedNode } from './taxonomy-page-helpers';

import { PointerSensor, useSensor, useSensors } from '@dnd-kit/core';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

export function useContentTaxonomiesPageState() {
  const { session: rbacSession, loading: sessionLoading } = useRbacSession();
  const canRead = canPermission(rbacSession, 'TAXONOMY', 'READ');
  const queryEnabled = !sessionLoading && canRead;
  const canCreate = canPermission(rbacSession, 'TAXONOMY', 'CREATE');
  const canUpdate = canPermission(rbacSession, 'TAXONOMY', 'UPDATE');
  const canDelete = canPermission(rbacSession, 'TAXONOMY', 'DELETE');
  const setHeaderActions = useSystemAdminHeaderSetActions();
  const qc = useQueryClient();
  const { push } = useToast();

  const [selectedGroupId, setSelectedGroupId] = useState<number | null>(null);
  const [includeDisabled, setIncludeDisabled] = useState(false);
  const [expandedIds, setExpandedIds] = useState<Set<number>>(new Set());
  const [selected, setSelected] = useState<SelectedNode | null>(null);
  const [contentsPage, setContentsPage] = useState(0);
  const contentsSize = 20;
  const [searchText, setSearchText] = useState('');
  const [treeSearchBusy, setTreeSearchBusy] = useState(false);
  const [treeHeaderCompact, setTreeHeaderCompact] = useState(false);
  const treeHeaderRef = useRef<HTMLDivElement | null>(null);

  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [createParentId, setCreateParentId] = useState<number | null>(null);
  const [createCode, setCreateCode] = useState('');
  const [createName, setCreateName] = useState('');

  const [groupModalOpen, setGroupModalOpen] = useState(false);
  const [gCode, setGCode] = useState('');
  const [gName, setGName] = useState('');
  const [gDesc, setGDesc] = useState('');
  const [gEnabled, setGEnabled] = useState(true);
  const [groupEditOpen, setGroupEditOpen] = useState(false);
  const [groupEditDraft, setGroupEditDraft] = useState<TaxonomyGroup | null>(null);

  const [nodePropsOpen, setNodePropsOpen] = useState(false);
  const [nodeEditDraft, setNodeEditDraft] = useState<SelectedNode | null>(null);

  const [mappingIncludeDescendants, setMappingIncludeDescendants] = useState(false);
  const [treeExpandBusy, setTreeExpandBusy] = useState(false);

  const groupsQuery = useQuery({
    queryKey: ['taxonomies', 'groups'],
    queryFn: () => fetchTaxonomyGroups(),
    enabled: queryEnabled,
    staleTime: 60_000,
  });
  const groups = useMemo(() => groupsQuery.data ?? [], [groupsQuery.data]);

  useEffect(() => {
    setHeaderActions(null);
    return () => setHeaderActions(null);
  }, [setHeaderActions]);

  useEffect(() => {
    if (groupsQuery.isFetching) return;
    // 선택 그룹이 삭제 등으로 목록에서 사라졌으면 stale id로 root를 조회하지 않도록 첫 그룹으로 옮긴다.
    if (selectedGroupId != null && groupsQuery.isSuccess && !groups.some((g) => g.id === selectedGroupId)) {
      setSelectedGroupId(groups[0]?.id ?? null);
      setSelected(null);
      setExpandedIds(new Set());
      return;
    }
    const next = pickDefaultGroupId(selectedGroupId, groups);
    if (next != null) setSelectedGroupId(next);
  }, [groups, groupsQuery.isFetching, groupsQuery.isSuccess, selectedGroupId]);

  useEffect(() => {
    setContentsPage(0);
  }, [mappingIncludeDescendants, selected?.id]);

  useEffect(() => {
    setSearchText('');
  }, [selectedGroupId]);

  useEffect(() => {
    const containerEl = treeHeaderRef.current;
    if (containerEl == null || typeof ResizeObserver === 'undefined') return;
    const recalc = () => {
      const containerWidth = containerEl.clientWidth;
      // 패널 실제 폭 기준으로만 판단해서 동작을 고정한다.
      setTreeHeaderCompact(containerWidth < 560);
    };
    const observer = new ResizeObserver(() => {
      recalc();
    });
    observer.observe(containerEl);
    recalc();
    return () => observer.disconnect();
  }, []);

  const rootQuery = useQuery({
    queryKey: ['taxonomies', 'root', selectedGroupId, includeDisabled],
    queryFn: () => {
      if (selectedGroupId == null) return Promise.resolve([] as TaxonomyTreeNode[]);
      return fetchTaxonomyRoot({ groupId: selectedGroupId, includeDisabled });
    },
    enabled: queryEnabled && selectedGroupId != null,
    staleTime: 30_000,
  });

  const rootNodes = useMemo(() => rootQuery.data ?? [], [rootQuery.data]);
  const groupIdForTree = selectedGroupId ?? 0;
  const selectedNodePathText = useMemo(
    () =>
      buildSelectedNodePathText({
        selected,
        rootNodes,
        selectedGroupId,
        expandedIds,
        getChildren: (parentId) =>
          qc.getQueryData<TaxonomyTreeNode[]>(['taxonomies', 'children', selectedGroupId, parentId, includeDisabled]),
      }),
    [expandedIds, includeDisabled, qc, rootNodes, selected, selectedGroupId],
  );

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }));

  const moveMut = useMutation({
    mutationFn: (p: { id: number; parentId: number | null; sortOrder: number }) =>
      moveTaxonomyNode({ groupId: groupIdForTree, id: p.id, parentId: p.parentId, sortOrder: p.sortOrder }),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['taxonomies', 'root', selectedGroupId] });
      await qc.invalidateQueries({ queryKey: ['taxonomies', 'children', selectedGroupId] });
    },
    onError: () => push({ title: '정렬 변경에 실패했습니다.', variant: 'destructive' }),
  });

  const deleteCheckQuery = useQuery({
    queryKey: ['taxonomies', 'delete-check', selectedGroupId, selected?.id],
    queryFn: () => {
      if (selectedGroupId == null || selected == null) {
        throw new Error('선택된 노드가 없습니다.');
      }
      return fetchTaxonomyNodeDeleteCheck({ groupId: selectedGroupId, id: selected.id });
    },
    enabled: queryEnabled && selectedGroupId != null && selected != null,
    staleTime: 5_000,
  });

  const contentsQuery = useQuery({
    queryKey: ['taxonomies', 'contents', selectedGroupId, selected?.id, contentsPage, mappingIncludeDescendants],
    queryFn: () =>
      safeFetchTaxonomyContents({
        selectedGroupId,
        selected,
        contentsPage,
        contentsSize,
        includeDescendants: mappingIncludeDescendants,
      }),
    enabled: queryEnabled && selectedGroupId != null && selected != null,
    staleTime: 5_000,
  });

  const normalizedCreateCode = useMemo(() => normalizeTaxonomyNodeCodeInput(createCode), [createCode]);
  const createCodeValid = isValidTaxonomyNodeCode(normalizedCreateCode);

  const draftNormalizedCode = useMemo(
    () => (nodeEditDraft == null ? '' : normalizeTaxonomyNodeCodeInput(nodeEditDraft.code)),
    [nodeEditDraft],
  );
  const draftCodeValid = nodeEditDraft != null && isValidTaxonomyNodeCode(draftNormalizedCode);
  const draftCodeFeedback =
    nodeEditDraft != null && draftNormalizedCode.length > 0 && !draftCodeValid ? TAXONOMY_NODE_CODE_INVALID_MSG : null;
  const canSaveNodeEdit =
    nodeEditDraft != null &&
    selectedGroupId != null &&
    nodeEditDraft.name.trim().length > 0 &&
    draftCodeValid;

  const createNameOk = createName.trim().length > 0;
  const createCodeFeedback =
    normalizedCreateCode.length > 0 && !createCodeValid ? TAXONOMY_NODE_CODE_INVALID_MSG : null;

  /** 코드는 1자 이상이면 생성 가능(형식은 제출 시 검증). 그룹·표시명 필수. */
  const canSubmitCreate =
    selectedGroupId != null && createNameOk && normalizedCreateCode.length >= 1;

  const createNodeMut = useMutation({
    mutationFn: createTaxonomyNode,
    onSuccess: async () => {
      push({ title: '분류를 생성했습니다.', variant: 'success' });
      await qc.invalidateQueries({ queryKey: ['taxonomies', 'root', selectedGroupId] });
      await qc.invalidateQueries({ queryKey: ['taxonomies', 'children', selectedGroupId] });
    },
    onError: (err: unknown) => {
      const msg = err instanceof Error ? err.message : '분류 생성에 실패했습니다.';
      push({ title: msg, variant: 'destructive' });
    },
  });

  const updateNodeMut = useMutation({
    mutationFn: ({ id, body }: { id: number; body: TaxonomyNodeUpsert }) => updateTaxonomyNode(id, body),
    onSuccess: async () => {
      push({ title: '저장했습니다.', variant: 'success' });
      await qc.invalidateQueries({ queryKey: ['taxonomies', 'root', selectedGroupId] });
      await qc.invalidateQueries({ queryKey: ['taxonomies', 'children', selectedGroupId] });
      await qc.invalidateQueries({ queryKey: ['taxonomies', 'contents', selectedGroupId] });
    },
    onError: (err: unknown) => {
      const msg = err instanceof Error ? err.message : '저장에 실패했습니다.';
      push({ title: msg, variant: 'destructive' });
    },
  });

  const deleteNodeMut = useMutation({
    mutationFn: (p: { groupId: number; id: number; hard?: boolean }) => deleteTaxonomyNode(p),
    onSuccess: async () => {
      push({ title: '삭제 처리했습니다.', variant: 'success' });
      setSelected(null);
      await qc.invalidateQueries({ queryKey: ['taxonomies', 'root', selectedGroupId] });
      await qc.invalidateQueries({ queryKey: ['taxonomies', 'children', selectedGroupId] });
    },
    onError: () => push({ title: '삭제에 실패했습니다.', variant: 'destructive' }),
  });

  const createGroupMut = useMutation({
    mutationFn: (body: { code: string; name: string; description: string | null; enabled: boolean }) =>
      createTaxonomyGroup({
        code: body.code,
        name: body.name,
        description: body.description,
        enabled: body.enabled,
      }),
    onSuccess: async (created) => {
      push({ title: '분류 그룹을 만들었습니다.', variant: 'success' });
      await qc.invalidateQueries({ queryKey: ['taxonomies', 'groups'] });
      setSelectedGroupId(created.id);
      setSelected(null);
      setExpandedIds(new Set());
      setContentsPage(0);
      setGroupModalOpen(false);
      setGCode('');
      setGName('');
      setGDesc('');
      setGEnabled(true);
    },
    onError: async (err: unknown) => {
      const msg = err instanceof Error ? err.message : '그룹 생성에 실패했습니다.';
      push({ title: msg, variant: 'destructive' });
      await qc.invalidateQueries({ queryKey: ['taxonomies', 'groups'] });
    },
  });

  const updateGroupMut = useMutation({
    mutationFn: (p: {
      id: number;
      body: { code: string; name: string; description: string | null; enabled: boolean; sortOrder: number };
    }) => updateTaxonomyGroup(p.id, p.body),
    onSuccess: async (updated) => {
      push({ title: '그룹을 저장했습니다.', variant: 'success' });
      setGroupEditDraft(updated);
      await qc.invalidateQueries({ queryKey: ['taxonomies', 'groups'] });
    },
    onError: (err: unknown) => {
      const msg = err instanceof Error ? err.message : '그룹 저장에 실패했습니다.';
      push({ title: msg, variant: 'destructive' });
    },
  });

  const deleteGroupMut = useMutation({
    mutationFn: (p: { id: number; hard: boolean }) => deleteTaxonomyGroup({ id: p.id, hard: p.hard }),
    onError: (err: unknown) => {
      const msg = err instanceof Error ? err.message : '그룹 삭제 처리에 실패했습니다.';
      push({ title: msg, variant: 'destructive' });
    },
  });

  return { selectedGroupId, setSelectedGroupId, includeDisabled, setIncludeDisabled, expandedIds, setExpandedIds, selected, setSelected, contentsPage, setContentsPage, searchText, setSearchText, treeSearchBusy, setTreeSearchBusy, treeHeaderCompact, setTreeHeaderCompact, createModalOpen, setCreateModalOpen, createParentId, setCreateParentId, createCode, setCreateCode, createName, setCreateName, groupModalOpen, setGroupModalOpen, gCode, setGCode, gName, setGName, gDesc, setGDesc, gEnabled, setGEnabled, groupEditOpen, setGroupEditOpen, groupEditDraft, setGroupEditDraft, nodePropsOpen, setNodePropsOpen, nodeEditDraft, setNodeEditDraft, mappingIncludeDescendants, setMappingIncludeDescendants, treeExpandBusy, setTreeExpandBusy, rbacSession, sessionLoading, push, canRead, queryEnabled, canCreate, canUpdate, canDelete, setHeaderActions, qc, contentsSize, treeHeaderRef, groupsQuery, groups, rootQuery, rootNodes, groupIdForTree, selectedNodePathText, sensors, moveMut, deleteCheckQuery, contentsQuery, normalizedCreateCode, createCodeValid, draftNormalizedCode, draftCodeValid, draftCodeFeedback, canSaveNodeEdit, createNameOk, createCodeFeedback, canSubmitCreate, createNodeMut, updateNodeMut, deleteNodeMut, createGroupMut, updateGroupMut, deleteGroupMut };
}
