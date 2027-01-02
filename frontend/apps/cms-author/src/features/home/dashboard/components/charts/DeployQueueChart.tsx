'use client';

import type { ComponentType } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  CircleDot,
  Loader2,
  PlayCircle,
  ShieldAlert,
  ShieldCheck,
  ShieldX,
  XCircle,
} from 'lucide-react';

import { DEPLOY_QUEUE_STATUS_OPTIONS, type DeployQueueSummaryResponse } from '@/features/content/deploy/types';

type StatusTone = Readonly<{ dot: string; icon: ComponentType<{ className?: string }> }>;
const STATUS_TONES: Readonly<Record<string, StatusTone>> = {
  SUBMITTED: { dot: '#0969da', icon: CircleDot },
  IN_REVIEW: { dot: '#bf8700', icon: ShieldCheck },
  APPROVED: { dot: '#1f883d', icon: CheckCircle2 },
  REJECTED: { dot: '#cf222e', icon: ShieldX },
  CANCELLED: { dot: '#6e7781', icon: XCircle },
  PROCESSING: { dot: '#8250df', icon: PlayCircle },
  DONE: { dot: '#116329', icon: ShieldCheck },
  FAILED: { dot: '#bc4c00', icon: AlertTriangle },
};

export function DeployQueueChart(
  props: Readonly<{
    data: DeployQueueSummaryResponse | undefined;
    isLoading: boolean;
  }>,
) {
  if (props.isLoading && props.data == null) {
    return (
      <div className="flex min-h-[96px] items-center justify-center rounded-lg border border-border bg-card p-4">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" aria-hidden />
      </div>
    );
  }

  const countByStatus = props.data?.countByStatus ?? {};
  const statuses = DEPLOY_QUEUE_STATUS_OPTIONS.filter((o) => o.value.length > 0);

  return (
    <div className="grid gap-px overflow-hidden rounded-lg border border-border bg-border sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
      {statuses.map((s) => {
        const tone = STATUS_TONES[s.value] ?? {
          dot: '#6e7781',
          icon: ShieldAlert,
        };
        const Icon = tone.icon;
        const value = countByStatus[s.value] ?? 0;
        return (
          <div key={s.value} className="bg-card px-3 py-1.5">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="break-keep flex items-center gap-1.5 text-xs font-medium leading-snug text-muted-foreground"><span aria-hidden className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ backgroundColor: tone.dot }} />{s.label}</p>
                <p className="mt-0.5 text-lg font-semibold leading-none tabular-nums text-foreground">{value}</p>
              </div>
              <div
                className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-white"
                style={{ backgroundColor: tone.dot }}
              >
                <Icon className="h-4 w-4" aria-hidden />
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
