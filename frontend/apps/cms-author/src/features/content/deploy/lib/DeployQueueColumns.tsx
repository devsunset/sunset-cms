'use client';

import React from 'react';

import {
  deployRequestTypeLabel,
  deployRequestTypePillClassName,
  deployStatusLabel,
  deployStatusPillClassName,
} from '@/features/content/deploy/lib/deploy-status-display';
import type { DeployQueueResponse } from '@/features/content/deploy/types';
import { TableCellText } from '@/shared/components/TableCellText';
import { codeLabel } from '@/shared/lib/status-labels';
import { type SystemColumnDef } from '@/shared/lib/system-table';

import { cn, formatDateTimeDisplay } from '@sunset/ui';


function priorityLabel(p: string): string {
  switch (p) {
    case 'NORMAL':
      return '일반';
    case 'URGENT':
      return '긴급';
    default:
      return codeLabel(p);
  }
}

function Pill({
  label,
  className,
  title,
}: Readonly<{
  label: string;
  className: string;
  title?: string;
}>) {
  return (
    <span
      className={cn(
        'inline-flex items-center justify-center whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset',
        className,
      )}
      title={title ?? label}
    >
      {label}
    </span>
  );
}

function requestTypePill(code: string) {
  const label = deployRequestTypeLabel(code);
  const klass = deployRequestTypePillClassName(code);
  return <Pill label={label} className={klass} title={code} />;
}

function priorityPill(code: string) {
  const label = priorityLabel(code);
  const klassByPriority: Record<string, string> = {
    // status(SUBMITTED=amber)와 겹치지 않게 teal 계열 사용
    URGENT: 'bg-teal-50 text-teal-800 ring-teal-200',
    NORMAL: 'bg-lime-50 text-lime-800 ring-lime-200',
  };
  // eslint-disable-next-line security/detect-object-injection -- key is server enum code
  const klass = klassByPriority[code] ?? 'bg-slate-50 text-slate-700 ring-slate-200';
  return <Pill label={label} className={klass} title={code} />;
}

function slaPill(row: DeployQueueResponse) {
  if (row.slaStatus === 'OVERDUE') {
    return (
      <Pill
        label="기한 초과"
        className="bg-rose-50 text-rose-800 ring-rose-200"
        title={`결재 기한 ${formatDateTimeDisplay(row.approvalDueAt)} 초과`}
      />
    );
  }
  if (row.slaStatus === 'DUE_SOON') {
    return (
      <Pill
        label="기한 임박"
        className="bg-amber-50 text-amber-800 ring-amber-200"
        title={`결재 기한 ${formatDateTimeDisplay(row.approvalDueAt)} 임박`}
      />
    );
  }
  return null;
}

function statusPill(code: string) {
  const label = deployStatusLabel(code);
  const klass = deployStatusPillClassName(code);
  return <Pill label={label} className={klass} title={code} />;
}

/** 현재 결재 단계 승인자: 첫 이름 + 다인 시 `외 N명`. */
function formatCurrentStageApprovers(row: DeployQueueResponse): string {
  const n = row.currentStageApproverCount ?? 0;
  const first = row.firstApproverUsername?.trim() ?? '';
  if (n <= 0) {
    return '';
  }
  if (n === 1) {
    return first || '—';
  }
  if (!first) {
    return `외 ${n}명`;
  }
  return `${first} 외 ${n - 1}명`;
}

/** 첫 항목 제목 + 다건 시 `외 N건` (N = 나머지 건수). */
function formatDeployQueueContentTitle(row: DeployQueueResponse): string {
  const first = row.firstContentTitle?.trim() ?? '';
  const n = row.itemCount;
  if (n <= 1) {
    return first;
  }
  const rest = n - 1;
  if (!first) {
    return `외 ${rest}건`;
  }
  return `${first} 외 ${rest}건`;
}

export function buildDeployQueueColumns(
  options?: Readonly<{ onContentTitleClick?: (row: DeployQueueResponse) => void }>,
): SystemColumnDef<DeployQueueResponse>[] {
  const onTitle = options?.onContentTitleClick;
  return [
    {
      accessorKey: 'id',
      header: '요청 ID',
      size: 92,
      minSize: 80,
      maxSize: 140,
      cell: ({ row }) => <TableCellText value={String(row.original.id)} mono emptyAlign="left" />,
    },
    {
      accessorKey: 'requestType',
      header: '요청 유형',
      size: 104,
      minSize: 88,
      maxSize: 200,
      cell: ({ row }) =>
        row.original.requestType ? (
          requestTypePill(row.original.requestType)
        ) : (
          <TableCellText value="" />
        ),
    },
    {
      accessorKey: 'priority',
      header: '우선순위',
      size: 96,
      minSize: 72,
      maxSize: 120,
      cell: ({ row }) =>
        row.original.priority ? priorityPill(row.original.priority) : <TableCellText value="" />,
    },
    {
      accessorKey: 'status',
      header: '상태',
      size: 92,
      minSize: 80,
      maxSize: 140,
      cell: ({ row }) => (row.original.status ? statusPill(row.original.status) : <TableCellText value="" />),
    },
    {
      id: 'contentTitle',
      accessorFn: (r) => formatDeployQueueContentTitle(r),
      header: '콘텐츠 제목',
      size: 400,
      minSize: 220,
      maxSize: 1200,
      cell: ({ row }) => {
        const label = formatDeployQueueContentTitle(row.original);
        if (onTitle) {
          return (
            <button
              type="button"
              className={cn(
                'max-w-full truncate text-left text-sm font-medium text-foreground underline-offset-2',
                'hover:text-foreground hover:underline',
              )}
              onClick={() => onTitle(row.original)}
              title={label || undefined}
            >
              {label || '—'}
            </button>
          );
        }
        return <TableCellText value={label} emptyAlign="left" />;
      },
    },
    {
      accessorKey: 'requestedByUsername',
      header: '요청자명',
      size: 108,
      minSize: 88,
      maxSize: 200,
      cell: ({ row }) => <TableCellText value={row.original.requestedByUsername} emptyAlign="left" />,
    },
    {
      id: 'approverNames',
      accessorFn: (r) => formatCurrentStageApprovers(r),
      header: '승인자명',
      size: 140,
      minSize: 100,
      maxSize: 280,
      cell: ({ row }) => (
        <TableCellText
          value={formatCurrentStageApprovers(row.original)}
          emptyAlign="left"
          className="max-w-[min(20rem,45vw)]"
        />
      ),
    },
    {
      accessorKey: 'currentStageNo',
      header: '결재 단계',
      size: 96,
      minSize: 72,
      maxSize: 100,
      cell: ({ row }) => (
        <TableCellText
          value={row.original.currentStageNo == null ? '' : String(row.original.currentStageNo)}
          emptyAlign="left"
        />
      ),
    },
    {
      accessorKey: 'itemCount',
      header: '대상 건수',
      size: 96,
      minSize: 72,
      maxSize: 120,
      cell: ({ row }) => <TableCellText value={String(row.original.itemCount)} />,
    },
    {
      id: 'approvalDueAt',
      accessorFn: (r) => r.approvalDueAt ?? '',
      header: '결재 기한',
      size: 196,
      minSize: 168,
      maxSize: 260,
      cell: ({ row }) => {
        if (!row.original.approvalDueAt) {
          return <TableCellText value="" />;
        }
        const pill = slaPill(row.original);
        return (
          <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
            <span className="tabular-nums text-sm text-foreground">
              {formatDateTimeDisplay(row.original.approvalDueAt)}
            </span>
            {pill}
          </span>
        );
      },
    },
    {
      accessorKey: 'requestedAt',
      header: '요청 시각',
      size: 158,
      minSize: 148,
      maxSize: 220,
      cell: ({ row }) => <TableCellText value={formatDateTimeDisplay(row.original.requestedAt)} />,
    },
    {
      accessorKey: 'scheduleAt',
      header: '예약 시각',
      size: 158,
      minSize: 148,
      maxSize: 220,
      cell: ({ row }) => <TableCellText value={formatDateTimeDisplay(row.original.scheduleAt)} />,
    },
  ];
}
