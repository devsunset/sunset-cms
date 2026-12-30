'use client';


import { GROUP_KEY_MAX_LEN } from '@/features/system/code/lib/common-code-page-constants';
import { FormFieldLabel } from '@/shared/components/FieldLabel';
import { PageSizeSearchRow } from '@/shared/components/ListPaging';
import { ModalShell } from '@/shared/components/ModalShell';
import { IconChevronLeft, IconChevronsLeft, IconPlus, IconSave } from '@/shared/components/UiIcons';

import { GroupsSection } from './CommonCodeGroupsSection';
import { ItemsSection } from './CommonCodeItemsSection';
import { useCommonCodePageBodyModel } from './useCommonCodePageBodyModel';

import { Button, ErrorState, Input, Select, TableSkeleton } from '@sunset/ui';

type CommonCodePageBodyPrimaryViewProps = Readonly<{ model: ReturnType<typeof useCommonCodePageBodyModel> }>;

export function CommonCodePageBodyPrimaryView({ model }: CommonCodePageBodyPrimaryViewProps) {
  const { canCreate, canUpdate, isSuperAdmin, groupSearch, setGroupSearch, groupsQuery, itemsQuery, totalGroups, selectedGroupId, setSelectedGroupId, selectedGroup, codeBreadcrumbPrimary, codeBreadcrumbNames, goToCodeRoot, goToCodeParent, navigateToItemChildren, canGoCodeParent, dragGroupsEnabled, groupSensors, onGroupDragEnd, displayGroups, groupsOrderDirty, onSaveGroupOrder, reorderGroupsMutation, dragItemsEnabled, itemSensors, onItemDragEnd, displayItems, itemsOrderDirty, onSaveItemOrder, reorderItemsMutation, createGroupMutation, createGroupOpen, groupDraft, setGroupDraft, closeCreateGroupModal, openCreateGroupModal, openCreateItemModal, openEditGroupModal, openEditItemModal, onCreateGroup } = model;
  return (
    <>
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
                순서 저장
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
                순서 저장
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

    </>
  );
}
