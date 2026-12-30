'use client';

import type { NotificationInboxFilterState, NotificationInboxResponse } from '@/features/inbox/notifications/types';
import { TableCellText } from '@/shared/components/TableCellText';
import { descendingListNo } from '@/shared/lib/pagination';
import { codeLabelIfKnown } from '@/shared/lib/status-labels';
import { type SystemCellContext,type SystemColumnDef } from '@/shared/lib/system-table';

import { formatDateTimeDisplay } from '@sunset/ui';


function CreatedAtCell(ctx: Readonly<SystemCellContext<NotificationInboxResponse, unknown>>) {
  const t = formatDateTimeDisplay(ctx.row.original.createdAt);
  return (
    <span className="tabular-nums text-slate-700" title={t === '—' ? undefined : t}>
      {t}
    </span>
  );
}

function DeliveredAtCell(ctx: Readonly<SystemCellContext<NotificationInboxResponse, unknown>>) {
  const t = formatDateTimeDisplay(ctx.row.original.deliveredAt);
  return (
    <span className="tabular-nums text-slate-700" title={t === '—' ? undefined : t}>
      {t}
    </span>
  );
}

function ReadBadgeCell(ctx: Readonly<SystemCellContext<NotificationInboxResponse, unknown>>) {
  const row = ctx.row.original;
  if (row.box === 'SENT') {
    const t = codeLabelIfKnown(row.statusDisplayLabel) || '발신';
    return <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">{t}</span>;
  }
  const read = row.readAt != null;
  const label = codeLabelIfKnown(row.statusDisplayLabel) || (read ? '확인' : '미확인');
  return read ? (
    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">{label}</span>
  ) : (
    <span className="rounded-full bg-accent px-2 py-0.5 text-xs font-medium text-foreground">{label}</span>
  );
}

function BoxCell(ctx: Readonly<SystemCellContext<NotificationInboxResponse, unknown>>) {
  const row = ctx.row.original;
  const text = codeLabelIfKnown(row.boxDisplayLabel) || (row.box === 'SENT' ? '발신' : '수신');
  return <span className="text-slate-700">{text}</span>;
}

function RecipientCell(ctx: Readonly<SystemCellContext<NotificationInboxResponse, unknown>>) {
  const v = ctx.row.original.receiverSummary;
  const text = v != null && v.trim().length > 0 ? v : '—';
  return (
    <span className="block max-w-full truncate text-slate-700" title={text}>
      {text}
    </span>
  );
}

function SenderCell(ctx: Readonly<SystemCellContext<NotificationInboxResponse, unknown>>) {
  const v = ctx.row.original.senderUsername;
  const text = v != null && v.trim().length > 0 ? v : '—';
  return (
    <span className="block max-w-full truncate text-slate-700" title={text}>
      {text}
    </span>
  );
}

type NotificationsColumnsOptions = Readonly<{
  onOpen: (row: NotificationInboxResponse) => void;
  box: NotificationInboxFilterState['box'];
  /** No 내림차순 계산용 (총건수·페이지). 없으면 서버 listNo 사용 */
  total?: number;
  page?: number;
  pageSize?: number;
}>;

function TitleCell({ row, onOpen }: Readonly<{ row: NotificationInboxResponse; onOpen: (row: NotificationInboxResponse) => void }>) {
  const isUnreadReceived = row.box === 'RECEIVED' && row.readAt == null;
  return (
    <button
      type="button"
      className={
        isUnreadReceived
          ? 'max-w-full truncate text-left font-semibold text-slate-900 hover:underline'
          : 'max-w-full truncate text-left text-slate-800 hover:underline'
      }
      title={row.title}
      onClick={(e) => {
        e.stopPropagation();
        onOpen(row);
      }}
    >
      {row.title}
    </button>
  );
}

export function buildNotificationsColumns({ onOpen, box, total, page, pageSize }: NotificationsColumnsOptions): SystemColumnDef<NotificationInboxResponse>[] {
  const commonColumns: SystemColumnDef<NotificationInboxResponse>[] = [
    {
      id: 'no',
      header: 'No',
      cell: (ctx) => (
        <TableCellText
          value={descendingListNo(total ?? 0, page ?? 0, pageSize ?? 0, ctx.row.index) ?? ctx.row.original.listNo}
          mono
          className="text-slate-500 tabular-nums"
        />
      ),
      size: 48,
      minSize: 44,
      maxSize: 56,
    },
    {
      id: 'box',
      header: '구분',
      cell: BoxCell,
      size: 64,
      minSize: 56,
      maxSize: 80,
    },
    {
      accessorKey: 'readAt',
      header: '상태',
      cell: ReadBadgeCell,
      size: 82,
      minSize: 72,
      maxSize: 96,
      meta: { align: 'center' as const },
    },
    {
      id: 'title',
      header: '제목',
      cell: (ctx) => <TitleCell row={ctx.row.original} onOpen={onOpen} />,
      size: 360,
      minSize: 160,
    },
  ];

  if (box === 'SENT') {
    return [
      ...commonColumns,
      {
        id: 'receiverSummary',
        header: '수신자',
        cell: RecipientCell,
        size: 120,
        minSize: 96,
        maxSize: 200,
      },
      {
        accessorKey: 'deliveredAt',
        header: '수신시간',
        cell: DeliveredAtCell,
        size: 148,
        minSize: 132,
        maxSize: 168,
        meta: { align: 'center' as const },
      },
    ];
  }

  return [
    ...commonColumns,
    {
      accessorKey: 'senderUsername',
      header: '발신자',
      cell: SenderCell,
      size: 100,
      minSize: 88,
      maxSize: 140,
    },
    {
      accessorKey: 'createdAt',
      header: '발신시간',
      cell: CreatedAtCell,
      size: 148,
      minSize: 132,
      maxSize: 168,
      meta: { align: 'center' as const },
    },
  ];
}

