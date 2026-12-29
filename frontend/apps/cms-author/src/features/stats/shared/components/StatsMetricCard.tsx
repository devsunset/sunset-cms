'use client';

import type { LucideIcon } from 'lucide-react';
import {
  Activity,
  Clock,
  FileText,
  HardDrive,
  TriangleAlert,
  Users,
} from 'lucide-react';

import type { StatsKpiCard } from '@/features/stats/shared/types/stats-kpi-card';

import { cn } from '@sunset/ui';

function iconFromKey(key: StatsKpiCard['iconKey']): LucideIcon {
  if (key === 'file') return FileText;
  if (key === 'users') return Users;
  if (key === 'assets') return HardDrive;
  if (key === 'clock') return Clock;
  if (key === 'warning') return TriangleAlert;
  return Activity;
}

/**
 * 통계 KPI 카드: 뉴트럴 표면 + 헤어라인 보더.
 * 경고(warning)만 앰버 액센트로 구분하고 나머지 톤은 뉴트럴로 통일한다.
 */
export function StatsMetricCard({ card }: Readonly<{ card: StatsKpiCard }>) {
  const Icon = iconFromKey(card.iconKey);
  const warning = card.iconKey === 'warning';

  return (
    <div className="border-border bg-card flex items-center justify-between gap-3 rounded-lg border p-3">
      <div className="min-w-0 flex-1 space-y-1">
        <p className="text-muted-foreground text-xs leading-snug font-medium break-keep">
          {card.title}
        </p>
        <p className="text-foreground text-xl leading-none font-semibold tracking-tight whitespace-nowrap tabular-nums">
          {card.value}
        </p>
      </div>
      <div
        className={cn(
          'flex h-8 w-8 shrink-0 items-center justify-center rounded-md',
          warning
            ? 'bg-amber-600/10 text-amber-700 dark:text-amber-500'
            : 'bg-muted text-muted-foreground',
        )}
        aria-hidden
      >
        <Icon className="h-4 w-4" strokeWidth={2} />
      </div>
    </div>
  );
}
