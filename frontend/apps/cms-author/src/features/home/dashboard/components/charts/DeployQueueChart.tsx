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
  SUBMITTED: { dot: 'bg-zinc-400', icon: CircleDot },
  IN_REVIEW: { dot: 'bg-zinc-500', icon: ShieldCheck },
  APPROVED: { dot: 'bg-zinc-900 dark:bg-zinc-100', icon: CheckCircle2 },
  REJECTED: { dot: 'bg-amber-600', icon: ShieldX },
  CANCELLED: { dot: 'bg-zinc-300 dark:bg-zinc-600', icon: XCircle },
  PROCESSING: { dot: 'bg-amber-600', icon: PlayCircle },
  DONE: { dot: 'bg-zinc-900 dark:bg-zinc-100', icon: ShieldCheck },
  FAILED: { dot: 'bg-amber-600', icon: AlertTriangle },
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
          dot: 'bg-zinc-300 dark:bg-zinc-600',
          icon: ShieldAlert,
        };
        const Icon = tone.icon;
        const value = countByStatus[s.value] ?? 0;
        return (
          <div key={s.value} className="bg-card px-3 py-1.5">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="break-keep flex items-center gap-1.5 text-xs font-medium leading-snug text-muted-foreground"><span aria-hidden className={`h-1.5 w-1.5 shrink-0 rounded-full ${tone.dot}`} />{s.label}</p>
                <p className="mt-0.5 text-lg font-semibold leading-none tabular-nums text-foreground">{value}</p>
              </div>
              <div className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-muted">
                <Icon className="h-4 w-4 text-muted-foreground" aria-hidden />
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
