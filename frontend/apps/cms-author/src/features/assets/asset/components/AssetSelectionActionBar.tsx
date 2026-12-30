'use client';

import { useMemo } from 'react';

import { runAutoWorkflow } from '@/features/assets/asset/lib/asset-approval-workflow';
import { assetsKeys } from '@/features/assets/asset/lib/query-keys';
import type { AssetResponse } from '@/features/assets/asset/types/asset';
import { canPermission, useRbacSession } from '@/features/system/rbac/hooks/useRbacSession';
import { useToast } from '@/shared/components/toast/ToastProvider';
import { IconCheck, IconTrash, IconX } from '@/shared/components/UiIcons';

import { Button } from '@sunset/ui';
import { useQueryClient } from '@tanstack/react-query';

/**
 * 다건 선택 시 일괄 액션. 단건(1개) 선택 시에는 썸네일 오버레이로 액션을 옮기므로
 * 여기서는 선택 개수·선택 해제만 표시한다.
 */
export function AssetSelectionActionBar(
  props: Readonly<{
    selectedIds: ReadonlySet<number>;
    assetsInPage: readonly AssetResponse[];
    /** 선택된 항목 삭제(다건) */
    onDelete: () => void | Promise<void>;
    /** 다건 태그(추가) 모달 */
    onOpenBulkTags: () => void;
    onClearSelection: () => void;
  }>,
) {
  const { session } = useRbacSession();
  const { push } = useToast();
  const queryClient = useQueryClient();

  const selectedCount = props.selectedIds.size;
  const canDelete =
    canPermission(session, 'ASSET_TRASH', 'DELETE') || canPermission(session, 'ASSET', 'DELETE');
  const canCompliance = canPermission(session, 'ASSET_COMPLIANCE', 'UPDATE');
  const canEdit =
    canPermission(session, 'ASSET_EDIT', 'UPDATE') || canPermission(session, 'ASSET', 'UPDATE');

  const assetById = useMemo(() => {
    const m = new Map<number, AssetResponse>();
    for (const a of props.assetsInPage) m.set(a.id, a);
    return m;
  }, [props.assetsInPage]);

  const selectedInPage = useMemo(() => {
    const out: AssetResponse[] = [];
    for (const id of props.selectedIds) {
      const hit = assetById.get(id);
      if (hit) out.push(hit);
    }
    return out;
  }, [assetById, props.selectedIds]);

  const invalidateLists = () => {
    void queryClient.invalidateQueries({ queryKey: assetsKeys.root() });
    void queryClient.invalidateQueries({ queryKey: assetsKeys.facetsRoot() });
  };

  if (selectedCount === 0) return null;

  return (
    <div className="sticky top-0 z-20 rounded-xl border border-slate-200 bg-white px-3 py-2 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-sm text-slate-700">
          선택 <span className="font-semibold">{selectedCount}</span>개
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {selectedCount > 1 ? (
            <>
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="rounded-lg"
                disabled={!canDelete}
                title={canDelete ? undefined : '삭제 권한이 없습니다.'}
                onClick={() => {
                  Promise.resolve(props.onDelete()).catch(() => {});
                }}
              >
                <IconTrash className="mr-1 h-4 w-4" aria-hidden />
                모두삭제
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="rounded-lg"
                disabled={!canEdit}
                title={canEdit ? undefined : '수정 권한이 없습니다.'}
                onClick={props.onOpenBulkTags}
              >
                <IconCheck className="mr-1 h-4 w-4" aria-hidden />
                태그 등록
              </Button>
              <Button
                type="button"
                size="sm"
                className="rounded-lg"
                disabled={!canCompliance}
                title={canCompliance ? undefined : '승인 권한이 없습니다.'}
                onClick={() => {
                  void runAutoWorkflow({
                    canCompliance,
                    push,
                    targets: selectedInPage,
                    onAfterMutation: invalidateLists,
                  }).catch(() => {});
                }}
              >
                <IconCheck className="mr-1 h-4 w-4" aria-hidden />
                모두 승인
              </Button>
            </>
          ) : null}
          <Button type="button" size="sm" variant="outline" className="rounded-lg" onClick={props.onClearSelection}>
            <IconX className="mr-1 h-4 w-4" aria-hidden />
            선택 해제
          </Button>
        </div>
      </div>
    </div>
  );
}
