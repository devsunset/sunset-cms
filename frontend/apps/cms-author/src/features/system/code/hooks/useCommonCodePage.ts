'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';

import {
  useCommonCodeGroups,
  useCommonCodeItems,
  useCreateCommonCodeGroup,
  useCreateCommonCodeItem,
  useDeleteCommonCodeGroup,
  useDeleteCommonCodeItem,
  usePatchCommonCodeGroup,
  usePatchCommonCodeItem,
  useReorderCommonCodeGroups,
  useReorderCommonCodeItems,
} from '@/features/system/code/hooks/useCommonCodeAdmin';
import { MAX_DRAG_TOTAL } from '@/features/system/code/lib/common-code-page-constants';
import {
  createGroupFlow,
  createItemFlow,
  editGroupFlow,
  editItemFlow,
  fireAndForget,
  handleGroupDragEnd,
  handleItemDragEnd,
} from '@/features/system/code/lib/common-code-page-flows';
import type {
  CommonCodeGroupResponse,
  CommonCodeItemPathSegment,
  CommonCodeItemResponse,
} from '@/features/system/code/types';
import {
  emptyCommonCodeGroupDraft,
  emptyCommonCodeItemDraft,
} from '@/features/system/code/types';
import {
  canPermission,
  useRbacSession,
} from '@/features/system/rbac/hooks/useRbacSession';
import { useToast } from '@/shared/components/toast/ToastProvider';
import { confirmAction } from '@/shared/lib/confirm-action';

import type { DragEndEvent } from '@dnd-kit/core';
import { PointerSensor, useSensor, useSensors } from '@dnd-kit/core';

function isListOrderDirty<T extends { id: number }>(
  dragEnabled: boolean,
  sorted: readonly T[],
  server: readonly T[],
): boolean {
  if (!dragEnabled || server.length === 0) return false;
  if (sorted.length !== server.length) return true;
  return sorted.some((row, i) => row.id !== server.at(i)?.id);
}

export function useCommonCodePage() {
  const { push } = useToast();
  const { session, loading } = useRbacSession();
  const canRead = canPermission(session, 'COMMON_CODE', 'READ');
  const canCreate = canPermission(session, 'COMMON_CODE', 'CREATE');
  const canUpdate = canPermission(session, 'COMMON_CODE', 'UPDATE');
  const canDelete = canPermission(session, 'COMMON_CODE', 'DELETE');
  // systemOnly 행 보호는 데이터 범위 성격이라 SUPER_ADMIN 표시 조건을 유지한다.
  const isSuperAdmin = session?.superAdmin === true;

  const [groupSearch, setGroupSearch] = useState('');
  const queryEnabled = !loading && canRead;
  const groupsQuery = useCommonCodeGroups(
    {
      searchText: groupSearch,
      page: 0,
      size: MAX_DRAG_TOTAL,
    },
    { enabled: queryEnabled },
  );
  const groups = useMemo(
    () => groupsQuery.data?.items ?? [],
    [groupsQuery.data],
  );
  const totalGroups = groupsQuery.data?.total ?? 0;

  const [selectedGroupId, setSelectedGroupId] = useState<number | null>(null);
  const selectedGroup = useMemo(
    () => groups.find((g) => g.id === selectedGroupId) ?? null,
    [groups, selectedGroupId],
  );

  const [itemPath, setItemPath] = useState<CommonCodeItemPathSegment[]>([]);
  const parentId = itemPath.length > 0 ? (itemPath.at(-1)?.id ?? null) : null;

  const itemsQuery = useCommonCodeItems(
    { groupId: selectedGroupId ?? 0, parentId },
    { enabled: queryEnabled && selectedGroupId != null },
  );
  const items = useMemo(() => itemsQuery.data ?? [], [itemsQuery.data]);

  useEffect(() => {
    setItemPath([]);
  }, [selectedGroupId]);

  useEffect(() => {
    if (selectedGroupId == null) return;
    const stillExists = groups.some((g) => g.id === selectedGroupId);
    if (!stillExists) {
      setSelectedGroupId(null);
      setItemPath([]);
    }
  }, [groups, selectedGroupId]);

  const codeBreadcrumbPrimary = useMemo(() => {
    if (selectedGroup == null) return '';
    const codes = itemPath.map((s) => s.code);
    if (codes.length === 0) return selectedGroup.groupKey;
    return [selectedGroup.groupKey, ...codes].join(' > ');
  }, [selectedGroup, itemPath]);

  /** 코드 경로와 동일 단계의 표시명 (그룹명 > 코드명 > …) */
  const codeBreadcrumbNames = useMemo(() => {
    if (selectedGroup == null) return '';
    const names = itemPath.map((s) => s.name);
    if (names.length === 0) return selectedGroup.groupName;
    return [selectedGroup.groupName, ...names].join(' > ');
  }, [selectedGroup, itemPath]);

  const goToCodeRoot = useCallback(() => {
    setItemPath([]);
  }, []);

  const goToCodeParent = useCallback(() => {
    setItemPath((prev) => (prev.length === 0 ? prev : prev.slice(0, -1)));
  }, []);

  const navigateToItemChildren = useCallback((item: CommonCodeItemResponse) => {
    setItemPath((prev) => [
      ...prev,
      { id: item.id, code: item.code, name: item.name },
    ]);
  }, []);

  const reorderGroupsMutation = useReorderCommonCodeGroups();
  const reorderItemsMutation = useReorderCommonCodeItems();

  const groupListUnfiltered = groupSearch.trim() === '';

  const [sortGroups, setSortGroups] = useState<CommonCodeGroupResponse[]>([]);
  // 드래그 정렬은 COMMON_CODE:UPDATE 보유자면 가능하다(최고 관리자 전용 아님).
  const dragGroupsEnabled =
    canUpdate &&
    groupListUnfiltered &&
    totalGroups > 0 &&
    totalGroups <= MAX_DRAG_TOTAL;
  useEffect(() => {
    setSortGroups(dragGroupsEnabled ? groups : []);
  }, [dragGroupsEnabled, groups]);

  const groupSensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
  );
  const onGroupDragEnd = useCallback(
    (e: DragEndEvent) => {
      handleGroupDragEnd({
        e,
        dragEnabled: dragGroupsEnabled,
        sortGroups,
        setSortGroups,
      });
    },
    [dragGroupsEnabled, sortGroups],
  );

  const groupsOrderDirty = useMemo(
    () => isListOrderDirty(dragGroupsEnabled, sortGroups, groups),
    [dragGroupsEnabled, sortGroups, groups],
  );

  const onSaveGroupOrder = useCallback(() => {
    if (!canUpdate) return;
    if (!groupsOrderDirty) return;
    fireAndForget(
      (async () => {
        const ok = await confirmAction('그룹 순번을 저장하시겠습니까?');
        if (!ok) {
          return;
        }
        reorderGroupsMutation.mutate(
          sortGroups.map((x) => x.id),
          {
            onSuccess: () =>
              push({ title: '그룹 순번을 저장했습니다.', variant: 'success' }),
            onError: () => {
              setSortGroups(groups);
              push({ title: '그룹 순서 저장 실패', variant: 'destructive' });
            },
          },
        );
      })(),
    );
  }, [
    canUpdate,
    groupsOrderDirty,
    sortGroups,
    groups,
    reorderGroupsMutation,
    push,
  ]);

  const [sortItems, setSortItems] = useState<CommonCodeItemResponse[]>([]);
  const dragItemsEnabled =
    canUpdate && items.length > 0 && items.length <= MAX_DRAG_TOTAL;
  useEffect(() => {
    setSortItems(dragItemsEnabled ? items : []);
  }, [dragItemsEnabled, items]);

  const itemSensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
  );
  const onItemDragEnd = useCallback(
    (e: DragEndEvent) => {
      handleItemDragEnd({
        e,
        dragEnabled: dragItemsEnabled,
        sortItems,
        setSortItems,
      });
    },
    [dragItemsEnabled, sortItems],
  );

  const itemsOrderDirty = useMemo(
    () => isListOrderDirty(dragItemsEnabled, sortItems, items),
    [dragItemsEnabled, sortItems, items],
  );

  const onSaveItemOrder = useCallback(() => {
    if (!canUpdate) return;
    if (selectedGroupId == null || !itemsOrderDirty) return;
    fireAndForget(
      (async () => {
        const ok = await confirmAction('코드 순서를 저장하시겠습니까?');
        if (!ok) {
          return;
        }
        reorderItemsMutation.mutate(
          {
            groupId: selectedGroupId,
            parentId,
            orderedIds: sortItems.map((x) => x.id),
          },
          {
            onSuccess: () =>
              push({ title: '순서를 저장했습니다.', variant: 'success' }),
            onError: () => {
              setSortItems(items);
              push({ title: '코드 순서 저장 실패', variant: 'destructive' });
            },
          },
        );
      })(),
    );
  }, [
    canUpdate,
    selectedGroupId,
    parentId,
    sortItems,
    itemsOrderDirty,
    items,
    reorderItemsMutation,
    push,
  ]);

  const createGroupMutation = useCreateCommonCodeGroup();
  const patchGroupMutation = usePatchCommonCodeGroup();
  const createItemMutation = useCreateCommonCodeItem();
  const patchItemMutation = usePatchCommonCodeItem();
  const deleteGroupMutation = useDeleteCommonCodeGroup();
  const deleteItemMutation = useDeleteCommonCodeItem();

  const [createGroupOpen, setCreateGroupOpen] = useState(false);
  const [createItemOpen, setCreateItemOpen] = useState(false);
  const [groupDraft, setGroupDraft] = useState(() =>
    emptyCommonCodeGroupDraft(),
  );
  const [itemDraft, setItemDraft] = useState(() => emptyCommonCodeItemDraft());

  const closeCreateGroupModal = useCallback(() => {
    setCreateGroupOpen(false);
    setGroupDraft(emptyCommonCodeGroupDraft());
  }, []);

  const openCreateGroupModal = useCallback(() => {
    setGroupDraft(emptyCommonCodeGroupDraft());
    setCreateGroupOpen(true);
  }, []);

  const closeCreateItemModal = useCallback(() => {
    setCreateItemOpen(false);
    setItemDraft(emptyCommonCodeItemDraft());
  }, []);

  const openCreateItemModal = useCallback(() => {
    setItemDraft(emptyCommonCodeItemDraft());
    setCreateItemOpen(true);
  }, []);

  const [editGroupOpen, setEditGroupOpen] = useState(false);
  const [editGroupId, setEditGroupId] = useState<number | null>(null);
  const [groupEditDraft, setGroupEditDraft] = useState(() =>
    emptyCommonCodeGroupDraft(),
  );

  const closeEditGroupModal = useCallback(() => {
    setEditGroupOpen(false);
    setEditGroupId(null);
    setGroupEditDraft(emptyCommonCodeGroupDraft());
  }, []);

  const openEditGroupModal = useCallback((g: CommonCodeGroupResponse) => {
    setEditGroupId(g.id);
    setGroupEditDraft({
      groupKey: g.groupKey,
      groupName: g.groupName,
      description: g.description ?? '',
      enabled: g.enabled,
      codeDivision: g.codeDivision,
    });
    setEditGroupOpen(true);
  }, []);

  const [editItemOpen, setEditItemOpen] = useState(false);
  const [editItemId, setEditItemId] = useState<number | null>(null);
  const [itemEditDraft, setItemEditDraft] = useState(() =>
    emptyCommonCodeItemDraft(),
  );

  const closeEditItemModal = useCallback(() => {
    setEditItemOpen(false);
    setEditItemId(null);
    setItemEditDraft(emptyCommonCodeItemDraft());
  }, []);

  const openEditItemModal = useCallback((i: CommonCodeItemResponse) => {
    setEditItemId(i.id);
    setItemEditDraft({
      code: i.code,
      name: i.name,
      description: i.description ?? '',
      enabled: i.enabled,
      attr1: i.attr1 ?? '',
      attr2: i.attr2 ?? '',
      attr3: i.attr3 ?? '',
      attr4: i.attr4 ?? '',
      attr5: i.attr5 ?? '',
      attr6: i.attr6 ?? '',
      attr7: i.attr7 ?? '',
    });
    setEditItemOpen(true);
  }, []);

  const onCreateGroup = () => {
    fireAndForget(
      createGroupFlow({
        canCreate,
        draft: groupDraft,
        confirm: confirmAction,
        mutateAsync: createGroupMutation.mutateAsync,
        onWarn: (title, description) =>
          push({ title, description, variant: 'warning' }),
        onSuccess: (g) => {
          push({ title: '생성했습니다.', variant: 'success' });
          closeCreateGroupModal();
          setSelectedGroupId(g.id);
        },
        onError: (err) =>
          push({
            title: '생성 실패',
            description: err instanceof Error ? err.message : String(err),
            variant: 'destructive',
          }),
      }),
    );
  };

  const onCreateItem = () => {
    fireAndForget(
      createItemFlow({
        canCreate,
        selectedGroupId,
        parentId,
        draft: itemDraft,
        confirm: confirmAction,
        mutateAsync: createItemMutation.mutateAsync,
        onWarn: (title, description) =>
          push({ title, description, variant: 'warning' }),
        onSuccess: () => {
          push({ title: '생성했습니다.', variant: 'success' });
          closeCreateItemModal();
        },
        onError: (err) =>
          push({
            title: '생성 실패',
            description: err instanceof Error ? err.message : String(err),
            variant: 'destructive',
          }),
      }),
    );
  };

  const onSaveGroupEdit = () => {
    if (editGroupId == null) return;
    fireAndForget(
      editGroupFlow({
        canUpdate,
        id: editGroupId,
        draft: groupEditDraft,
        confirm: confirmAction,
        mutateAsync: patchGroupMutation.mutateAsync,
        onWarn: (title, description) =>
          push({ title, description, variant: 'warning' }),
        onSuccess: () => {
          push({ title: '저장했습니다.', variant: 'success' });
          closeEditGroupModal();
        },
        onError: (err) =>
          push({
            title: '저장 실패',
            description: err instanceof Error ? err.message : String(err),
            variant: 'destructive',
          }),
      }),
    );
  };

  const onSaveItemEdit = () => {
    if (editItemId == null) return;
    fireAndForget(
      editItemFlow({
        canUpdate,
        id: editItemId,
        draft: itemEditDraft,
        confirm: confirmAction,
        mutateAsync: patchItemMutation.mutateAsync,
        onWarn: (title, description) =>
          push({ title, description, variant: 'warning' }),
        onSuccess: () => {
          push({ title: '저장했습니다.', variant: 'success' });
          closeEditItemModal();
        },
        onError: (err) =>
          push({
            title: '저장 실패',
            description: err instanceof Error ? err.message : String(err),
            variant: 'destructive',
          }),
      }),
    );
  };

  const onDeleteGroupEdit = () => {
    if (!canDelete || editGroupId == null) return;
    fireAndForget(
      (async () => {
        const ok = await confirmAction(
          '이 그룹을 삭제하시겠습니까?\n코드가 남아 있는 그룹은 삭제할 수 없습니다.',
        );
        if (!ok) return;
        try {
          await deleteGroupMutation.mutateAsync(editGroupId);
          push({ title: '그룹을 삭제했습니다.', variant: 'success' });
          if (selectedGroupId === editGroupId) {
            setSelectedGroupId(null);
            setItemPath([]);
          }
          closeEditGroupModal();
        } catch (err) {
          push({
            title: '그룹 삭제 실패',
            description: err instanceof Error ? err.message : String(err),
            variant: 'destructive',
          });
        }
      })(),
    );
  };

  const onDeleteItemEdit = () => {
    if (!canDelete || editItemId == null) return;
    fireAndForget(
      (async () => {
        const ok = await confirmAction(
          '이 코드를 삭제하시겠습니까?\n하위 코드가 있거나 사용 중인 코드는 삭제할 수 없습니다.',
        );
        if (!ok) return;
        try {
          await deleteItemMutation.mutateAsync({
            id: editItemId,
            groupId: selectedGroupId,
          });
          push({ title: '코드를 삭제했습니다.', variant: 'success' });
          closeEditItemModal();
        } catch (err) {
          push({
            title: '코드 삭제 실패',
            description: err instanceof Error ? err.message : String(err),
            variant: 'destructive',
          });
        }
      })(),
    );
  };

  const displayGroups = dragGroupsEnabled ? sortGroups : groups;
  const displayItems = dragItemsEnabled ? sortItems : items;

  return {
    loading,
    canRead,
    canCreate,
    canUpdate,
    canDelete,
    isSuperAdmin,
    groupSearch,
    setGroupSearch,
    groupsQuery,
    itemsQuery,
    totalGroups,
    selectedGroupId,
    setSelectedGroupId,
    selectedGroup,
    parentId,
    codeBreadcrumbPrimary,
    codeBreadcrumbNames,
    goToCodeRoot,
    goToCodeParent,
    navigateToItemChildren,
    canGoCodeParent: itemPath.length > 0,
    dragGroupsEnabled,
    groupSensors,
    onGroupDragEnd,
    displayGroups,
    groupsOrderDirty,
    onSaveGroupOrder,
    reorderGroupsMutation,
    dragItemsEnabled,
    itemSensors,
    onItemDragEnd,
    displayItems,
    itemsOrderDirty,
    onSaveItemOrder,
    reorderItemsMutation,
    createGroupMutation,
    patchGroupMutation,
    createItemMutation,
    patchItemMutation,
    deleteGroupMutation,
    deleteItemMutation,
    createGroupOpen,
    createItemOpen,
    groupDraft,
    setGroupDraft,
    itemDraft,
    setItemDraft,
    closeCreateGroupModal,
    openCreateGroupModal,
    closeCreateItemModal,
    openCreateItemModal,
    editGroupOpen,
    editGroupId,
    groupEditDraft,
    setGroupEditDraft,
    closeEditGroupModal,
    openEditGroupModal,
    editItemOpen,
    editItemId,
    itemEditDraft,
    setItemEditDraft,
    closeEditItemModal,
    openEditItemModal,
    onCreateGroup,
    onCreateItem,
    onSaveGroupEdit,
    onSaveItemEdit,
    onDeleteGroupEdit,
    onDeleteItemEdit,
  };
}
