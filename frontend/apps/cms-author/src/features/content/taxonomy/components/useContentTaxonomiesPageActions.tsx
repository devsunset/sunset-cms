'use client';

import { useMemo } from 'react';

import { confirmAction } from '@/shared/lib/confirm-action';

import { isValidTaxonomyNodeCode, TAXONOMY_NODE_CODE_DUP_MSG, TAXONOMY_NODE_CODE_INVALID_MSG } from '../lib/taxonomy-node-code';
import { fetchTaxonomyChildren, fetchTaxonomyNodeCodeAvailability } from '../services/content-taxonomies';
import type { TaxonomyTreeNode } from '../types';
import { groupLabel, isValidTaxonomyGroupCode, normalizeTaxonomyGroupCodeInput, parseIdsCsv, safeFetchTaxonomySearch,SelectedNode } from './taxonomy-page-helpers';
import { useContentTaxonomiesPageState } from './useContentTaxonomiesPageState';

export function useContentTaxonomiesPageActions(state: ReturnType<typeof useContentTaxonomiesPageState>) {
  const { selectedGroupId, setSelectedGroupId, includeDisabled, setExpandedIds, selected, setSelected, setContentsPage, searchText, setTreeSearchBusy, setCreateModalOpen, createParentId, setCreateParentId, setCreateCode, createName, setCreateName, setGroupModalOpen, gCode, setGCode, gName, setGName, gDesc, setGDesc, gEnabled, setGEnabled, setGroupEditOpen, groupEditDraft, setGroupEditDraft, setNodePropsOpen, nodeEditDraft, setNodeEditDraft, setTreeExpandBusy, push, canCreate, canUpdate, canDelete, qc, groupsQuery, groups, rootNodes, deleteCheckQuery, normalizedCreateCode, draftNormalizedCode, canSaveNodeEdit, canSubmitCreate, createNodeMut, updateNodeMut, deleteNodeMut, createGroupMut, updateGroupMut, deleteGroupMut } = state;
  const noTaxonomyGroups = groupsQuery.isSuccess && groups.length === 0;

  const groupOptions = useMemo(() => {
    return groups.map((g) => ({ value: String(g.id), label: groupLabel(g) }));
  }, [groups]);

  async function runTreeSearch() {
    const keyword = searchText.trim();
    if (selectedGroupId == null || keyword.length === 0) return;
    setTreeSearchBusy(true);
    try {
      const rows = await safeFetchTaxonomySearch({
        selectedGroupId,
        searchText: keyword,
        includeDisabled,
      });
      if (rows.length === 0) {
        push({ title: '검색 결과가 없습니다.', variant: 'warning' });
        return;
      }
      await expandAllTree();
      const first = rows[0];
      const ids = parseIdsCsv(first.pathIdsCsv);
      setExpandedIds((prev) => {
        const next = new Set(prev);
        for (const id of ids) next.add(id);
        return next;
      });
      setSelected({
        id: first.id,
        groupId: first.groupId,
        parentId: first.parentId,
        code: first.code,
        name: first.name,
        enabled: first.enabled,
        sortOrder: first.sortOrder ?? 0,
        childCount: first.childCount ?? 0,
        description: first.description ?? null,
      });
      setContentsPage(0);
    } catch {
      push({ title: '분류 검색에 실패했습니다.', variant: 'warning' });
    } finally {
      setTreeSearchBusy(false);
    }
  }

  function toggleExpand(id: number) {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function expandAllTree() {
    if (selectedGroupId == null || rootNodes.length === 0) return;
    setTreeExpandBusy(true);
    try {
      const nextExpanded = new Set<number>();
      const queue: TaxonomyTreeNode[] = [];
      for (const root of rootNodes) {
        if (root.childCount > 0) {
          nextExpanded.add(root.id);
          queue.push(root);
        }
      }
      while (queue.length > 0) {
        const parent = queue.shift();
        if (!parent) break;
        const children = await fetchTaxonomyChildren({
          groupId: selectedGroupId,
          parentId: parent.id,
          includeDisabled,
        });
        qc.setQueryData(['taxonomies', 'children', selectedGroupId, parent.id, includeDisabled], children);
        for (const child of children) {
          if (child.childCount > 0) {
            nextExpanded.add(child.id);
            queue.push(child);
          }
        }
      }
      setExpandedIds(nextExpanded);
    } catch {
      push({ title: '전체 펼치기에 실패했습니다.', variant: 'warning' });
    } finally {
      setTreeExpandBusy(false);
    }
  }

  function collapseAllTree() {
    setExpandedIds(new Set());
  }

  function openCreateModal(parentId: number | null) {
    if (!canCreate) return;
    setCreateParentId(parentId);
    setCreateCode('');
    setCreateName('');
    setSelectedGroupId((prev) => prev ?? groups[0]?.id ?? null);
    setCreateModalOpen(true);
  }

  function openGroupModal() {
    if (!canCreate) return;
    setGCode('');
    setGName('');
    setGDesc('');
    setGEnabled(true);
    setGroupModalOpen(true);
  }

  function openGroupEditModal() {
    if (!canUpdate) return;
    if (selectedGroupId == null) return;
    const selectedGroup = groups.find((g) => g.id === selectedGroupId);
    if (!selectedGroup) return;
    setGroupEditDraft({ ...selectedGroup });
    setGroupEditOpen(true);
  }

  function submitGroupModal() {
    if (!canCreate) return;
    const code = normalizeTaxonomyGroupCodeInput(gCode);
    const name = gName.trim();
    if (!isValidTaxonomyGroupCode(code) || !name) return;
    const description = gDesc.trim().length > 0 ? gDesc.trim() : null;
    createGroupMut.mutate({ code, name, description, enabled: gEnabled });
  }

  async function onSaveGroupEdit() {
    if (!canUpdate) return;
    if (groupEditDraft == null) return;
    const code = normalizeTaxonomyGroupCodeInput(groupEditDraft.code);
    const name = groupEditDraft.name.trim();
    if (!isValidTaxonomyGroupCode(code) || name.length === 0) {
      push({ title: '그룹 코드/표시명을 확인하세요.', variant: 'warning' });
      return;
    }
    const description =
      groupEditDraft.description != null && groupEditDraft.description.trim().length > 0
        ? groupEditDraft.description.trim()
        : null;
    const updated = await updateGroupMut.mutateAsync({
      id: groupEditDraft.id,
      body: {
        code,
        name,
        description,
        enabled: groupEditDraft.enabled,
        sortOrder: Number.isFinite(groupEditDraft.sortOrder) ? groupEditDraft.sortOrder : 0,
      },
    });
    setGroupEditDraft(updated);
    setSelectedGroupId(updated.id);
  }

  async function onHardDeleteGroup() {
    if (!canDelete) return;
    if (groupEditDraft == null) return;
    const ok = await confirmAction(
      '이 그룹을 삭제하시겠습니까?\n(하위 분류/매핑이 없을 때만 삭제됩니다. 콘텐츠는 삭제되지 않습니다.)',
    );
    if (!ok) return;
    await deleteGroupMut.mutateAsync({ id: groupEditDraft.id, hard: true });
    push({ title: '그룹을 삭제했습니다.', variant: 'success' });
    setGroupEditOpen(false);
    setGroupEditDraft(null);
    if (selectedGroupId === groupEditDraft.id) {
      setSelectedGroupId(null);
      setSelected(null);
      setExpandedIds(new Set());
    }
    // 삭제된 그룹의 root/children 쿼리를 무효화하면 404 재조회가 발생하므로 캐시에서 제거만 한다.
    qc.removeQueries({ queryKey: ['taxonomies', 'root', groupEditDraft.id] });
    qc.removeQueries({ queryKey: ['taxonomies', 'children', groupEditDraft.id] });
    qc.removeQueries({ queryKey: ['taxonomies', 'contents', groupEditDraft.id] });
    await qc.invalidateQueries({ queryKey: ['taxonomies', 'groups'] });
  }

  function openNodePropsEditor(node: TaxonomyTreeNode) {
    if (!canUpdate) return;
    const next: SelectedNode = {
      ...node,
      description: selected?.id === node.id ? (selected.description ?? null) : null,
    };
    setSelected(next);
    setNodeEditDraft({ ...next });
    setNodePropsOpen(true);
  }

  async function onSubmitCreate() {
    if (!canCreate) return;
    if (selectedGroupId == null) return;
    const code = normalizedCreateCode;
    const name = createName.trim();
    if (!code || !name || !canSubmitCreate) return;
    if (!isValidTaxonomyNodeCode(code)) {
      push({ title: TAXONOMY_NODE_CODE_INVALID_MSG, variant: 'warning' });
      return;
    }
    try {
      const check = await fetchTaxonomyNodeCodeAvailability({ groupId: selectedGroupId, code });
      if (check.duplicate) {
        push({ title: TAXONOMY_NODE_CODE_DUP_MSG, variant: 'warning' });
        return;
      }
    } catch {
      /* 프리체크 실패 시 생성 요청으로 위임(서버가 중복 검증) */
    }
    const created = await createNodeMut.mutateAsync({
      groupId: selectedGroupId,
      parentId: createParentId,
      code,
      name,
      enabled: true,
    });
    if (createParentId != null) {
      setExpandedIds((prev) => new Set(prev).add(createParentId));
    }
    setSelected({
      id: created.id,
      groupId: created.groupId,
      parentId: created.parentId,
      code: created.code,
      name: created.name,
      enabled: created.enabled,
      sortOrder: created.sortOrder ?? 0,
      childCount: created.childCount ?? 0,
      description: created.description ?? null,
    });
    setContentsPage(0);
    setCreateModalOpen(false);
  }

  async function onSaveNodeEdit() {
    if (!canUpdate) return;
    if (selectedGroupId == null || nodeEditDraft == null || !canSaveNodeEdit) return;
    const code = draftNormalizedCode;
    try {
      const check = await fetchTaxonomyNodeCodeAvailability({
        groupId: selectedGroupId,
        code,
        excludeNodeId: nodeEditDraft.id,
      });
      if (check.duplicate) {
        push({ title: TAXONOMY_NODE_CODE_DUP_MSG, variant: 'warning' });
        return;
      }
    } catch {
      /* 프리체크 실패 시 저장 요청으로 위임 */
    }
    await updateNodeMut.mutateAsync({
      id: nodeEditDraft.id,
      body: {
        code,
        name: nodeEditDraft.name,
        description: nodeEditDraft.description ?? null,
        enabled: nodeEditDraft.enabled,
        sortOrder: nodeEditDraft.sortOrder,
      },
    });
    setSelected({
      ...nodeEditDraft,
      code,
      name: nodeEditDraft.name.trim(),
      description: nodeEditDraft.description ?? null,
    });
    setNodeEditDraft(null);
    setNodePropsOpen(false);
  }

  async function onHardDeleteNodeFromEdit() {
    if (!canDelete) return;
    if (selectedGroupId == null || nodeEditDraft == null) return;
    const check = deleteCheckQuery.data ?? (await deleteCheckQuery.refetch()).data;
    const hardDelete = check?.canHardDelete === true;
    const ok = await confirmAction(
      '이 분류를 삭제하시겠습니까?',
    );
    if (!ok) return;
    await deleteNodeMut.mutateAsync({ groupId: selectedGroupId, id: nodeEditDraft.id, hard: hardDelete });
    setNodeEditDraft(null);
    setNodePropsOpen(false);
  }

  const canSubmitGroup =
    gName.trim().length > 0 && isValidTaxonomyGroupCode(normalizeTaxonomyGroupCodeInput(gCode));
  const gCodeLooksInvalid = gCode.length > 0 && !isValidTaxonomyGroupCode(normalizeTaxonomyGroupCodeInput(gCode));
  const editGroupCodeLooksInvalid =
    groupEditDraft != null &&
    groupEditDraft.code.length > 0 &&
    !isValidTaxonomyGroupCode(normalizeTaxonomyGroupCodeInput(groupEditDraft.code));
  const canSaveGroupEdit =
    groupEditDraft != null &&
    groupEditDraft.name.trim().length > 0 &&
    isValidTaxonomyGroupCode(normalizeTaxonomyGroupCodeInput(groupEditDraft.code));

  const deletePreviewForEdit =
    selected?.id === nodeEditDraft?.id && deleteCheckQuery.data
      ? {
          childCount: deleteCheckQuery.data.childCount,
          mappingCount: deleteCheckQuery.data.mappingCount,
        }
      : null;

  return { noTaxonomyGroups, groupOptions, canSubmitGroup, gCodeLooksInvalid, editGroupCodeLooksInvalid, canSaveGroupEdit, deletePreviewForEdit, runTreeSearch, toggleExpand, expandAllTree, collapseAllTree, openCreateModal, openGroupModal, openGroupEditModal, submitGroupModal, onSaveGroupEdit, onHardDeleteGroup, openNodePropsEditor, onSubmitCreate, onSaveNodeEdit, onHardDeleteNodeFromEdit };
}
