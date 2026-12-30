'use client';

import { useState } from 'react';

import {
  AUDIT_ROLE_OPTIONS,
  EXPORT_DOWNLOAD_MODE_OPTIONS,
  EXPORT_FILE_FORMAT_OPTIONS,
  EXPORT_TYPE_FILTER_OPTIONS,
} from '@/features/logs/audit/services/audit-logs';
import type { ExportDownloadLogResponse } from '@/features/logs/audit/types';
import { ModalShell } from '@/shared/components/ModalShell';
import { TableCellText } from '@/shared/components/TableCellText';
import { IconX } from '@/shared/components/UiIcons';
import { codeLabel } from '@/shared/lib/status-labels';
import { type SystemCellContext,type SystemColumnDef } from '@/shared/lib/system-table';

import { Button, formatDateTimeDisplay } from '@sunset/ui';


function fmtIso(s: string | null | undefined): string {
  return formatDateTimeDisplay(s);
}

function roleLabel(raw: string | null | undefined): string | null {
  if (raw == null) return null;
  const t = raw.trim();
  if (t.length === 0) return null;
  const found = AUDIT_ROLE_OPTIONS.find((o) => o.value === t);
  return found?.label ?? codeLabel(t);
}

function optionLabel(
  options: readonly { value: string; label: string }[],
  raw: string | null | undefined,
): string | null {
  if (raw == null) return null;
  const t = raw.trim();
  if (t.length === 0) return null;
  const found = options.find((o) => o.value === t);
  return found?.label ?? codeLabel(t);
}

function ExportCellCreatedAt(ctx: Readonly<SystemCellContext<ExportDownloadLogResponse, unknown>>) {
  const t = fmtIso(ctx.row.original.createdAt);
  return (
    <span className="block min-w-0 max-w-full truncate whitespace-nowrap text-slate-600" title={t === '—' ? undefined : t}>
      {t}
    </span>
  );
}

function ExportReasonViewCell({ reason }: Readonly<{ reason: string }>) {
  const [open, setOpen] = useState(false);
  const trimmed = reason.trim();
  if (trimmed.length === 0) {
    return <span className="text-slate-400">—</span>;
  }
  return (
    <>
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="h-6 rounded-md px-2 text-[11px] leading-none"
        onClick={() => setOpen(true)}
      >
        보기
      </Button>
      <ModalShell
        open={open}
        ariaLabelledBy="export-download-reason-dialog-title"
        onClose={() => setOpen(false)}
        innerClassName="w-[min(100vw-2rem,36rem)] max-w-[calc(100vw-2rem)]"
      >
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xl">
          <div className="flex items-center justify-between gap-3 border-b border-slate-200 pb-3">
            <h2 id="export-download-reason-dialog-title" className="text-base font-semibold text-slate-900">
              다운로드 사유
            </h2>
            <Button type="button" variant="outline" size="sm" className="shrink-0 rounded-lg" onClick={() => setOpen(false)}>
              <IconX />
              닫기
            </Button>
          </div>
          <pre className="mt-4 max-h-[min(70vh,28rem)] overflow-auto whitespace-pre-wrap break-words font-sans text-sm leading-relaxed text-slate-800">
            {trimmed}
          </pre>
        </div>
      </ModalShell>
    </>
  );
}

function formatFilterSnapshotForDisplay(raw: string | null | undefined): string {
  if (raw == null) {
    return '';
  }
  const t = raw.trim();
  if (t.length === 0) {
    return '';
  }
  try {
    const parsed: unknown = JSON.parse(t);
    return JSON.stringify(parsed, null, 2);
  } catch {
    return t;
  }
}

function ExportFilterSnapshotViewCell({ snapshotJson }: Readonly<{ snapshotJson: string | null }>) {
  const [open, setOpen] = useState(false);
  const display = formatFilterSnapshotForDisplay(snapshotJson);
  if (display.length === 0) {
    return <span className="text-slate-400">—</span>;
  }
  return (
    <>
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="h-6 rounded-md px-2 text-[11px] leading-none"
        onClick={() => setOpen(true)}
      >
        보기
      </Button>
      <ModalShell
        open={open}
        ariaLabelledBy="export-download-filter-snapshot-dialog-title"
        onClose={() => setOpen(false)}
        innerClassName="w-[min(100vw-2rem,48rem)] max-w-[calc(100vw-2rem)]"
      >
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xl">
          <div className="flex items-center justify-between gap-3 border-b border-slate-200 pb-3">
            <h2 id="export-download-filter-snapshot-dialog-title" className="text-base font-semibold text-slate-900">
              필터 스냅샷
            </h2>
            <Button type="button" variant="outline" size="sm" className="shrink-0 rounded-lg" onClick={() => setOpen(false)}>
              <IconX />
              닫기
            </Button>
          </div>
          <pre className="mt-4 max-h-[min(70vh,32rem)] overflow-auto whitespace-pre-wrap break-words font-mono text-xs leading-relaxed text-slate-800">
            {display}
          </pre>
        </div>
      </ModalShell>
    </>
  );
}

export function buildExportDownloadLogColumns(): SystemColumnDef<ExportDownloadLogResponse>[] {
  return [
    { accessorKey: 'id', header: 'ID', size: 88, sortFn: 'basic', meta: { align: 'right' as const }, cell: (ctx) => <TableCellText value={ctx.row.original.id} mono /> },
    { accessorKey: 'exportType', header: '유형', size: 120, meta: { align: 'center' as const }, cell: (ctx) => <TableCellText value={optionLabel(EXPORT_TYPE_FILTER_OPTIONS, ctx.row.original.exportType)} /> },
    { accessorKey: 'downloadMode', header: '모드', size: 120, meta: { align: 'center' as const }, cell: (ctx) => <TableCellText value={optionLabel(EXPORT_DOWNLOAD_MODE_OPTIONS, ctx.row.original.downloadMode)} /> },
    { accessorKey: 'fileFormat', header: '포맷', size: 88, meta: { align: 'center' as const }, cell: (ctx) => <TableCellText value={optionLabel(EXPORT_FILE_FORMAT_OPTIONS, ctx.row.original.fileFormat)} /> },
    { accessorKey: 'rowCount', header: '건수', size: 88, sortFn: 'basic', meta: { align: 'right' as const }, cell: (ctx) => <TableCellText value={ctx.row.original.rowCount} /> },
    { accessorKey: 'thresholdUsed', header: '임계값', size: 96, sortFn: 'basic', meta: { align: 'right' as const }, cell: (ctx) => <TableCellText value={ctx.row.original.thresholdUsed} /> },
    {
      accessorKey: 'username',
      header: '사용자ID',
      size: 120,
      meta: { align: 'left' as const },
      cell: (ctx) => <TableCellText value={ctx.row.original.username} emptyAlign="left" />,
    },
    {
      accessorKey: 'roleName',
      header: '역할',
      size: 120,
      meta: { align: 'left' as const },
      cell: (ctx) => <TableCellText value={roleLabel(ctx.row.original.roleName)} emptyAlign="left" />,
    },
    { accessorKey: 'success', header: '성공', size: 80, meta: { align: 'center' as const }, cell: (ctx) => <TableCellText value={ctx.row.original.success ? '성공' : '실패'} /> },
    { accessorKey: 'durationMs', header: '소요(ms)', size: 96, sortFn: 'basic', meta: { align: 'right' as const }, cell: (ctx) => <TableCellText value={ctx.row.original.durationMs} /> },
    { accessorKey: 'createdAt', header: '실행 시각', size: 168, meta: { align: 'center' as const }, cell: ExportCellCreatedAt },
    { accessorKey: 'reason', header: '사유', size: 96, meta: { align: 'center' as const }, cell: (ctx) => <ExportReasonViewCell reason={ctx.row.original.reason} /> },
    { accessorKey: 'filterSnapshotJson', header: '필터 스냅샷', size: 112, meta: { align: 'center' as const }, cell: (ctx) => <ExportFilterSnapshotViewCell snapshotJson={ctx.row.original.filterSnapshotJson} /> },
  ];
}
