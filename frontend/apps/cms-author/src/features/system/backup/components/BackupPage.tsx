'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import {
  type BackupPlan,
  type BackupRestoreMode,
  formatBytes,
  planRows,
  RESTORE_MODE_OPTIONS,
  validateBackupFile,
} from '@/features/system/backup/lib/backup-format';
import {
  PermissionDenied,
  PermissionSessionLoading,
} from '@/features/system/rbac/components/PermissionGate';
import { canPermission, useRbacSession } from '@/features/system/rbac/hooks/useRbacSession';
import { IconCheck, IconDownload, IconEye, IconRotateCcw } from '@/shared/components/UiIcons';
import { confirmAction } from '@/shared/lib/confirm-action';

import { Button, EmptyState, ErrorState, formatDateTimeDisplay, LoadingState } from '@sunset/ui';

type ApiResponse<T> = Readonly<{
  success: boolean;
  message?: string;
  data: T | null;
}>;

type BackupSummary = Readonly<{
  contentCount: number;
  trashedContentCount: number;
  assetCount: number;
  lastExportAt: string | null;
  lastRestoreAt: string | null;
}>;

type BackupIssue = Readonly<{
  type: string;
  id: number | null;
  title: string | null;
  reason: string;
}>;

type BackupPreview = Readonly<{
  fileName: string;
  exportedAt: string | null;
  exportedBy: string | null;
  formatVersion: number;
  checksumValid: boolean;
  contentCount: number;
  revisionCount: number;
  assetCount: number;
  valid: boolean;
  plan: BackupPlan;
  conflicts: readonly BackupIssue[];
  warnings: readonly string[];
  errors: readonly string[];
}>;

type BackupRestoreResult = Readonly<{
  fileName: string;
  applied: BackupPlan;
  conflicts: readonly BackupIssue[];
  warnings: readonly string[];
}>;

type BackupHistoryRow = Readonly<{
  id: number;
  action: string;
  fileName: string | null;
  contentCount: number;
  assetCount: number;
  success: boolean;
  message: string | null;
  actorUsername: string | null;
  actorUserId: string | null;
  createdAt: string;
}>;

const HISTORY_LIMIT = 20;

async function fetchJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, { cache: 'no-store', ...init });
  const body = (await res.json().catch(() => null)) as ApiResponse<T> | null;
  if (!res.ok || body == null || !body.success || body.data == null) {
    throw new Error(body?.message ?? `요청에 실패했습니다. (${res.status})`);
  }
  return body.data;
}

export function BackupPage() {
  const { session, loading: sessionLoading } = useRbacSession();
  const canRead = canPermission(session, 'SYSTEM_BACKUP', 'READ');
  const canExport = canPermission(session, 'SYSTEM_BACKUP', 'CREATE');
  const canRestore = canPermission(session, 'SYSTEM_BACKUP', 'UPDATE');

  const [summary, setSummary] = useState<BackupSummary | null>(null);
  const [summaryError, setSummaryError] = useState<string | null>(null);
  const [history, setHistory] = useState<readonly BackupHistoryRow[]>([]);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [historyError, setHistoryError] = useState<string | null>(null);

  const [includeAssets, setIncludeAssets] = useState(true);
  const [includeTrashed, setIncludeTrashed] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportMessage, setExportMessage] = useState<string | null>(null);
  const [exportIsError, setExportIsError] = useState(false);

  const [file, setFile] = useState<File | null>(null);
  const [mode, setMode] = useState<BackupRestoreMode>('OVERWRITE');
  const [preview, setPreview] = useState<BackupPreview | null>(null);
  const [previewFor, setPreviewFor] = useState<string | null>(null);
  const [restoreResult, setRestoreResult] = useState<BackupRestoreResult | null>(null);
  const [restoreBusy, setRestoreBusy] = useState<'preview' | 'restore' | null>(null);
  const [restoreMessage, setRestoreMessage] = useState<string | null>(null);
  const [restoreIsError, setRestoreIsError] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const loadSummary = useCallback(async () => {
    try {
      setSummary(await fetchJson<BackupSummary>('/api/admin/system/backup/summary'));
      setSummaryError(null);
    } catch (e) {
      setSummaryError(e instanceof Error ? e.message : '백업 요약을 불러오지 못했습니다.');
    }
  }, []);

  const loadHistory = useCallback(async () => {
    setHistoryLoading(true);
    try {
      setHistory(
        await fetchJson<BackupHistoryRow[]>(
          `/api/admin/system/backup/history?limit=${HISTORY_LIMIT}`,
        ),
      );
      setHistoryError(null);
    } catch (e) {
      setHistoryError(e instanceof Error ? e.message : '실행 이력을 불러오지 못했습니다.');
    } finally {
      setHistoryLoading(false);
    }
  }, []);

  useEffect(() => {
    if (sessionLoading || !canRead) return;
    void loadSummary();
    void loadHistory();
  }, [canRead, loadHistory, loadSummary, sessionLoading]);

  if (sessionLoading) {
    return <PermissionSessionLoading />;
  }
  if (!canRead) {
    return (
      <PermissionDenied
        resource="SYSTEM_BACKUP"
        message="백업·복원 화면을 보려면 SYSTEM_BACKUP 조회 권한이 필요합니다. 권한 부여 메뉴에서 위임받을 수 있습니다."
      />
    );
  }

  const runExport = async () => {
    setExporting(true);
    setExportMessage(null);
    try {
      const res = await fetch('/api/admin/system/backup/export', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          includeAssets,
          includeTrashedContents: includeTrashed,
        }),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as ApiResponse<unknown> | null;
        throw new Error(body?.message ?? `백업 내보내기에 실패했습니다. (${res.status})`);
      }
      const blob = await res.blob();
      const disposition = res.headers.get('content-disposition') ?? '';
      const matched = /filename="?([^";]+)"?/.exec(disposition);
      const fileName = matched?.[1] ?? 'sunset-cms-backup.json.gz';
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = fileName;
      anchor.click();
      URL.revokeObjectURL(url);
      setExportIsError(false);
      setExportMessage(`백업 파일을 내려받았습니다: ${fileName} (${formatBytes(blob.size)})`);
      await Promise.all([loadSummary(), loadHistory()]);
    } catch (e) {
      setExportIsError(true);
      setExportMessage(
        e instanceof Error ? e.message : '백업 내보내기에 실패했습니다. 다시 시도해 주세요.',
      );
    } finally {
      setExporting(false);
    }
  };

  const previewKey = file == null ? null : `${file.name}:${file.size}:${file.lastModified}:${mode}`;
  const previewCurrent = preview != null && previewFor === previewKey;

  const onSelectFile = (selected: File | null) => {
    setPreview(null);
    setPreviewFor(null);
    setRestoreResult(null);
    if (selected == null) {
      setFile(null);
      return;
    }
    const problem = validateBackupFile(selected);
    if (problem != null) {
      setFile(null);
      setRestoreIsError(true);
      setRestoreMessage(problem);
      if (fileInputRef.current != null) fileInputRef.current.value = '';
      return;
    }
    setFile(selected);
    setRestoreMessage(null);
  };

  const runPreview = async () => {
    if (file == null) return;
    setRestoreBusy('preview');
    setRestoreMessage(null);
    setRestoreResult(null);
    try {
      const form = new FormData();
      form.append('file', file);
      form.append('mode', mode);
      const result = await fetchJson<BackupPreview>('/api/admin/system/backup/preview', {
        method: 'POST',
        body: form,
      });
      setPreview(result);
      setPreviewFor(previewKey);
      if (!result.valid) {
        setRestoreIsError(true);
        setRestoreMessage('파일 검증에 실패했습니다. 아래 오류를 확인하세요.');
      }
    } catch (e) {
      setPreview(null);
      setPreviewFor(null);
      setRestoreIsError(true);
      setRestoreMessage(
        e instanceof Error ? e.message : '미리보기에 실패했습니다. 파일 형식을 확인하세요.',
      );
    } finally {
      setRestoreBusy(null);
    }
  };

  const runRestore = async () => {
    if (file == null || !previewCurrent || preview == null || !preview.valid) return;
    const ok = await confirmAction(
      `백업 파일(${file.name})로 복원하시겠습니까?\n` +
        `콘텐츠 생성 ${preview.plan.contentCreate}건·갱신 ${preview.plan.contentUpdate}건, ` +
        `자산 생성 ${preview.plan.assetCreate}건·갱신 ${preview.plan.assetUpdate}건이 적용됩니다.\n` +
        '충돌 항목은 건너뛰고, 실패하면 전체가 되돌려집니다.',
    );
    if (!ok) return;
    setRestoreBusy('restore');
    setRestoreMessage(null);
    try {
      const form = new FormData();
      form.append('file', file);
      form.append('mode', mode);
      const result = await fetchJson<BackupRestoreResult>('/api/admin/system/backup/restore', {
        method: 'POST',
        body: form,
      });
      setRestoreResult(result);
      setRestoreIsError(false);
      setRestoreMessage('복원이 완료되었습니다. 아래 적용 결과를 확인하세요.');
      await Promise.all([loadSummary(), loadHistory()]);
    } catch (e) {
      setRestoreIsError(true);
      setRestoreMessage(
        e instanceof Error
          ? e.message
          : '복원에 실패했습니다. 변경 사항은 모두 되돌려졌습니다.',
      );
      await loadHistory();
    } finally {
      setRestoreBusy(null);
    }
  };

  return (
    <div className="space-y-4">
      <section aria-label="백업 요약" className="rounded-xl border bg-white p-4">
        <h2 className="text-base font-semibold text-slate-900">백업·복원</h2>
        <p className="mt-1 text-xs text-slate-500">
          콘텐츠(리비전 포함)와 자산 메타데이터를 파일로 백업하고, 검증·미리보기 후 복원합니다.
          자산 파일 본체는 포함되지 않으므로 스토리지 오브젝트는 별도로 보관해야 합니다.
        </p>
        {summaryError != null && (
          <div className="mt-3">
            <ErrorState compact title={summaryError} onRetry={() => void loadSummary()} />
          </div>
        )}
        {summaryError == null && summary == null ? (
          <div className="mt-3">
            <LoadingState compact title="현재 데이터 규모를 불러오는 중…" />
          </div>
        ) : null}
        {summary != null && (
          <dl className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-5">
            <SummaryItem label="콘텐츠" value={`${summary.contentCount.toLocaleString()}건`} />
            <SummaryItem
              label="휴지통 콘텐츠"
              value={`${summary.trashedContentCount.toLocaleString()}건`}
            />
            <SummaryItem label="자산 메타데이터" value={`${summary.assetCount.toLocaleString()}건`} />
            <SummaryItem
              label="최근 백업"
              value={summary.lastExportAt ? formatDateTimeDisplay(summary.lastExportAt) : '아직 없음'}
            />
            <SummaryItem
              label="최근 복원"
              value={summary.lastRestoreAt ? formatDateTimeDisplay(summary.lastRestoreAt) : '아직 없음'}
            />
          </dl>
        )}
      </section>

      <section aria-label="백업 내보내기" className="space-y-3 rounded-xl border bg-white p-4">
        <h3 className="text-sm font-semibold text-slate-900">백업 내보내기</h3>
        <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-slate-700">
          <label className="flex cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              checked={includeAssets}
              onChange={(e) => setIncludeAssets(e.target.checked)}
            />
            자산 메타데이터 포함
          </label>
          <label className="flex cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              checked={includeTrashed}
              onChange={(e) => setIncludeTrashed(e.target.checked)}
            />
            휴지통 콘텐츠 포함
          </label>
        </div>
        {canExport ? null : (
          <p className="text-xs text-amber-800">
            내보내기 권한(SYSTEM_BACKUP 등록)이 없어 실행할 수 없습니다.
          </p>
        )}
        <div className="flex justify-end">
          <Button
            type="button"
            disabled={exporting || !canExport}
            onClick={() => void runExport()}
          >
            <IconDownload className="mr-1" />
            {exporting ? '백업 파일 만드는 중…' : '백업 파일 내려받기'}
          </Button>
        </div>
        {exportMessage == null ? null : (
          <p
            role={exportIsError ? 'alert' : undefined}
            className={exportIsError ? 'text-xs font-medium text-rose-700' : 'text-xs text-slate-700'}
          >
            {exportMessage}
          </p>
        )}
      </section>

      <section aria-label="복원" className="space-y-3 rounded-xl border bg-white p-4">
        <h3 className="text-sm font-semibold text-slate-900">복원</h3>
        <p className="text-xs text-slate-500">
          백업 파일(.json.gz, 10MB 이하)을 선택하고 미리보기로 적용 계획을 확인한 뒤 복원하세요.
          기존 리비전 이력은 삭제하지 않으며, 슬러그·파일 키가 충돌하는 항목은 건너뜁니다.
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <label
            htmlFor="backup-restore-file"
            className="inline-flex h-9 cursor-pointer items-center rounded-lg border border-slate-300 px-3 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            백업 파일 선택
          </label>
          <input
            ref={fileInputRef}
            id="backup-restore-file"
            type="file"
            accept=".json.gz,.json,.gz"
            className="sr-only"
            disabled={!canRestore}
            onChange={(e) => onSelectFile(e.target.files?.[0] ?? null)}
          />
          <span className="text-sm text-slate-600">
            {file == null ? '선택된 파일이 없습니다.' : `${file.name} (${formatBytes(file.size)})`}
          </span>
        </div>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {RESTORE_MODE_OPTIONS.map((option) => (
            <label
              key={option.value}
              htmlFor={`restore-mode-${option.value}`}
              className="flex cursor-pointer items-start gap-2 rounded-lg border p-3 text-sm"
            >
              <input
                id={`restore-mode-${option.value}`}
                type="radio"
                name="restore-mode"
                aria-label={`${option.label} 방식으로 복원`}
                checked={mode === option.value}
                disabled={!canRestore}
                onChange={() => {
                  setMode(option.value);
                  setPreview(null);
                  setPreviewFor(null);
                  setRestoreResult(null);
                }}
              />
              <span>
                <span className="block font-medium text-slate-900">{option.label}</span>
                <span className="block text-xs text-slate-500">{option.hint}</span>
              </span>
            </label>
          ))}
        </div>
        {canRestore ? null : (
          <p className="text-xs text-amber-800">
            복원 권한(SYSTEM_BACKUP 수정)이 없어 실행할 수 없습니다.
          </p>
        )}
        <div className="flex flex-wrap justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={file == null || !canRestore || restoreBusy != null}
            onClick={() => void runPreview()}
          >
            <IconEye className="mr-1" />
            {restoreBusy === 'preview' ? '검증 중…' : '미리보기'}
          </Button>
          <Button
            type="button"
            disabled={
              file == null ||
              !canRestore ||
              restoreBusy != null ||
              !previewCurrent ||
              preview == null ||
              !preview.valid
            }
            onClick={() => void runRestore()}
          >
            <IconRotateCcw className="mr-1" />
            {restoreBusy === 'restore' ? '복원 중…' : '복원 실행'}
          </Button>
        </div>
        {file != null && canRestore && !previewCurrent && restoreResult == null ? (
          <p className="text-xs text-slate-500">
            복원 실행 전에 미리보기로 검증과 적용 계획을 먼저 확인하세요.
          </p>
        ) : null}
        {restoreMessage == null ? null : (
          <p
            role={restoreIsError ? 'alert' : undefined}
            className={restoreIsError ? 'text-xs font-medium text-rose-700' : 'text-xs text-slate-700'}
          >
            {restoreMessage}
          </p>
        )}
        {previewCurrent && preview != null ? <PreviewPanel preview={preview} /> : null}
        {restoreResult == null ? null : (
          <div className="space-y-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900">
            <p className="flex items-center font-medium">
              <IconCheck className="mr-1" />
              복원 완료: {restoreResult.fileName}
            </p>
            <PlanTable plan={restoreResult.applied} />
            <IssueList title="건너뛴 충돌 항목" issues={restoreResult.conflicts} />
            <WarningList warnings={restoreResult.warnings} />
          </div>
        )}
      </section>

      <section aria-label="백업·복원 이력" className="space-y-2 rounded-xl border bg-white p-4">
        <h3 className="text-sm font-semibold text-slate-900">
          실행 이력 (최근 {HISTORY_LIMIT}건)
        </h3>
        {historyLoading ? <LoadingState compact title="이력을 불러오는 중…" /> : null}
        {historyLoading || historyError == null ? null : (
          <ErrorState compact title={historyError} onRetry={() => void loadHistory()} />
        )}
        {!historyLoading && historyError == null && history.length === 0 ? (
          <EmptyState
            compact
            title="실행 이력이 없습니다."
            description="백업을 내보내거나 복원을 실행하면 여기에 기록됩니다."
          />
        ) : null}
        {!historyLoading && history.length > 0 ? (
          <div className="overflow-x-auto rounded-lg border border-slate-200">
            <table className="min-w-full text-xs">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-3 py-2 text-left">일시</th>
                  <th className="px-3 py-2 text-left">구분</th>
                  <th className="px-3 py-2 text-left">파일</th>
                  <th className="px-3 py-2 text-right">콘텐츠</th>
                  <th className="px-3 py-2 text-right">자산</th>
                  <th className="px-3 py-2 text-left">결과</th>
                  <th className="px-3 py-2 text-left">실행자</th>
                  <th className="px-3 py-2 text-left">내용</th>
                </tr>
              </thead>
              <tbody>
                {history.map((row) => (
                  <tr key={row.id} className="border-t border-slate-100">
                    <td className="whitespace-nowrap px-3 py-2">
                      {formatDateTimeDisplay(row.createdAt)}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2">
                      {row.action === 'EXPORT' ? '백업' : '복원'}
                    </td>
                    <td className="px-3 py-2">
                      <span className="block max-w-[220px] truncate" title={row.fileName ?? undefined}>
                        {row.fileName ?? '-'}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-3 py-2 text-right">
                      {row.contentCount.toLocaleString()}건
                    </td>
                    <td className="whitespace-nowrap px-3 py-2 text-right">
                      {row.assetCount.toLocaleString()}건
                    </td>
                    <td
                      className={`whitespace-nowrap px-3 py-2 font-medium ${
                        row.success ? 'text-emerald-700' : 'text-rose-700'
                      }`}
                    >
                      {row.success ? '성공' : '실패'}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2">
                      {row.actorUsername ?? row.actorUserId ?? '-'}
                    </td>
                    <td className="px-3 py-2">
                      <span className="block max-w-[360px] truncate" title={row.message ?? undefined}>
                        {row.message ?? '-'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
      </section>
    </div>
  );
}

function SummaryItem({ label, value }: Readonly<{ label: string; value: string }>) {
  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
      <dt className="text-xs text-slate-500">{label}</dt>
      <dd className="mt-0.5 truncate text-sm font-semibold text-slate-900" title={value}>
        {value}
      </dd>
    </div>
  );
}

function PlanTable({ plan }: Readonly<{ plan: BackupPlan }>) {
  return (
    <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
      <table className="min-w-full text-xs">
        <thead className="bg-slate-50 text-slate-600">
          <tr>
            <th className="px-3 py-2 text-left">구분</th>
            <th className="px-3 py-2 text-right">콘텐츠</th>
            <th className="px-3 py-2 text-right">자산 메타데이터</th>
          </tr>
        </thead>
        <tbody>
          {planRows(plan).map((row) => (
            <tr key={row.label} className="border-t border-slate-100">
              <td className="px-3 py-2">{row.label}</td>
              <td className="px-3 py-2 text-right">{row.content.toLocaleString()}건</td>
              <td className="px-3 py-2 text-right">{row.asset.toLocaleString()}건</td>
            </tr>
          ))}
          <tr className="border-t border-slate-100">
            <td className="px-3 py-2">리비전 반영</td>
            <td className="px-3 py-2 text-right">{plan.revisionUpsert.toLocaleString()}건</td>
            <td className="px-3 py-2 text-right">-</td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}

function IssueList({
  title,
  issues,
}: Readonly<{ title: string; issues: readonly BackupIssue[] }>) {
  if (issues.length === 0) return null;
  return (
    <div className="space-y-1">
      <p className="text-xs font-semibold">{title} {issues.length}건</p>
      <ul className="list-disc space-y-0.5 pl-5 text-xs">
        {issues.map((issue, index) => (
          <li key={`${issue.type}-${issue.id ?? index}`}>
            {issue.type === 'CONTENT' ? '콘텐츠' : '자산'} {issue.id ?? ''}
            {issue.title != null && issue.title.length > 0 ? ` (${issue.title})` : ''}: {issue.reason}
          </li>
        ))}
      </ul>
    </div>
  );
}

function WarningList({ warnings }: Readonly<{ warnings: readonly string[] }>) {
  if (warnings.length === 0) return null;
  return (
    <ul className="list-disc space-y-0.5 pl-5 text-xs">
      {warnings.map((warning) => (
        <li key={warning}>{warning}</li>
      ))}
    </ul>
  );
}

function PreviewPanel({ preview }: Readonly<{ preview: BackupPreview }>) {
  return (
    <div
      className={`space-y-2 rounded-lg border p-3 text-sm ${
        preview.valid
          ? 'border-slate-200 bg-slate-50 text-slate-800'
          : 'border-rose-200 bg-rose-50 text-rose-900'
      }`}
    >
      <p className="font-medium">
        미리보기: {preview.fileName}
        {preview.exportedAt == null
          ? ''
          : ` · 백업 시각 ${formatDateTimeDisplay(preview.exportedAt)}`}
        {preview.exportedBy == null ? '' : ` · ${preview.exportedBy}`}
      </p>
      <p className="text-xs">
        콘텐츠 {preview.contentCount.toLocaleString()}건 · 리비전{' '}
        {preview.revisionCount.toLocaleString()}건 · 자산 메타데이터{' '}
        {preview.assetCount.toLocaleString()}건 · 체크섬{' '}
        {preview.checksumValid ? '일치' : '불일치'}
      </p>
      {preview.errors.length > 0 ? (
        <ul className="list-disc space-y-0.5 pl-5 text-xs font-medium">
          {preview.errors.map((error) => (
            <li key={error}>{error}</li>
          ))}
        </ul>
      ) : null}
      <PlanTable plan={preview.plan} />
      <IssueList title="충돌로 제외될 항목" issues={preview.conflicts} />
      <WarningList warnings={preview.warnings} />
    </div>
  );
}
