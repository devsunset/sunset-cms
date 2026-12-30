'use client';

import { useState } from 'react';

import { assetsKeys } from '@/features/assets/asset/lib/query-keys';
import {
  approveAssetWorkflow,
  rejectAssetWorkflow,
  submitAssetWorkflow,
  withdrawAssetWorkflow,
} from '@/features/assets/asset/services/assets';
import type { AssetResponse } from '@/features/assets/asset/types/asset';
import { canPermission, useRbacSession } from '@/features/system/rbac/hooks/useRbacSession';
import { ModalShell } from '@/shared/components/ModalShell';
import { useToast } from '@/shared/components/toast/ToastProvider';
import {
  IconCheck,
  IconChevronUp,
  IconEye,
  IconRotateCcw,
  IconTrash,
  IconX,
} from '@/shared/components/UiIcons';
import { confirmAction } from '@/shared/lib/confirm-action';

import { Button } from '@sunset/ui';
import { useMutation, useQueryClient } from '@tanstack/react-query';

function stopActivate(e: React.SyntheticEvent) {
  e.stopPropagation();
}

function stopActivateToolbarKeyDown(e: React.KeyboardEvent) {
  if (e.key !== 'Enter' && e.key !== ' ') return;
  stopActivate(e);
}

/** 카드 썸네일·리스트 행: 단일 선택 시에만 표시. 버튼은 카드 선택/마퀴와 충돌하지 않도록 전파 차단. */
export function AssetSingleSelectionOverlay(
  props: Readonly<{
    asset: AssetResponse;
    /** 이 카드가 유일하게 선택된 경우에만 true */
    show: boolean;
    onOpenDetails: () => void;
    onDelete: () => void | Promise<void>;
    /** `card`: 썸네일 하단 오버레이, `row`: 리스트 행 우측 고정 */
    variant: 'card' | 'row';
  }>,
) {
  const { session } = useRbacSession();
  const { push } = useToast();
  const queryClient = useQueryClient();
  const [rejectOpen, setRejectOpen] = useState(false);
  const [rejectDraft, setRejectDraft] = useState('');

  const canDelete =
    canPermission(session, 'ASSET_TRASH', 'DELETE') || canPermission(session, 'ASSET', 'DELETE');
  const canWorkflowEdit = canPermission(session, 'ASSET_EDIT', 'UPDATE');
  const canCompliance = canPermission(session, 'ASSET_COMPLIANCE', 'UPDATE');

  const st = (props.asset.approvalStatus ?? '').trim().toUpperCase();
  const canSubmit = canWorkflowEdit && (st === 'PENDING' || st === 'REJECTED');
  const canWithdraw = canWorkflowEdit && st === 'SUBMITTED';
  const canApproveReject = canCompliance && st === 'SUBMITTED';

  const invalidateLists = async () => {
    await queryClient.invalidateQueries({ queryKey: assetsKeys.root() });
    await queryClient.invalidateQueries({ queryKey: assetsKeys.facetsRoot() });
  };

  const submitMut = useMutation({
    mutationFn: () => submitAssetWorkflow(props.asset.id),
    onSuccess: async () => {
      push({ title: '심의 상신되었습니다.', variant: 'success' });
      await invalidateLists();
    },
    onError: (e: unknown) => {
      push({ title: e instanceof Error ? e.message : '심의 상신에 실패했습니다.', variant: 'destructive' });
    },
  });

  const withdrawMut = useMutation({
    mutationFn: () => withdrawAssetWorkflow(props.asset.id),
    onSuccess: async () => {
      push({ title: '상신이 취소되었습니다.', variant: 'success' });
      await invalidateLists();
    },
    onError: (e: unknown) => {
      push({ title: e instanceof Error ? e.message : '상신 취소에 실패했습니다.', variant: 'destructive' });
    },
  });

  const approveMut = useMutation({
    mutationFn: () => approveAssetWorkflow(props.asset.id),
    onSuccess: async () => {
      push({ title: '심의 승인되었습니다.', variant: 'success' });
      await invalidateLists();
    },
    onError: (e: unknown) => {
      push({ title: e instanceof Error ? e.message : '심의 승인에 실패했습니다.', variant: 'destructive' });
    },
  });

  const rejectMut = useMutation({
    mutationFn: () => rejectAssetWorkflow(props.asset.id, { comment: rejectDraft.trim() || null }),
    onSuccess: async () => {
      setRejectDraft('');
      setRejectOpen(false);
      push({ title: '심의 반려되었습니다.', variant: 'success' });
      await invalidateLists();
    },
    onError: (e: unknown) => {
      push({ title: e instanceof Error ? e.message : '심의 반려에 실패했습니다.', variant: 'destructive' });
    },
  });

  const busy =
    submitMut.isPending || withdrawMut.isPending || approveMut.isPending || rejectMut.isPending;

  if (!props.show) return null;

  const iconBtn =
    'inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-slate-200/90 bg-white text-slate-800 shadow-md hover:bg-white disabled:opacity-50';

  const wrapClass =
    props.variant === 'card'
      ? 'pointer-events-auto absolute inset-x-0 bottom-0 z-[15] flex flex-wrap items-center justify-center gap-1.5 border-t border-white/20 bg-black/45 px-2 py-2'
      : 'pointer-events-auto absolute right-2 top-2 z-[15] flex max-w-[min(100%-1rem,11rem)] flex-wrap items-center justify-end gap-1';

  return (
    <>
      <div
        className={wrapClass}
        onClick={stopActivate}
        onKeyDown={stopActivateToolbarKeyDown}
        onPointerDown={stopActivate}
        role="toolbar"
        aria-label="선택한 자산 작업"
      >
        <button
          type="button"
          className={iconBtn}
          title="세부 정보"
          aria-label="세부 정보"
          disabled={busy}
          onClick={(e) => {
            stopActivate(e);
            props.onOpenDetails();
          }}
        >
          <IconEye className="h-4 w-4" aria-hidden />
        </button>
        <button
          type="button"
          className={iconBtn}
          title="삭제"
          aria-label="삭제"
          disabled={busy || !canDelete}
          onClick={(e) => {
            stopActivate(e);
            void Promise.resolve(props.onDelete()).catch(() => {});
          }}
        >
          <IconTrash className="h-4 w-4" aria-hidden />
        </button>

        {canSubmit ? (
          <button
            type="button"
            className={iconBtn}
            title="심의 상신"
            aria-label="심의 상신"
            disabled={busy}
            onClick={(e) => {
              stopActivate(e);
              void confirmAction('심의에 상신하시겠습니까?').then((ok) => {
                if (ok) submitMut.mutate();
              });
            }}
          >
            <IconChevronUp className="h-4 w-4" aria-hidden />
          </button>
        ) : null}

        {canWithdraw ? (
          <button
            type="button"
            className={iconBtn}
            title="상신 취소"
            aria-label="상신 취소"
            disabled={busy}
            onClick={(e) => {
              stopActivate(e);
              void confirmAction('상신을 취소하고 대기 상태로 되돌리시겠습니까?').then((ok) => {
                if (ok) withdrawMut.mutate();
              });
            }}
          >
            <IconRotateCcw className="h-4 w-4" aria-hidden />
          </button>
        ) : null}

        {canApproveReject ? (
          <>
            <button
              type="button"
              className={iconBtn}
              title="심의 승인"
              aria-label="심의 승인"
              disabled={busy}
              onClick={(e) => {
                stopActivate(e);
                void confirmAction('이 자산을 심의 승인하시겠습니까?').then((ok) => {
                  if (ok) approveMut.mutate();
                });
              }}
            >
              <IconCheck className="h-4 w-4" aria-hidden />
            </button>
            <button
              type="button"
              className={iconBtn}
              title="심의 반려"
              aria-label="심의 반려"
              disabled={busy}
              onClick={(e) => {
                stopActivate(e);
                setRejectOpen(true);
              }}
            >
              <IconX className="h-4 w-4" aria-hidden />
            </button>
          </>
        ) : null}
      </div>

      <ModalShell
        open={rejectOpen}
        onClose={() => !rejectMut.isPending && setRejectOpen(false)}
        ariaLabelledBy="asset-reject-overlay-title"
      >
        <div className="w-full max-w-md rounded-xl bg-white p-4 shadow-xl">
          <h2 id="asset-reject-overlay-title" className="text-sm font-semibold text-slate-900">
            심의 반려
          </h2>
          <p className="mt-1 text-xs text-slate-500">반려 사유를 입력할 수 있습니다. (선택)</p>
          <label className="mt-3 block text-xs font-medium text-slate-600" htmlFor="asset-reject-overlay-comment">
            반려 사유
          </label>
          <textarea
            id="asset-reject-overlay-comment"
            className="mt-1 min-h-[4rem] w-full rounded-lg border border-slate-200 px-2 py-1.5 text-sm outline-none focus:ring-2 focus:ring-ring"
            value={rejectDraft}
            disabled={rejectMut.isPending}
            onChange={(e) => setRejectDraft(e.target.value)}
          />
          <div className="mt-3 flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="rounded-lg"
              disabled={rejectMut.isPending}
              onClick={() => setRejectOpen(false)}
            >
              <IconX className="mr-1 h-4 w-4" aria-hidden />
              취소
            </Button>
            <Button
              type="button"
              size="sm"
              className="rounded-lg"
              disabled={rejectMut.isPending}
              onClick={() => rejectMut.mutate()}
            >
              <IconX className="mr-1 h-4 w-4" aria-hidden />
              {rejectMut.isPending ? '처리 중…' : '반려'}
            </Button>
          </div>
        </div>
      </ModalShell>
    </>
  );
}
