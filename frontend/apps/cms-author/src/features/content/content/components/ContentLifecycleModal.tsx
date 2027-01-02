'use client';

import { useEffect, useMemo, useState, useTransition } from 'react';

import {
  useContentRevisionDiff,
  useContentRevisions,
} from '@/features/content/content/hooks/useContents';
import {
  diffRevisionFields,
  findScheduledRevision,
  fromDatetimeLocalValue,
  orderRevisionPair,
  toDatetimeLocalValue,
  validateExpiresValue,
  validateScheduleValue,
} from '@/features/content/content/lib/content-lifecycle';
import { getContentLockToken } from '@/features/content/content/lib/content-lock';
import { workflowStatusLabel } from '@/features/content/content/lib/content-status';
import {
  cancelContentSchedule,
  restoreContentRevision,
  scheduleContent,
  updateContent,
} from '@/features/content/content/services/content';
import { MetadataJsonDiff } from '@/features/content/diff/components/MetadataJsonDiff';
import type {
  ContentResponse,
  ContentRevisionResponse,
} from '@/features/content/types/types/content';
import { ModalShell } from '@/shared/components/ModalShell';
import { useToast } from '@/shared/components/toast/ToastProvider';
import { IconX } from '@/shared/components/UiIcons';
import { confirmAction } from '@/shared/lib/confirm-action';
import { runWithGlobalLoading } from '@/shared/lib/global-loading-store';
import { useTransitionGlobalLoading } from '@/shared/lib/use-transition-global-loading';

import { Button, formatDateTimeDisplay, Input } from '@sunset/ui';
import { useQueryClient } from '@tanstack/react-query';

const REVISION_PAGE_SIZE = 10;
const FIELD_CLASS =
  'h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900';
const LABEL_CLASS = 'block text-xs font-medium text-slate-600';
const HELP_CLASS = 'text-xs leading-relaxed text-slate-500';

type ContentLifecycleModalProps = Readonly<{
  open: boolean;
  onClose: () => void;
  content: ContentResponse;
  canUpdate: boolean;
  /** 예약·만료 변경 후 편집 화면 상태(워크플로 라벨 등) 동기화용. */
  onChanged?: (next: ContentResponse) => void;
  /** 리비전 복원 후 편집기를 복원본으로 다시 여는 콜백. */
  onRestored?: (next: ContentResponse) => void;
}>;

/**
 * 콘텐츠 일정·이력: 예약 발행(지정·변경·취소), 만료 시각, 리비전 이력·비교·복원.
 * 예약·복원은 저장된 작업본 기준이라, 미저장 편집 내용은 포함되지 않음을 알린다.
 */
export function ContentLifecycleModal({
  open,
  onClose,
  content,
  canUpdate,
  onChanged,
  onRestored,
}: ContentLifecycleModalProps) {
  const queryClient = useQueryClient();
  const { push: toast } = useToast();
  const [isPending, startTransition] = useTransition();
  useTransitionGlobalLoading(isPending);
  const [revisionPage, setRevisionPage] = useState(0);
  const [scheduleValue, setScheduleValue] = useState('');
  const [expiresValue, setExpiresValue] = useState('');
  // 페이지가 바뀌어도 비교 선택이 유지되도록 선택한 리비전 객체 자체를 보관한다.
  const [compareSelected, setCompareSelected] = useState<
    ContentRevisionResponse[]
  >([]);
  const compareIds = compareSelected.map((revision) => revision.id);
  const [comparePair, setComparePair] = useState<
    readonly [number, number] | null
  >(null);

  const revisionsQuery = useContentRevisions(
    content.id,
    revisionPage,
    REVISION_PAGE_SIZE,
    { enabled: open },
  );
  const revisions = useMemo(
    () =>
      revisionsQuery.data?.success
        ? (revisionsQuery.data.data?.items ?? [])
        : [],
    [revisionsQuery.data],
  );
  const revisionTotal = revisionsQuery.data?.success
    ? (revisionsQuery.data.data?.total ?? 0)
    : 0;
  const revisionTotalPages = Math.max(
    1,
    Math.ceil(revisionTotal / REVISION_PAGE_SIZE),
  );

  // 현재 예약은 첫 페이지(최신 버전)에서 찾는다. 예약 리비전은 활성 작업본이라 최신이다.
  const scheduledRevision =
    revisionPage === 0 ? findScheduledRevision(revisions) : null;
  const isScheduled =
    content.workflowStatus === 'SCHEDULED' || scheduledRevision != null;
  const scheduledPublishAt = scheduledRevision?.scheduledPublishAt ?? null;
  const isPendingApproval = content.workflowStatus === 'PENDING_APPROVAL';

  const diffQuery = useContentRevisionDiff(
    content.id,
    comparePair?.[0] ?? null,
    comparePair?.[1] ?? null,
  );
  const diffPayload = diffQuery.data?.success ? diffQuery.data.data : null;
  const diffData =
    diffPayload?.fromRevision == null || diffPayload?.toRevision == null
      ? null
      : diffPayload;

  useEffect(() => {
    if (!open) return;
    setRevisionPage(0);
    setCompareSelected([]);
    setComparePair(null);
    setExpiresValue(toDatetimeLocalValue(content.expiresAt));
    setScheduleValue('');
    // 열릴 때만 초기화한다(content 변경으로 입력이 지워지지 않게).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, content.id]);

  useEffect(() => {
    if (scheduledPublishAt != null && scheduleValue.length === 0) {
      setScheduleValue(toDatetimeLocalValue(scheduledPublishAt));
    }
  }, [scheduledPublishAt, scheduleValue.length]);

  const refresh = async (next?: ContentResponse | null) => {
    await queryClient.invalidateQueries({
      queryKey: ['author-content-revisions', content.id],
    });
    await queryClient.invalidateQueries({
      queryKey: ['author-content', content.id],
    });
    await queryClient.invalidateQueries({ queryKey: ['author-contents'] });
    if (next != null) onChanged?.(next);
  };

  const runSchedule = () => {
    const error = validateScheduleValue(scheduleValue, content.expiresAt);
    if (error != null) {
      toast({ title: error, variant: 'warning' });
      return;
    }
    const scheduledIso = fromDatetimeLocalValue(scheduleValue);
    if (scheduledIso == null) return;
    startTransition(async () => {
      const res = await runWithGlobalLoading(() =>
        scheduleContent(content.id, scheduledIso),
      );
      if (!res.success) {
        toast({
          title: '예약 발행 실패',
          description: res.message ?? '요청 처리 중 오류가 발생했습니다.',
          variant: 'destructive',
        });
        return;
      }
      toast({
        title: isScheduled ? '예약 발행 시각을 변경했습니다.' : '예약 발행을 등록했습니다.',
        description: formatDateTimeDisplay(scheduledIso),
        variant: 'success',
      });
      await refresh(res.data ?? null);
    });
  };

  const runCancelSchedule = () => {
    startTransition(async () => {
      const res = await runWithGlobalLoading(() =>
        cancelContentSchedule(content.id),
      );
      if (!res.success) {
        toast({
          title: '예약 발행 취소 실패',
          description: res.message ?? '요청 처리 중 오류가 발생했습니다.',
          variant: 'destructive',
        });
        return;
      }
      toast({ title: '예약 발행을 취소했습니다.', variant: 'success' });
      setScheduleValue('');
      await refresh(res.data ?? null);
    });
  };

  const runSaveExpires = () => {
    const error = validateExpiresValue(expiresValue, scheduledPublishAt);
    if (error != null) {
      toast({ title: error, variant: 'warning' });
      return;
    }
    const expiresIso = fromDatetimeLocalValue(expiresValue);
    startTransition(async () => {
      const res = await runWithGlobalLoading(() =>
        updateContent(
          content.id,
          expiresIso == null
            ? { clearExpiresAt: true, lockToken: getContentLockToken(content.id) }
            : { expiresAt: expiresIso, lockToken: getContentLockToken(content.id) },
        ),
      );
      if (!res.success) {
        toast({
          title: '만료 시각 저장 실패',
          description: res.message ?? '요청 처리 중 오류가 발생했습니다.',
          variant: 'destructive',
        });
        return;
      }
      toast({
        title:
          expiresIso == null
            ? '만료 시각을 해제했습니다.'
            : '만료 시각을 저장했습니다.',
        description:
          expiresIso == null
            ? undefined
            : formatDateTimeDisplay(expiresIso),
        variant: 'success',
      });
      const next =
        res.data != null && typeof res.data === 'object'
          ? (res.data as ContentResponse)
          : null;
      await refresh(next);
    });
  };

  const toggleCompare = (revision: ContentRevisionResponse) => {
    setComparePair(null);
    setCompareSelected((prev) => {
      if (prev.some((item) => item.id === revision.id)) {
        return prev.filter((item) => item.id !== revision.id);
      }
      return [...prev.slice(-1), revision];
    });
  };

  const runCompare = () => {
    if (compareSelected.length !== 2) return;
    const [from, to] = orderRevisionPair(compareSelected[0], compareSelected[1]);
    setComparePair([from.id, to.id]);
  };

  const runRestore = async (revision: ContentRevisionResponse) => {
    const confirmed = await confirmAction(
      `리비전 v${revision.version ?? revision.id}을(를) 새 작업본으로 복원하시겠습니까?\n` +
        '현재 작업본과 미저장 편집 내용은 복원본으로 교체됩니다. 발행하려면 평소대로 상신·발행해야 합니다.',
    );
    if (!confirmed) return;
    startTransition(async () => {
      const res = await runWithGlobalLoading(() =>
        restoreContentRevision(content.id, revision.id, getContentLockToken(content.id)),
      );
      if (!res.success) {
        toast({
          title: '리비전 복원 실패',
          description: res.message ?? '요청 처리 중 오류가 발생했습니다.',
          variant: 'destructive',
        });
        return;
      }
      toast({
        title: '리비전을 새 작업본으로 복원했습니다.',
        description: '발행하려면 상신·발행 절차를 거쳐 주세요.',
        variant: 'success',
      });
      await refresh(res.data ?? null);
      if (res.data != null) onRestored?.(res.data);
      onClose();
    });
  };

  let restoreBlockedReason: string | null = null;
  if (isPendingApproval) {
    restoreBlockedReason =
      '승인 대기 중인 작업본이 있어 복원할 수 없습니다. 먼저 반려하세요.';
  } else if (isScheduled) {
    restoreBlockedReason =
      '예약 발행 중인 작업본이 있어 복원할 수 없습니다. 먼저 예약을 취소하세요.';
  }

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      ariaLabelledBy="content-lifecycle-title"
      innerClassName="w-[min(100vw-2rem,56rem)] max-w-[calc(100vw-2rem)]"
    >
      <div className="max-h-[min(92dvh,56rem)] min-w-0 overflow-y-auto overscroll-contain rounded-lg border border-border bg-background p-4 shadow-lg sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <h2
              id="content-lifecycle-title"
              className="text-base font-semibold text-foreground"
            >
              일정·이력
            </h2>
            <p className="mt-1 truncate text-xs text-muted-foreground" title={content.title}>
              {content.title} · 예약 발행, 만료 시각, 리비전 이력을 관리합니다.
            </p>
          </div>
          <Button type="button" variant="outline" size="sm" onClick={onClose}>
            <IconX className="mr-1" />
            닫기
          </Button>
        </div>

        <div className="grid gap-4 lg:grid-cols-2">
          <section
            aria-label="예약 발행"
            className="space-y-3 rounded-md border border-slate-200 p-3"
          >
            <h3 className="text-sm font-semibold text-slate-800">예약 발행</h3>
            {isScheduled ? (
              <p className="rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-900">
                예약 발행 중
                {scheduledPublishAt
                  ? ` · ${formatDateTimeDisplay(scheduledPublishAt)}`
                  : ''}
              </p>
            ) : (
              <p className={HELP_CLASS}>예약된 발행이 없습니다.</p>
            )}
            <label className="block space-y-1">
              <span className={LABEL_CLASS}>예약 발행 시각</span>
              <Input
                type="datetime-local"
                className={FIELD_CLASS}
                value={scheduleValue}
                disabled={!canUpdate || isPending}
                onChange={(event) => setScheduleValue(event.target.value)}
              />
            </label>
            <p className={HELP_CLASS}>
              저장된 작업본이 지정 시각에 자동 발행됩니다. 미저장 편집 내용은
              포함되지 않으니 먼저 저장하세요.
              {isPendingApproval
                ? ' 승인 대기 중인 작업본은 상신자 본인이 예약으로 우회 발행할 수 없습니다.'
                : ''}
            </p>
            {canUpdate ? (
              <div className="flex flex-wrap justify-end gap-2">
                {isScheduled ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={isPending}
                    onClick={runCancelSchedule}
                  >
                    예약 취소
                  </Button>
                ) : null}
                <Button
                  type="button"
                  size="sm"
                  disabled={isPending || scheduleValue.length === 0}
                  onClick={runSchedule}
                >
                  {isScheduled ? '예약 시각 변경' : '예약 발행 등록'}
                </Button>
              </div>
            ) : (
              <p className={HELP_CLASS}>수정 권한이 없어 예약할 수 없습니다.</p>
            )}
          </section>

          <section
            aria-label="만료 시각"
            className="space-y-3 rounded-md border border-slate-200 p-3"
          >
            <h3 className="text-sm font-semibold text-slate-800">만료 시각</h3>
            {content.expiresAt ? (
              <p className="rounded-md bg-slate-50 px-3 py-2 text-sm text-slate-800">
                현재 만료 · {formatDateTimeDisplay(content.expiresAt)}
              </p>
            ) : (
              <p className={HELP_CLASS}>만료 시각이 없습니다(계속 공개).</p>
            )}
            <label className="block space-y-1">
              <span className={LABEL_CLASS}>만료 시각 (비우면 해제)</span>
              <Input
                type="datetime-local"
                className={FIELD_CLASS}
                value={expiresValue}
                disabled={!canUpdate || isPending}
                onChange={(event) => setExpiresValue(event.target.value)}
              />
            </label>
            <p className={HELP_CLASS}>
              만료 시각이 지나면 공개 조회에서 제외되고 자동 아카이브됩니다.
              변경은 작업본에 저장되며, 발행 반영 후 공개 만료에 적용됩니다.
            </p>
            {canUpdate ? (
              <div className="flex flex-wrap justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={isPending || content.expiresAt == null}
                  onClick={() => setExpiresValue('')}
                >
                  해제 입력
                </Button>
                <Button
                  type="button"
                  size="sm"
                  disabled={isPending}
                  onClick={runSaveExpires}
                >
                  만료 시각 저장
                </Button>
              </div>
            ) : (
              <p className={HELP_CLASS}>수정 권한이 없어 변경할 수 없습니다.</p>
            )}
          </section>
        </div>

        <section aria-label="리비전 이력" className="mt-4 space-y-3 rounded-md border border-slate-200 p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-slate-800">
              리비전 이력
              {revisionTotal > 0 ? ` (총 ${revisionTotal}건)` : ''}
            </h3>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={compareIds.length !== 2}
              onClick={runCompare}
            >
              선택한 2건 비교
            </Button>
          </div>
          <p className={HELP_CLASS}>
            비교할 리비전 2건을 선택하세요. 복원하면 과거 스냅샷이 새 작업본으로
            복사되고 이력에도 남습니다.
            {restoreBlockedReason ? ` ${restoreBlockedReason}` : ''}
          </p>
          {revisionsQuery.isLoading && revisions.length === 0 ? (
            <p className="text-sm text-slate-500">리비전을 불러오는 중…</p>
          ) : null}
          {!revisionsQuery.isLoading && revisionsQuery.error ? (
            <p className="text-sm text-destructive" role="alert">
              리비전 이력을 불러오지 못했습니다.
            </p>
          ) : null}
          {!revisionsQuery.isLoading &&
          !revisionsQuery.error &&
          revisions.length === 0 ? (
            <p className="rounded-md border border-dashed border-slate-300 px-3 py-2 text-sm text-slate-500">
              리비전 이력이 없습니다. 저장하면 작업본 리비전이 쌓입니다.
            </p>
          ) : null}
          <ul className="space-y-1">
            {revisions.map((revision) => (
              <li
                key={revision.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-slate-100 px-2 py-2"
              >
                <label className="flex min-w-0 items-center gap-2">
                  <input
                    type="checkbox"
                    aria-label={`리비전 v${revision.version ?? revision.id} 비교 선택`}
                    checked={compareIds.includes(revision.id)}
                    onChange={() => toggleCompare(revision)}
                  />
                  <span className="min-w-0">
                    <span className="block truncate text-sm text-slate-800" title={revision.title}>
                      v{revision.version ?? '—'} · {revision.title}
                    </span>
                    <span className="block text-xs break-keep text-slate-500">
                      {workflowStatusLabel(revision.workflowStatus)}
                      {' · '}
                      {formatDateTimeDisplay(revision.updatedAt)}
                      {revision.scheduledPublishAt
                        ? ` · 예약 ${formatDateTimeDisplay(revision.scheduledPublishAt)}`
                        : ''}
                      {revision.expiresAt
                        ? ` · 만료 ${formatDateTimeDisplay(revision.expiresAt)}`
                        : ''}
                    </span>
                  </span>
                </label>
                {canUpdate ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={isPending || restoreBlockedReason != null}
                    title={restoreBlockedReason ?? undefined}
                    onClick={() => void runRestore(revision)}
                  >
                    이 리비전 복원
                  </Button>
                ) : null}
              </li>
            ))}
          </ul>
          {revisionTotalPages > 1 ? (
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
              <span>
                {revisionPage + 1} / {revisionTotalPages} 페이지
              </span>
              <span className="flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={revisionPage <= 0}
                  onClick={() => setRevisionPage((page) => Math.max(0, page - 1))}
                >
                  이전
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={revisionPage + 1 >= revisionTotalPages}
                  onClick={() =>
                    setRevisionPage((page) =>
                      Math.min(revisionTotalPages - 1, page + 1),
                    )
                  }
                >
                  다음
                </Button>
              </span>
            </div>
          ) : null}

          {comparePair == null ? null : (
            <div className="space-y-3 border-t border-slate-200 pt-3">
              <h4 className="text-sm font-semibold text-slate-800">
                리비전 비교
              </h4>
              {diffQuery.isLoading ? (
                <p className="text-sm text-slate-500">비교 내용을 불러오는 중…</p>
              ) : null}
              {diffQuery.isLoading === false && (diffQuery.error || diffData == null) ? (
                <p className="text-sm text-destructive" role="alert">
                  리비전 비교를 불러오지 못했습니다.
                </p>
              ) : null}
              {diffData === null ? null : (
                <>
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[32rem] border-collapse text-sm">
                      <thead>
                        <tr className="border-b border-slate-200 text-left text-xs text-slate-500">
                          <th className="py-1 pr-2 font-medium">항목</th>
                          <th className="py-1 pr-2 font-medium">
                            v{diffData.fromRevision.version ?? '—'} (이전)
                          </th>
                          <th className="py-1 font-medium">
                            v{diffData.toRevision.version ?? '—'} (이후)
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {diffRevisionFields(
                          diffData.fromRevision,
                          diffData.toRevision,
                        ).map((row) => (
                          <tr
                            key={row.label}
                            className={
                              row.changed
                                ? 'border-b border-amber-200 bg-amber-50'
                                : 'border-b border-slate-100'
                            }
                          >
                            <td className="py-1.5 pr-2 text-xs font-medium text-slate-600">
                              {row.label}
                              {row.changed ? ' · 변경' : ''}
                            </td>
                            <td className="py-1.5 pr-2 break-all">{row.from}</td>
                            <td className="py-1.5 break-all">{row.to}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <p className={HELP_CLASS}>
                    본문·메타데이터 차이입니다. 붉은 표시가 이전, 초록 표시가
                    이후 값입니다.
                  </p>
                  <MetadataJsonDiff
                    liveMetadata={diffData.fromRevision.metadata}
                    revisionMetadata={diffData.toRevision.metadata}
                    leftLabel={`v${diffData.fromRevision.version ?? '—'} 메타정보 (이전)`}
                    rightLabel={`v${diffData.toRevision.version ?? '—'} 메타정보 (이후)`}
                  />
                </>
              )}
            </div>
          )}
        </section>
      </div>
    </ModalShell>
  );
}
