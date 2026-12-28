'use client';

import type { LucideIcon } from 'lucide-react';
import { Activity, Clock, FileText, HardDrive, TriangleAlert, Users } from 'lucide-react';

import type { StatsKpiCard } from '@/features/stats/content-usage/types';

import { cn } from '@sunset/ui';

function metricToneClassNames(
  tone: StatsKpiCard['tone'],
): Readonly<{ ring: string; iconBg: string; iconText: string }> {
  switch (tone) {
    case 'blue':
      return { ring: 'ring-blue-100', iconBg: 'bg-blue-500', iconText: 'text-white' };
    case 'green':
      return { ring: 'ring-emerald-100', iconBg: 'bg-emerald-500', iconText: 'text-white' };
    case 'purple':
      return { ring: 'ring-violet-100', iconBg: 'bg-violet-500', iconText: 'text-white' };
    case 'orange':
      return { ring: 'ring-orange-100', iconBg: 'bg-orange-500', iconText: 'text-white' };
    case 'slate':
      return { ring: 'ring-slate-200', iconBg: 'bg-slate-800', iconText: 'text-white' };
    default: {
      const exhaustive: never = tone;
      return exhaustive;
    }
  }
}

function iconFromKey(key: StatsKpiCard['iconKey']): LucideIcon {
  if (key === 'file') return FileText;
  if (key === 'users') return Users;
  if (key === 'assets') return HardDrive;
  if (key === 'clock') return Clock;
  if (key === 'warning') return TriangleAlert;
  return Activity;
}

export function StatsMetricCard({ card }: Readonly<{ card: StatsKpiCard }>) {
  const Icon = iconFromKey(card.iconKey);
  const tone = metricToneClassNames(card.tone);

  return (
    <div
      className={cn(
        'flex items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-white p-3 shadow-sm',
        'ring-1',
        tone.ring,
      )}
    >
      <div className="min-w-0 flex-1 space-y-1">
        <p className="break-keep text-xs font-medium leading-snug text-slate-500">{card.title}</p>
        <p className="whitespace-nowrap text-[clamp(1.25rem,3.5vw,1.875rem)] font-bold leading-none tabular-nums tracking-tight text-slate-900">{card.value}</p>
      </div>
      <div
        className={cn(
          'flex h-9 w-9 shrink-0 items-center justify-center rounded-lg shadow-inner',
          tone.iconBg,
          tone.iconText,
        )}
        aria-hidden
      >
        <Icon className="h-4 w-4" strokeWidth={2} />
      </div>
    </div>
  );
}

