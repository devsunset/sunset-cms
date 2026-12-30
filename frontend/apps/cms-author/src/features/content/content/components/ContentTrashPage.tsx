'use client';

import { useState, useTransition } from 'react';
import Link from 'next/link';

import { useContentTrash } from '@/features/content/content/hooks/useContents';
import { serviceStatusLabel } from '@/features/content/content/lib/content-status';
import {
  purgeContentFromTrash,
  restoreContentFromTrash,
} from '@/features/content/content/services/content';
import type { ContentResponse } from '@/features/content/types/types/content';
import {
  PaginationNumberBar,
  SystemGridToolbar,
} from '@/shared/components/ListPaging';
import { ModalShell } from '@/shared/components/ModalShell';
import { useToast } from '@/shared/components/toast/ToastProvider';
import { IconTrash } from '@/shared/components/UiIcons';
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

/**
 * 콘텐츠 휴지통. 삭제(휴지통 이동)한 콘텐츠를 복원하거나 영구 삭제한다.
 * 보존 기간이 지난 항목은 서버가 주기적으로 영구 삭제하므로, 그 전에
 * 복원해야 한다는 점을 화면에 명시한다.
 */
export function ContentTrashPage() {
  const queryClient = useQueryClient();
  const { push: toast } = useToast();
  const [isPending, startTransition] = useTransition();
  useTransitionGlobalLoading(isPending);
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(20);
  const [searchDraft, setSearchDraft] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [purgeTarget, setPurgeTarget] = useState<ContentResponse | null>(null);
  const [purgeConfirmText, setPurgeConfirmText] = useState('');

  const { data, error, isLoading, refetch } = useContentTrash(
    page,
    pageSize,
    searchQuery,
  );
  useToastQueryError(error, { title: '휴지통 목록을 불러오지 못했습니다' });

  const items = data?.success ? (data.data?.items ?? []) : [];
  const total = data?.success ? (data.data?.total ?? 0) : 0;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  const applySearch = () => {
    setSearchQuery(searchDraft.trim());
    setPage(0);
  };
  const resetSearch = () => {
    setSearchDraft('');
    setSearchQuery('');
    setPage(0);
  };

  const refreshAfterChange = async () => {
    await queryClient.invalidateQueries({
      queryKey: ['author-contents-trash'],
    });
    await queryClient.invalidateQueries({ queryKey: ['author-contents'] });
  };

  const runRestore = (item: ContentResponse) => {
    startTransition(async () => {
      const res = await runWithGlobalLoading(() =>
        restoreContentFromTrash(item.id),
      );
      if (!res.success) {
        toast({
          title: '휴지통 복원 실패',
          description: res.message ?? '요청 처리 중 오류가 발생했습니다.',
          variant: 'destructive',
        });
        return;
      }
      toast({
        title: '휴지통에서 복원했습니다.',
        description: item.title,
        variant: 'success',
      });
      await refreshAfterChange();
    });
  };

  const runPurge = () => {
    const target = purgeTarget;
    if (target == null) return;
    setPurgeTarget(null);
    setPurgeConfirmText('');
    startTransition(async () => {
      const res = await runWithGlobalLoading(() =>
        purgeContentFromTrash(target.id),
      );
      if (!res.success) {
        toast({
          title: '영구 삭제 실패',
          description: res.message ?? '요청 처리 중 오류가 발생했습니다.',
          variant: 'destructive',
        });
        return;
      }
      toast({ title: '영구 삭제했습니다.', description: target.title, variant: 'success' });
      await refreshAfterChange();
    });
  };

  return (
    <div className="w-full space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-slate-600">
          휴지통 콘텐츠는 공개·목록·검색에서 제외됩니다. 보존 기간이 지나면
          자동으로 영구 삭제되니, 필요한 콘텐츠는 그 전에 복원하세요.
        </p>
        <Link href="/admin/content/contents">
          <Button variant="outline" size="sm">
            콘텐츠 목록으로
          </Button>
        </Link>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="mb-3 flex min-w-0 items-center gap-2">
          <label className="sr-only" htmlFor="content-trash-search">
            휴지통 검색
          </label>
          <Input
            id="content-trash-search"
            value={searchDraft}
            onChange={(event) => setSearchDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault();
                applySearch();
              }
            }}
            placeholder="제목·슬러그로 검색"
            className="min-w-0 flex-1"
          />
          <Button type="button" size="sm" onClick={applySearch}>
            검색
          </Button>
          {searchQuery.length > 0 ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={resetSearch}
            >
              초기화
            </Button>
          ) : null}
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
            title="휴지통 목록을 불러오지 못했습니다."
            onRetry={() => void refetch()}
          />
        ) : null}
        {!isLoading && !error && items.length === 0 ? (
          <EmptyState
            compact
            title={
              searchQuery.length > 0
                ? '검색 결과가 없습니다.'
                : '휴지통이 비어 있습니다.'
            }
            description={
              searchQuery.length > 0
                ? `'${searchQuery}'에 맞는 휴지통 콘텐츠가 없습니다.`
                : '콘텐츠를 삭제하면 휴지통으로 이동해 여기에 표시됩니다.'
            }
            action={
              searchQuery.length > 0 ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={resetSearch}
                >
                  검색 초기화
                </Button>
              ) : (
                <Button asChild variant="outline" size="sm">
                  <Link href="/admin/content/contents">콘텐츠 목록으로</Link>
                </Button>
              )
            }
          />
        ) : null}
        <div className="space-y-1">
          {items.map((item) => (
            <div
              key={item.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-slate-100 px-2 py-2"
            >
              <div className="min-w-0">
                <p className="truncate text-sm text-slate-800" title={item.title}>
                  #{item.id} {item.title}
                </p>
                <p className="text-xs break-keep text-slate-500">
                  {item.siteNodeNamePath ?? '노드 없음'}
                  {' · '}
                  {serviceStatusLabel(item.serviceStatus)}
                  {item.slug ? ` · /${item.slug}` : ''}
                  {' · 삭제 '}
                  {item.deletedAt
                    ? formatDateTimeDisplay(item.deletedAt)
                    : '—'}
                  {item.deletedBy ? ` (${item.deletedBy})` : ''}
                </p>
              </div>
              <div className="flex shrink-0 gap-1">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={isPending}
                  onClick={() => runRestore(item)}
                >
                  복원
                </Button>
                <Button
                  variant="destructive"
                  size="sm"
                  disabled={isPending}
                  onClick={() => {
                    setPurgeTarget(item);
                    setPurgeConfirmText('');
                  }}
                >
                  <IconTrash className="mr-1" />
                  영구 삭제
                </Button>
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

      <ModalShell
        open={purgeTarget != null}
        onClose={() => setPurgeTarget(null)}
        ariaLabelledBy="content-trash-purge-title"
        innerClassName="w-full max-w-md"
      >
        <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-lg">
          <h3
            id="content-trash-purge-title"
            className="text-base font-semibold text-slate-900"
          >
            영구 삭제 확인
          </h3>
          <p className="mt-2 text-sm text-slate-600">
            「{purgeTarget?.title}」을(를) 영구 삭제합니다. 리비전 이력을 포함해
            되돌릴 수 없습니다. 계속하려면 아래에{' '}
            <strong>영구 삭제</strong>를 입력하세요.
          </p>
          <label className="mt-3 block space-y-1">
            <span className="block text-xs font-medium text-slate-600">
              확인 문구
            </span>
            <Input
              value={purgeConfirmText}
              onChange={(event) => setPurgeConfirmText(event.target.value)}
              placeholder="영구 삭제"
              autoComplete="off"
            />
          </label>
          <div className="mt-4 flex justify-end gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPurgeTarget(null)}
            >
              취소
            </Button>
            <Button
              variant="destructive"
              size="sm"
              disabled={isPending || purgeConfirmText.trim() !== '영구 삭제'}
              onClick={runPurge}
            >
              영구 삭제 실행
            </Button>
          </div>
        </div>
      </ModalShell>
    </div>
  );
}
