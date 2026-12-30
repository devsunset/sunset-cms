'use client';

/**
 * 자산 **상세·메타데이터 편집** 슬라이드/패널.
 *
 * - 탭: 기본/고급/태그/버전 — 스키마는 MIME별 `useAssetMetadataSchema`로 결정된다.
 * - 저장은 `useUpdateAsset`(PATCH). 권한·토스트는 RBAC·Toast 규칙 따름.
 * - `AssetVersionPanelSection`은 버전 탭 본문(같은 feature).
 */
import { useState } from 'react';

import { assetsKeys } from '@/features/assets/asset/lib/query-keys';
import { approveAssetWorkflow, type AssetApprovalLogResponse, getAssetWorkflowLogs, rejectAssetWorkflow, submitAssetWorkflow, withdrawAssetWorkflow } from '@/features/assets/asset/services/assets';
import { useToast } from '@/shared/components/toast/ToastProvider';
import { IconCheck, IconChevronUp, IconRotateCcw, IconX } from '@/shared/components/UiIcons';
import { confirmAction } from '@/shared/lib/confirm-action';

import { Button, Select } from '@sunset/ui';
import { useMutation, useQuery, useQueryClient, type UseQueryResult } from '@tanstack/react-query';

export function approvalStatusDisplay(value: string): string {
  switch (value) {
    case 'PENDING':
      return '대기';
    case 'SUBMITTED':
      return '심의 대기';
    case 'APPROVED':
      return '승인';
    case 'REJECTED':
      return '반려';
    default:
      return value;
  }
}

export function workflowActionLabel(action: string): string {
  switch (action) {
    case 'SUBMIT':
      return '상신';
    case 'APPROVE':
      return '승인';
    case 'REJECT':
      return '반려';
    case 'WITHDRAW':
      return '상신 취소';
    default:
      return action;
  }
}

export function formatWorkflowLogTime(iso: string): string {
  const d = Date.parse(iso);
  if (Number.isNaN(d)) {
    return iso;
  }
  return new Date(d).toLocaleString('ko-KR');
}

export function ComplianceWorkflowLogSection({
  logsQuery,
  logs,
}: Readonly<{
  logsQuery: UseQueryResult<AssetApprovalLogResponse[], Error>;
  logs: AssetApprovalLogResponse[];
}>) {
  return (
    <div className="mt-3 border-t border-slate-100 pt-3">
      <p className="text-xs font-medium text-slate-700">이력</p>
      {logsQuery.isLoading ? <p className="mt-2 text-xs text-slate-500">불러오는 중…</p> : null}
      {logsQuery.isError ? (
        <p className="mt-2 text-xs text-red-600">이력을 불러오지 못했습니다.</p>
      ) : null}
      {!logsQuery.isLoading && !logsQuery.isError && logs.length === 0 ? (
        <p className="mt-2 text-xs text-slate-500">기록된 심의 이력이 없습니다.</p>
      ) : null}
      {logs.length > 0 ? (
        <ul className="mt-2 max-h-40 space-y-2 overflow-y-auto">
          {logs.map((row: AssetApprovalLogResponse) => (
            <li key={row.id} className="rounded-md border border-slate-100 bg-slate-50/80 px-2 py-1.5">
              <p className="text-xs text-slate-500">{formatWorkflowLogTime(row.createdAt)}</p>
              <p className="mt-0.5 text-xs text-slate-800">
                <span className="font-medium">{workflowActionLabel(row.action)}</span>
                {row.fromStatus == null || row.toStatus == null ? null : (
                  <span className="text-slate-500">
                    {' '}
                    ({row.fromStatus} → {row.toStatus})
                  </span>
                )}
                <span className="text-slate-500"> · 사용자 #{row.actorUserId}</span>
              </p>
              {row.comment != null && row.comment.trim().length > 0 ? (
                <p className="mt-1 whitespace-pre-wrap text-xs text-slate-600">{row.comment}</p>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

export function ComplianceWorkflowActionButtons({
  assetId,
  canSubmit,
  canWithdraw,
  canApproveReject,
  busy,
  rejectDraft,
  setRejectDraft,
  submitMut,
  withdrawMut,
  approveMut,
  rejectMut,
}: Readonly<{
  assetId: number;
  canSubmit: boolean;
  canWithdraw: boolean;
  canApproveReject: boolean;
  busy: boolean;
  rejectDraft: string;
  setRejectDraft: (v: string) => void;
  submitMut: { mutate: () => void; isPending: boolean };
  withdrawMut: { mutate: () => void; isPending: boolean };
  approveMut: { mutate: () => void; isPending: boolean };
  rejectMut: { mutate: () => void; isPending: boolean };
}>) {
  return (
    <div className="mt-3 flex flex-wrap gap-2">
      {canSubmit ? (
        <Button
          type="button"
          size="sm"
          variant="outline"
          className="rounded-lg"
          disabled={busy}
          onClick={() => {
            confirmAction('심의에 상신하시겠습니까?').then((ok) => {
              if (ok) submitMut.mutate();
            });
          }}
        >
          <IconChevronUp className="mr-1 h-4 w-4" aria-hidden />
          {submitMut.isPending ? '처리 중…' : '심의 상신'}
        </Button>
      ) : null}
      {canWithdraw ? (
        <Button
          type="button"
          size="sm"
          variant="outline"
          className="rounded-lg"
          disabled={busy}
          onClick={() => {
            confirmAction('상신을 취소하고 대기 상태로 되돌리시겠습니까?').then((ok) => {
              if (ok) withdrawMut.mutate();
            });
          }}
        >
          <IconRotateCcw className="mr-1 h-4 w-4" aria-hidden />
          {withdrawMut.isPending ? '처리 중…' : '상신 취소'}
        </Button>
      ) : null}
      {canApproveReject ? (
        <>
          <Button
            type="button"
            size="sm"
            className="rounded-lg"
            disabled={busy}
            onClick={() => {
              confirmAction('이 자산을 심의 승인하시겠습니까?').then((ok) => {
                if (ok) approveMut.mutate();
              });
            }}
          >
            <IconCheck className="mr-1 h-4 w-4" aria-hidden />
            {approveMut.isPending ? '처리 중…' : '승인'}
          </Button>
          <div className="flex w-full min-w-[12rem] flex-col gap-1 sm:w-auto sm:min-w-[14rem]">
            <label className="text-xs font-medium text-slate-600" htmlFor={`asset-reject-${assetId}`}>
              반려 사유 (선택)
            </label>
            <textarea
              id={`asset-reject-${assetId}`}
              className="min-h-[3rem] rounded-lg border border-slate-200 px-2 py-1.5 text-xs outline-none focus:ring-2 focus:ring-ring"
              value={rejectDraft}
              disabled={busy}
              onChange={(e) => setRejectDraft(e.target.value)}
              placeholder="내부 기록용"
            />
            <Button
              type="button"
              size="sm"
              variant="destructive"
              className="rounded-lg"
              disabled={busy}
              onClick={() => {
                confirmAction('이 자산을 심의 반려하시겠습니까?').then((ok) => {
                  if (ok) rejectMut.mutate();
                });
              }}
            >
              <IconX className="mr-1 h-4 w-4" aria-hidden />
              {rejectMut.isPending ? '처리 중…' : '반려'}
            </Button>
          </div>
        </>
      ) : null}
    </div>
  );
}

export function AssetComplianceWorkflowSection({
  assetId,
  workflowApprovalStatus,
  canWorkflowEdit,
  canCompliance,
  isSuperAdmin,
  canEdit,
  updatePending,
  approvalStatus,
  setApprovalStatus,
  processingState,
  setProcessingState,
  onWorkflowSuccess,
  isDedicatedTab,
}: Readonly<{
  assetId: number;
  workflowApprovalStatus: string;
  canWorkflowEdit: boolean;
  canCompliance: boolean;
  isSuperAdmin: boolean;
  canEdit: boolean;
  updatePending: boolean;
  approvalStatus: string;
  setApprovalStatus: (v: string) => void;
  processingState: string;
  setProcessingState: (v: string) => void;
  onWorkflowSuccess?: () => void | Promise<void>;
  /** 심의 전용 탭일 때만 true — 빈 화면 대신 안내 문구 표시 */
  isDedicatedTab: boolean;
}>) {
  const { push } = useToast();
  const queryClient = useQueryClient();
  const [rejectDraft, setRejectDraft] = useState('');

  const st = workflowApprovalStatus.trim().toUpperCase();
  const canSubmit = canWorkflowEdit && (st === 'PENDING' || st === 'REJECTED');
  const canWithdraw = canWorkflowEdit && st === 'SUBMITTED';
  const canApproveReject = canCompliance && st === 'SUBMITTED';

  const logsQuery = useQuery({
    queryKey: assetsKeys.approvalLogs(assetId),
    queryFn: () => getAssetWorkflowLogs(assetId),
    enabled: assetId > 0 && isDedicatedTab,
  });

  const afterSuccess = async () => {
    await queryClient.invalidateQueries({ queryKey: assetsKeys.approvalLogs(assetId) });
    await onWorkflowSuccess?.();
  };

  const submitMut = useMutation({
    mutationFn: () => submitAssetWorkflow(assetId),
    onSuccess: async () => {
      push({ title: '심의 상신되었습니다.', variant: 'success' });
      await afterSuccess();
    },
    onError: (e: unknown) => {
      const msg = e instanceof Error ? e.message : '심의 상신에 실패했습니다.';
      push({ title: msg, variant: 'destructive' });
    },
  });

  const withdrawMut = useMutation({
    mutationFn: () => withdrawAssetWorkflow(assetId),
    onSuccess: async () => {
      push({ title: '상신이 취소되었습니다.', variant: 'success' });
      await afterSuccess();
    },
    onError: (e: unknown) => {
      const msg = e instanceof Error ? e.message : '상신 취소에 실패했습니다.';
      push({ title: msg, variant: 'destructive' });
    },
  });

  const approveMut = useMutation({
    mutationFn: () => approveAssetWorkflow(assetId),
    onSuccess: async () => {
      push({ title: '심의 승인되었습니다.', variant: 'success' });
      await afterSuccess();
    },
    onError: (e: unknown) => {
      const msg = e instanceof Error ? e.message : '심의 승인에 실패했습니다.';
      push({ title: msg, variant: 'destructive' });
    },
  });

  const rejectMut = useMutation({
    mutationFn: () => rejectAssetWorkflow(assetId, { comment: rejectDraft.trim() || null }),
    onSuccess: async () => {
      setRejectDraft('');
      push({ title: '심의 반려되었습니다.', variant: 'success' });
      await afterSuccess();
    },
    onError: (e: unknown) => {
      const msg = e instanceof Error ? e.message : '심의 반려에 실패했습니다.';
      push({ title: msg, variant: 'destructive' });
    },
  });

  const busy =
    submitMut.isPending ||
    withdrawMut.isPending ||
    approveMut.isPending ||
    rejectMut.isPending;

  const showActions = canSubmit || canWithdraw || canApproveReject;
  const logs = logsQuery.data ?? [];
  const showBlock = showActions || logs.length > 0 || logsQuery.isLoading || logsQuery.isError;

  if (!showBlock && !isDedicatedTab) {
    return null;
  }

  return (
    <div
      className={`rounded-lg border border-slate-200 bg-white p-3 text-xs text-slate-700 shadow-sm ${
        isDedicatedTab ? '' : 'mb-4'
      }`}
    >
      <p className="text-sm font-semibold text-slate-900">자산 검토</p>
      <p className="mt-1 text-[11px] text-slate-500">
        상신/취소는 편집 권한, 승인·반려는 검토 권한입니다. 슈퍼 관리자는 고급 탭에서 긴급 보정할 수 있습니다.
      </p>

      {isSuperAdmin ? (
        <div className="mt-3 rounded-lg border border-slate-200 bg-slate-50/60 p-3">
          <p className="text-xs font-medium text-slate-700">SUPER_ADMIN 보정</p>
          <p className="mt-1 text-xs text-slate-500">
            워크플로 액션과 별개로 상태를 직접 보정합니다. 변경 후 저장 버튼으로 반영하세요.
          </p>
          <div className="mt-2 grid gap-3 sm:grid-cols-2">
            <label>
              <span className="block text-xs font-medium text-slate-700">승인 상태</span>
              <Select
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2 py-2 text-sm outline-none focus:ring-2 focus:ring-ring"
                value={approvalStatus}
                onChange={(e) => setApprovalStatus(e.target.value)}
                disabled={!canEdit || updatePending}
              >
                <option value="PENDING">대기 (PENDING)</option>
                <option value="SUBMITTED">심의 대기 (SUBMITTED)</option>
                <option value="APPROVED">승인 (APPROVED)</option>
                <option value="REJECTED">반려 (REJECTED)</option>
              </Select>
            </label>
            <label>
              <span className="block text-xs font-medium text-slate-700">처리 상태</span>
              <Select
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2 py-2 text-sm outline-none focus:ring-2 focus:ring-ring"
                value={processingState}
                onChange={(e) => setProcessingState(e.target.value)}
                disabled={!canEdit || updatePending}
              >
                <option value="PROCESSED">처리 완료 (PROCESSED)</option>
                <option value="PROCESSING">처리 중 (PROCESSING)</option>
                <option value="FAILED">처리 실패 (FAILED)</option>
              </Select>
            </label>
          </div>
        </div>
      ) : null}

      {showActions ? (
        <ComplianceWorkflowActionButtons
          assetId={assetId}
          canSubmit={canSubmit}
          canWithdraw={canWithdraw}
          canApproveReject={canApproveReject}
          busy={busy}
          rejectDraft={rejectDraft}
          setRejectDraft={setRejectDraft}
          submitMut={submitMut}
          withdrawMut={withdrawMut}
          approveMut={approveMut}
          rejectMut={rejectMut}
        />
      ) : null}

      <ComplianceWorkflowLogSection logsQuery={logsQuery} logs={logs} />
    </div>
  );
}
