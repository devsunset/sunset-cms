'use client';

/**
 * 휴지통 전용 페이지. `useAssetTrash`로 목록, 복구/영구 삭제는 단건·일괄 mutation.
 * 권한: `ASSET_TRASH` READ/UPDATE/DELETE. 확인창은 `confirmAction` 규칙 따름.
 */
import { useEffect, useMemo, useState } from 'react';

import {
  useAssetTrash,
  useBulkPurgeAssets,
  useBulkRestoreAssets,
  usePurgeAsset,
  useRestoreAsset,
} from '@/features/assets/hooks/useAssetTrash';
import {
  PermissionDenied,
  PermissionSessionLoading,
} from '@/features/system/rbac/components/PermissionGate';
import {
  canPermission,
  useRbacSession,
} from '@/features/system/rbac/hooks/useRbacSession';
import {
  PaginationNumberBar,
  SystemGridToolbar,
} from '@/shared/components/ListPaging';
import { useToast } from '@/shared/components/toast/ToastProvider';
import {
  IconRotateCcw,
  IconSearch,
  IconTrash,
  IconX,
} from '@/shared/components/ui-icons';
import { confirmAction } from '@/shared/lib/confirm-action';

import {
  Button,
  EmptyState,
  ErrorState,
  formatDateTimeDisplay,
  Input,
  Skeleton,
} from '@sunset/ui';

/** 삭제일시 표시: 공용 유틸(`YYYY-MM-DD HH:mm:ss`)을 초 없이 `YYYY.MM.DD HH:mm` 형태로. */
function formatDeletedAt(deletedAt: string | null): string {
  const formatted = formatDateTimeDisplay(deletedAt, { empty: '-' });
  return formatted === '-' ? '-' : formatted.slice(0, 16).replace(/-/g, '.');
}

export default function AssetTrashPage() {
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(20);
  const [q, setQ] = useState('');
  const [inputQ, setInputQ] = useState('');
  const { session, loading: sessionLoading } = useRbacSession();
  const { push } = useToast();

  const canReadTrash = canPermission(session, 'ASSET_TRASH', 'READ');
  const canRestore = canPermission(session, 'ASSET_TRASH', 'UPDATE');
  const canPurge = canPermission(session, 'ASSET_TRASH', 'DELETE');

  const trashQuery = useAssetTrash(
    {
      page,
      size: pageSize,
      q: q.trim() ? q.trim() : undefined,
    },
    !sessionLoading && canReadTrash,
  );
  const restoreMutation = useRestoreAsset();
  const purgeMutation = usePurgeAsset();
  const bulkRestoreMutation = useBulkRestoreAssets();
  const bulkPurgeMutation = useBulkPurgeAssets();

  const [selectedIds, setSelectedIds] = useState<ReadonlySet<number>>(
    new Set(),
  );
  const selectedCount = selectedIds.size;

  const items = useMemo(
    () => trashQuery.data?.items ?? [],
    [trashQuery.data?.items],
  );
  const itemIds = useMemo(() => items.map((it) => it.id), [items]);
  const allSelectedInPage =
    itemIds.length > 0 && itemIds.every((id) => selectedIds.has(id));

  useEffect(() => {
    setSelectedIds(new Set());
  }, [page, q]);

  const totalPages = useMemo(() => {
    const total = trashQuery.data?.total ?? 0;
    return Math.max(1, Math.ceil(total / pageSize));
  }, [pageSize, trashQuery.data?.total]);

  const anyBulkPending =
    bulkRestoreMutation.isPending || bulkPurgeMutation.isPending;

  function toggleSelect(id: number) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleSelectAllInPage() {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (allSelectedInPage) {
        for (const id of itemIds) next.delete(id);
      } else {
        for (const id of itemIds) next.add(id);
      }
      return next;
    });
  }

  function clearSelection() {
    setSelectedIds(new Set());
  }

  if (sessionLoading) {
    return <PermissionSessionLoading />;
  }

  if (!canReadTrash) {
    return (
      <PermissionDenied
        resource="ASSET_TRASH"
        message="휴지통 조회 권한이 없습니다."
      />
    );
  }

  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-slate-200 bg-white p-4">
        <form
          role="search"
          className="flex flex-wrap items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            setPage(0);
            setQ(inputQ);
          }}
        >
          <Input
            type="search"
            value={inputQ}
            onChange={(e) => setInputQ(e.target.value)}
            placeholder="파일명/제목/설명/태그 검색"
            aria-label="휴지통 자산 검색"
            className="h-9 min-w-[280px] rounded-md border border-slate-300 px-3 text-sm"
          />
          <Button type="submit">
            <IconSearch className="mr-1 h-4 w-4" aria-hidden />
            검색
          </Button>
          {q.trim().length > 0 ? (
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setInputQ('');
                setQ('');
                setPage(0);
              }}
            >
              검색 초기화
            </Button>
          ) : null}
        </form>
      </div>

      <SystemGridToolbar
        className="mb-0"
        pageSize={pageSize}
        pageSizeOptions={[10, 20, 50]}
        onPageSizeChange={(next) => {
          setPageSize(next);
          setPage(0);
        }}
        page={page}
        totalPages={totalPages}
        total={trashQuery.data?.total ?? 0}
        rowCount={items.length}
      />

      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        {selectedCount > 0 ? (
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-slate-50/70 px-3 py-2 text-sm">
            <div className="text-slate-700">
              <span className="font-semibold">{selectedCount}</span>개 선택됨
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                disabled={!canRestore || anyBulkPending}
                onClick={async () => {
                  const ids = Array.from(selectedIds);
                  const ok = await confirmAction(
                    `선택한 자산을 복구하시겠습니까?\n대상: ${ids.length}건`,
                  );
                  if (!ok) return;
                  try {
                    const res = await bulkRestoreMutation.mutateAsync(ids);
                    const failed = res.failed?.length ?? 0;
                    if (failed > 0) {
                      push({
                        title: '일부 자산 복구에 실패했습니다.',
                        description: `성공 ${res.succeededIds.length}건 / 실패 ${failed}건`,
                        variant: 'destructive',
                      });
                    } else {
                      push({
                        title: '자산이 복구되었습니다.',
                        variant: 'success',
                      });
                    }
                    clearSelection();
                  } catch (error) {
                    push({
                      title: '복구에 실패했습니다.',
                      description:
                        error instanceof Error ? error.message : undefined,
                      variant: 'destructive',
                    });
                  }
                }}
              >
                <IconRotateCcw className="mr-1 h-4 w-4" aria-hidden />
                선택 복구
              </Button>
              <Button
                type="button"
                className="bg-red-600 text-white hover:bg-red-700"
                disabled={!canPurge || anyBulkPending}
                onClick={async () => {
                  const ids = Array.from(selectedIds);
                  const ok = await confirmAction(
                    `선택한 자산을 영구 삭제하시겠습니까?\n대상: ${ids.length}건\n이 작업은 되돌릴 수 없습니다.`,
                  );
                  if (!ok) return;
                  try {
                    const res = await bulkPurgeMutation.mutateAsync(ids);
                    const failed = res.failed?.length ?? 0;
                    if (failed > 0) {
                      push({
                        title: '일부 자산 영구 삭제에 실패했습니다.',
                        description: `성공 ${res.succeededIds.length}건 / 실패 ${failed}건`,
                        variant: 'destructive',
                      });
                    } else {
                      push({
                        title: '자산이 영구 삭제되었습니다.',
                        variant: 'success',
                      });
                    }
                    clearSelection();
                  } catch (error) {
                    push({
                      title: '영구 삭제에 실패했습니다.',
                      description:
                        error instanceof Error ? error.message : undefined,
                      variant: 'destructive',
                    });
                  }
                }}
              >
                <IconTrash className="mr-1 h-4 w-4" aria-hidden />
                선택 영구 삭제
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={clearSelection}
                disabled={anyBulkPending}
              >
                <IconX className="mr-1 h-4 w-4" aria-hidden />
                선택 해제
              </Button>
            </div>
          </div>
        ) : null}
        <div className="relative">
          <div
            className="pointer-events-none absolute inset-y-0 right-0 z-10 w-10 bg-gradient-to-l from-slate-900/15 to-transparent min-[1100px]:hidden"
            aria-hidden
          />
          <span className="pointer-events-none absolute top-12 right-2 z-10 rounded-full bg-slate-900/70 px-2 py-0.5 text-[11px] font-medium text-white min-[1100px]:hidden">
            가로로 스크롤 →
          </span>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[930px] table-fixed text-sm">
              <colgroup>
                <col className="w-12" />
                <col className="w-16" />
                <col className="w-[200px]" />
                <col className="w-[220px]" />
                <col className="w-[150px]" />
                <col className="w-[248px]" />
              </colgroup>
              <thead className="bg-slate-50 text-slate-700">
                <tr>
                  <th className="px-3 py-2 text-left">
                    <input
                      type="checkbox"
                      checked={allSelectedInPage}
                      disabled={items.length === 0}
                      onChange={() => toggleSelectAllInPage()}
                      aria-label="현재 페이지 전체 선택"
                    />
                  </th>
                  <th className="px-3 py-2 text-left">ID</th>
                  <th className="px-3 py-2 text-left">파일명</th>
                  <th className="px-3 py-2 text-left">제목</th>
                  <th className="px-3 py-2 text-left">삭제일시</th>
                  <th className="px-3 py-2 text-left">액션</th>
                </tr>
              </thead>
              <tbody>
                {items.map((asset) => (
                  <tr
                    key={asset.id}
                    className="border-t border-slate-100 transition-colors hover:bg-amber-50/60"
                  >
                    <td className="px-3 py-2">
                      <input
                        type="checkbox"
                        checked={selectedIds.has(asset.id)}
                        onChange={() => toggleSelect(asset.id)}
                        aria-label={`선택: ${asset.originalName}`}
                      />
                    </td>
                    <td className="px-3 py-2">{asset.id}</td>
                    <td
                      className="truncate px-3 py-2"
                      title={asset.originalName}
                    >
                      {asset.originalName}
                    </td>
                    <td className="truncate px-3 py-2" title={asset.title}>
                      {asset.title}
                    </td>
                    <td className="px-3 py-2 whitespace-nowrap tabular-nums">
                      {formatDeletedAt(asset.deletedAt)}
                    </td>
                    <td className="px-3 py-2">
                      <div className="flex gap-2">
                        <Button
                          type="button"
                          disabled={!canRestore || restoreMutation.isPending}
                          onClick={async () => {
                            const ok = await confirmAction(
                              `자산을 복구하시겠습니까?\n파일: ${asset.originalName}`,
                            );
                            if (!ok) return;
                            try {
                              await restoreMutation.mutateAsync(asset.id);
                              push({
                                title: '자산이 복구되었습니다.',
                                variant: 'success',
                              });
                            } catch (error) {
                              push({
                                title: '복구에 실패했습니다.',
                                description:
                                  error instanceof Error
                                    ? error.message
                                    : undefined,
                                variant: 'destructive',
                              });
                            }
                          }}
                        >
                          <IconRotateCcw className="mr-1 h-4 w-4" aria-hidden />
                          복구
                        </Button>
                        <Button
                          type="button"
                          className="bg-red-600 text-white hover:bg-red-700"
                          disabled={!canPurge || purgeMutation.isPending}
                          onClick={async () => {
                            const ok = await confirmAction(
                              `자산을 영구 삭제하시겠습니까?\n파일: ${asset.originalName}\n이 작업은 되돌릴 수 없습니다.`,
                            );
                            if (!ok) return;
                            try {
                              await purgeMutation.mutateAsync(asset.id);
                              push({
                                title: '자산이 영구 삭제되었습니다.',
                                variant: 'success',
                              });
                            } catch (error) {
                              push({
                                title: '영구 삭제에 실패했습니다.',
                                description:
                                  error instanceof Error
                                    ? error.message
                                    : undefined,
                                variant: 'destructive',
                              });
                            }
                          }}
                        >
                          <IconTrash className="mr-1 h-4 w-4" aria-hidden />
                          영구 삭제
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
                {items.length === 0 && trashQuery.isLoading
                  ? Array.from({ length: 5 }, (_, r) => (
                      <tr
                        key={`skeleton-${r}`}
                        className="border-t border-slate-100"
                        aria-hidden
                      >
                        <td colSpan={6} className="px-3 py-3">
                          <Skeleton
                            className={
                              r % 2 === 0 ? 'h-3.5 w-2/3' : 'h-3.5 w-1/2'
                            }
                          />
                        </td>
                      </tr>
                    ))
                  : null}
                {items.length === 0 &&
                !trashQuery.isLoading &&
                trashQuery.error ? (
                  <tr>
                    <td colSpan={6}>
                      <ErrorState
                        compact
                        title="휴지통 목록을 불러오지 못했습니다."
                        onRetry={() => void trashQuery.refetch()}
                      />
                    </td>
                  </tr>
                ) : null}
                {items.length === 0 &&
                !trashQuery.isLoading &&
                !trashQuery.error ? (
                  <tr>
                    <td colSpan={6}>
                      <EmptyState
                        compact
                        title={
                          q.trim().length > 0
                            ? '검색 조건에 맞는 자산이 없습니다.'
                            : '휴지통이 비어 있습니다.'
                        }
                        description="삭제한 자산은 이곳에서 복구하거나 영구 삭제할 수 있습니다."
                        action={
                          q.trim().length > 0 ? (
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                setInputQ('');
                                setQ('');
                                setPage(0);
                              }}
                            >
                              검색 초기화
                            </Button>
                          ) : (
                            <Button asChild variant="outline" size="sm">
                              <a href="/admin/assets">자산 목록으로</a>
                            </Button>
                          )
                        }
                      />
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <PaginationNumberBar
        page={page}
        totalPages={totalPages}
        total={trashQuery.data?.total ?? 0}
        onPageChange={setPage}
      />
    </div>
  );
}
