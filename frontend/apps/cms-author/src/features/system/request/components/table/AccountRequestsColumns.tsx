'use client';

import Link from 'next/link';

import { TableCellText } from '@/shared/components/TableCellText';
import { maskEmailForDisplay } from '@/shared/lib/pii-mask';
import {
  codeDescription,
  codeLabel,
  codeLabelIfKnown,
} from '@/shared/lib/status-labels';
import { type SystemColumnDef } from '@/shared/lib/system-table';

import type { AccountRequestResponse } from '../../types';

import { formatDateTimeDisplay } from '@sunset/ui';


function statusLabel(status: string): string {
  switch (status) {
    case 'PENDING':
      return '대기';
    case 'APPROVED':
      return '승인';
    case 'REJECTED':
      return '거절';
    default:
      return codeLabel(status);
  }
}

const detailLinkClass =
  'font-medium text-foreground underline decoration-foreground/40 underline-offset-2 hover:text-foreground';

type AccountRequestColumnsOptions = Readonly<{
  canOpenDetail: boolean;
}>;

export function buildAccountRequestColumns({
  canOpenDetail,
}: AccountRequestColumnsOptions): SystemColumnDef<AccountRequestResponse>[] {
  return [
    {
      accessorKey: 'id',
      header: 'ID',
      cell: ({ row }) =>
        canOpenDetail ? (
          <Link
            className={detailLinkClass}
            href={`/admin/system/requests/${row.original.id}`}
          >
            {row.original.id}
          </Link>
        ) : (
          <TableCellText value={row.original.id} />
        ),
    },
    {
      accessorKey: 'status',
      header: '상태',
      cell: ({ row }) => (
        <TableCellText
          value={
            codeLabelIfKnown(row.original.statusDisplayLabel) ||
            statusLabel(row.original.status)
          }
          title={codeDescription(row.original.status)}
        />
      ),
    },
    {
      accessorKey: 'requestedUserid',
      header: '사용자 ID',
      cell: ({ row }) =>
        canOpenDetail ? (
          <Link
            className={detailLinkClass}
            href={`/admin/system/requests/${row.original.id}`}
          >
            {row.original.requestedUserid}
          </Link>
        ) : (
          <TableCellText
            value={row.original.requestedUserid}
            emptyAlign="left"
          />
        ),
    },
    {
      accessorKey: 'username',
      header: '사용자명',
      cell: ({ row }) => (
        <TableCellText value={row.original.username} emptyAlign="left" />
      ),
    },
    {
      accessorKey: 'email',
      header: '이메일',
      cell: ({ row }) => (
        <TableCellText
          value={maskEmailForDisplay(row.original.email)}
          emptyAlign="left"
        />
      ),
    },
    {
      accessorKey: 'createdAt',
      header: '신청일시',
      cell: ({ row }) => (
        <TableCellText value={formatDateTimeDisplay(row.original.createdAt)} />
      ),
    },
    {
      accessorKey: 'processedAt',
      header: '처리일시',
      cell: ({ row }) => (
        <TableCellText
          value={formatDateTimeDisplay(row.original.processedAt)}
        />
      ),
    },
    {
      accessorKey: 'processedByUserid',
      header: '처리자',
      cell: ({ row }) => (
        <TableCellText value={row.original.processedByUserid} />
      ),
    },
  ];
}
