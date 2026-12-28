'use client';

import type { ReactNode } from 'react';

import {
  CODE_VALUE_MAX_LEN,
  GROUP_KEY_MAX_LEN,
} from '@/features/system/code/commonCodePageConstants';
import { useCommonCodePage } from '@/features/system/code/hooks/useCommonCodePage';
import type {
  CommonCodeGroupRow,
  CommonCodeItemRow,
} from '@/features/system/code/types';
import { FormFieldLabel } from '@/shared/components/field-label';
import { PageSizeSearchRow } from '@/shared/components/ListPaging';
import { ModalShell } from '@/shared/components/ModalShell';
import {
  IconChevronLeft,
  IconChevronsLeft,
  IconGripVertical,
  IconPlus,
  IconSave,
  IconX,
} from '@/shared/components/ui-icons';

import {
  closestCenter,
  DndContext,
  type DragEndEvent,
  useSensors,
} from '@dnd-kit/core';
import {
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
  Badge,
  Button,
  cn,
  EmptyState,
  ErrorState,
  Input,
  Select,
  TableSkeleton,
} from '@sunset/ui';

/** 하위 열: 자식이 있으면 보기, 없으면 등록(동작은 동일 — 해당 행으로 이동) */
function childHierarchyButtonLabel(
  item: Readonly<Pick<CommonCodeItemRow, 'childCount'>>,
): string {
  return (item.childCount ?? 0) > 0 ? '보기' : '등록';
}

function ItemsSection(
  props: Readonly<{
    selectedGroupId: number | null;
    dragItemsEnabled: boolean;
    itemSensors: ReturnType<typeof useSensors>;
    onItemDragEnd: (e: DragEndEvent) => void;
    displayItems: CommonCodeItemRow[];
    canUpdate: boolean;
    reorderPending: boolean;
    onEditItem: (i: CommonCodeItemRow) => void;
    onNavigateChildren: (i: CommonCodeItemRow) => void;
  }>,
) {
  if (props.selectedGroupId == null) {
    return (
      <div className="p-4 text-sm text-slate-500">
        왼쪽에서 그룹을 선택해 주세요.
      </div>
    );
  }

  if (props.dragItemsEnabled) {
    return (
      <DndContext
        sensors={props.itemSensors}
        collisionDetection={closestCenter}
        onDragEnd={props.onItemDragEnd}
      >
        <table className="w-full min-w-[720px] table-fixed text-sm">
          <thead className="sticky top-0 bg-slate-50">
            <tr>
              <th className="w-10 px-2 py-2 text-left" scope="col">
                <span className="sr-only">순서</span>
              </th>
              <th className="w-[calc((100%-17.5rem)/2)] min-w-0 px-2 py-2 text-left">
                코드
              </th>
              <th className="w-[calc((100%-17.5rem)/2)] min-w-0 px-3 py-2 text-left">
                이름
              </th>
              <th className="w-[6.5rem] whitespace-nowrap px-3 py-2 text-right">
                상태
              </th>
              <th className="w-[4.25rem] whitespace-nowrap px-3 py-2 text-right">
                수정
              </th>
              <th className="w-[4.25rem] whitespace-nowrap px-3 py-2 text-right">
                하위
              </th>
            </tr>
          </thead>
          <SortableContext
            items={props.displayItems.map((i) => i.id)}
            strategy={verticalListSortingStrategy}
          >
            <tbody>
              {props.displayItems.map((i) => (
                <SortableRow
                  key={i.id}
                  id={i.id}
                  disabled={!props.canUpdate || props.reorderPending}
                  dragLabel={`코드 순서 변경: ${i.name}`}
                >
                  <td className="min-w-0 break-words px-2 py-2 font-mono text-xs">
                    {i.code}
                  </td>
                  <td className="min-w-0 px-3 py-2">
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="min-w-0 truncate" title={i.name}>{i.name}</span>
                      {i.systemOnly === true ? (
                        <Badge
                          variant="muted"
                          className="shrink-0 px-1.5 py-0 text-[10px]"
                        >
                          시스템
                        </Badge>
                      ) : null}
                    </div>
                  </td>
                  <td className="px-3 py-2 text-right">
                    <Badge variant={i.enabled ? 'success' : 'muted'}>
                      {i.enabled ? '사용' : '미사용'}
                    </Badge>
                  </td>
                  <td className="px-3 py-2 text-right">
                    {props.canUpdate ? (
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-8 rounded-lg px-2"
                        type="button"
                        onClick={() => props.onEditItem(i)}
                      >
                        수정
                      </Button>
                    ) : (
                      <span className="inline-block text-xs text-slate-400">
                        —
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-2 text-right">
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-8 rounded-lg px-2"
                      type="button"
                      aria-label={`하위 ${childHierarchyButtonLabel(i)}`}
                      onClick={() => props.onNavigateChildren(i)}
                    >
                      {childHierarchyButtonLabel(i)}
                    </Button>
                  </td>
                </SortableRow>
              ))}
            </tbody>
          </SortableContext>
        </table>
      </DndContext>
    );
  }

  return (
    <table className="w-full min-w-[720px] table-fixed text-sm">
      <thead className="sticky top-0 bg-slate-50">
        <tr>
          <th className="w-[calc((100%-15rem)/2)] min-w-0 px-2 py-2 text-left">
            코드
          </th>
          <th className="w-[calc((100%-15rem)/2)] min-w-0 px-3 py-2 text-left">
            이름
          </th>
          <th className="w-[6.5rem] whitespace-nowrap px-3 py-2 text-right">
            상태
          </th>
          <th className="w-[4.25rem] whitespace-nowrap px-3 py-2 text-right">
            수정
          </th>
          <th className="w-[4.25rem] whitespace-nowrap px-3 py-2 text-right">
            하위
          </th>
        </tr>
      </thead>
      <tbody>
        {props.displayItems.map((i) => (
          <tr key={i.id} className="border-t">
            <td className="min-w-0 break-words px-2 py-2 font-mono text-xs">
              {i.code}
            </td>
            <td className="min-w-0 px-3 py-2">
              <div className="flex min-w-0 items-center gap-2">
                <span className="min-w-0 truncate" title={i.name}>{i.name}</span>
                {i.systemOnly === true ? (
                  <Badge
                    variant="muted"
                    className="shrink-0 px-1.5 py-0 text-[10px]"
                  >
                    시스템
                  </Badge>
                ) : null}
              </div>
            </td>
            <td className="px-3 py-2 text-right">
              <Badge variant={i.enabled ? 'success' : 'muted'}>
                {i.enabled ? '사용' : '미사용'}
              </Badge>
            </td>
            <td className="px-3 py-2 text-right">
              {props.canUpdate ? (
                <Button
                  size="sm"
                  variant="outline"
                  className="h-8 rounded-lg px-2"
                  type="button"
                  onClick={() => props.onEditItem(i)}
                >
                  수정
                </Button>
              ) : (
                <span className="inline-block text-xs text-slate-400">—</span>
              )}
            </td>
            <td className="px-3 py-2 text-right">
              <Button
                size="sm"
                variant="outline"
                className="h-8 rounded-lg px-2"
                type="button"
                aria-label={`하위 ${childHierarchyButtonLabel(i)}`}
                onClick={() => props.onNavigateChildren(i)}
              >
                {childHierarchyButtonLabel(i)}
              </Button>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function GroupsSection(
  props: Readonly<{
    dragGroupsEnabled: boolean;
    groupSensors: ReturnType<typeof useSensors>;
    onGroupDragEnd: (e: DragEndEvent) => void;
    displayGroups: CommonCodeGroupRow[];
    selectedGroupId: number | null;
    canUpdate: boolean;
    reorderPending: boolean;
    onSelectGroup: (id: number) => void;
    onEditGroup: (g: CommonCodeGroupRow) => void;
  }>,
) {
  if (props.dragGroupsEnabled) {
    return (
      <DndContext
        sensors={props.groupSensors}
        collisionDetection={closestCenter}
        onDragEnd={props.onGroupDragEnd}
      >
        <table className="w-full table-fixed text-sm">
          <thead className="sticky top-0 bg-slate-50">
            <tr>
              <th className="w-10 px-2 py-2 text-left" scope="col">
                <span className="sr-only">순서</span>
              </th>
              <th className="w-[9rem] px-3 py-2 text-left">키</th>
              <th className="min-w-0 px-3 py-2 text-left">이름</th>
              <th className="w-[6.5rem] whitespace-nowrap px-3 py-2 text-right">
                상태
              </th>
              <th className="w-[4.25rem] whitespace-nowrap px-3 py-2 text-right">
                수정
              </th>
            </tr>
          </thead>
          <SortableContext
            items={props.displayGroups.map((g) => g.id)}
            strategy={verticalListSortingStrategy}
          >
            <tbody>
              {props.displayGroups.length === 0 ? (
                <tr>
                  <td colSpan={5}>
                    <EmptyState
                      compact
                      title="등록된 공통코드 그룹이 없습니다."
                    />
                  </td>
                </tr>
              ) : null}
              {props.displayGroups.map((g) => {
                const active = g.id === props.selectedGroupId;
                return (
                  <SortableRow
                    key={g.id}
                    id={g.id}
                    disabled={!props.canUpdate || props.reorderPending}
                    dragLabel={`그룹 순서 변경: ${g.groupName}`}
                  >
                    <td className="px-3 py-2 font-mono text-xs">
                      <button
                        type="button"
                        className={cn(
                          'block w-full truncate text-left',
                          active ? 'text-blue-700' : 'text-slate-700',
                        )}
                        onClick={() => props.onSelectGroup(g.id)}
                        title={g.groupKey}
                      >
                        {g.groupKey}
                      </button>
                    </td>
                    <td className="min-w-0 px-3 py-2">
                      <div className="flex min-w-0 items-center gap-2">
                        <button
                          type="button"
                          className={cn(
                            'min-w-0 truncate text-left',
                            active
                              ? 'font-semibold text-slate-900'
                              : 'text-slate-800',
                          )}
                          onClick={() => props.onSelectGroup(g.id)}
                          title={g.groupName}
                        >
                          {g.groupName}
                        </button>
                        {g.systemOnly === true ? (
                          <Badge
                            variant="muted"
                            className="shrink-0 px-1.5 py-0 text-[10px]"
                          >
                            시스템
                          </Badge>
                        ) : null}
                      </div>
                    </td>
                    <td className="px-3 py-2 text-right">
                      <Badge variant={g.enabled ? 'success' : 'muted'}>
                        {g.enabled ? '사용' : '미사용'}
                      </Badge>
                    </td>
                    <td className="px-3 py-2 text-right">
                      {props.canUpdate ? (
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-8 rounded-lg px-2"
                          type="button"
                          onClick={() => props.onEditGroup(g)}
                        >
                          수정
                        </Button>
                      ) : (
                        <span className="inline-block text-xs text-slate-400">
                          —
                        </span>
                      )}
                    </td>
                  </SortableRow>
                );
              })}
            </tbody>
          </SortableContext>
        </table>
      </DndContext>
    );
  }

  return (
    <table className="w-full table-fixed text-sm">
      <thead className="sticky top-0 bg-slate-50">
        <tr>
          <th className="w-[9rem] px-3 py-2 text-left">키</th>
          <th className="min-w-0 px-3 py-2 text-left">이름</th>
          <th className="w-[6.5rem] whitespace-nowrap px-3 py-2 text-right">
            상태
          </th>
          <th className="w-[4.25rem] whitespace-nowrap px-3 py-2 text-right">
            수정
          </th>
        </tr>
      </thead>
      <tbody>
        {props.displayGroups.length === 0 ? (
          <tr>
            <td colSpan={4}>
              <EmptyState compact title="등록된 공통코드 그룹이 없습니다." />
            </td>
          </tr>
        ) : null}
        {props.displayGroups.map((g) => {
          const active = g.id === props.selectedGroupId;
          return (
            <tr
              key={g.id}
              className={cn('border-t', active && 'bg-blue-50/50')}
            >
              <td className="px-3 py-2 font-mono text-xs">
                <button
                  type="button"
                  className={cn(
                    'block w-full truncate text-left',
                    active ? 'text-blue-700' : 'text-slate-700',
                  )}
                  onClick={() => props.onSelectGroup(g.id)}
                  title={g.groupKey}
                >
                  {g.groupKey}
                </button>
              </td>
              <td className="min-w-0 px-3 py-2">
                <div className="flex min-w-0 items-center gap-2">
                  <button
                    type="button"
                    className={cn(
                      'min-w-0 truncate text-left',
                      active
                        ? 'font-semibold text-slate-900'
                        : 'text-slate-800',
                    )}
                    onClick={() => props.onSelectGroup(g.id)}
                    title={g.groupName}
                  >
                    {g.groupName}
                  </button>
                  {g.systemOnly === true ? (
                    <Badge
                      variant="muted"
                      className="shrink-0 px-1.5 py-0 text-[10px]"
                    >
                      시스템
                    </Badge>
                  ) : null}
                </div>
              </td>
              <td className="px-3 py-2 text-right">
                <Badge variant={g.enabled ? 'success' : 'muted'}>
                  {g.enabled ? '사용' : '미사용'}
                </Badge>
              </td>
              <td className="px-3 py-2 text-right">
                {props.canUpdate ? (
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-8 rounded-lg px-2"
                    type="button"
                    onClick={() => props.onEditGroup(g)}
                  >
                    수정
                  </Button>
                ) : (
                  <span className="inline-block text-xs text-slate-400">—</span>
                )}
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

function SortHandle({
  label,
  disabled,
  attributes,
  listeners,
}: Readonly<
  { label: string; disabled: boolean } & ReturnType<typeof useSortable>
>) {
  return (
    <button
      type="button"
      className="inline-flex cursor-grab touch-none rounded p-1 text-slate-500 hover:bg-slate-100 active:cursor-grabbing disabled:cursor-not-allowed disabled:opacity-40"
      aria-label={label}
      disabled={disabled}
      {...attributes}
      {...listeners}
    >
      <IconGripVertical className="h-4 w-4" />
    </button>
  );
}

function SortableRow({
  id,
  disabled,
  dragLabel,
  children,
}: Readonly<{
  id: number;
  disabled: boolean;
  dragLabel: string;
  children: ReactNode;
}>) {
  const sortable = useSortable({ id, disabled });
  const style = {
    transform: CSS.Transform.toString(sortable.transform),
    transition: sortable.transition,
    opacity: sortable.isDragging ? 0.65 : 1,
  };
  return (
    <tr ref={sortable.setNodeRef} style={style} className="border-t">
      <td className="w-10 px-2 py-2 align-middle">
        <SortHandle label={dragLabel} disabled={disabled} {...sortable} />
      </td>
      {children}
    </tr>
  );
}

function CommonCodePageBody({
  p,
}: Readonly<{ p: ReturnType<typeof useCommonCodePage> }>) {
  const {
    canCreate,
    canUpdate,
    isSuperAdmin,
    groupSearch,
    setGroupSearch,
    groupsQuery,
    itemsQuery,
    totalGroups,
    selectedGroupId,
    setSelectedGroupId,
    selectedGroup,
    codeBreadcrumbPrimary,
    codeBreadcrumbNames,
    goToCodeRoot,
    goToCodeParent,
    navigateToItemChildren,
    canGoCodeParent,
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
    groupEditDraft,
    setGroupEditDraft,
    closeEditGroupModal,
    openEditGroupModal,
    editItemOpen,
    itemEditDraft,
    setItemEditDraft,
    closeEditItemModal,
    openEditItemModal,
    onCreateGroup,
    onCreateItem,
    onSaveGroupEdit,
    onSaveItemEdit,
  } = p;

  return (
    <div className="grid min-h-0 grid-cols-1 gap-4 lg:grid-cols-[32rem_1fr]">
      <div className="flex h-full min-h-0 flex-col overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="border-b border-slate-200 p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0">
              <h2 className="text-sm font-semibold text-slate-900">그룹</h2>
              <p className="text-xs text-slate-500">
                공통코드 그룹 키/이름 관리 · 총{' '}
                <span className="font-semibold text-slate-700">
                  {totalGroups}
                </span>
                건
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-end gap-2">
              <Button
                size="sm"
                variant="outline"
                className="shrink-0 rounded-lg"
                hidden={!dragGroupsEnabled}
                disabled={!groupsOrderDirty || reorderGroupsMutation.isPending}
                onClick={onSaveGroupOrder}
              >
                <IconSave />
                순번저장
              </Button>
              <Button
                size="sm"
                className="shrink-0 rounded-lg"
                onClick={openCreateGroupModal}
                hidden={!canCreate}
              >
                <IconPlus />
                등록
              </Button>
            </div>
          </div>
          <form
            className="mt-3 flex items-end gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              void groupsQuery.refetch();
            }}
          >
            <label className="flex flex-1 flex-col gap-1">
              <span className="text-xs text-slate-600">검색</span>
              <Input
                className="rounded-md border border-slate-200 px-2 py-1.5 text-sm"
                value={groupSearch}
                onChange={(e) => setGroupSearch(e.target.value)}
                placeholder="키/이름/설명"
                autoComplete="off"
              />
            </label>
            <PageSizeSearchRow
              variant="system"
              onReset={() => setGroupSearch('')}
            />
          </form>
        </div>

        {groupsQuery.isLoading && displayGroups.length === 0 ? (
          <TableSkeleton rows={6} columns={3} />
        ) : null}
        {!groupsQuery.isLoading &&
        groupsQuery.error &&
        displayGroups.length === 0 ? (
          <ErrorState
            compact
            title="공통코드 그룹을 불러오지 못했습니다."
            onRetry={() => void groupsQuery.refetch()}
          />
        ) : null}
        {displayGroups.length > 0 ||
        (!groupsQuery.isLoading && !groupsQuery.error) ? (
          <div className="overflow-x-auto">
            <GroupsSection
              dragGroupsEnabled={dragGroupsEnabled}
              groupSensors={groupSensors}
              onGroupDragEnd={onGroupDragEnd}
              displayGroups={displayGroups}
              selectedGroupId={selectedGroupId}
              canUpdate={canUpdate}
              reorderPending={reorderGroupsMutation.isPending}
              onSelectGroup={(id) => setSelectedGroupId(id)}
              onEditGroup={(g) => openEditGroupModal(g)}
            />
          </div>
        ) : null}
      </div>

      <div className="flex h-full min-h-0 flex-col overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="border-b border-slate-200 p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0">
              <h2 className="text-sm font-semibold text-slate-900">코드</h2>
              {selectedGroup ? (
                <div className="mt-0.5 min-w-0 space-y-0.5">
                  <p
                    className="break-all font-mono text-xs leading-snug text-slate-800"
                    title={codeBreadcrumbPrimary}
                  >
                    {codeBreadcrumbPrimary}
                  </p>
                  <p
                    className="break-all text-xs leading-snug text-slate-600"
                    title={codeBreadcrumbNames}
                  >
                    {codeBreadcrumbNames}
                  </p>
                </div>
              ) : (
                <p className="text-xs text-slate-500">그룹을 선택하세요</p>
              )}
            </div>
            <div
              className="flex flex-wrap items-center justify-end gap-2"
              hidden={!selectedGroup}
            >
              <Button
                size="sm"
                variant="outline"
                className="rounded-lg"
                onClick={goToCodeParent}
                hidden={!canGoCodeParent}
              >
                <IconChevronLeft />
                Parent
              </Button>
              <Button
                size="sm"
                variant="outline"
                className="rounded-lg"
                onClick={goToCodeRoot}
                hidden={!canGoCodeParent}
              >
                <IconChevronsLeft />
                Root
              </Button>
              <Button
                size="sm"
                variant="outline"
                className="rounded-lg"
                hidden={!(canUpdate && dragItemsEnabled)}
                disabled={!itemsOrderDirty || reorderItemsMutation.isPending}
                onClick={onSaveItemOrder}
              >
                <IconSave />
                순서저장
              </Button>
              <Button
                size="sm"
                className="rounded-lg"
                onClick={openCreateItemModal}
                hidden={!canCreate}
              >
                <IconPlus />
                등록
              </Button>
            </div>
          </div>
        </div>

        {selectedGroupId != null &&
        itemsQuery.isLoading &&
        displayItems.length === 0 ? (
          <TableSkeleton rows={6} columns={3} />
        ) : null}
        {selectedGroupId != null &&
        !itemsQuery.isLoading &&
        itemsQuery.error &&
        displayItems.length === 0 ? (
          <ErrorState
            compact
            title="공통코드를 불러오지 못했습니다."
            onRetry={() => void itemsQuery.refetch()}
          />
        ) : null}
        {selectedGroupId == null ||
        displayItems.length > 0 ||
        (!itemsQuery.isLoading && !itemsQuery.error) ? (
          <div className="overflow-x-auto">
            <ItemsSection
              selectedGroupId={selectedGroupId}
              dragItemsEnabled={dragItemsEnabled}
              itemSensors={itemSensors}
              onItemDragEnd={onItemDragEnd}
              displayItems={displayItems}
              canUpdate={canUpdate}
              reorderPending={reorderItemsMutation.isPending}
              onEditItem={(i) => openEditItemModal(i)}
              onNavigateChildren={(i) => navigateToItemChildren(i)}
            />
          </div>
        ) : null}
      </div>

      <ModalShell
        open={createGroupOpen}
        onClose={closeCreateGroupModal}
        ariaLabelledBy="ccg-create-title"
        innerClassName="w-[min(100vw-2rem,36rem)] max-w-[calc(100vw-2rem)]"
      >
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xl">
          <h2
            id="ccg-create-title"
            className="text-base font-semibold text-slate-900"
          >
            그룹 등록
          </h2>
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1">
              <FormFieldLabel required>그룹 키</FormFieldLabel>
              <Input
                className="rounded-md border border-slate-200 px-2 py-1.5 font-mono text-sm uppercase"
                autoComplete="off"
                spellCheck={false}
                maxLength={GROUP_KEY_MAX_LEN}
                placeholder="예: AREA_CODE"
                value={groupDraft.groupKey}
                onChange={(e) => {
                  const v = e.target.value
                    .toUpperCase()
                    .replaceAll(/[^A-Z_]/g, '')
                    .slice(0, GROUP_KEY_MAX_LEN);
                  setGroupDraft((p) => ({ ...p, groupKey: v }));
                }}
              />
              <span className="text-[11px] text-slate-500">
                영문 대문자와 _ 만 입력됩니다.
              </span>
            </label>
            <label className="flex flex-col gap-1">
              <FormFieldLabel required>그룹명</FormFieldLabel>
              <Input
                className="rounded-md border border-slate-200 px-2 py-1.5 text-sm"
                value={groupDraft.groupName}
                onChange={(e) =>
                  setGroupDraft((p) => ({ ...p, groupName: e.target.value }))
                }
              />
            </label>
            <label className="flex flex-col gap-1 sm:col-span-2">
              <FormFieldLabel required>설명</FormFieldLabel>
              <Input
                className="rounded-md border border-slate-200 px-2 py-1.5 text-sm"
                value={groupDraft.description}
                onChange={(e) =>
                  setGroupDraft((p) => ({ ...p, description: e.target.value }))
                }
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-xs text-slate-600">사용 여부</span>
              <Select
                className="rounded-md border border-slate-200 bg-white px-2 py-1.5 text-sm"
                value={groupDraft.enabled ? 'true' : 'false'}
                onChange={(e) =>
                  setGroupDraft((p) => ({
                    ...p,
                    enabled: e.target.value === 'true',
                  }))
                }
              >
                <option value="true">사용</option>
                <option value="false">미사용</option>
              </Select>
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-xs text-slate-600">코드 구분</span>
              <Select
                className="rounded-md border border-slate-200 bg-white px-2 py-1.5 text-sm"
                value={groupDraft.codeDivision}
                onChange={(e) =>
                  setGroupDraft((p) => ({
                    ...p,
                    codeDivision: e.target.value as typeof p.codeDivision,
                  }))
                }
              >
                <option value="GENERAL">일반</option>
                <option value="CONTENT_TYPE">콘텐츠 분류</option>
                <option value="SYSTEM" hidden={!isSuperAdmin}>
                  시스템 전용
                </option>
              </Select>
            </label>
          </div>
          <div className="mt-4 flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              className="rounded-lg"
              onClick={closeCreateGroupModal}
            >
              취소
            </Button>
            <Button
              type="button"
              className="rounded-lg"
              onClick={onCreateGroup}
              disabled={createGroupMutation.isPending}
            >
              등록
            </Button>
          </div>
        </div>
      </ModalShell>

      <ModalShell
        open={createItemOpen}
        onClose={closeCreateItemModal}
        ariaLabelledBy="cci-create-title"
        innerClassName="w-[min(100vw-2rem,44rem)] max-w-[calc(100vw-2rem)]"
      >
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xl">
          <h2
            id="cci-create-title"
            className="text-base font-semibold text-slate-900"
          >
            코드 등록
          </h2>
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1">
              <FormFieldLabel required>코드</FormFieldLabel>
              <Input
                className="rounded-md border border-slate-200 px-2 py-1.5 font-mono text-sm uppercase"
                autoComplete="off"
                spellCheck={false}
                maxLength={CODE_VALUE_MAX_LEN}
                placeholder="예: AREA_CODE"
                value={itemDraft.code}
                onChange={(e) => {
                  const v = e.target.value
                    .toUpperCase()
                    .replaceAll(/[^A-Z_]/g, '')
                    .slice(0, CODE_VALUE_MAX_LEN);
                  setItemDraft((p) => ({ ...p, code: v }));
                }}
              />
              <span className="text-[11px] text-slate-500">
                영문 대문자와 _ 만 입력됩니다.
              </span>
            </label>
            <label className="flex flex-col gap-1">
              <FormFieldLabel required>이름</FormFieldLabel>
              <Input
                className="rounded-md border border-slate-200 px-2 py-1.5 text-sm"
                value={itemDraft.name}
                onChange={(e) =>
                  setItemDraft((p) => ({ ...p, name: e.target.value }))
                }
              />
            </label>
            <label className="flex flex-col gap-1 sm:col-span-2">
              <FormFieldLabel required>설명</FormFieldLabel>
              <Input
                className="rounded-md border border-slate-200 px-2 py-1.5 text-sm"
                value={itemDraft.description}
                onChange={(e) =>
                  setItemDraft((p) => ({ ...p, description: e.target.value }))
                }
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-xs text-slate-600">사용 여부</span>
              <Select
                className="rounded-md border border-slate-200 bg-white px-2 py-1.5 text-sm"
                value={itemDraft.enabled ? 'true' : 'false'}
                onChange={(e) =>
                  setItemDraft((p) => ({
                    ...p,
                    enabled: e.target.value === 'true',
                  }))
                }
              >
                <option value="true">사용</option>
                <option value="false">미사용</option>
              </Select>
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-xs text-slate-600">확장값 1</span>
              <Input
                className="rounded-md border border-slate-200 px-2 py-1.5 text-sm"
                value={itemDraft.attr1}
                onChange={(e) =>
                  setItemDraft((p) => ({ ...p, attr1: e.target.value }))
                }
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-xs text-slate-600">확장값 2</span>
              <Input
                className="rounded-md border border-slate-200 px-2 py-1.5 text-sm"
                value={itemDraft.attr2}
                onChange={(e) =>
                  setItemDraft((p) => ({ ...p, attr2: e.target.value }))
                }
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-xs text-slate-600">확장값 3</span>
              <Input
                className="rounded-md border border-slate-200 px-2 py-1.5 text-sm"
                value={itemDraft.attr3}
                onChange={(e) =>
                  setItemDraft((p) => ({ ...p, attr3: e.target.value }))
                }
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-xs text-slate-600">확장값 4</span>
              <Input
                className="rounded-md border border-slate-200 px-2 py-1.5 text-sm"
                value={itemDraft.attr4}
                onChange={(e) =>
                  setItemDraft((p) => ({ ...p, attr4: e.target.value }))
                }
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-xs text-slate-600">확장값 5</span>
              <Input
                className="rounded-md border border-slate-200 px-2 py-1.5 text-sm"
                value={itemDraft.attr5}
                onChange={(e) =>
                  setItemDraft((p) => ({ ...p, attr5: e.target.value }))
                }
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-xs text-slate-600">확장값 6</span>
              <Input
                className="rounded-md border border-slate-200 px-2 py-1.5 text-sm"
                value={itemDraft.attr6}
                onChange={(e) =>
                  setItemDraft((p) => ({ ...p, attr6: e.target.value }))
                }
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-xs text-slate-600">확장값 7</span>
              <Input
                className="rounded-md border border-slate-200 px-2 py-1.5 text-sm"
                value={itemDraft.attr7}
                onChange={(e) =>
                  setItemDraft((p) => ({ ...p, attr7: e.target.value }))
                }
              />
            </label>
          </div>
          <div className="mt-4 flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              className="rounded-lg"
              onClick={closeCreateItemModal}
            >
              <IconX />
              취소
            </Button>
            <Button
              type="button"
              className="rounded-lg"
              onClick={onCreateItem}
              disabled={createItemMutation.isPending}
            >
              <IconPlus />
              등록
            </Button>
          </div>
        </div>
      </ModalShell>

      <ModalShell
        open={editGroupOpen}
        onClose={closeEditGroupModal}
        ariaLabelledBy="ccg-edit-title"
        innerClassName="w-[min(100vw-2rem,36rem)] max-w-[calc(100vw-2rem)]"
      >
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xl">
          <h2
            id="ccg-edit-title"
            className="text-base font-semibold text-slate-900"
          >
            그룹 수정
          </h2>
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1">
              <FormFieldLabel required>그룹 키</FormFieldLabel>
              <Input
                className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1.5 font-mono text-sm uppercase text-slate-700"
                readOnly
                autoComplete="off"
                spellCheck={false}
                value={groupEditDraft.groupKey}
                title="그룹 키는 수정할 수 없습니다"
              />
              <span className="text-[11px] text-slate-500">
                등록 시 지정한 키는 변경할 수 없습니다.
              </span>
            </label>
            <label className="flex flex-col gap-1">
              <FormFieldLabel required>그룹명</FormFieldLabel>
              <Input
                className="rounded-md border border-slate-200 px-2 py-1.5 text-sm"
                value={groupEditDraft.groupName}
                onChange={(e) =>
                  setGroupEditDraft((p) => ({
                    ...p,
                    groupName: e.target.value,
                  }))
                }
              />
            </label>
            <label className="flex flex-col gap-1 sm:col-span-2">
              <FormFieldLabel required>설명</FormFieldLabel>
              <Input
                className="rounded-md border border-slate-200 px-2 py-1.5 text-sm"
                value={groupEditDraft.description}
                onChange={(e) =>
                  setGroupEditDraft((p) => ({
                    ...p,
                    description: e.target.value,
                  }))
                }
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-xs text-slate-600">사용 여부</span>
              <Select
                className="rounded-md border border-slate-200 bg-white px-2 py-1.5 text-sm"
                value={groupEditDraft.enabled ? 'true' : 'false'}
                onChange={(e) =>
                  setGroupEditDraft((p) => ({
                    ...p,
                    enabled: e.target.value === 'true',
                  }))
                }
              >
                <option value="true">사용</option>
                <option value="false">미사용</option>
              </Select>
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-xs text-slate-600">코드 구분</span>
              <Select
                className="rounded-md border border-slate-200 bg-white px-2 py-1.5 text-sm"
                value={groupEditDraft.codeDivision}
                onChange={(e) =>
                  setGroupEditDraft((p) => ({
                    ...p,
                    codeDivision: e.target.value as typeof p.codeDivision,
                  }))
                }
              >
                <option value="GENERAL">일반</option>
                <option value="CONTENT_TYPE">콘텐츠 분류</option>
                <option value="SYSTEM" hidden={!isSuperAdmin}>
                  시스템 전용
                </option>
              </Select>
            </label>
          </div>
          <div className="mt-4 flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              className="rounded-lg"
              onClick={closeEditGroupModal}
            >
              취소
            </Button>
            <Button
              type="button"
              className="rounded-lg"
              onClick={onSaveGroupEdit}
              disabled={patchGroupMutation.isPending}
            >
              <IconSave className="mr-1" />
              저장
            </Button>
          </div>
        </div>
      </ModalShell>

      <ModalShell
        open={editItemOpen}
        onClose={closeEditItemModal}
        ariaLabelledBy="cci-edit-title"
        innerClassName="w-[min(100vw-2rem,44rem)] max-w-[calc(100vw-2rem)]"
      >
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xl">
          <h2
            id="cci-edit-title"
            className="text-base font-semibold text-slate-900"
          >
            코드 수정
          </h2>
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1">
              <FormFieldLabel required>코드</FormFieldLabel>
              <Input
                className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1.5 font-mono text-sm uppercase text-slate-700"
                readOnly
                autoComplete="off"
                spellCheck={false}
                value={itemEditDraft.code}
                title="코드 값은 수정할 수 없습니다"
              />
              <span className="text-[11px] text-slate-500">
                등록 시 지정한 코드는 변경할 수 없습니다.
              </span>
            </label>
            <label className="flex flex-col gap-1">
              <FormFieldLabel required>이름</FormFieldLabel>
              <Input
                className="rounded-md border border-slate-200 px-2 py-1.5 text-sm"
                value={itemEditDraft.name}
                onChange={(e) =>
                  setItemEditDraft((p) => ({ ...p, name: e.target.value }))
                }
              />
            </label>
            <label className="flex flex-col gap-1 sm:col-span-2">
              <FormFieldLabel required>설명</FormFieldLabel>
              <Input
                className="rounded-md border border-slate-200 px-2 py-1.5 text-sm"
                value={itemEditDraft.description}
                onChange={(e) =>
                  setItemEditDraft((p) => ({
                    ...p,
                    description: e.target.value,
                  }))
                }
              />
            </label>
            <label className="flex flex-col gap-1 sm:col-span-2">
              <span className="text-xs text-slate-600">사용 여부</span>
              <Select
                className="max-w-[12rem] rounded-md border border-slate-200 bg-white px-2 py-1.5 text-sm"
                value={itemEditDraft.enabled ? 'true' : 'false'}
                onChange={(e) =>
                  setItemEditDraft((p) => ({
                    ...p,
                    enabled: e.target.value === 'true',
                  }))
                }
              >
                <option value="true">사용</option>
                <option value="false">미사용</option>
              </Select>
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-xs text-slate-600">확장값 1</span>
              <Input
                className="rounded-md border border-slate-200 px-2 py-1.5 text-sm"
                value={itemEditDraft.attr1}
                onChange={(e) =>
                  setItemEditDraft((p) => ({ ...p, attr1: e.target.value }))
                }
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-xs text-slate-600">확장값 2</span>
              <Input
                className="rounded-md border border-slate-200 px-2 py-1.5 text-sm"
                value={itemEditDraft.attr2}
                onChange={(e) =>
                  setItemEditDraft((p) => ({ ...p, attr2: e.target.value }))
                }
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-xs text-slate-600">확장값 3</span>
              <Input
                className="rounded-md border border-slate-200 px-2 py-1.5 text-sm"
                value={itemEditDraft.attr3}
                onChange={(e) =>
                  setItemEditDraft((p) => ({ ...p, attr3: e.target.value }))
                }
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-xs text-slate-600">확장값 4</span>
              <Input
                className="rounded-md border border-slate-200 px-2 py-1.5 text-sm"
                value={itemEditDraft.attr4}
                onChange={(e) =>
                  setItemEditDraft((p) => ({ ...p, attr4: e.target.value }))
                }
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-xs text-slate-600">확장값 5</span>
              <Input
                className="rounded-md border border-slate-200 px-2 py-1.5 text-sm"
                value={itemEditDraft.attr5}
                onChange={(e) =>
                  setItemEditDraft((p) => ({ ...p, attr5: e.target.value }))
                }
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-xs text-slate-600">확장값 6</span>
              <Input
                className="rounded-md border border-slate-200 px-2 py-1.5 text-sm"
                value={itemEditDraft.attr6}
                onChange={(e) =>
                  setItemEditDraft((p) => ({ ...p, attr6: e.target.value }))
                }
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-xs text-slate-600">확장값 7</span>
              <Input
                className="rounded-md border border-slate-200 px-2 py-1.5 text-sm"
                value={itemEditDraft.attr7}
                onChange={(e) =>
                  setItemEditDraft((p) => ({ ...p, attr7: e.target.value }))
                }
              />
            </label>
          </div>
          <div className="mt-4 flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              className="rounded-lg"
              onClick={closeEditItemModal}
            >
              취소
            </Button>
            <Button
              type="button"
              className="rounded-lg"
              onClick={onSaveItemEdit}
              disabled={patchItemMutation.isPending}
            >
              <IconSave className="mr-1" />
              저장
            </Button>
          </div>
        </div>
      </ModalShell>
    </div>
  );
}

export default function CommonCodePage() {
  const page = useCommonCodePage();
  if (page.loading) {
    return (
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <TableSkeleton rows={6} columns={4} />
      </div>
    );
  }
  if (!page.canRead) {
    return (
      <p className="text-sm text-slate-600">
        이 페이지에 접근할 권한이 없습니다.
      </p>
    );
  }
  return <CommonCodePageBody p={page} />;
}
