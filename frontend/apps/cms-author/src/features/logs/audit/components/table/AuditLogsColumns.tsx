import { AUDIT_ROLE_OPTIONS } from '@/features/logs/audit/services/audit-logs';
import type { AuditLogResponse } from '@/features/logs/audit/types';
import { TableCellText } from '@/shared/components/TableCellText';
import { TruncateExpandCell } from '@/shared/components/TruncateExpandCell';
import { IconEye } from '@/shared/components/UiIcons';
import { descendingListNo } from '@/shared/lib/pagination';
import { maskIpForDisplay, maskUserAgentForDisplay } from '@/shared/lib/pii-mask';
import { actionTypeLabel, codeLabel } from '@/shared/lib/status-labels';
import { type SystemCellContext,type SystemColumnDef } from '@/shared/lib/system-table';

import { Button, formatDateTimeDisplay } from '@sunset/ui';


type AuditColumnsOptions = Readonly<{
  maskClientIp?: boolean;
  maskUserAgent?: boolean;
  /** No 내림차순 계산용 (총건수·페이지). 없으면 서버 listNo 사용 */
  total?: number;
  page?: number;
  pageSize?: number;
}>;

function accessTypeLabel(row: AuditLogResponse): string {
  // 백엔드 파생값 우선
  const t = row.accessEventType;
  if (t === 'LOGOUT') return '로그아웃';
  if (t === 'LOGIN') {
    return row.loginForced ? '강제로그인' : '로그인';
  }
  // accessEventType이 없을 때 actionType으로 표시
  if (row.actionType === 'AuthController#logout') return '로그아웃';
  if (row.actionType === 'AuthController#login') return '로그인';
  return '-';
}

function AccessCellType(ctx: Readonly<SystemCellContext<AuditLogResponse, unknown>>) {
  return <TableCellText value={accessTypeLabel(ctx.row.original)} />;
}

function fmtIso(s: string | null | undefined): string {
  return formatDateTimeDisplay(s);
}

function roleLabel(raw: string | null | undefined): string | null {
  if (raw == null) return null;
  const t = raw.trim();
  if (t.length === 0) return null;
  const found = AUDIT_ROLE_OPTIONS.find((o) => o.value === t);
  // ROLE_ADMIN처럼 옵션에 없는 역할 코드도 영문 원문 대신 한국어 라벨로 표시한다.
  return found?.label ?? codeLabel(t);
}

function AuditCellActionType(ctx: Readonly<SystemCellContext<AuditLogResponse, unknown>>) {
  const raw = ctx.row.original.actionType;
  return (
    <span className="block min-w-0 max-w-full truncate" title={raw ?? undefined}>
      {actionTypeLabel(raw)}
    </span>
  );
}

function AuditCellRequestUri(ctx: Readonly<SystemCellContext<AuditLogResponse, unknown>>) {
  return <TruncateExpandCell text={ctx.row.original.requestUri} mono />;
}

function AuditCellUserAgent(ctx: Readonly<SystemCellContext<AuditLogResponse, unknown>>) {
  return <TruncateExpandCell text={ctx.row.original.userAgent} mono />;
}

function AuditCellUserAgentMasked(ctx: Readonly<SystemCellContext<AuditLogResponse, unknown>>) {
  return <TruncateExpandCell text={maskUserAgentForDisplay(ctx.row.original.userAgent)} mono />;
}

function AuditCellErrorMessage(ctx: Readonly<SystemCellContext<AuditLogResponse, unknown>>) {
  return <TruncateExpandCell text={ctx.row.original.errorMessage} mono />;
}

type AuditLogStackTraceCellProps = Readonly<{ row: AuditLogResponse; onOpen: (logId: number, body: string) => void }>;
type AuditLogSnapshotCellProps = Readonly<{ row: AuditLogResponse; onOpen: (logId: number) => void }>;

function AuditLogStackTraceCell({ row, onOpen }: AuditLogStackTraceCellProps) {
  const st = row.stackTrace;
  if (st != null && st.trim().length > 0) {
    return (
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="h-6 max-w-full truncate px-2 text-[11px] leading-none"
        onClick={() => onOpen(row.id, st)}
      >
        <IconEye />
        상세 보기
      </Button>
    );
  }
  return <TableCellText value={null} />;
}

function AuditCellCreatedAt(ctx: Readonly<SystemCellContext<AuditLogResponse, unknown>>) {
  return (
    <span className="block min-w-0 max-w-full truncate whitespace-nowrap text-slate-600" title={fmtIso(ctx.row.original.createdAt)}>
      {fmtIso(ctx.row.original.createdAt)}
    </span>
  );
}

function AuditCellUpdatedAt(ctx: Readonly<SystemCellContext<AuditLogResponse, unknown>>) {
  return (
    <span className="block min-w-0 max-w-full truncate whitespace-nowrap text-slate-600" title={fmtIso(ctx.row.original.updatedAt)}>
      {fmtIso(ctx.row.original.updatedAt)}
    </span>
  );
}

function createAuditCellStackTrace(onOpen: (logId: number, body: string) => void) {
  function AuditCellStackTrace(ctx: Readonly<SystemCellContext<AuditLogResponse, unknown>>) {
    return <AuditLogStackTraceCell row={ctx.row.original} onOpen={onOpen} />;
  }
  return AuditCellStackTrace;
}

function AuditLogSnapshotCell({ row, onOpen }: AuditLogSnapshotCellProps) {
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      className="h-6 max-w-full truncate px-2 text-[11px] leading-none"
      onClick={() => onOpen(row.id)}
    >
      <IconEye />
      보기
    </Button>
  );
}

function createAuditCellSnapshot(onOpen: (logId: number) => void) {
  function AuditCellSnapshot(ctx: Readonly<SystemCellContext<AuditLogResponse, unknown>>) {
    return <AuditLogSnapshotCell row={ctx.row.original} onOpen={onOpen} />;
  }
  return AuditCellSnapshot;
}

export function buildAuditLogColumns(
  onOpenStackTrace: (logId: number, body: string) => void,
  onOpenSnapshot: (logId: number) => void,
  options?: AuditColumnsOptions,
): SystemColumnDef<AuditLogResponse>[] {
  const auditCellStackTrace = createAuditCellStackTrace(onOpenStackTrace);
  const auditCellSnapshot = createAuditCellSnapshot(onOpenSnapshot);
  const maskIp = options?.maskClientIp === true;
  const maskUa = options?.maskUserAgent === true;
  const isAccess = maskIp || maskUa;
  const columns: SystemColumnDef<AuditLogResponse>[] = [
    {
      id: 'no',
      header: 'No',
      size: 88,
      enableSorting: false,
      cell: (ctx) => (
        <TableCellText
          value={descendingListNo(options?.total ?? 0, options?.page ?? 0, options?.pageSize ?? 0, ctx.row.index) ?? ctx.row.original.listNo}
          mono
        />
      ),
    },
    ...(isAccess
      ? ([
          {
            id: 'accessType',
            header: '접근 유형',
            enableSorting: false,
            size: 120,
            meta: { align: 'center' as const },
            cell: AccessCellType,
          },
        ] satisfies SystemColumnDef<AuditLogResponse>[])
      : []),
    {
      accessorKey: 'username',
      header: '사용자ID',
      size: 120,
      meta: { align: 'left' as const },
      cell: (ctx) => <TableCellText value={ctx.row.original.username} emptyAlign="left" />,
    },
    {
      accessorKey: 'cmsUsername',
      header: '사용자명',
      size: 120,
      meta: { align: 'left' as const },
      cell: (ctx) => (
        <TableCellText
          value={ctx.row.original.cmsUsername ?? ctx.row.original.username}
          emptyAlign="left"
        />
      ),
    },
    {
      accessorKey: 'role',
      header: '역할',
      size: 120,
      meta: { align: 'left' as const },
      cell: (ctx) => <TableCellText value={roleLabel(ctx.row.original.role)} emptyAlign="left" />,
    },
    { accessorKey: 'actionType', header: '작업 유형', size: 200, cell: AuditCellActionType },
    { accessorKey: 'resourceType', header: '리소스 유형', size: 120, cell: (ctx) => (
        <span className="block min-w-0 max-w-full truncate" title={ctx.row.original.resourceType ?? undefined}>
          {codeLabel(ctx.row.original.resourceType)}
        </span>
      ) },
    { accessorKey: 'resourceId', header: '리소스 ID', size: 100, sortFn: 'basic', meta: { align: 'right' as const }, cell: (ctx) => <TableCellText value={ctx.row.original.resourceId} mono /> },
    { accessorKey: 'resourceSlug', header: '리소스 슬러그', size: 140, cell: (ctx) => <TableCellText value={ctx.row.original.resourceSlug} /> },
    { accessorKey: 'requestUri', header: '요청 URI', size: 260, cell: AuditCellRequestUri },
    { accessorKey: 'httpMethod', header: 'HTTP 메서드', size: 110, meta: { align: 'center' as const }, cell: (ctx) => <TableCellText value={ctx.row.original.httpMethod} mono /> },
    {
      accessorKey: 'clientIp',
      header: '클라이언트 IP',
      size: 130,
      cell: (ctx) => <TableCellText value={maskIp ? maskIpForDisplay(ctx.row.original.clientIp) : ctx.row.original.clientIp} mono />,
    },
    { accessorKey: 'userAgent', header: 'User-Agent', size: 260, cell: maskUa ? AuditCellUserAgentMasked : AuditCellUserAgent },
    { accessorKey: 'success', header: '성공 여부', size: 100, meta: { align: 'center' as const }, cell: (ctx) => <TableCellText value={ctx.row.original.success ? '성공' : '실패'} /> },
    { accessorKey: 'responseStatus', header: '응답 코드', size: 100, sortFn: 'basic', meta: { align: 'center' as const }, cell: (ctx) => <TableCellText value={ctx.row.original.responseStatus} /> },
    { accessorKey: 'errorCode', header: '에러 코드', size: 120, cell: (ctx) => <TableCellText value={ctx.row.original.errorCode} mono /> },
    { accessorKey: 'errorMessage', header: '에러 메시지', size: 220, cell: AuditCellErrorMessage },
    { id: 'requestResponse', header: '요청/응답', enableSorting: false, size: 120, meta: { align: 'center' as const }, cell: auditCellSnapshot },
    { id: 'stackTrace', header: '스택 추적', enableSorting: false, size: 120, meta: { align: 'center' as const }, cell: auditCellStackTrace },
    { accessorKey: 'traceId', header: '추적 ID', size: 160, cell: (ctx) => <TruncateExpandCell text={ctx.row.original.traceId} mono /> },
    { accessorKey: 'elapsedMs', header: '소요(ms)', size: 96, sortFn: 'basic', meta: { align: 'right' as const }, cell: (ctx) => <TableCellText value={ctx.row.original.elapsedMs} /> },
    { accessorKey: 'createdAt', header: '기록 시각', size: 168, meta: { align: 'center' as const }, cell: AuditCellCreatedAt },
    { accessorKey: 'updatedAt', header: '수정 시각', size: 168, meta: { align: 'center' as const }, cell: AuditCellUpdatedAt },
  ];
  return columns;
}
