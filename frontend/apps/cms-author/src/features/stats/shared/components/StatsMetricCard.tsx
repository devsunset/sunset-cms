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
    <div className="border-border bg-card flex h-9 items-center gap-2 rounded-lg border px-2.5">
      <Icon
        className={cn(
          'h-4 w-4 shrink-0',
          warning
            ? 'text-amber-700 dark:text-amber-500'
            : 'text-muted-foreground/70',
        )}
        strokeWidth={2}
        aria-hidden
      />
      <p className="text-muted-foreground min-w-0 flex-1 truncate text-xs font-medium">
        {card.title}
      </p>
      <p className="text-foreground shrink-0 text-base leading-none font-semibold tracking-tight whitespace-nowrap tabular-nums">
        {card.value}
      </p>
    </div>
  );
}
