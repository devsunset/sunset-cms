'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';

import { usePosts } from '@/features/site/posts/hooks/usePosts';
import {
  isValidPostGroupCode,
  sanitizePostGroupCodeInput,
} from '@/features/site/posts/lib/post-group-code';
import {
  canPermission,
  useRbacSession,
} from '@/features/system/rbac/hooks/useRbacSession';
import { AdminScrollableModalCard } from '@/shared/components/AdminScrollableModalCard';
import { SelectField, TextField } from '@/shared/components/FilterControls';
import {
  PageSizeSearchRow,
  PaginationNumberBar,
  SystemGridToolbar,
} from '@/shared/components/ListPaging';
import { ModalShell } from '@/shared/components/ModalShell';
import { SystemDataTable } from '@/shared/components/SystemDataTable';
import { SystemFilterPanel } from '@/shared/components/SystemFilterPanel';
import { useToast } from '@/shared/components/toast/ToastProvider';
import {
  IconPencil,
  IconPlus,
  IconRotateCcw,
  IconSave,
  IconTrash,
} from '@/shared/components/UiIcons';
import { confirmAction } from '@/shared/lib/confirm-action';
import { GRID_ROW_LINK_BUTTON_CLASS } from '@/shared/lib/grid-row-link-class';
import { codeLabel } from '@/shared/lib/status-labels';
import { type SystemColumnDef } from '@/shared/lib/system-table';

import { LexicalBodyEditor } from '@sunset/cms-blocks';
import { Button } from '@sunset/ui';
import type { SortingState } from '@tanstack/react-table';

const initialPostFilters = {
  title: '',
  status: '',
};

const POST_STATUS_FILTER_OPTIONS: readonly { value: string; label: string }[] =
  [
    { value: '', label: '전체' },
    { value: 'DRAFT', label: '초안' },
    { value: 'PUBLISHED', label: '발행' },
    { value: 'ARCHIVED', label: '보관' },
  ];

const postColumnSizeByKey: Readonly<
  Record<'groupName' | 'title' | 'status' | 'viewCount', number>
> = {
  groupName: 180,
  title: 520,
  status: 120,
  viewCount: 110,
};

export function PostsManagementPage() {
  const { session: rbacSession } = useRbacSession();
  const canCreate = canPermission(rbacSession, 'SITE_POST', 'CREATE');
  const canUpdate = canPermission(rbacSession, 'SITE_POST', 'UPDATE');
  const canDelete = canPermission(rbacSession, 'SITE_POST', 'DELETE');
  const { push: toast } = useToast();
  const {
    groups,
    posts,
    groupForm,
    postForm,
    setGroupForm,
    setPostForm,
    load,
    saveGroup,
    savePost,
    removeGroup,
    fillPostForEdit,
    fillGroupForEdit,
    editingPostId,
    setEditingPostId,
    editingGroupId,
    setEditingGroupId,
  } = usePosts();
  const [groupModalOpen, setGroupModalOpen] = useState(false);
  const [postModalOpen, setPostModalOpen] = useState(false);
  const [postFilterDraft, setPostFilterDraft] = useState(initialPostFilters);
  const [postFilters, setPostFilters] = useState(initialPostFilters);
  const [selectedGroupCode, setSelectedGroupCode] = useState('');
  const [postPage, setPostPage] = useState(0);
  const [postPageSize, setPostPageSize] = useState(10);
  const [sorting, setSorting] = useState<SortingState>([]);
  // 정렬은 현재 페이지가 아니라 전체 데이터를 기준으로 서버에서 수행한다.
  const serverSort = useMemo(() => {
    const first = sorting[0];
    return first == null
      ? null
      : { sortBy: first.id, sortDir: first.desc ? 'desc' : 'asc' };
  }, [sorting]);
  const [listError, setListError] = useState<string | null>(null);
  const [listLoading, setListLoading] = useState(false);

  const loadWithToast = useCallback(async () => {
    setListLoading(true);
    try {
      const { groupRes, postRes } = await load({
        groupCode: selectedGroupCode,
        title: postFilters.title,
        status: postFilters.status,
        ...(serverSort ?? {}),
      });
      if (!groupRes.success || groupRes.data == null) {
        toast({
          title: '게시물 그룹 조회 실패',
          description: groupRes.message ?? '요청 실패',
          variant: 'destructive',
        });
      }
      if (!postRes.success || postRes.data == null) {
        setListError('게시물 목록을 불러오지 못했습니다.');
        toast({
          title: '게시물 조회 실패',
          description: postRes.message ?? '요청 실패',
          variant: 'destructive',
        });
      } else {
        setListError(null);
      }
    } catch (e) {
      setListError('게시물 목록을 불러오지 못했습니다.');
      toast({
        title: '게시물 조회 실패',
        description:
          e instanceof Error ? e.message : '네트워크 오류가 발생했습니다.',
        variant: 'destructive',
      });
    } finally {
      setListLoading(false);
    }
  }, [
    load,
    postFilters.status,
    postFilters.title,
    selectedGroupCode,
    serverSort,
    toast,
  ]);

  useEffect(() => {
    void loadWithToast();
  }, [loadWithToast]);

  const onSaveGroup = async () => {
    if (!(editingGroupId == null ? canCreate : canUpdate)) return;
    if (!isValidPostGroupCode(groupForm.groupCode)) {
      toast({
        title: '그룹 코드를 확인하세요',
        description: '영문 대문자(A–Z)만 입력할 수 있습니다.',
        variant: 'destructive',
      });
      return;
    }
    if (groupForm.groupName.trim().length === 0) {
      toast({
        title: '그룹명을 확인하세요',
        description: '그룹명은 필수입니다.',
        variant: 'destructive',
      });
      return;
    }
    const ok = await confirmAction('게시물 그룹을 저장하시겠습니까?');
    if (!ok) return;
    const res = await saveGroup();
    if (!res.success) {
      toast({
        title: '그룹 저장 실패',
        description: res.message ?? '요청 실패',
        variant: 'destructive',
      });
      return;
    }
    setGroupModalOpen(false);
    await loadWithToast();
  };

  const closeGroupModal = useCallback(() => {
    setGroupModalOpen(false);
    setEditingGroupId(null);
    setGroupForm({
      groupCode: '',
      groupName: '',
      description: '',
      active: 'true',
    });
  }, [setEditingGroupId, setGroupForm]);

  const onDeleteGroup = async () => {
    if (!canDelete || editingGroupId == null) return;
    const ok = await confirmAction(
      '게시물 그룹을 삭제하시겠습니까?\n게시물이 연결된 그룹은 삭제할 수 없습니다.',
    );
    if (!ok) return;
    try {
      const res = await removeGroup(editingGroupId);
      if (!res.success) {
        toast({
          title: '그룹 삭제 실패',
          description: res.message ?? '요청 실패',
          variant: 'destructive',
        });
        return;
      }
    } catch (e) {
      toast({
        title: '그룹 삭제 실패',
        description:
          e instanceof Error ? e.message : '네트워크 오류가 발생했습니다.',
        variant: 'destructive',
      });
      return;
    }
    toast({ title: '게시물 그룹을 삭제했습니다.', variant: 'success' });
    if (selectedGroupCode === groupForm.groupCode) setSelectedGroupCode('');
    closeGroupModal();
    await loadWithToast();
  };

  const openGroupEditFromFilter = useCallback(() => {
    if (!canUpdate) return;
    const g = groups.find((x) => x.groupCode === selectedGroupCode);
    if (g == null) {
      toast({
        title: '그룹을 선택하세요',
        description:
          '검색 조건의 그룹 코드에서 수정할 그룹을 먼저 선택해 주세요.',
        variant: 'destructive',
      });
      return;
    }
    fillGroupForEdit(g);
    setGroupModalOpen(true);
  }, [canUpdate, fillGroupForEdit, groups, selectedGroupCode, toast]);

  const openGroupEditFromPostRow = useCallback(
    (row: (typeof posts)[number]) => {
      if (!canUpdate) return;
      const g = groups.find((x) => x.id === row.groupId);
      if (g == null) {
        toast({
          title: '그룹 정보를 찾을 수 없습니다.',
          variant: 'destructive',
        });
        return;
      }
      fillGroupForEdit(g);
      setGroupModalOpen(true);
    },
    [canUpdate, fillGroupForEdit, groups, toast],
  );

  const onSavePost = async () => {
    if (!(editingPostId == null ? canCreate : canUpdate)) return;
    if (
      postForm.groupId.trim().length === 0 ||
      postForm.title.trim().length === 0
    ) {
      toast({
        title: '게시물 저장 실패',
        description: '그룹과 제목은 필수입니다.',
        variant: 'destructive',
      });
      return;
    }
    const ok = await confirmAction('게시물을 저장하시겠습니까?');
    if (!ok) return;
    const res = await savePost();
    if (!res.success) {
      toast({
        title: '게시물 저장 실패',
        description: res.message ?? '요청 실패',
        variant: 'destructive',
      });
      return;
    }
    setPostModalOpen(false);
    await loadWithToast();
  };

  const resetPostForm = useCallback(() => {
    setEditingPostId(null);
    setPostForm({
      groupId: '',
      title: '',
      bodyHtml: '',
      status: 'DRAFT',
      active: 'true',
    });
  }, [setEditingPostId, setPostForm]);

  const updatePostFilterDraft = useCallback(
    (key: keyof typeof initialPostFilters, value: string) => {
      setPostFilterDraft((prev) => ({ ...prev, [key]: value }));
    },
    [],
  );

  const openPostCreateModal = useCallback(() => {
    if (!canCreate) return;
    resetPostForm();
    const selectedGroup = groups.find(
      (group) => group.groupCode === selectedGroupCode,
    );
    const fallbackGroup = selectedGroup ?? groups[0];
    if (fallbackGroup != null) {
      setPostForm((prev) => ({ ...prev, groupId: String(fallbackGroup.id) }));
    }
    setPostModalOpen(true);
  }, [canCreate, groups, resetPostForm, selectedGroupCode, setPostForm]);

  const openPostEditModal = useCallback(
    (row: (typeof posts)[number]) => {
      if (!canUpdate) return;
      fillPostForEdit(row);
      setPostModalOpen(true);
    },
    [canUpdate, fillPostForEdit],
  );

  const resetPostFilters = useCallback(() => {
    setPostFilterDraft(initialPostFilters);
    setPostFilters(initialPostFilters);
  }, []);

  const searchedPosts = posts;

  const groupFilterOptions = useMemo(
    () =>
      groups.length === 0
        ? [{ value: '', label: '등록된 그룹이 없음' }]
        : groups.map((group) => ({
            value: group.groupCode,
            label: `${group.groupCode} (${group.groupName})`,
          })),
    [groups],
  );

  const postGroupSelectOptions = useMemo(
    () =>
      groups.length === 0
        ? [{ value: '', label: '등록된 그룹이 없음' }]
        : groups.map((group) => ({
            value: String(group.id),
            label: `${group.groupName} (${group.groupCode})`,
          })),
    [groups],
  );

  const postTotal = searchedPosts.length;
  const postTotalPages = Math.max(1, Math.ceil(postTotal / postPageSize));
  const safePostPage = Math.min(postPage, postTotalPages - 1);
  const pagedPosts = useMemo(
    () =>
      searchedPosts.slice(
        safePostPage * postPageSize,
        safePostPage * postPageSize + postPageSize,
      ),
    [postPageSize, safePostPage, searchedPosts],
  );

  useEffect(() => {
    setPostPage(0);
  }, [postFilters, postPageSize, selectedGroupCode, sorting]);

  useEffect(() => {
    if (groups.length === 0) {
      setSelectedGroupCode('');
      return;
    }
    const matched = groups.some(
      (group) => group.groupCode === selectedGroupCode,
    );
    if (matched) {
      return;
    }
    setSelectedGroupCode(groups[0]?.groupCode ?? '');
  }, [groups, selectedGroupCode]);

  const postColumns = useMemo<
    SystemColumnDef<(typeof posts)[number], unknown>[]
  >(
    () => [
      {
        id: 'no',
        header: 'No',
        size: 72,
        cell: ({ row }) => (
          <span>{postTotal - (safePostPage * postPageSize + row.index)}</span>
        ), // NOSONAR
        meta: { align: 'center' },
      },
      {
        accessorKey: 'title',
        header: '제목',
        size: postColumnSizeByKey.title,
        cell: ({ row }) => {
          // NOSONAR
          if (!canUpdate) return row.original.title;
          return (
            <button
              type="button"
              className={GRID_ROW_LINK_BUTTON_CLASS}
              onClick={() => openPostEditModal(row.original)}
            >
              {row.original.title}
            </button>
          );
        },
      },
      {
        accessorKey: 'groupName',
        header: '그룹',
        size: postColumnSizeByKey.groupName,
        cell: ({ row }) => {
          // NOSONAR
          if (!canUpdate) return row.original.groupName;
          return (
            <button
              type="button"
              className={GRID_ROW_LINK_BUTTON_CLASS}
              onClick={() => openGroupEditFromPostRow(row.original)}
            >
              {row.original.groupName}
            </button>
          );
        },
      },
      {
        accessorKey: 'status',
        header: '상태',
        size: postColumnSizeByKey.status,
        meta: { align: 'center' },
        cell: ({ row }) => (
          <span title={row.original.status}>
            {codeLabel(row.original.status)}
          </span>
        ),
      },
      {
        accessorKey: 'viewCount',
        header: '조회수',
        size: postColumnSizeByKey.viewCount,
        meta: { align: 'right' },
      },
    ],
    [
      canUpdate,
      openGroupEditFromPostRow,
      openPostEditModal,
      postPageSize,
      postTotal,
      safePostPage,
    ],
  );

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3">
        <SystemFilterPanel
          onEnterSearch={() => setPostFilters(postFilterDraft)}
        >
          <div className="grid grid-cols-1 items-end gap-2 md:grid-cols-6">
            <SelectField
              label="그룹 코드"
              value={selectedGroupCode}
              onChange={setSelectedGroupCode}
              disabled={groups.length === 0}
              options={groupFilterOptions}
            />
            <TextField
              label="제목"
              value={postFilterDraft.title}
              onChange={(value) => updatePostFilterDraft('title', value)}
              placeholder="제목 검색"
            />
            <SelectField
              label="상태"
              value={postFilterDraft.status}
              onChange={(value) => updatePostFilterDraft('status', value)}
              options={POST_STATUS_FILTER_OPTIONS}
            />
            <PageSizeSearchRow
              variant="system"
              inline
              className="md:col-span-6 md:col-start-1"
              onReset={resetPostFilters}
            />
          </div>
        </SystemFilterPanel>
        <div className="mt-3">
          <SystemGridToolbar
            page={safePostPage}
            totalPages={postTotalPages}
            total={postTotal}
            pageSize={postPageSize}
            onPageSizeChange={setPostPageSize}
            rightSlot={
              canCreate || canUpdate ? (
                <>
                  {canCreate ? (
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => {
                        setEditingGroupId(null);
                        setGroupForm({
                          groupCode: '',
                          groupName: '',
                          description: '',
                          active: 'true',
                        });
                        setGroupModalOpen(true);
                      }}
                    >
                      <IconPlus className="mr-1" />
                      그룹 등록
                    </Button>
                  ) : null}
                  {canUpdate ? (
                    <Button
                      type="button"
                      variant="outline"
                      disabled={groups.length === 0}
                      onClick={openGroupEditFromFilter}
                    >
                      <IconPencil className="mr-1" />
                      그룹 수정
                    </Button>
                  ) : null}
                  {canCreate ? (
                    <Button
                      type="button"
                      onClick={() => {
                        openPostCreateModal();
                      }}
                      disabled={groups.length === 0}
                    >
                      <IconPlus className="mr-1" />
                      등록
                    </Button>
                  ) : null}
                </>
              ) : null
            }
          />
          <SystemDataTable
            data={pagedPosts}
            columns={postColumns}
            sorting={sorting}
            onSortingChange={setSorting}
            manualSorting
            loading={listLoading}
            error={listError}
            onRetry={() => void loadWithToast()}
            emptyLabel="게시물 데이터가 없습니다."
            emptyDescription="검색 조건을 바꾸거나 새 게시물을 등록해 보세요."
            emptyAction={
              canCreate ? (
                <Button
                  type="button"
                  size="sm"
                  disabled={groups.length === 0}
                  onClick={() => openPostCreateModal()}
                >
                  게시물 등록
                </Button>
              ) : null
            }
          />
          <PaginationNumberBar
            page={safePostPage}
            totalPages={postTotalPages}
            total={postTotal}
            onPageChange={setPostPage}
          />
        </div>
      </div>
      <ModalShell
        open={postModalOpen}
        onClose={() => setPostModalOpen(false)}
        innerClassName="w-[min(100vw-2rem,72rem)] max-w-[calc(100vw-2rem)]"
      >
        <AdminScrollableModalCard
          title={editingPostId == null ? '게시물 등록' : '게시물 수정'}
          onClose={() => setPostModalOpen(false)}
          maxHeightClassName="max-h-[min(92dvh,56rem)]"
          footer={
            <>
              <Button type="button" variant="outline" onClick={resetPostForm}>
                <IconRotateCcw className="mr-1" />
                초기화
              </Button>
              <Button
                type="button"
                onClick={() => void onSavePost()}
                disabled={!(editingPostId == null ? canCreate : canUpdate)}
              >
                <IconSave className="mr-1" />
                저장
              </Button>
            </>
          }
        >
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <SelectField
              label="그룹"
              required
              value={postForm.groupId}
              onChange={(value) =>
                setPostForm((p) => ({ ...p, groupId: value }))
              }
              disabled={groups.length === 0}
              options={postGroupSelectOptions}
            />
            <TextField
              label="제목"
              required
              value={postForm.title}
              onChange={(value) => setPostForm((p) => ({ ...p, title: value }))}
              placeholder="제목"
              labelSpanClassName="text-xs"
            />
            <SelectField
              label="상태"
              value={postForm.status}
              onChange={(value) =>
                setPostForm((p) => ({ ...p, status: value }))
              }
              options={[
                { value: 'DRAFT', label: '초안' },
                { value: 'PUBLISHED', label: '발행' },
                { value: 'ARCHIVED', label: '보관' },
              ]}
            />
            <SelectField
              label="사용 여부"
              value={postForm.active}
              onChange={(value) =>
                setPostForm((p) => ({ ...p, active: value }))
              }
              options={[
                { value: 'true', label: '사용' },
                { value: 'false', label: '미사용' },
              ]}
            />
            <div className="md:col-span-2">
              <span className="mb-1 block text-xs font-semibold text-slate-600">
                본문
              </span>
              <LexicalBodyEditor
                value={postForm.bodyHtml}
                onChange={(nextHtml) =>
                  setPostForm((p) => ({ ...p, bodyHtml: nextHtml }))
                }
              />
            </div>
          </div>
        </AdminScrollableModalCard>
      </ModalShell>
      <ModalShell
        open={groupModalOpen}
        onClose={closeGroupModal}
        innerClassName="w-[min(100vw-2rem,64rem)] max-w-[calc(100vw-2rem)]"
      >
        <AdminScrollableModalCard
          title={
            editingGroupId == null ? '게시물 그룹 등록' : '게시물 그룹 수정'
          }
          onClose={closeGroupModal}
          footer={
            <>
              {editingGroupId != null && canDelete ? (
                <Button
                  type="button"
                  variant="destructive"
                  onClick={() => void onDeleteGroup()}
                >
                  <IconTrash className="mr-1" />
                  삭제
                </Button>
              ) : null}
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  if (editingGroupId == null) {
                    setGroupForm({
                      groupCode: '',
                      groupName: '',
                      description: '',
                      active: 'true',
                    });
                    return;
                  }
                  const g = groups.find((x) => x.id === editingGroupId);
                  if (g != null) {
                    fillGroupForEdit(g);
                  }
                }}
              >
                <IconRotateCcw className="mr-1" />
                초기화
              </Button>
              <Button
                type="button"
                onClick={() => void onSaveGroup()}
                disabled={!(editingGroupId == null ? canCreate : canUpdate)}
              >
                <IconSave className="mr-1" />
                저장
              </Button>
            </>
          }
        >
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <TextField
              label="그룹 코드"
              required
              value={groupForm.groupCode}
              onChange={(value) =>
                setGroupForm((p) => ({
                  ...p,
                  groupCode: sanitizePostGroupCodeInput(value),
                }))
              }
              placeholder="영문 대문자 (예: NOTICE)"
              labelSpanClassName="text-xs"
            />
            <TextField
              label="그룹명"
              required
              value={groupForm.groupName}
              onChange={(value) =>
                setGroupForm((p) => ({ ...p, groupName: value }))
              }
              placeholder="그룹명"
              labelSpanClassName="text-xs"
            />
            <TextField
              label="설명"
              value={groupForm.description}
              onChange={(value) =>
                setGroupForm((p) => ({ ...p, description: value }))
              }
              placeholder="설명"
              labelSpanClassName="text-xs"
            />
            <SelectField
              label="사용 여부"
              value={groupForm.active}
              onChange={(value) =>
                setGroupForm((p) => ({ ...p, active: value }))
              }
              options={[
                { value: 'true', label: '사용' },
                { value: 'false', label: '미사용' },
              ]}
            />
          </div>
        </AdminScrollableModalCard>
      </ModalShell>
    </div>
  );
}
