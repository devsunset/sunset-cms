'use client';

import { type ReactNode, useEffect, useState } from 'react';
import {
  Ban,
  CheckCircle2,
  GitCompare,
  ShieldCheck,
  XCircle,
} from 'lucide-react';

import {
  openContentDiffInWindow,
  openContentLivePreviewInWindow,
  openContentRevisionPreviewInWindow,
} from '@/features/content/content/lib/content-review-windows';
import { useDeployDetail } from '@/features/content/deploy/hooks/useDeployQueue';
import {
  deployRequestTypeLabel,
  deployStatusLabel,
  isDeployCancelFlow,
} from '@/features/content/deploy/lib/deploy-status-display';
import { buildPublishedContentUrlDisplay } from '@/features/content/deploy/lib/publish-site-url-display';
import type { DeployDetailResponse } from '@/features/content/deploy/types';

function deployApprovalModalTitle(requestType: string): string {
  const rt = requestType.trim().toUpperCase();
  if (rt === 'CANCEL') {
    return '발행 취소 결재 검토';
  }
  if (rt === 'SCHEDULE_CANCEL') {
    return '예약 취소 결재 검토';
  }
  return '발행 결재 검토';
}

function deployApprovalRequestSubtitle(
  id: number,
  requestType: string,
): string {
  const rt = requestType.trim().toUpperCase();
  if (rt === 'CANCEL') {
    return `발행 취소 요청 · #${id}`;
  }
  if (rt === 'SCHEDULE_CANCEL') {
    return `예약 취소 요청 · #${id}`;
  }
  return `요청 #${id}`;
}

function deployApprovalHeadlineFallback(d: DeployDetailResponse): string {
  const rt = d.requestType.trim().toUpperCase();
  if (rt === 'CANCEL') {
    return `발행 취소 요청 #${d.id}`;
  }
  if (rt === 'SCHEDULE_CANCEL') {
    return `예약 취소 요청 #${d.id}`;
  }
  return `발행 요청 #${d.id}`;
}

function approvePrimaryButtonLabel(requestType: string): string {
  const rt = requestType.trim().toUpperCase();
  if (rt === 'CANCEL') {
    return '발행 취소 승인';
  }
  if (rt === 'SCHEDULE_CANCEL') {
    return '예약 취소 승인';
  }
  return '발행 승인 실행';
}

/** 요청자 본인이 신청을 철회할 때 확인 문구 */
function cancelRequestWithdrawConfirmMessage(requestType: string): string {
  const rt = requestType.trim().toUpperCase();
  if (rt === 'SCHEDULE_CANCEL') {
    return '이 예약 취소 요청을 철회합니다. 계속할까요?';
  }
  if (rt === 'CANCEL') {
    return '이 발행 취소 요청을 철회합니다. 계속할까요?';
  }
  return '이 발행 신청을 취소합니다. 계속할까요?';
}
import { ModalShell } from '@/shared/components/ModalShell';
import { useToast } from '@/shared/components/toast/ToastProvider';
import { IconEye, IconRotateCcw, IconX } from '@/shared/components/ui-icons';
import { confirmAction } from '@/shared/lib/confirm-action';

import { apiFetchJson } from '@sunset/api-common';
import { Button, cn, formatDateTimeDisplay } from '@sunset/ui';
import { useMutation, useQueryClient } from '@tanstack/react-query';

function priorityLabel(priority: string): string {
  return priority === 'URGENT' ? '긴급' : '일반';
}

function ruleLabel(rule: string): string {
  const r = rule.trim().toUpperCase();
  if (r === 'ANY') return '1인 승인';
  if (r === 'ALL') return '전원 승인';
  return rule;
}

const COMMENT_PLACEHOLDER = '결재 의견을 입력해 주세요.';
const COMMENT_PLACEHOLDER_CANCEL_ONLY = '요청 취소 사유를 입력해 주세요.';

function deployModalCommentPlaceholder(d: DeployDetailResponse): string {
  if (d.canCancelRequest && !d.canApprove && !d.canReject) {
    return COMMENT_PLACEHOLDER_CANCEL_ONLY;
  }
  return COMMENT_PLACEHOLDER;
}

function decisionLabel(code: string): string {
  const c = code.trim().toUpperCase();
  switch (c) {
    case 'APPROVE':
      return '승인';
    case 'REJECT':
      return '반려';
    case 'NONE':
      return '대기';
    default:
      return code;
  }
}

function requestSummaryHeadline(d: DeployDetailResponse): string {
  const firstTitle = d.items[0]?.title?.trim() ?? '';
  const base =
    firstTitle.length > 0 ? firstTitle : deployApprovalHeadlineFallback(d);
  const rest = Math.max(0, (d.items?.length ?? 0) - 1);
  return rest > 0 ? `${base} 외 ${rest}건` : base;
}

function DetailBody({
  d,
  actionComment,
  setActionComment,
  footer,
}: Readonly<{
  d: DeployDetailResponse;
  actionComment: string;
  setActionComment: (v: string) => void;
  footer: ReactNode;
}>) {
  const isCancelFlow = isDeployCancelFlow(d.requestType);
  const canReviewRequest = d.canApprove || d.canReject || d.canCancelRequest;
  const headline = requestSummaryHeadline(d);
  const modalTitle = deployApprovalModalTitle(d.requestType);
  const requestSubtitle = deployApprovalRequestSubtitle(d.id, d.requestType);

  return (
    <div className="flex max-h-[min(78vh,720px)] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl">
      <div className="flex shrink-0 items-start justify-between gap-3 border-b border-slate-100 px-5 py-4">
        <div className="flex min-w-0 items-center gap-2">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-blue-50 text-blue-600">
            <ShieldCheck className="h-5 w-5" aria-hidden />
          </span>
          <div className="min-w-0">
            <h2
              id="deploy-approval-modal-title"
              className="text-base font-semibold text-slate-900"
            >
              {modalTitle}
            </h2>
            <p className="text-xs text-slate-500">{requestSubtitle}</p>
          </div>
        </div>
      </div>

      <div className="min-h-0 min-w-0 flex-1 space-y-4 overflow-y-auto overscroll-contain scroll-pb-8 px-5 pb-8 pt-4">
        <div className="rounded-xl border border-sky-100 bg-sky-50/80 p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-sky-800/80">
            신청 내용
          </p>
          <p className="mt-1 text-sm font-semibold text-slate-900">
            {headline}
          </p>

          <div className="mt-3 overflow-hidden rounded-lg border border-sky-200/80 bg-white/80 shadow-sm">
            <table className="w-full table-fixed border-collapse text-left text-xs">
              <colgroup>
                <col className="w-[5.5rem]" />
                <col />
                <col className="w-[5.5rem]" />
                <col />
              </colgroup>
              <tbody>
                <tr className="border-b border-sky-100/90">
                  <th
                    scope="row"
                    className="whitespace-nowrap bg-sky-50/90 px-3 py-2.5 align-middle font-medium text-slate-600"
                  >
                    요청자
                  </th>
                  <td className="min-w-0 px-3 py-2.5 align-middle font-medium text-slate-900">
                    {d.requestedByUsername ?? d.requestedBy}
                  </td>
                  <th
                    scope="row"
                    className="whitespace-nowrap bg-sky-50/90 px-3 py-2.5 align-middle font-medium text-slate-600"
                  >
                    우선순위
                  </th>
                  <td className="min-w-0 px-3 py-2.5 align-middle font-medium text-slate-900">
                    {priorityLabel(d.priority)}
                  </td>
                </tr>
                <tr
                  className={cn(
                    'border-b border-sky-100/90',
                    !(d.message != null && d.message.trim().length > 0) &&
                      'border-b-0',
                  )}
                >
                  <th
                    scope="row"
                    className="whitespace-nowrap bg-sky-50/90 px-3 py-2.5 align-middle font-medium text-slate-600"
                  >
                    요청 유형
                  </th>
                  <td className="min-w-0 px-3 py-2.5 align-middle text-slate-900">
                    {deployRequestTypeLabel(d.requestType)}
                  </td>
                  <th
                    scope="row"
                    className="whitespace-nowrap bg-sky-50/90 px-3 py-2.5 align-middle font-medium text-slate-600"
                  >
                    상태
                  </th>
                  <td className="min-w-0 px-3 py-2.5 align-middle text-slate-900">
                    {deployStatusLabel(d.status)}
                  </td>
                </tr>
                {d.message != null && d.message.trim().length > 0 ? (
                  <tr>
                    <th
                      scope="row"
                      className="whitespace-nowrap bg-sky-50/90 px-3 py-2.5 align-top font-medium text-slate-600"
                    >
                      요청 사유
                    </th>
                    <td className="px-3 py-2.5 text-slate-800" colSpan={3}>
                      {d.message.trim()}
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
        </div>

        <div>
          <p className="mb-2 text-xs font-semibold text-slate-700">
            대상 콘텐츠
          </p>
          {isCancelFlow ? (
            <p className="mb-2 text-[11px] text-slate-500">
              퍼블리시된 라이브(마스터) 기준으로 확인합니다.
            </p>
          ) : null}
          <div className="space-y-2">
            {d.items.map((it) => {
              const publishedUrlText = buildPublishedContentUrlDisplay(
                it.siteNodePath,
                it.slug,
              );
              return (
                <div
                  key={it.itemId}
                  className="flex flex-col gap-2 rounded-lg border border-slate-200 bg-white p-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0 flex-1">
                    <p
                      className="truncate text-sm font-medium text-slate-900"
                      title={it.title || `콘텐츠 #${it.contentId}`}
                    >
                      {it.title || `콘텐츠 #${it.contentId}`}
                    </p>
                    <p className="mt-1 break-all font-mono text-[11px] leading-snug text-slate-700">
                      {publishedUrlText.length > 0 ? publishedUrlText : '—'}
                    </p>
                  </div>
                  {canReviewRequest ? (
                    <div className="flex shrink-0 flex-wrap gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="inline-flex items-center gap-1.5 rounded-lg text-xs"
                        title={
                          isCancelFlow
                            ? '라이브(마스터) 미리보기'
                            : '작업 리비전 미리보기'
                        }
                        onClick={() =>
                          isCancelFlow
                            ? openContentLivePreviewInWindow(
                                it.contentId,
                                it.slug,
                              )
                            : openContentRevisionPreviewInWindow(
                                it.contentId,
                                it.slug,
                              )
                        }
                      >
                        <IconEye
                          className="h-3.5 w-3.5 text-slate-600"
                          aria-hidden
                        />
                        미리보기
                      </Button>
                      {isCancelFlow ? null : (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="inline-flex items-center gap-1.5 rounded-lg text-xs"
                          onClick={() => openContentDiffInWindow(it.contentId)}
                        >
                          <GitCompare
                            className="h-3.5 w-3.5 text-slate-600"
                            aria-hidden
                          />
                          Diff
                        </Button>
                      )}
                    </div>
                  ) : (
                    <div className="flex shrink-0 flex-wrap gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="inline-flex items-center gap-1.5 rounded-lg text-xs"
                        title="라이브(마스터) 미리보기"
                        onClick={() =>
                          openContentLivePreviewInWindow(it.contentId, it.slug)
                        }
                      >
                        <IconEye
                          className="h-3.5 w-3.5 text-slate-600"
                          aria-hidden
                        />
                        미리보기
                      </Button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <div>
          <p className="mb-2 text-xs font-semibold text-slate-700">결재 이력</p>
          <div className="space-y-3">
            {d.stages.map((st) => (
              <div
                key={st.stageNo}
                className="rounded-lg border border-slate-200 bg-slate-50/50 p-3"
              >
                <div className="mb-2 flex flex-wrap items-center gap-2 text-xs">
                  <span className="font-semibold text-slate-800">
                    {st.stageNo}단계
                  </span>
                  <span className="text-slate-500">({ruleLabel(st.rule)})</span>
                  <span className="rounded bg-white px-1.5 py-0.5 text-[10px] text-slate-600 ring-1 ring-slate-200">
                    {st.status}
                  </span>
                </div>
                <ul className="space-y-1.5">
                  {st.approvers.map((a) => (
                    <li key={a.id} className="text-xs text-slate-700">
                      <span className="font-medium">
                        {a.username ?? a.userId}
                      </span>
                      <span className="mx-1 text-slate-400">·</span>
                      <span>{decisionLabel(a.decision)}</span>
                      {a.decidedAt == null ? null : (
                        <span className="ml-1 text-slate-500">
                          {formatDateTimeDisplay(a.decidedAt)}
                        </span>
                      )}
                      {a.comment != null && a.comment.trim().length > 0 ? (
                        <div className="mt-2 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-[12px] text-amber-950 shadow-sm">
                          <div className="flex items-start gap-2">
                            <span
                              className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-amber-100 text-amber-800 ring-1 ring-amber-200"
                              aria-hidden
                            >
                              <svg
                                viewBox="0 0 24 24"
                                className="h-3 w-3"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="2"
                              >
                                <path
                                  d="M7.5 11.5c0 2.5-1.5 4.5-3.5 5.5v-2c1-.8 1.5-2 1.5-3.5V8.5h5v3z"
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                />
                                <path
                                  d="M17.5 11.5c0 2.5-1.5 4.5-3.5 5.5v-2c1-.8 1.5-2 1.5-3.5V8.5h5v3z"
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                />
                              </svg>
                            </span>
                            <div className="min-w-0">
                              <p className="text-[10px] font-semibold uppercase tracking-wide text-amber-800/90">
                                결재 의견
                              </p>
                              <p className="mt-0.5 whitespace-pre-wrap break-words leading-relaxed">
                                {a.comment.trim()}
                              </p>
                            </div>
                          </div>
                        </div>
                      ) : null}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>

        {d.canApprove || d.canReject || d.canCancelRequest ? (
          <div className="space-y-2 rounded-lg border border-dashed border-slate-200 bg-slate-50/30 p-3">
            <p className="text-xs font-medium text-slate-700">
              {d.canCancelRequest && !d.canApprove && !d.canReject ? (
                <>
                  요청 취소 사유<span className="text-rose-600"> *</span>
                </>
              ) : (
                <>
                  결재 의견<span className="text-rose-600"> *</span>
                </>
              )}
            </p>
            <textarea
              className={cn(
                'min-h-[72px] w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900',
                'shadow-sm placeholder:text-slate-400',
                'outline-none transition-colors',
                'focus:border-slate-300 focus:ring-2 focus:ring-ring/20',
              )}
              required
              aria-required
              placeholder={deployModalCommentPlaceholder(d)}
              value={actionComment}
              onChange={(e) => setActionComment(e.target.value)}
            />
          </div>
        ) : null}
      </div>

      <div className="shrink-0 border-t border-slate-100 bg-white px-5 py-3">
        {footer}
      </div>
    </div>
  );
}

type DeployApprovalReviewModalProps = Readonly<{
  open: boolean;
  requestId: number | null;
  onClose: () => void;
  onResolved: () => void;
}>;

export function DeployApprovalReviewModal({
  open,
  requestId,
  onClose,
  onResolved,
}: DeployApprovalReviewModalProps) {
  const { push } = useToast();
  const queryClient = useQueryClient();
  const { data, isLoading, error, refetch } = useDeployDetail(requestId, open);
  const [actionComment, setActionComment] = useState('');

  useEffect(() => {
    if (!open) {
      setActionComment('');
    }
  }, [open, requestId]);

  const invalidateQueues = async () => {
    await queryClient.invalidateQueries({ queryKey: ['deploy-queue'] });
    await queryClient.invalidateQueries({ queryKey: ['deploy-queue-summary'] });
    await queryClient.invalidateQueries({ queryKey: ['deploy-detail'] });
  };

  const approveMut = useMutation({
    mutationFn: async () => {
      if (requestId == null) throw new Error('요청이 없습니다.');
      const c = actionComment.trim();
      if (c.length === 0) {
        throw new Error('결재 의견을 입력해 주세요.');
      }
      const res = await apiFetchJson<null>(
        `/api/admin/content/deploy/${requestId}/approve`,
        {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ comment: c }),
        },
      );
      if (!res.success) {
        throw new Error(res.message || '승인 처리에 실패했습니다.');
      }
    },
    onSuccess: async () => {
      push({ title: '승인되었습니다.', variant: 'success' });
      await invalidateQueues();
      onResolved();
      onClose();
    },
    onError: (e: Error) => {
      push({
        title: '승인 실패',
        description: e.message,
        variant: 'destructive',
      });
    },
  });

  const rejectMut = useMutation({
    mutationFn: async () => {
      if (requestId == null) throw new Error('요청이 없습니다.');
      const c = actionComment.trim();
      if (c.length === 0) {
        throw new Error('결재 의견을 입력해 주세요.');
      }
      const res = await apiFetchJson<null>(
        `/api/admin/content/deploy/${requestId}/reject`,
        {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ comment: c }),
        },
      );
      if (!res.success) {
        throw new Error(res.message || '반려 처리에 실패했습니다.');
      }
    },
    onSuccess: async () => {
      push({ title: '반려 처리되었습니다.', variant: 'success' });
      await invalidateQueues();
      onResolved();
      onClose();
    },
    onError: (e: Error) => {
      push({
        title: '반려 실패',
        description: e.message,
        variant: 'destructive',
      });
    },
  });

  const cancelMut = useMutation({
    mutationFn: async () => {
      if (requestId == null) throw new Error('요청이 없습니다.');
      const c = actionComment.trim();
      if (c.length === 0) {
        throw new Error('요청 취소 사유를 입력해 주세요.');
      }
      const res = await apiFetchJson<null>(
        `/api/admin/content/deploy/${requestId}/cancel`,
        {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ comment: c }),
        },
      );
      if (!res.success) {
        throw new Error(res.message || '취소에 실패했습니다.');
      }
    },
    onSuccess: async () => {
      push({ title: '요청이 취소되었습니다.', variant: 'success' });
      await invalidateQueues();
      onResolved();
      onClose();
    },
    onError: (e: Error) => {
      push({
        title: '취소 실패',
        description: e.message,
        variant: 'destructive',
      });
    },
  });

  const busy =
    approveMut.isPending || rejectMut.isPending || cancelMut.isPending;
  const hasApprovalComment = actionComment.trim().length > 0;

  const modalBody = (() => {
    if (isLoading) {
      return (
        <div className="rounded-2xl border border-slate-200 bg-white px-8 py-16 text-center text-sm text-slate-500">
          불러오는 중...
        </div>
      );
    }
    if (error != null) {
      const errorMessage =
        error instanceof Error
          ? error.message
          : '요청 처리 중 오류가 발생했습니다.';
      return (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 px-6 py-8 text-sm text-rose-900">
          {errorMessage}
          <div className="mt-3">
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="inline-flex items-center gap-1.5"
              onClick={() => {
                refetch().catch(() => undefined);
              }}
            >
              <IconRotateCcw className="h-4 w-4 text-slate-600" aria-hidden />
              다시 시도
            </Button>
          </div>
        </div>
      );
    }
    if (data == null) {
      return (
        <div className="rounded-2xl border border-slate-200 bg-white px-8 py-12 text-center text-sm text-slate-500">
          표시할 요청이 없습니다.
        </div>
      );
    }
    return (
      <DetailBody
        d={data}
        actionComment={actionComment}
        setActionComment={setActionComment}
        footer={
          <div className="flex flex-wrap items-center justify-end gap-2">
            {data.canCancelRequest ? (
              <Button
                type="button"
                variant="outline"
                className="inline-flex items-center gap-1.5 rounded-lg border-amber-300 bg-amber-50/90 font-medium text-amber-950 shadow-sm hover:bg-amber-100 focus-visible:ring-amber-400/40"
                disabled={busy || !hasApprovalComment}
                onClick={async () => {
                  const ok = await confirmAction(
                    cancelRequestWithdrawConfirmMessage(data.requestType),
                  );
                  if (!ok) return;
                  void cancelMut.mutateAsync();
                }}
              >
                <Ban className="h-4 w-4 shrink-0 text-amber-700" aria-hidden />
                요청 취소
              </Button>
            ) : null}
            {data.canReject ? (
              <Button
                type="button"
                variant="outline"
                className="inline-flex items-center gap-1.5 rounded-lg border-rose-400 bg-rose-50 font-medium text-rose-900 shadow-sm hover:bg-rose-100 focus-visible:ring-rose-400/40"
                disabled={busy || !hasApprovalComment}
                onClick={() => void rejectMut.mutateAsync()}
              >
                <XCircle
                  className="h-4 w-4 shrink-0 text-rose-700"
                  aria-hidden
                />
                반려 처리
              </Button>
            ) : null}
            {data.canApprove ? (
              <Button
                type="button"
                className="inline-flex items-center gap-1.5 rounded-lg !border-0 !bg-primary !text-primary-foreground shadow-sm hover:brightness-110 focus-visible:ring-ring/50"
                disabled={busy || !hasApprovalComment}
                onClick={() => void approveMut.mutateAsync()}
              >
                <CheckCircle2
                  className="h-4 w-4 shrink-0 text-white"
                  aria-hidden
                />
                {approvePrimaryButtonLabel(data.requestType)}
              </Button>
            ) : null}
            {data.canApprove || data.canReject || data.canCancelRequest ? null : (
              <Button
                type="button"
                variant="outline"
                className="inline-flex items-center gap-1.5 rounded-lg"
                onClick={onClose}
              >
                <IconX className="h-4 w-4 text-slate-600" aria-hidden />
                닫기
              </Button>
            )}
          </div>
        }
      />
    );
  })();

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      ariaLabelledBy="deploy-approval-modal-title"
      innerClassName="w-full max-w-2xl"
    >
      <div className="relative w-full max-w-2xl rounded-2xl">
        <button
          type="button"
          aria-label="닫기"
          className="absolute right-3 top-3 z-10 rounded-full p-1.5 text-slate-500 hover:bg-slate-100"
          onClick={onClose}
        >
          <IconX className="h-5 w-5" />
        </button>

        {modalBody}
      </div>
    </ModalShell>
  );
}
