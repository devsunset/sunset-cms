import Link from 'next/link';

import type { AdminUserResponse } from '@/features/system/user/types';
import { TableCellText } from '@/shared/components/TableCellText';
import { TruncateExpandCell } from '@/shared/components/TruncateExpandCell';
import { IconTrash } from '@/shared/components/UiIcons';
import { descendingListNo } from '@/shared/lib/pagination';
import {
  maskEmailForDisplay,
  maskPhoneForDisplay,
} from '@/shared/lib/pii-mask';
import {
  codeDescription,
  codeLabel,
  codeLabelIfKnown,
} from '@/shared/lib/status-labels';
import {
  type SystemCellContext,
  type SystemColumnDef,
} from '@/shared/lib/system-table';

import { Button, formatDateTimeDisplay } from '@sunset/ui';

function fmtIso(s: string | null | undefined): string {
  return formatDateTimeDisplay(s);
}

function statusClass(status: string): string {
  switch (status) {
    case 'ACTIVE':
      return 'bg-muted text-foreground ring-1 ring-emerald-600/15';
    case 'DORMANT':
      return 'bg-slate-100 text-slate-800 ring-1 ring-slate-500/15';
    case 'SUSPENDED':
      return 'bg-muted text-foreground ring-1 ring-amber-600/15';
    case 'WITHDRAWN':
      return 'bg-muted text-foreground ring-1 ring-red-600/15';
    case 'LOCKED':
      return 'bg-rose-200 text-foreground ring-1 ring-rose-700/25';
    default:
      return 'bg-slate-100 text-slate-700 ring-1 ring-slate-500/15';
  }
}

function UserCellUsername(
  ctx: Readonly<SystemCellContext<AdminUserResponse, unknown>>,
) {
  const row = ctx.row.original;
  const canOpenDetail =
    (ctx.column.columnDef.meta as { canOpenDetail?: boolean } | undefined)
      ?.canOpenDetail === true;
  if (!canOpenDetail) {
    return <TableCellText value={row.userId} emptyAlign="left" />;
  }
  return (
    <Link
      href={`/admin/system/users/${encodeURIComponent(row.userId)}`}
      className="font-medium text-blue-500 hover:text-blue-400 hover:underline hover:underline-offset-2"
    >
      {row.userId}
    </Link>
  );
}

function UserCellEmail(
  ctx: Readonly<SystemCellContext<AdminUserResponse, unknown>>,
) {
  return (
    <TruncateExpandCell text={maskEmailForDisplay(ctx.row.original.email)} />
  );
}

function UserCellAccountStatus(
  ctx: Readonly<SystemCellContext<AdminUserResponse, unknown>>,
) {
  const status = ctx.row.original.accountStatus;
  return (
    <span
      className={`inline-flex max-w-full min-w-0 items-center gap-1.5 truncate rounded-full px-2 py-0.5 text-[11px] font-medium ${statusClass(status)}`}
      title={codeDescription(status)}
    >
      <span
        className="h-1.5 w-1.5 shrink-0 rounded-full bg-current opacity-70"
        aria-hidden
      />
      {codeLabel(status)}
    </span>
  );
}

function UserCellLastLogin(
  ctx: Readonly<SystemCellContext<AdminUserResponse, unknown>>,
) {
  const t = fmtIso(ctx.row.original.lastLoginAt);
  return (
    <span
      className="block max-w-full min-w-0 truncate whitespace-nowrap text-slate-600"
      title={t === '—' ? undefined : t}
    >
      {t}
    </span>
  );
}
function UserCellValidFrom(
  ctx: Readonly<SystemCellContext<AdminUserResponse, unknown>>,
) {
  const t = fmtIso(ctx.row.original.validFrom);
  return (
    <span
      className="block max-w-full min-w-0 truncate whitespace-nowrap text-slate-600"
      title={t === '—' ? undefined : t}
    >
      {t}
    </span>
  );
}
function UserCellValidUntil(
  ctx: Readonly<SystemCellContext<AdminUserResponse, unknown>>,
) {
  const t = fmtIso(ctx.row.original.validUntil);
  return (
    <span
      className="block max-w-full min-w-0 truncate whitespace-nowrap text-slate-600"
      title={t === '—' ? undefined : t}
    >
      {t}
    </span>
  );
}
function UserCellCreatedAt(
  ctx: Readonly<SystemCellContext<AdminUserResponse, unknown>>,
) {
  const t = fmtIso(ctx.row.original.createdAt);
  return (
    <span
      className="block max-w-full min-w-0 truncate whitespace-nowrap text-slate-600"
      title={t === '—' ? undefined : t}
    >
      {t}
    </span>
  );
}
function UserCellUpdatedAt(
  ctx: Readonly<SystemCellContext<AdminUserResponse, unknown>>,
) {
  const t = fmtIso(ctx.row.original.updatedAt);
  return (
    <span
      className="block max-w-full min-w-0 truncate whitespace-nowrap text-slate-600"
      title={t === '—' ? undefined : t}
    >
      {t}
    </span>
  );
}

type UsersAdminColumnsOptions = Readonly<{
  canOpenDetail: boolean;
  /** 삭제(탈퇴 처리) 버튼. 없으면 관리 열을 표시하지 않는다. */
  onDeleteUser?: (row: AdminUserResponse) => void;
  currentUserId?: string;
  deletingUserId?: string | null;
  /** No 내림차순 계산용 (총건수·페이지). 없으면 서버 listNo 사용 */
  total?: number;
  page?: number;
  pageSize?: number;
}>;

export function buildUsersAdminColumns({
  canOpenDetail,
  onDeleteUser,
  currentUserId,
  deletingUserId,
  total,
  page,
  pageSize,
}: UsersAdminColumnsOptions): SystemColumnDef<AdminUserResponse>[] {
  const columns: SystemColumnDef<AdminUserResponse>[] = [
    {
      id: 'no',
      header: 'No',
      size: 60,
      cell: (ctx) => (
        <TableCellText
          value={
            descendingListNo(
              total ?? 0,
              page ?? 0,
              pageSize ?? 0,
              ctx.row.index,
            ) ?? ctx.row.original.listNo
          }
        />
      ),
    },
    {
      accessorKey: 'userId',
      header: '사용자ID',
      size: 140,
      meta: { align: 'left' as const, canOpenDetail },
      cell: UserCellUsername,
    },
    {
      accessorKey: 'username',
      header: '사용자명',
      size: 120,
      meta: { align: 'left' as const },
      cell: (ctx) => (
        <TableCellText value={ctx.row.original.username} emptyAlign="left" />
      ),
    },
    { accessorKey: 'email', header: '이메일', size: 200, cell: UserCellEmail },
    {
      accessorKey: 'accountStatus',
      header: '계정 상태',
      size: 120,
      meta: { align: 'center' as const },
      cell: UserCellAccountStatus,
    },
    {
      accessorKey: 'roleName',
      header: '역할명',
      size: 120,
      meta: { align: 'left' as const },
      cell: (ctx) => (
        <TableCellText
          value={codeLabelIfKnown(ctx.row.original.roleName)}
          emptyAlign="left"
        />
      ),
    },
    {
      accessorKey: 'departmentCode',
      header: '부서코드',
      size: 110,
      cell: (ctx) => <TableCellText value={ctx.row.original.departmentCode} />,
    },
    {
      accessorKey: 'departmentName',
      header: '부서명',
      size: 120,
      cell: (ctx) => <TableCellText value={ctx.row.original.departmentName} />,
    },
    {
      accessorKey: 'phone',
      header: '전화번호',
      size: 120,
      cell: (ctx) => (
        <TableCellText value={maskPhoneForDisplay(ctx.row.original.phone)} />
      ),
    },
    {
      accessorKey: 'lastLoginAt',
      header: '마지막 로그인',
      size: 160,
      meta: { align: 'center' as const },
      cell: UserCellLastLogin,
    },
    {
      accessorKey: 'validFrom',
      header: '계정 유효 시작',
      size: 160,
      meta: { align: 'center' as const },
      cell: UserCellValidFrom,
    },
    {
      accessorKey: 'validUntil',
      header: '계정 유효 종료',
      size: 160,
      meta: { align: 'center' as const },
      cell: UserCellValidUntil,
    },
    {
      accessorKey: 'createdAt',
      header: '생성 시각',
      size: 160,
      meta: { align: 'center' as const },
      cell: UserCellCreatedAt,
    },
    {
      accessorKey: 'updatedAt',
      header: '수정 시각',
      size: 160,
      meta: { align: 'center' as const },
      cell: UserCellUpdatedAt,
    },
  ];
  if (onDeleteUser) {
    columns.push({
      id: 'actions',
      header: '관리',
      size: 96,
      meta: { align: 'center' as const },
      cell: (ctx) => {
        const row = ctx.row.original;
        if (row.accountStatus === 'WITHDRAWN') {
          return <span className="text-xs text-slate-500">탈퇴됨</span>;
        }
        const isSelf = currentUserId != null && row.userId === currentUserId;
        return (
          <Button
            type="button"
            variant="destructive"
            size="sm"
            disabled={isSelf || deletingUserId === row.userId}
            title={isSelf ? '본인 계정은 삭제할 수 없습니다.' : undefined}
            onClick={() => onDeleteUser(row)}
          >
            <IconTrash />
            삭제
          </Button>
        );
      },
    });
  }
  return columns;
}
