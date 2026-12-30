'use client';

import { approveAssetWorkflow, submitAssetWorkflow } from '@/features/assets/asset/services/assets';
import type { AssetResponse } from '@/features/assets/asset/types/asset';
import type { ToastInput } from '@/shared/components/toast/ToastProvider';
import { confirmAction } from '@/shared/lib/confirm-action';

export type ApprovalOp = 'submit' | 'approve' | 'skip';

export function nextApprovalOp(status: string | null | undefined): ApprovalOp {
  const s = (status ?? '').trim().toUpperCase();
  if (s === 'SUBMITTED') return 'approve';
  if (s === 'PENDING' || s === 'REJECTED' || s === '') return 'submit';
  if (s === 'APPROVED') return 'skip';
  return 'submit';
}

function summarizeSettled(
  settled: ReadonlyArray<PromiseSettledResult<{ op: ApprovalOp }>>,
): Readonly<{ okCount: number; skipCount: number; failedCount: number }> {
  let okCount = 0;
  let skipCount = 0;
  let failedCount = 0;
  for (const r of settled) {
    if (r.status === 'fulfilled') {
      if (r.value.op === 'skip') skipCount += 1;
      else okCount += 1;
    } else {
      failedCount += 1;
    }
  }
  return { okCount, skipCount, failedCount };
}

export async function runAutoWorkflow(params: Readonly<{
  canCompliance: boolean;
  push: (toast: ToastInput) => void;
  targets: readonly AssetResponse[];
  onAfterMutation?: () => void;
}>): Promise<void> {
  const { canCompliance, push, targets, onAfterMutation } = params;
  if (!canCompliance) {
    push({ title: '승인 권한이 없습니다.', variant: 'destructive' });
    return;
  }
  if (targets.length === 0) {
    push({ title: '대상을 선택해 주세요.', variant: 'warning' });
    return;
  }

  const confirmLabel =
    targets.length === 1
      ? `자산을 승인/상신 처리하시겠습니까?\n파일: ${targets[0]?.originalName ?? ''}`
      : `선택한 자산 ${targets.length}개를 승인/상신 처리하시겠습니까?`;
  const ok = await confirmAction(confirmLabel);
  if (!ok) return;

  const settled = await Promise.allSettled(
    targets.map(async (a) => {
      const op = nextApprovalOp(a.approvalStatus);
      if (op === 'skip') return { op } as const;
      if (op === 'approve') {
        await approveAssetWorkflow(a.id);
        return { op } as const;
      }
      await submitAssetWorkflow(a.id);
      return { op } as const;
    }),
  );

  const { okCount, skipCount, failedCount } = summarizeSettled(settled);

  if (okCount > 0 || skipCount > 0) {
    onAfterMutation?.();
  }

  if (failedCount > 0) {
    push({
      title: '일부 승인/상신 처리에 실패했습니다.',
      description: `성공 ${okCount}건 / 스킵 ${skipCount}건 / 실패 ${failedCount}건`,
      variant: 'destructive',
    });
    return;
  }
  push({
    title: targets.length === 1 ? '처리 완료' : `일괄 처리 완료 (${okCount}건)`,
    description: skipCount > 0 ? `이미 승인됨 등 스킵 ${skipCount}건` : undefined,
    variant: 'success',
  });
}
