'use client';

import { useState, useTransition } from 'react';
import Link from 'next/link';

import { usePendingApprovalList } from '@/features/content/content/hooks/useContents';
import { openContentDiffInWindow } from '@/features/content/content/lib/content-review-windows';
import {
  approveContentApproval,
  rejectContentApproval,
} from '@/features/content/content/services/content';
import {
  canPermission,
  useRbacSession,
} from '@/features/system/rbac/hooks/useRbacSession';
import {
  PaginationNumberBar,
  SystemGridToolbar,
} from '@/shared/components/ListPaging';
import { ModalShell } from '@/shared/components/ModalShell';
import { useToast } from '@/shared/components/toast/ToastProvider';
import { useToastQueryError } from '@/shared/hooks/useToastQueryError';
import { runWithGlobalLoading } from '@/shared/lib/global-loading-store';
import { useTransitionGlobalLoading } from '@/shared/lib/use-transition-global-loading';

import {
  Button,
  EmptyState,
  ErrorState,
  formatDateTimeDisplay,
  Input,
  TableSkeleton,
} from '@sunset/ui';
import { useQueryClient } from '@tanstack/react-query';

type PendingSortKey = 'updatedAt-desc' | 'updatedAt-asc' | 'title-asc' | 'author-asc';

const PENDING_SORT_OPTIONS: ReadonlyArray<
  Readonly<{ key: PendingSortKey; label: string; sortBy: string; sortDir: 'asc' | 'desc' }>
> = [
  { key: 'updatedAt-desc', label: '상신 최신순', sortBy: 'updatedAt', sortDir: 'desc' },
  { key: 'updatedAt-asc', label: '상신 오래된순', sortBy: 'updatedAt', sortDir: 'asc' },
  { key: 'title-asc', label: '제목순', sortBy: 'title', sortDir: 'asc' },
  { key: 'author-asc', label: '작성자순', sortBy: 'author', sortDir: 'asc' },
];

export default function PendingApprovalsPage() {
  const queryClient = useQueryClient();
  const { push: toast } = useToast();
  const { session: rbacSession } = useRbacSession();
  const canUpdate = canPermission(rbacSession, 'CONTENT', 'UPDATE');
  const [isPending, startTransition] = useTransition();
  useTransitionGlobalLoading(isPending);
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(20);
  const [searchDraft, setSearchDraft] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortKey, setSortKey] = useState<PendingSortKey>('updatedAt-desc');
  const activeSort =
    PENDING_SORT_OPTIONS.find((option) => option.key === sortKey) ??
    PENDING_SORT_OPTIONS[0];
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [rejectModalOpen, setRejectModalOpen] = useState(false);
  const [rejectComment, setRejectComment] = useState('');
  const [rejectTargetIds, setRejectTargetIds] = useState<number[]>([]);
  const [approveConfirmOpen, setApproveConfirmOpen] = useState(false);
  const [approveTargetIds, setApproveTargetIds] = useState<number[]>([]);
  const [recentActions, setRecentActions] = useState<
    ReadonlyArray<{
      id: number;
      action: 'APPROVE' | 'REJECT';
      success: boolean;
      at: string;
      message?: string;
    }>
  >([]);

  const { data, error, isLoading, refetch } = usePendingApprovalList(
    page,
    pageSize,
    { q: searchQuery, sortBy: activeSort.sortBy, sortDir: activeSort.sortDir },
  );

  const applySearch = () => {
    setSearchQuery(searchDraft.trim());
    setPage(0);
    setSelectedIds([]);
  };
  const resetSearch = () => {
    setSearchDraft('');
    setSearchQuery('');
    setPage(0);
    setSelectedIds([]);
  };
  useToastQueryError(error, { title: '승인 대기 목록을 불러오지 못했습니다' });

  const items = data?.success ? (data.data?.items ?? []) : [];
  const total = data?.success ? (data.data?.total ?? 0) : 0;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  const toggleSelection = (id: number) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const runApprove = (targets: number[]) => {
    if (!canUpdate) {
      return;
    }
    setApproveTargetIds([...targets]);
    setApproveConfirmOpen(true);
  };

  const runApproveConfirmed = () => {
    if (!canUpdate) {
      return;
    }
    const targets = [...approveTargetIds];
    setApproveConfirmOpen(false);
    startTransition(async () => {
      let ok = 0;
      let fail = 0;
      const logs: Array<{
        id: number;
        action: 'APPROVE';
        success: boolean;
        at: string;
        message?: string;
      }> = [];
      for (const id of targets) {
        const res = await runWithGlobalLoading(() =>
          approveContentApproval(id),
        );
        if (res.success) {
          ok += 1;
          logs.push({
            id,
            action: 'APPROVE',
            success: true,
            at: new Date().toISOString(),
          });
        } else {
          fail += 1;
          logs.push({
            id,
            action: 'APPROVE',
            success: false,
            at: new Date().toISOString(),
            message: res.message ?? '승인 실패',
          });
        }
      }
      toast({
        title: '승인 처리 완료',
        description: `성공 ${ok}건, 실패 ${fail}건`,
        variant: fail > 0 ? 'warning' : 'success',
      });
      setSelectedIds([]);
      setRecentActions((prev) => [...logs, ...prev].slice(0, 20));
      await queryClient.invalidateQueries({
        queryKey: ['author-contents-pending'],
      });
      await queryClient.invalidateQueries({ queryKey: ['author-contents'] });
    });
  };

  const runReject = () => {
    if (!canUpdate) {
      return;
    }
    const comment = rejectComment.trim();
    if (comment.length === 0) {
      toast({ title: '반려 사유를 입력해야 합니다.', variant: 'warning' });
      return;
    }
    const targets = [...rejectTargetIds];
    setRejectModalOpen(false);
    startTransition(async () => {
      let ok = 0;
      let fail = 0;
      const logs: Array<{
        id: number;
        action: 'REJECT';
        success: boolean;
        at: string;
        message?: string;
      }> = [];
      for (const id of targets) {
        const res = await runWithGlobalLoading(() =>
          rejectContentApproval(id, comment),
        );
        if (res.success) {
          ok += 1;
          logs.push({
            id,
            action: 'REJECT',
            success: true,
            at: new Date().toISOString(),
          });
        } else {
          fail += 1;
          logs.push({
            id,
            action: 'REJECT',
            success: false,
            at: new Date().toISOString(),
            message: res.message ?? '반려 실패',
          });
        }
      }
      toast({
        title: '반려 처리 완료',
        description: `성공 ${ok}건, 실패 ${fail}건`,
        variant: fail > 0 ? 'warning' : 'success',
      });
      setSelectedIds([]);
      setRecentActions((prev) => [...logs, ...prev].slice(0, 20));
      await queryClient.invalidateQueries({
        queryKey: ['author-contents-pending'],
      });
      await queryClient.invalidateQueries({ queryKey: ['author-contents'] });
    });
  };

  return (
    <div className="w-full space-y-4">
      <div className="flex items-center justify-end">
        <Link href="/admin/content/contents">
          <Button variant="outline" size="sm">
            콘텐츠 목록으로
          </Button>
        </Link>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="mb-2 flex flex-wrap items-center gap-2">
          {canUpdate ? (
            <>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  if (selectedIds.length === items.length) setSelectedIds([]);
                  else setSelectedIds(items.map((x) => x.id));
                }}
              >
                {selectedIds.length === items.length && items.length > 0
                  ? '전체 해제'
                  : '전체 선택'}
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={isPending || selectedIds.length === 0}
                onClick={() => runApprove(selectedIds)}
              >
                선택 승인
              </Button>
              <Button
                variant="destructive"
                size="sm"
                disabled={isPending || selectedIds.length === 0}
                onClick={() => {
                  setRejectTargetIds([...selectedIds]);
                  setRejectComment('PENDING_PAGE_BULK_REJECT');
                  setRejectModalOpen(true);
                }}
              >
                선택 반려
              </Button>
            </>
          ) : null}
        </div>

        <div className="mb-3 flex flex-col gap-2 lg:flex-row lg:items-center">
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <label className="sr-only" htmlFor="pending-approval-search">
              승인 대기 검색
            </label>
            <Input
              id="pending-approval-search"
              value={searchDraft}
              onChange={(event) => setSearchDraft(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.preventDefault();
                  applySearch();
                }
              }}
              placeholder="제목·슬러그·작성자·ID로 검색"
              className="min-w-0 flex-1"
            />
            <Button type="button" size="sm" onClick={applySearch}>
              검색
            </Button>
            {searchQuery.length > 0 ? (
              <Button type="button" variant="outline" size="sm" onClick={resetSearch}>
                초기화
              </Button>
            ) : null}
          </div>
          <div
            className="flex shrink-0 items-center gap-1"
            role="group"
            aria-label="승인 대기 정렬"
          >
            {PENDING_SORT_OPTIONS.map((option) => (
              <Button
                key={option.key}
                type="button"
                size="sm"
                variant={sortKey === option.key ? 'default' : 'outline'}
                aria-pressed={sortKey === option.key}
                className="flex-1 whitespace-nowrap lg:flex-none"
                onClick={() => {
                  setSortKey(option.key);
                  setPage(0);
                  setSelectedIds([]);
                }}
              >
                {option.label}
              </Button>
            ))}
          </div>
        </div>

        <SystemGridToolbar
          pageSize={pageSize}
          pageSizeOptions={[10, 20, 50]}
          onPageSizeChange={(next) => {
            setPageSize(next);
            setPage(0);
          }}
          page={page}
          totalPages={totalPages}
          total={total}
          rowCount={items.length}
        />
        {isLoading && items.length === 0 ? (
          <TableSkeleton rows={5} columns={3} />
        ) : null}
        {!isLoading && error && items.length === 0 ? (
          <ErrorState
            compact
            title="승인 대기 목록을 불러오지 못했습니다."
            onRetry={() => void refetch()}
          />
        ) : null}
        {!isLoading && !error && items.length === 0 && searchQuery.length > 0 ? (
          <EmptyState
            compact
            title="검색 결과가 없습니다."
            description={`'${searchQuery}'에 맞는 승인 대기 콘텐츠가 없습니다.`}
            action={
              <Button type="button" variant="outline" size="sm" onClick={resetSearch}>
                검색 초기화
              </Button>
            }
          />
        ) : null}
        {!isLoading && !error && items.length === 0 && searchQuery.length === 0 ? (
          <EmptyState
            compact
            title="승인 대기 중인 콘텐츠가 없습니다."
            description="결재 상신된 콘텐츠가 있으면 여기에 표시됩니다."
            action={
              <Button asChild variant="outline" size="sm">
                <Link href="/admin/content/contents">콘텐츠 목록으로</Link>
              </Button>
            }
          />
        ) : null}
        <div className="space-y-1">
          {items.map((item) => (
            <div
              key={item.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-slate-100 px-2 py-2"
            >
              <div className="flex items-center gap-2">
                {canUpdate ? (
                  <input
                    type="checkbox"
                    checked={selectedIds.includes(item.id)}
                    onChange={() => toggleSelection(item.id)}
                  />
                ) : null}
                {canUpdate ? (
                  <Link
                    href={`/admin/content/contents/studio/${item.id}`}
                    className="text-sm text-blue-700 hover:underline"
                  >
                    #{item.id} {item.title}
                  </Link>
                ) : (
                  <span className="text-sm text-slate-800">
                    #{item.id} {item.title}
                  </span>
                )}
                <span className="text-xs text-slate-500">
                  {item.workflowStatusActorUsername ?? item.authorId}
                  {' · '}
                  {formatDateTimeDisplay(item.updatedAt)}
                </span>
              </div>
              <div className="flex gap-1">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={isPending}
                  onClick={() => openContentDiffInWindow(item.id)}
                >
                  Diff
                </Button>
                {canUpdate ? (
                  <>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={isPending}
                      onClick={() => runApprove([item.id])}
                    >
                      승인
                    </Button>
                    <Button
                      variant="destructive"
                      size="sm"
                      disabled={isPending}
                      onClick={() => {
                        setRejectTargetIds([item.id]);
                        setRejectComment('PENDING_PAGE_REJECT');
                        setRejectModalOpen(true);
                      }}
                    >
                      반려
                    </Button>
                  </>
                ) : null}
              </div>
            </div>
          ))}
        </div>

        <PaginationNumberBar
          className="mt-3"
          page={page}
          totalPages={totalPages}
          total={total}
          onPageChange={setPage}
        />
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <h2 className="mb-2 text-sm font-semibold text-slate-900">
          최근 처리 이력
        </h2>
        {recentActions.length === 0 ? (
          <p className="text-sm text-slate-500">
            이 화면에서 수행한 처리 이력이 없습니다.
          </p>
        ) : (
          <div className="space-y-1">
            {recentActions.map((log, idx) => (
              <div
                key={`${log.id}-${log.action}-${log.at}-${idx}`}
                className="flex flex-wrap items-center justify-between rounded-md border border-slate-100 px-2 py-1 text-xs"
              >
                <span
                  className={log.success ? 'text-emerald-700' : 'text-rose-700'}
                >
                  #{log.id} {log.action} {log.success ? '성공' : '실패'}
                </span>
                <span className="text-slate-500">
                  {new Date(log.at).toLocaleString()}
                </span>
                {log.message && (
                  <span className="w-full text-slate-500">{log.message}</span>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      <ModalShell
        open={approveConfirmOpen}
        onClose={() => setApproveConfirmOpen(false)}
        ariaLabelledBy="pending-page-approve-confirm-title"
        innerClassName="w-full max-w-md"
      >
        <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-lg">
          <h3
            id="pending-page-approve-confirm-title"
            className="text-base font-semibold text-slate-900"
          >
            승인 실행 확인
          </h3>
          <p className="mt-2 text-sm text-slate-600">
            선택한 {approveTargetIds.length}건을 승인하여 라이브에 반영합니다.
            계속 진행할까요?
          </p>
          <div className="mt-4 flex justify-end gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setApproveConfirmOpen(false)}
            >
              취소
            </Button>
            <Button
              size="sm"
              disabled={isPending}
              onClick={runApproveConfirmed}
            >
              승인 실행
            </Button>
          </div>
        </div>
      </ModalShell>

      <ModalShell
        open={rejectModalOpen}
        onClose={() => setRejectModalOpen(false)}
        ariaLabelledBy="pending-page-reject-title"
        innerClassName="w-full max-w-lg"
      >
        <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-lg">
          <h3
            id="pending-page-reject-title"
            className="text-base font-semibold text-slate-900"
          >
            반려 사유 입력
          </h3>
          <textarea
            className="mt-3 min-h-24 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
            value={rejectComment}
            onChange={(e) => setRejectComment(e.target.value)}
            placeholder="반려 사유"
          />
          <div className="mt-3 flex justify-end gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setRejectModalOpen(false)}
            >
              취소
            </Button>
            <Button
              size="sm"
              variant="destructive"
              disabled={isPending}
              onClick={runReject}
            >
              반려 실행
            </Button>
          </div>
        </div>
      </ModalShell>
    </div>
  );
}
