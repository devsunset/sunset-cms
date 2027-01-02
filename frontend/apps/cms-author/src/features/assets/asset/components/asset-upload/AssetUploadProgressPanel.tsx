'use client';

/**
 * 자산 대량 업로드 진행률 패널.
 *
 * 전체 진행률(바이트 기준)과 파일별 상태·전송 바이트·퍼센트를 한 화면에서 보여주고,
 * 실패한 파일은 개별/일괄 재시도 버튼으로 실패분만 다시 올릴 수 있다.
 */
import {
  CircleCheck,
  Clock,
  Loader2,
  RotateCcw,
  TriangleAlert,
} from 'lucide-react';

import { formatBytes } from '@/features/assets/asset/lib/constants/asset-upload-policy';

import type { UploadCandidate } from './asset-upload-files';
import {
  UPLOAD_STATUS_LABEL,
  type UploadFileStatus,
  uploadPercent,
  type UploadProgressEntry,
  type UploadProgressSummary,
} from './asset-upload-progress';

import { Button } from '@sunset/ui';

type AssetUploadProgressPanelProps = Readonly<{
  candidates: UploadCandidate[];
  progressOf: (candidate: UploadCandidate) => UploadProgressEntry;
  summary: UploadProgressSummary;
  busy: boolean;
  canCreate: boolean;
  onRetryOne: (candidate: UploadCandidate) => void;
  onRetryFailed: () => void;
}>;

const STATUS_ICON: Record<UploadFileStatus, typeof Clock> = {
  pending: Clock,
  uploading: Loader2,
  success: CircleCheck,
  failed: TriangleAlert,
};

const STATUS_TEXT_CLASS: Record<UploadFileStatus, string> = {
  pending: 'text-slate-500',
  uploading: 'text-foreground',
  success: 'text-emerald-700',
  failed: 'text-rose-700',
};

const STATUS_BAR_CLASS: Record<UploadFileStatus, string> = {
  pending: 'bg-slate-300',
  uploading: 'bg-foreground',
  success: 'bg-emerald-600',
  failed: 'bg-rose-600',
};

function ProgressBar({
  percent,
  barClassName,
  label,
}: Readonly<{ percent: number; barClassName: string; label: string }>) {
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={percent}
      className="h-2 min-w-0 flex-1 overflow-hidden rounded-full bg-slate-200"
    >
      <div
        className={`h-full rounded-full transition-[width] duration-200 ${barClassName}`}
        style={{ width: `${percent}%` }}
      />
    </div>
  );
}

export function AssetUploadProgressPanel({
  candidates,
  progressOf,
  summary,
  busy,
  canCreate,
  onRetryOne,
  onRetryFailed,
}: AssetUploadProgressPanelProps) {
  if (!summary.started) return null;
  let overallBarClass = STATUS_BAR_CLASS.uploading;
  if (summary.allSuccess) {
    overallBarClass = STATUS_BAR_CLASS.success;
  } else if (summary.failedCount > 0 && summary.uploadingCount === 0) {
    overallBarClass = STATUS_BAR_CLASS.failed;
  }
  return (
    <section
      aria-label="업로드 진행률"
      className="mt-3 shrink-0 rounded-xl border border-slate-200 bg-slate-50/60 p-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-semibold text-slate-900" aria-live="polite">
          전체 진행률 {summary.percent}% · 성공 {summary.successCount}/
          {summary.totalCount}
          {summary.uploadingCount > 0
            ? ` · 업로드 중 ${summary.uploadingCount}`
            : ''}
          {summary.pendingCount > 0 ? ` · 대기 ${summary.pendingCount}` : ''}
          {summary.failedCount > 0 ? ` · 실패 ${summary.failedCount}` : ''}
        </p>
        {summary.failedCount > 0 ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="rounded-lg"
            disabled={busy || !canCreate}
            onClick={onRetryFailed}
          >
            <RotateCcw className="mr-1 h-4 w-4" aria-hidden />
            실패한 파일 {summary.failedCount}개 다시 시도
          </Button>
        ) : null}
      </div>

      <div className="mt-2 flex items-center gap-3">
        <ProgressBar
          percent={summary.percent}
          barClassName={overallBarClass}
          label="전체 업로드 진행률"
        />
        <span className="w-36 shrink-0 text-right text-xs text-slate-500 tabular-nums">
          {formatBytes(summary.loadedBytes)} / {formatBytes(summary.totalBytes)}
        </span>
        <span className="w-12 shrink-0 text-right text-xs font-semibold text-slate-900 tabular-nums">
          {summary.percent}%
        </span>
      </div>

      <ul className="mt-3 max-h-44 space-y-2 overflow-y-auto pr-1">
        {candidates.map((candidate) => {
          const entry = progressOf(candidate);
          const percent = uploadPercent(entry);
          const StatusIcon = STATUS_ICON[entry.status];
          return (
            <li
              key={candidate.candidateId}
              className="rounded-lg border border-slate-200 bg-white px-3 py-2"
            >
              <div className="flex items-center gap-2">
                <StatusIcon
                  className={`h-4 w-4 shrink-0 ${STATUS_TEXT_CLASS[entry.status]} ${
                    entry.status === 'uploading' ? 'animate-spin' : ''
                  }`}
                  aria-hidden
                />
                <span
                  className="min-w-0 flex-1 truncate text-xs font-medium text-slate-800"
                  title={candidate.file.name}
                >
                  {candidate.file.name}
                </span>
                <span
                  className={`w-16 shrink-0 text-right text-xs font-medium ${STATUS_TEXT_CLASS[entry.status]}`}
                >
                  {UPLOAD_STATUS_LABEL[entry.status]}
                  {entry.attempts > 1 ? ` (${entry.attempts}회차)` : ''}
                </span>
                {entry.status === 'failed' ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-7 shrink-0 rounded-lg px-2 text-xs"
                    disabled={busy || !canCreate}
                    onClick={() => onRetryOne(candidate)}
                    aria-label={`${candidate.file.name} 다시 시도`}
                  >
                    <RotateCcw className="mr-1 h-3.5 w-3.5" aria-hidden />
                    다시 시도
                  </Button>
                ) : (
                  <span className="w-[5.5rem] shrink-0" aria-hidden />
                )}
              </div>
              <div className="mt-1.5 flex items-center gap-3 pl-6">
                <ProgressBar
                  percent={percent}
                  barClassName={STATUS_BAR_CLASS[entry.status]}
                  label={`${candidate.file.name} 업로드 진행률`}
                />
                <span className="w-36 shrink-0 text-right text-xs text-slate-500 tabular-nums">
                  {formatBytes(entry.loadedBytes)} /{' '}
                  {formatBytes(entry.totalBytes)}
                </span>
                <span className="w-12 shrink-0 text-right text-xs font-semibold text-slate-900 tabular-nums">
                  {percent}%
                </span>
              </div>
              {entry.status === 'failed' && entry.errorMessage ? (
                <p className="mt-1 pl-6 text-xs text-rose-700">
                  {entry.errorMessage}
                </p>
              ) : null}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
