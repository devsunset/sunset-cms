'use client';


import { PermissionDenied, PermissionSessionLoading } from '@/features/system/rbac/components/PermissionGate';
import { IconChevronsDown, IconChevronsUp, IconPencil, IconPlus, IconSearch } from '@/shared/components/ui-icons';
import { confirmAction } from '@/shared/lib/confirm-action';

import type { TaxonomyTreeNode } from '../types';
import { safeNumber } from './taxonomy-page-helpers';
import { TaxonomyContentMappingPanel } from './TaxonomyContentMappingPanel';
import { CreateTaxonomyGroupModal, EditTaxonomyGroupModal } from './TaxonomyGroupModals';
import { CreateTaxonomyNodeModal,EditTaxonomyNodeModal } from './TaxonomyNodeModals';
import { TreeNodeRow } from './TaxonomyTreeNodeRow';
import { useContentTaxonomiesPageActions } from './useContentTaxonomiesPageActions';
import { useContentTaxonomiesPageState } from './useContentTaxonomiesPageState';

import { closestCenter, DndContext, type DragEndEvent } from '@dnd-kit/core';
import { arrayMove, SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { Button, Card, CardContent, cn, Input, Select } from '@sunset/ui';

export function ContentTaxonomiesPage() {
  const state = useContentTaxonomiesPageState();
  const actions = useContentTaxonomiesPageActions(state);
  const { sessionLoading, canRead, selectedGroupId, setSelectedGroupId, includeDisabled, setIncludeDisabled, expandedIds, setExpandedIds, selected, setSelected, contentsPage, setContentsPage, searchText, setSearchText, treeSearchBusy, treeHeaderCompact, createModalOpen, setCreateModalOpen, createParentId, createCode, setCreateCode, createName, setCreateName, groupModalOpen, setGroupModalOpen, gCode, setGCode, gName, setGName, gDesc, setGDesc, gEnabled, setGEnabled, groupEditOpen, setGroupEditOpen, groupEditDraft, setGroupEditDraft, nodePropsOpen, setNodePropsOpen, nodeEditDraft, setNodeEditDraft, mappingIncludeDescendants, setMappingIncludeDescendants, treeExpandBusy, push, canCreate, canUpdate, canDelete, qc, contentsSize, treeHeaderRef, rootQuery, rootNodes, groupIdForTree, selectedNodePathText, sensors, moveMut, deleteCheckQuery, contentsQuery, draftCodeFeedback, canSaveNodeEdit, createCodeFeedback, canSubmitCreate, createNodeMut, updateNodeMut, deleteNodeMut, createGroupMut, updateGroupMut, deleteGroupMut } = state;
  const { noTaxonomyGroups, groupOptions, canSubmitGroup, gCodeLooksInvalid, editGroupCodeLooksInvalid, canSaveGroupEdit, deletePreviewForEdit, runTreeSearch, toggleExpand, expandAllTree, collapseAllTree, openCreateModal, openGroupModal, openGroupEditModal, submitGroupModal, onSaveGroupEdit, onHardDeleteGroup, openNodePropsEditor, onSubmitCreate, onSaveNodeEdit, onHardDeleteNodeFromEdit } = actions;

  if (sessionLoading) {
    return <PermissionSessionLoading />;
  }

  if (!canRead) {
    return <PermissionDenied resource="TAXONOMY" message="조회 권한이 없습니다." />;
  }

  return (
    <div className="space-y-4">
      <CreateTaxonomyNodeModal
        open={createModalOpen}
        onClose={() => setCreateModalOpen(false)}
        parentId={createParentId}
        code={createCode}
        name={createName}
        setCode={setCreateCode}
        setName={setCreateName}
        onSubmit={onSubmitCreate}
        canSubmit={canCreate && canSubmitCreate && !createNodeMut.isPending}
        codeFeedback={createCodeFeedback}
      />

      <CreateTaxonomyGroupModal
        open={groupModalOpen}
        onClose={() => setGroupModalOpen(false)}
        code={gCode}
        name={gName}
        description={gDesc}
        enabled={gEnabled}
        setCode={setGCode}
        setName={setGName}
        setDescription={setGDesc}
        setEnabled={setGEnabled}
        onSubmit={submitGroupModal}
        canSubmit={canCreate && canSubmitGroup && !createGroupMut.isPending}
        submitting={createGroupMut.isPending}
        codeInvalid={gCodeLooksInvalid}
      />

      <EditTaxonomyGroupModal
        open={groupEditOpen}
        onClose={() => {
          setGroupEditOpen(false);
          setGroupEditDraft(null);
        }}
        draft={groupEditDraft}
        setDraft={setGroupEditDraft}
        onSave={onSaveGroupEdit}
        canSave={canUpdate && canSaveGroupEdit && !updateGroupMut.isPending}
        saving={updateGroupMut.isPending}
        codeInvalid={editGroupCodeLooksInvalid}
        onHardDelete={onHardDeleteGroup}
        deleting={deleteGroupMut.isPending}
        canDelete={canDelete}
      />

      <EditTaxonomyNodeModal
        open={nodePropsOpen}
        onClose={() => {
          setNodePropsOpen(false);
          setNodeEditDraft(null);
        }}
        draft={nodeEditDraft}
        setDraft={setNodeEditDraft}
        onSave={onSaveNodeEdit}
        canSave={canUpdate && canSaveNodeEdit}
        saving={updateNodeMut.isPending}
        deleting={deleteNodeMut.isPending}
        canHardDelete={deleteCheckQuery.data?.canHardDelete ?? null}
        onHardDelete={onHardDeleteNodeFromEdit}
        codeFeedback={draftCodeFeedback}
        deletePreview={deletePreviewForEdit}
        canDelete={canDelete}
      />

      <div className="grid min-w-0 grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="flex min-h-[34rem] min-w-0 flex-col gap-3">
          <div className="flex min-h-14 flex-col justify-center rounded-lg border border-slate-500 bg-slate-900/90 px-3 py-2 shadow-sm lg:min-h-[6.75rem] xl:min-h-14">
            <div className="flex min-h-10 flex-wrap items-center gap-2">
              <span className="shrink-0 whitespace-nowrap text-sm font-medium text-slate-100">그룹</span>
              <Select
                className="h-9 min-w-0 flex-1 basis-56 rounded-md border border-slate-200 bg-white px-2 text-sm"
                value={selectedGroupId === null ? '' : String(selectedGroupId)}
                disabled={noTaxonomyGroups}
                onChange={(e) => {
                  const gid = safeNumber(e.target.value, 0);
                  setSelectedGroupId(gid > 0 ? gid : null);
                  setSelected(null);
                  setExpandedIds(new Set());
                }}
              >
                {groupOptions.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </Select>
              <Button type="button" size="sm" className="shrink-0 whitespace-nowrap" onClick={openGroupModal} disabled={!canCreate}>
                <IconPlus className="mr-1 h-4 w-4" /> 그룹 추가
              </Button>
              <Button type="button" size="sm" variant="outline" className="shrink-0 whitespace-nowrap" disabled={selectedGroupId == null || !canUpdate} onClick={openGroupEditModal}>
                <IconPencil className="mr-1 h-4 w-4" /> 그룹 수정
              </Button>
              <label className="ml-1 inline-flex shrink-0 items-center gap-2 whitespace-nowrap text-sm text-slate-100">
                <input
                  type="checkbox"
                  checked={includeDisabled}
                  onChange={(e) => {
                    setIncludeDisabled(e.target.checked);
                    setExpandedIds(new Set());
                    setSelected(null);
                  }}
                />
                <span>비활성 포함</span>
              </label>
            </div>
          </div>

          <Card className="min-h-[28rem] min-w-0 flex-1 border-foreground/40 bg-accent shadow-sm">
            <CardContent className="p-4">
              <div ref={treeHeaderRef} className="flex flex-wrap items-center gap-1.5 rounded-md bg-accent px-3 py-2">
                <p className="order-1 shrink-0 text-sm font-semibold text-slate-800">
                  분류 트리
                </p>
                <div
                  className={cn(
                    'flex shrink-0 items-center gap-1.5',
                    treeHeaderCompact ? 'order-2 ml-auto' : 'order-3 ml-auto',
                  )}
                >
                  <p className="text-xs text-slate-500">
                    {rootQuery.data ? `${rootQuery.data.length.toLocaleString('ko-KR')}개(루트)` : ''}
                  </p>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="h-7 w-7 p-0"
                    aria-label="전체 펼치기"
                    title="전체 펼치기"
                    disabled={rootQuery.isLoading || rootNodes.length === 0 || treeExpandBusy}
                    onClick={() => {
                      void expandAllTree();
                    }}
                  >
                    <IconChevronsDown className="h-4 w-4" />
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="h-7 w-7 p-0"
                    aria-label="전체 접기"
                    title="전체 접기"
                    disabled={expandedIds.size === 0 || treeExpandBusy}
                    onClick={collapseAllTree}
                  >
                    <IconChevronsUp className="h-4 w-4" />
                  </Button>
                </div>
                <div
                  className={cn(
                    'flex items-center gap-1.5',
                    treeHeaderCompact ? 'order-3 mt-2 w-full min-w-0' : 'order-2 ml-3 mt-0 min-w-0',
                  )}
                >
                  <div className="flex w-full min-w-0 flex-wrap items-center gap-1.5">
                    <div className="relative min-w-[8rem] flex-1">
                      <Input
                        className="h-8 w-full min-w-0 bg-white"
                        placeholder="분류 검색(코드/이름)"
                        value={searchText}
                        onChange={(e) => setSearchText(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            void runTreeSearch();
                          }
                        }}
                      />
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-8 shrink-0 whitespace-nowrap px-2"
                      disabled={selectedGroupId == null || searchText.trim().length === 0 || treeSearchBusy || treeExpandBusy}
                      onClick={() => {
                        void runTreeSearch();
                      }}
                    >
                      <IconSearch className="mr-1 h-4 w-4" /> 검색
                    </Button>
                    <Button size="sm" className="h-8 shrink-0 whitespace-nowrap px-2" disabled={noTaxonomyGroups || !canCreate} onClick={() => openCreateModal(null)}>
                      <IconPlus className="mr-1 h-4 w-4" /> 추가
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-8 shrink-0 whitespace-nowrap px-2"
                      disabled={selected == null || noTaxonomyGroups || !canCreate}
                      onClick={() => openCreateModal(selected?.id ?? null)}
                    >
                      <IconPlus className="mr-1 h-4 w-4" /> 하위 추가
                    </Button>
                  </div>
                </div>
              </div>

              <div className="mt-3 rounded-lg border border-foreground/40 bg-white p-2">
                {rootQuery.isLoading ? <div className="px-2 py-3 text-sm text-slate-500">불러오는 중…</div> : null}
                {!rootQuery.isLoading && rootNodes.length === 0 ? (
                  <div className="px-2 py-3 text-sm text-slate-500">루트 노드가 없습니다.</div>
                ) : null}
                {!rootQuery.isLoading && rootNodes.length > 0 ? (
                  <DndContext
                    sensors={sensors}
                    collisionDetection={closestCenter}
                    onDragEnd={async (event: DragEndEvent) => {
                      if (!canUpdate) return;
                      const { active, over } = event;
                      if (!over) return;
                      if (active.id === over.id) return;
                      const activeParentId = (active.data.current?.parentId as number | null | undefined) ?? null;
                      const overParentId = (over.data.current?.parentId as number | null | undefined) ?? null;
                      if (activeParentId !== overParentId) {
                        push({ title: '같은 레벨(같은 부모) 내에서만 순서를 변경할 수 있습니다.', variant: 'warning' });
                        return;
                      }
                      const ids =
                        activeParentId == null
                          ? rootNodes.map((n) => n.id)
                          : (qc.getQueryData<TaxonomyTreeNode[]>([
                              'taxonomies',
                              'children',
                              groupIdForTree,
                              activeParentId,
                              includeDisabled,
                            ]) ?? []
                            ).map((n) => n.id);
                      const from = ids.indexOf(active.id as number);
                      const to = ids.indexOf(over.id as number);
                      if (from < 0 || to < 0) return;
                      const nextIds = arrayMove(ids, from, to);
                      const movedId = active.id as number;
                      const newSort = nextIds.indexOf(movedId);
                      const ok = await confirmAction('이 순서로 이동하시겠습니까?\n확인 시 순서가 저장됩니다.');
                      if (!ok) return;
                      await moveMut.mutateAsync({ id: movedId, parentId: activeParentId, sortOrder: newSort });
                    }}
                  >
                    <SortableContext items={rootNodes.map((n) => n.id)} strategy={verticalListSortingStrategy}>
                      {rootNodes.map((n) => (
                        <TreeNodeRow
                          key={n.id}
                          node={n}
                          level={0}
                          groupId={groupIdForTree}
                          includeDisabled={includeDisabled}
                          expandedIds={expandedIds}
                          onToggleExpand={toggleExpand}
                          selectedId={selected?.id ?? null}
                          onSelect={(node) => {
                            setSelected({ ...node });
                            setContentsPage(0);
                          }}
                          onOpenNodeProps={canUpdate ? openNodePropsEditor : undefined}
                        />
                      ))}
                    </SortableContext>
                  </DndContext>
                ) : null}
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="flex min-h-[34rem] min-w-0 flex-col gap-3">
          <div className="flex min-h-14 items-center rounded-lg border border-slate-500 bg-slate-900/90 px-3 py-2 shadow-sm lg:min-h-[6.75rem] xl:min-h-14">
            <div className="flex min-h-10 min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
              <span className="shrink-0 whitespace-nowrap text-sm font-medium text-slate-100">연결 콘텐츠</span>
              <span className="min-w-0 truncate text-xs text-slate-300" title={selectedNodePathText || undefined}>
                {selectedNodePathText ? selectedNodePathText : '분류 트리에서 분류를 선택하세요'}
              </span>
            </div>
          </div>

          <div className="min-h-[28rem] min-w-0 flex-1">
            <TaxonomyContentMappingPanel
              selectedGroupId={selectedGroupId}
              selectedNode={selected}
              selectedNodePath={selectedNodePathText}
              mappingIncludeDescendants={mappingIncludeDescendants}
              onMappingIncludeDescendantsChange={setMappingIncludeDescendants}
              linkedLoading={contentsQuery.isLoading}
              linkedTotal={contentsQuery.data?.total ?? 0}
              linkedItems={contentsQuery.data?.items ?? []}
              linkedPage={contentsPage}
              linkedPageSize={contentsSize}
              onLinkedPageChange={setContentsPage}
              onRefreshLinked={async () => {
                await contentsQuery.refetch();
              }}
              canManageMapping={canUpdate}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
