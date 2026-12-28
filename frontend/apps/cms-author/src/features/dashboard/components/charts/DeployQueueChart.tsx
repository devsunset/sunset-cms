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

type StatusTone = Readonly<{ iconBg: string; iconFg: string; border: string; icon: ComponentType<{ className?: string }> }>;
const STATUS_TONES: Readonly<Record<string, StatusTone>> = {
  SUBMITTED: { iconBg: 'bg-amber-100', iconFg: 'text-amber-700', border: 'border-amber-200', icon: CircleDot },
  IN_REVIEW: { iconBg: 'bg-cyan-100', iconFg: 'text-cyan-700', border: 'border-cyan-200', icon: ShieldCheck },
  APPROVED: { iconBg: 'bg-emerald-100', iconFg: 'text-emerald-700', border: 'border-emerald-200', icon: CheckCircle2 },
  REJECTED: { iconBg: 'bg-rose-100', iconFg: 'text-rose-700', border: 'border-rose-200', icon: ShieldX },
  CANCELLED: { iconBg: 'bg-slate-200', iconFg: 'text-slate-700', border: 'border-slate-200', icon: XCircle },
  PROCESSING: { iconBg: 'bg-violet-100', iconFg: 'text-violet-700', border: 'border-violet-200', icon: PlayCircle },
  DONE: { iconBg: 'bg-green-100', iconFg: 'text-green-700', border: 'border-green-200', icon: ShieldCheck },
  FAILED: { iconBg: 'bg-orange-100', iconFg: 'text-orange-700', border: 'border-orange-200', icon: AlertTriangle },
};

export function DeployQueueChart(
  props: Readonly<{
    data: DeployQueueSummaryResponse | undefined;
    isLoading: boolean;
  }>,
) {
  if (props.isLoading && props.data == null) {
    return (
      <div className="flex min-h-[96px] items-center justify-center rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
        <Loader2 className="h-8 w-8 animate-spin text-slate-400" aria-hidden />
      </div>
    );
  }

  const countByStatus = props.data?.countByStatus ?? {};
  const statuses = DEPLOY_QUEUE_STATUS_OPTIONS.filter((o) => o.value.length > 0);

  return (
    <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
      {statuses.map((s) => {
        const tone = STATUS_TONES[s.value] ?? {
          iconBg: 'bg-slate-100',
          iconFg: 'text-slate-700',
          border: 'border-slate-200',
          icon: ShieldAlert,
        };
        const Icon = tone.icon;
        const value = countByStatus[s.value] ?? 0;
        return (
          <div key={s.value} className={`rounded-lg border bg-white px-3 py-2 shadow-sm ${tone.border}`}>
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="break-keep text-[12px] font-semibold leading-snug text-slate-600">{s.label}</p>
                <p className="mt-1 text-xl font-bold leading-none tabular-nums text-slate-900">{value}</p>
              </div>
              <div className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md ${tone.iconBg}`}>
                <Icon className={`h-4 w-4 ${tone.iconFg}`} aria-hidden />
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
