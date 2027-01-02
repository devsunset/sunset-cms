'use client';

import type { ComponentType } from 'react';
import {
  BadgePercent,
  CheckCircle2,
  FileText,
  Image as ImageIcon,
  Users,
} from 'lucide-react';

import { cn, Skeleton } from '@sunset/ui';

type KpiCardProps = Readonly<{
  title: string;
  value: string | number;
  icon: ComponentType<{ className?: string }>;
  /** 카드 색 역할(GitHub 차트 팔레트). 아이콘 칩과 하단 바에 쓴다. */
  accent: string;
  loading?: boolean;
  muted?: boolean;
  className?: string;
}>;

function KpiCard(props: KpiCardProps) {
  const Icon = props.icon;
  return (
    <div
      className={cn(
        'bg-card relative overflow-hidden px-2.5 py-1.5',
        props.muted && 'opacity-70',
        props.className,
      )}
    >
      <div className="flex h-6 items-center gap-2">
        <span
          className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-white"
          style={{ backgroundColor: props.accent }}
          aria-hidden
        >
          <Icon className="h-3.5 w-3.5" />
        </span>
        <p className="min-w-0 flex-1 truncate text-xs font-medium text-muted-foreground">{props.title}</p>
        {props.loading ? (
          <Skeleton className="h-4 w-12 shrink-0" />
        ) : (
          <p className="shrink-0 whitespace-nowrap text-base font-bold leading-none tabular-nums tracking-tight text-foreground">{props.value}</p>
        )}
      </div>
      <span
        className="absolute inset-x-0 bottom-0 h-[2px]"
        style={{ backgroundColor: props.accent }}
        aria-hidden
      />
    </div>
  );
}

export function DashboardKpiStrip(
  props: Readonly<{
    totalContents: number | undefined;
    totalAssets: number | undefined;
    publishedContents: number | undefined;
    totalUsers: number | undefined;
    canDashboard: boolean;
    contentLoading: boolean;
    assetsLoading: boolean;
    usersLoading: boolean;
  }>,
) {
  const publishRateText =
    props.totalContents == null || props.totalContents === 0 || props.publishedContents == null
      ? '—'
      : `${Math.round((props.publishedContents / props.totalContents) * 1000) / 10}%`;

  const ok = props.canDashboard;
  if (!ok) {
    return (
      <div className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-border bg-border sm:grid-cols-3 xl:grid-cols-5 [&>*:last-child]:col-span-2 xl:[&>*:last-child]:col-span-1">
        <KpiCard title="콘텐츠 전체" value="—" icon={FileText} accent="#0969da" muted />
        <KpiCard title="자산 전체" value="—" icon={ImageIcon} accent="#8250df" muted />
        <KpiCard title="사용자 수" value="—" icon={Users} accent="#bc4c00" muted />
        <KpiCard title="발행 콘텐츠 수" value="—" icon={CheckCircle2} accent="#1f883d" muted />
        <KpiCard title="발행률" value="—" icon={BadgePercent} accent="#bf8700" muted />
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-border bg-border sm:grid-cols-3 xl:grid-cols-5 [&>*:last-child]:col-span-2 xl:[&>*:last-child]:col-span-1">
      <KpiCard
        title="콘텐츠 전체"
        value={props.totalContents ?? '—'}
        icon={FileText}
        accent="#0969da"
        loading={props.contentLoading && props.totalContents == null}
      />
      <KpiCard
        title="자산 전체"
        value={props.totalAssets ?? '—'}
        icon={ImageIcon}
        accent="#8250df"
        loading={props.assetsLoading && props.totalAssets == null}
      />
      <KpiCard
        title="사용자 수"
        value={props.totalUsers ?? '—'}
        icon={Users}
        accent="#bc4c00"
        loading={props.usersLoading && props.totalUsers == null}
      />
      <KpiCard
        title="발행 콘텐츠 수"
        value={props.publishedContents ?? '—'}
        icon={CheckCircle2}
        accent="#1f883d"
        loading={props.contentLoading && props.publishedContents == null}
      />
      <KpiCard
        title="발행률"
        value={publishRateText}
        icon={BadgePercent}
        accent="#bf8700"
        loading={props.contentLoading && props.totalContents == null}
      />
    </div>
  );
}
