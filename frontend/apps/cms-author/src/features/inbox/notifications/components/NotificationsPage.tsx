'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';

import { useSystemAdminHeaderSetActions } from '@/features/admin-layout/lib/context/SystemAdminHeaderActionsContext';
import { buildNotificationsColumns } from '@/features/inbox/notifications/components/table/NotificationsColumns';
import { useNotificationsList } from '@/features/inbox/notifications/hooks/useNotifications';
import { markNotificationRead } from '@/features/inbox/notifications/services/notifications';
import { buildNotificationsExportBody } from '@/features/inbox/notifications/services/notifications-export';
import { EMPTY_NOTIFICATION_FILTERS, type NotificationInboxFilterState, type NotificationInboxResponse } from '@/features/inbox/notifications/types';
import { canPermission, useRbacSession } from '@/features/system/rbac/hooks/useRbacSession';
import { ExportReasonDialog } from '@/shared/components/ExportReasonDialog';
import { DatetimeLocalField, TextField as Field } from '@/shared/components/FilterControls';
import { PageSizeSearchRow, PaginationNumberBar, SystemGridToolbar } from '@/shared/components/ListPaging';
import { ModalShell } from '@/shared/components/ModalShell';
import { SystemDataTable } from '@/shared/components/SystemDataTable';
import { SystemFilterPanel } from '@/shared/components/SystemFilterPanel';
import { useToast } from '@/shared/components/toast/ToastProvider';
import { IconDownload, IconDownloadArchive } from '@/shared/components/UiIcons';
import { exportReasonDialogTitle, runExportPost } from '@/shared/lib/export-download';
import { resolveNotificationHref } from '@/shared/lib/notification-route';
import { clampPageSize, DEFAULT_PAGE_SIZE, type PageSizeOption } from '@/shared/lib/pagination';

import { apiFetchJson } from '@sunset/api-common';
import { Button, ErrorState, formatDateTimeDisplay,LoadingState, Select } from '@sunset/ui';
import { useQueryClient } from '@tanstack/react-query';

type DetailState = Readonly<{
  row: NotificationInboxResponse;
}>;

type TemplateOption = Readonly<{
  templateCode: string;
  templateName: string;
}>;

type InboxDetailModalProps = Readonly<{
  row: NotificationInboxResponse;
  onClose: () => void;
  onOpenLink: (row: NotificationInboxResponse) => void | Promise<void>;
  onMarkRead: (row: NotificationInboxResponse) => void | Promise<void>;
}>;

function InboxDetailModal({ row, onClose, onOpenLink, onMarkRead }: InboxDetailModalProps) {
  const deliveredLabel = row.deliveredAt ? formatDateTimeDisplay(row.deliveredAt) : '—';
  const bodyText = row.body.trim().length > 0 ? row.body : '—';

  return (
    <div className="flex max-h-[82vh] w-[min(100vw-2rem,48rem)] flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
      <div className="flex shrink-0 items-center justify-between gap-3 border-b border-slate-200 px-4 py-3">
        <h2 id="inbox-detail-title" className="text-sm font-semibold text-slate-900">
          {row.title}
        </h2>
        <Button type="button" variant="outline" size="sm" onClick={onClose}>
          닫기
        </Button>
      </div>
      <div className="min-h-0 min-w-0 flex-1 space-y-3 overflow-y-auto overscroll-contain scroll-pb-8 px-4 pb-8 pt-4">
        <dl className="overflow-hidden rounded-lg border border-slate-200 text-xs text-slate-700 sm:grid sm:grid-cols-[8rem_1fr]">
          <dt className="bg-slate-50 px-3 py-2 font-medium text-slate-600 sm:border-r sm:border-slate-200">구분</dt>
          <dd className="px-3 py-2 text-slate-900">
            {row.boxDisplayLabel?.trim() || (row.box === 'SENT' ? '발신' : '수신')}
          </dd>

          <dt className="border-t border-slate-200 bg-slate-50 px-3 py-2 font-medium text-slate-600 sm:border-r sm:border-slate-200">
            유형
          </dt>
          <dd className="border-t border-slate-200 px-3 py-2 text-slate-900">{row.type || '—'}</dd>

          <dt className="border-t border-slate-200 bg-slate-50 px-3 py-2 font-medium text-slate-600 sm:border-r sm:border-slate-200">
            발신자
          </dt>
          <dd className="border-t border-slate-200 px-3 py-2 text-slate-900">{row.senderUsername ?? '—'}</dd>

          <dt className="border-t border-slate-200 bg-slate-50 px-3 py-2 font-medium text-slate-600 sm:border-r sm:border-slate-200">
            수신자
          </dt>
          <dd className="border-t border-slate-200 px-3 py-2 text-slate-900 break-words">
            {row.receiverSummary != null && row.receiverSummary.trim().length > 0 ? row.receiverSummary : '—'}
          </dd>

          <dt className="border-t border-slate-200 bg-slate-50 px-3 py-2 font-medium text-slate-600 sm:border-r sm:border-slate-200">
            발신시간
          </dt>
          <dd className="border-t border-slate-200 px-3 py-2 text-slate-900 tabular-nums">
            {formatDateTimeDisplay(row.createdAt)}
          </dd>

          <dt className="border-t border-slate-200 bg-slate-50 px-3 py-2 font-medium text-slate-600 sm:border-r sm:border-slate-200">
            수신시간
          </dt>
          <dd className="border-t border-slate-200 px-3 py-2 text-slate-900 tabular-nums">{deliveredLabel}</dd>

          {row.box === 'RECEIVED' ? (
            <>
              <dt className="border-t border-slate-200 bg-slate-50 px-3 py-2 font-medium text-slate-600 sm:border-r sm:border-slate-200">
                상태
              </dt>
              <dd className="border-t border-slate-200 px-3 py-2 text-slate-900">
                {row.statusDisplayLabel?.trim() || (row.readAt ? '확인' : '미확인')}
              </dd>
            </>
          ) : null}
        </dl>
        <div>
          <p className="mb-1.5 text-xs font-medium text-slate-500">내용</p>
          <div className="max-h-[min(50vh,24rem)] overflow-y-auto whitespace-pre-wrap break-words rounded-md border border-slate-200 bg-slate-50/70 p-3 text-sm text-slate-800">
            {bodyText}
          </div>
        </div>
      </div>
      <div className="flex shrink-0 flex-wrap justify-end gap-2 border-t border-slate-200 px-4 py-3">
        <Button type="button" variant="outline" onClick={() => void onOpenLink(row)}>
          링크 열기
        </Button>
        {row.box === 'RECEIVED' && row.readAt == null ? (
          <Button
            type="button"
            onClick={() => {
              void onMarkRead(row);
            }}
          >
            확인 처리
          </Button>
        ) : null}
      </div>
    </div>
  );
}

export function NotificationsPage() {
  const router = useRouter();
  const { push: toast } = useToast();
  const { session } = useRbacSession();
  const canExport = canPermission(session, 'INBOX', 'EXPORT_EXCEL');
  const setActions = useSystemAdminHeaderSetActions();
  const queryClient = useQueryClient();
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState<PageSizeOption>(DEFAULT_PAGE_SIZE);
  const [draft, setDraft] = useState<NotificationInboxFilterState>(EMPTY_NOTIFICATION_FILTERS);
  const [applied, setApplied] = useState<NotificationInboxFilterState>(EMPTY_NOTIFICATION_FILTERS);
  const [searchSeq, setSearchSeq] = useState(0);
  const [detail, setDetail] = useState<DetailState | null>(null);
  const [templates, setTemplates] = useState<readonly TemplateOption[]>([]);
  const [exportOpen, setExportOpen] = useState<'page' | 'all' | null>(null);

  // 모달을 여러 번 열더라도 동일 알림에 대해 "확인 처리 API"가 중복 호출되지 않도록 제어한다.
  const markedReadIdsRef = useRef<Set<number>>(new Set<number>());
  const pendingReadIdsRef = useRef<Set<number>>(new Set<number>());

  const { data, isLoading, error, refetch } = useNotificationsList(page, pageSize, applied, searchSeq);
  const listData = data?.success ? data.data : null;
  const rows = useMemo(() => listData?.items ?? [], [listData]);
  const total = listData?.total ?? 0;
  const totalPages = pageSize > 0 ? Math.ceil(total / pageSize) || 1 : 1;

  const canReadTemplates = canPermission(session, 'INBOX_TEMPLATE', 'READ');
  useEffect(() => {
    if (!canReadTemplates) {
      setTemplates([]);
      return;
    }
    void (async () => {
      try {
        const r = await apiFetchJson<TemplateOption[]>('/api/admin/system/templates');
        if (!r.success || r.data == null) {
          setTemplates([]);
          return;
        }
        setTemplates(r.data);
      } catch {
        setTemplates([]);
      }
    })();
  }, [canReadTemplates]);

  useEffect(() => {
    if (!canExport) {
      setActions(null);
      return;
    }
    setActions(
      <div className="flex flex-wrap items-center justify-end gap-2">
        <Button type="button" variant="outline" size="sm" className="rounded-lg" onClick={() => setExportOpen('page')}>
          <IconDownload />
          다운로드
        </Button>
        <Button type="button" variant="outline" size="sm" className="rounded-lg" onClick={() => setExportOpen('all')}>
          <IconDownloadArchive />
          전체 다운로드
        </Button>
      </div>,
    );
    return () => setActions(null);
  }, [canExport, setActions]);

  useEffect(() => {
    if (detail == null) return;
    const row = detail.row;
    if (row.box !== 'RECEIVED') return;
    if (row.readAt != null) return;

    const marked = markedReadIdsRef.current;
    const pending = pendingReadIdsRef.current;

    if (marked.has(row.id)) {
      // 이전에 이미 확인 처리에 성공했는데, 아직 목록 데이터가 갱신되지 않아 readAt이 null로 남아있는 경우에 대비한다.
      setDetail((prev) => {
        if (prev == null) return prev;
        if (prev.row.id !== row.id) return prev;
        return { ...prev, row: { ...prev.row, readAt: new Date().toISOString() } };
      });
      return;
    }
    if (pending.has(row.id)) return;
    pending.add(row.id);

    void (async () => {
      const ok = await markNotificationRead(row.id);
      pending.delete(row.id);
      if (!ok) {
        toast({ title: '확인 처리에 실패했습니다', variant: 'destructive' });
        return;
      }
      marked.add(row.id);

      // 서버 응답 시간을 받지 못하더라도 readAt != null 여부로 UI는 즉시 "확인" 상태가 된다.
      setDetail((prev) => {
        if (prev == null) return prev;
        if (prev.row.id !== row.id) return prev;
        return { ...prev, row: { ...prev.row, readAt: new Date().toISOString() } };
      });

      await refetch();
      // 벨(상단 우측) 미확인 카운트도 함께 동기화
      void queryClient.invalidateQueries({ queryKey: ['notifications-unread-count'] });
    })();
  }, [detail, refetch, queryClient, toast]);

  const onOpen = useCallback(
    (row: NotificationInboxResponse) => {
      setDetail({ row });
    },
    [setDetail],
  );

  const columns = useMemo(
    () => buildNotificationsColumns({ onOpen, box: draft.box, total, page, pageSize }),
    [onOpen, draft.box, total, page, pageSize],
  );

  const setField = (key: keyof NotificationInboxFilterState, v: string) => {
    setDraft((prev) => ({ ...prev, [key]: v }));
  };

  const onSearch = () => {
    setPage(0);
    setApplied(draft);
    setSearchSeq((n) => n + 1);
  };

  const onReset = () => {
    setDraft(EMPTY_NOTIFICATION_FILTERS);
    setPage(0);
    setApplied(EMPTY_NOTIFICATION_FILTERS);
    setSearchSeq((n) => n + 1);
  };

  const onPageSizeChange = (next: number) => {
    setPage(0);
    setPageSize(clampPageSize(next));
  };

  const openLinkedPage = async (row: NotificationInboxResponse) => {
    if (row.box === 'RECEIVED' && row.readAt == null) {
      const marked = markedReadIdsRef.current;
      const pending = pendingReadIdsRef.current;

      if (!marked.has(row.id) && !pending.has(row.id)) {
        pending.add(row.id);
        const ok = await markNotificationRead(row.id);
        pending.delete(row.id);

        if (ok) {
          marked.add(row.id);
          setDetail((prev) => {
            if (prev == null) return prev;
            if (prev.row.id !== row.id) return prev;
            return { ...prev, row: { ...prev.row, readAt: new Date().toISOString() } };
          });
          // 이동 전이라도 벨 카운트는 즉시 내려가도록 갱신 트리거
          void queryClient.invalidateQueries({ queryKey: ['notifications-unread-count'] });
        } else {
          toast({ title: '확인 처리에 실패했습니다', variant: 'destructive' });
          // 읽기 실패면 이동은 계속 진행한다.
        }
      }
    }
    const href = resolveNotificationHref(row.routeKey, row.routeParams);
    if (href == null) {
      toast({ title: '이 알림은 이동 링크가 없습니다', description: '관리자에게 문의하세요.' });
      await refetch();
      return;
    }
    router.push(href);
  };

  return (
    <div className="flex w-full flex-col gap-4">
      <SystemFilterPanel className="shrink-0" onEnterSearch={onSearch}>
        <div className="grid grid-cols-1 items-end gap-2 md:grid-cols-3 lg:grid-cols-6">
          <label className="flex flex-col gap-1.5 text-sm text-slate-700">
            <span className="text-xs font-medium text-slate-600">구분</span>
            <Select
              className="h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-900"
              value={draft.box}
              onChange={(e) => setDraft((prev) => ({ ...prev, box: e.target.value as NotificationInboxFilterState['box'] }))}
            >
              <option value="RECEIVED">수신</option>
              <option value="SENT">발신</option>
            </Select>
          </label>
          <label className="flex flex-col gap-1.5 text-sm text-slate-700">
            <span className="text-xs font-medium text-slate-600">유형</span>
            <Select
              className="h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-900"
              value={draft.templateCode}
              onChange={(e) => setField('templateCode', e.target.value)}
            >
              <option value="">(전체)</option>
              {templates.map((t) => (
                <option key={t.templateCode} value={t.templateCode}>
                  {t.templateName}
                </option>
              ))}
            </Select>
          </label>
          <label className="flex flex-col gap-1.5 text-sm text-slate-700">
            <span className="text-xs font-medium text-slate-600">확인 상태</span>
            <Select
              className="h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-900"
              value={draft.readStatus}
              onChange={(e) => setDraft((prev) => ({ ...prev, readStatus: e.target.value as NotificationInboxFilterState['readStatus'] }))}
            >
              <option value="ALL">(전체)</option>
              <option value="UNREAD">미확인</option>
              <option value="READ">확인</option>
            </Select>
          </label>
          <Field
            label={draft.box === 'SENT' ? '수신자명' : '발신자명'}
            value={draft.counterpartyName}
            onChange={(v) => setField('counterpartyName', v)}
            placeholder="부분 일치"
          />
          <DatetimeLocalField
            label={draft.box === 'SENT' ? '발신시간 · 시작' : '수신시간 · 시작'}
            value={draft.from}
            onChange={(v) => setField('from', v)}
            timePreset="start"
          />
          <DatetimeLocalField
            label={draft.box === 'SENT' ? '발신시간 · 끝' : '수신시간 · 끝'}
            value={draft.to}
            onChange={(v) => setField('to', v)}
            timePreset="end"
          />
          <PageSizeSearchRow
            variant="system"
            onReset={onReset}
            inline
            className="md:col-span-1 md:col-start-3 lg:col-span-1 lg:col-start-6"
          />
        </div>
      </SystemFilterPanel>

      {error ? (
        <div className="rounded-xl border border-slate-200/90 bg-white shadow-md">
          <ErrorState title="인박스를 불러오지 못했습니다." onRetry={() => void refetch()} />
        </div>
      ) : null}

      {isLoading ? (
        <div className="flex min-h-[12rem] items-center justify-center rounded-xl border border-slate-200/90 bg-white shadow-md">
          <LoadingState />
        </div>
      ) : null}

      {isLoading || error ? null : (
        <div className="flex flex-col gap-3">
          <SystemGridToolbar
            className="mb-0 shrink-0"
            pageSize={pageSize}
            onPageSizeChange={onPageSizeChange}
            page={page}
            totalPages={totalPages}
            total={total}
            rowCount={rows.length}
          />
          <SystemDataTable
            data={rows}
            columns={columns}
          />
        </div>
      )}

      <PaginationNumberBar className="shrink-0" page={page} totalPages={totalPages} total={total} onPageChange={setPage} />

      <ModalShell open={detail != null} ariaLabelledBy="inbox-detail-title" onClose={() => setDetail(null)}>
        {detail == null ? null : (
          <InboxDetailModal
            row={detail.row}
            onClose={() => setDetail(null)}
            onOpenLink={openLinkedPage}
            onMarkRead={async (r) => {
              if (r.readAt != null) return;

              const marked = markedReadIdsRef.current;
              const pending = pendingReadIdsRef.current;
              if (marked.has(r.id)) {
                setDetail((prev) => {
                  if (prev == null) return prev;
                  if (prev.row.id !== r.id) return prev;
                  return { ...prev, row: { ...prev.row, readAt: new Date().toISOString() } };
                });
                return;
              }
              if (pending.has(r.id)) return;

              pending.add(r.id);
              const ok = await markNotificationRead(r.id);
              pending.delete(r.id);
              if (!ok) {
                toast({ title: '확인 처리에 실패했습니다', variant: 'destructive' });
                return;
              }
              marked.add(r.id);

              setDetail((prev) => {
                if (prev == null) return prev;
                if (prev.row.id !== r.id) return prev;
                return { ...prev, row: { ...prev.row, readAt: new Date().toISOString() } };
              });
              await refetch();
              // 벨(상단 우측) 미확인 카운트도 함께 동기화
              void queryClient.invalidateQueries({ queryKey: ['notifications-unread-count'] });
            }}
          />
        )}
      </ModalShell>

      <ExportReasonDialog
        open={exportOpen != null}
        title={exportReasonDialogTitle(exportOpen)}
        thresholdHint="설정된 건수 임계값 이상이면 CSV, 미만이면 XLSX로 제공됩니다."
        onClose={() => setExportOpen(null)}
        onConfirm={async (reason) => {
          if (exportOpen == null) return;
          const mode = exportOpen === 'page' ? 'PAGE' : 'FILTERED_ALL';
          try {
            await runExportPost(
              '/api/admin/notifications/export',
              buildNotificationsExportBody(mode, reason, page, pageSize, applied),
            );
          } catch (e) {
            toast({
              title: '다운로드에 실패했습니다',
              description: e instanceof Error ? e.message : '요청 실패',
              variant: 'destructive',
            });
          }
        }}
      />
    </div>
  );
}

