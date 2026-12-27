'use client';

/**
 * 휴지통 전용 페이지. `useAssetTrash`로 목록, 복구/영구삭제는 단건·일괄 mutation.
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
import { canPermission, useRbacSession } from '@/features/system/rbac/hooks/useRbacSession';
import { useToast } from '@/shared/components/toast/ToastProvider';
import {
  IconChevronLeft,
  IconChevronRight,
  IconRotateCcw,
  IconSearch,
  IconTrash,
  IconX,
} from '@/shared/components/ui-icons';
import { confirmAction } from '@/shared/lib/confirm-action';

import { Button, Input } from '@sunset/ui';

const PAGE_SIZE = 20;

export default function AssetTrashPage() {
  const [page, setPage] = useState(0);
  const [q, setQ] = useState('');
  const [inputQ, setInputQ] = useState('');
  const { session } = useRbacSession();
  const { push } = useToast();

  const canReadTrash = canPermission(session, 'ASSET_TRASH', 'READ');
  const canRestore = canPermission(session, 'ASSET_TRASH', 'UPDATE');
  const canPurge = canPermission(session, 'ASSET_TRASH', 'DELETE');

  const trashQuery = useAssetTrash({
    page,
    size: PAGE_SIZE,
    q: q.trim() ? q.trim() : undefined,
  });
  const restoreMutation = useRestoreAsset();
  const purgeMutation = usePurgeAsset();
  const bulkRestoreMutation = useBulkRestoreAssets();
  const bulkPurgeMutation = useBulkPurgeAssets();

  const [selectedIds, setSelectedIds] = useState<ReadonlySet<number>>(new Set());
  const selectedCount = selectedIds.size;

  const items = useMemo(() => trashQuery.data?.items ?? [], [trashQuery.data?.items]);
  const itemIds = useMemo(() => items.map((it) => it.id), [items]);
  const allSelectedInPage = itemIds.length > 0 && itemIds.every((id) => selectedIds.has(id));

  useEffect(() => {
    setSelectedIds(new Set());
  }, [page, q]);

  const totalPages = useMemo(() => {
    const total = trashQuery.data?.total ?? 0;
    return Math.max(1, Math.ceil(total / PAGE_SIZE));
  }, [trashQuery.data?.total]);

  const anyBulkPending = bulkRestoreMutation.isPending || bulkPurgeMutation.isPending;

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

  if (!canReadTrash) {
    return (
      <div className="rounded-lg border border-slate-200 bg-white p-6 text-sm text-slate-600">
        휴지통 조회 권한이 없습니다.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-center gap-2">
          <Input
            value={inputQ}
            onChange={(e) => setInputQ(e.target.value)}
            placeholder="파일명/제목/설명/태그 검색"
            className="h-9 min-w-[280px] rounded-md border border-slate-300 px-3 text-sm"
          />
          <Button
            type="button"
            onClick={() => {
              setPage(0);
              setQ(inputQ);
            }}
          >
            <IconSearch className="mr-1 h-4 w-4" aria-hidden />
            검색
          </Button>
        </div>
      </div>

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
                      push({ title: '자산이 복구되었습니다.', variant: 'success' });
                    }
                    clearSelection();
                  } catch (error) {
                    push({
                      title: '복구에 실패했습니다.',
                      description: error instanceof Error ? error.message : undefined,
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
                    `선택한 자산을 영구삭제하시겠습니까?\n대상: ${ids.length}건\n이 작업은 되돌릴 수 없습니다.`,
                  );
                  if (!ok) return;
                  try {
                    const res = await bulkPurgeMutation.mutateAsync(ids);
                    const failed = res.failed?.length ?? 0;
                    if (failed > 0) {
                      push({
                        title: '일부 자산 영구삭제에 실패했습니다.',
                        description: `성공 ${res.succeededIds.length}건 / 실패 ${failed}건`,
                        variant: 'destructive',
                      });
                    } else {
                      push({ title: '자산이 영구삭제되었습니다.', variant: 'success' });
                    }
                    clearSelection();
                  } catch (error) {
                    push({
                      title: '영구삭제에 실패했습니다.',
                      description: error instanceof Error ? error.message : undefined,
                      variant: 'destructive',
                    });
                  }
                }}
              >
                <IconTrash className="mr-1 h-4 w-4" aria-hidden />
                선택 영구삭제
              </Button>
              <Button type="button" variant="outline" onClick={clearSelection} disabled={anyBulkPending}>
                <IconX className="mr-1 h-4 w-4" aria-hidden />
                선택 해제
              </Button>
            </div>
          </div>
        ) : null}
        <table className="w-full table-fixed text-sm">
          <thead className="bg-slate-50 text-slate-700">
            <tr>
              <th className="w-12 px-3 py-2 text-left">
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
              <tr key={asset.id} className="border-t border-slate-100">
                <td className="px-3 py-2">
                  <input
                    type="checkbox"
                    checked={selectedIds.has(asset.id)}
                    onChange={() => toggleSelect(asset.id)}
                    aria-label={`선택: ${asset.originalName}`}
                  />
                </td>
                <td className="px-3 py-2">{asset.id}</td>
                <td className="truncate px-3 py-2">{asset.originalName}</td>
                <td className="truncate px-3 py-2">{asset.title}</td>
                <td className="px-3 py-2">{asset.deletedAt ?? '-'}</td>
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
                          push({ title: '자산이 복구되었습니다.', variant: 'success' });
                        } catch (error) {
                          push({
                            title: '복구에 실패했습니다.',
                            description: error instanceof Error ? error.message : undefined,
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
                          `자산을 영구삭제하시겠습니까?\n파일: ${asset.originalName}\n이 작업은 되돌릴 수 없습니다.`,
                        );
                        if (!ok) return;
                        try {
                          await purgeMutation.mutateAsync(asset.id);
                          push({ title: '자산이 영구삭제되었습니다.', variant: 'success' });
                        } catch (error) {
                          push({
                            title: '영구삭제에 실패했습니다.',
                            description: error instanceof Error ? error.message : undefined,
                            variant: 'destructive',
                          });
                        }
                      }}
                    >
                      <IconTrash className="mr-1 h-4 w-4" aria-hidden />
                      영구삭제
                    </Button>
                  </div>
                </td>
              </tr>
            ))}
            {items.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-3 py-8 text-center text-slate-500">
                  휴지통 데이터가 없습니다.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>

      <div className="flex items-center justify-between">
        <p className="text-xs text-slate-500">
          총 {trashQuery.data?.total ?? 0}건 / {page + 1} / {totalPages} 페이지
        </p>
        <div className="flex gap-2">
          <Button type="button" disabled={page <= 0} onClick={() => setPage((p) => Math.max(0, p - 1))}>
            <IconChevronLeft className="mr-1 h-4 w-4" aria-hidden />
            이전
          </Button>
          <Button
            type="button"
            disabled={page + 1 >= totalPages}
            onClick={() => setPage((p) => p + 1)}
          >
            <IconChevronRight className="mr-1 h-4 w-4" aria-hidden />
            다음
          </Button>
        </div>
      </div>
    </div>
  );
}
