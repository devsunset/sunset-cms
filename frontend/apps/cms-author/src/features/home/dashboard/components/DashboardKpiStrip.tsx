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
  iconBgClassName: string;
  loading?: boolean;
  muted?: boolean;
  className?: string;
}>;

function KpiCard(props: KpiCardProps) {
  const Icon = props.icon;
  return (
    <div
      className={cn(
        'bg-card p-2',
        props.muted && 'opacity-70',
        props.className,
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p className="break-keep text-xs font-medium leading-snug text-muted-foreground">{props.title}</p>
          <div className="mt-0.5 flex h-6 items-center">
            {props.loading ? (
              <Skeleton className="h-6 w-16" />
            ) : (
              <p className="whitespace-nowrap text-xl font-semibold leading-none tabular-nums tracking-tight text-foreground">{props.value}</p>
            )}
          </div>
        </div>
        <Icon className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground/70" aria-hidden />
      </div>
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
        <KpiCard title="콘텐츠 전체" value="—" icon={FileText} iconBgClassName="" muted />
        <KpiCard title="자산 전체" value="—" icon={ImageIcon} iconBgClassName="" muted />
        <KpiCard title="사용자 수" value="—" icon={Users} iconBgClassName="" muted />
        <KpiCard title="발행 콘텐츠 수" value="—" icon={CheckCircle2} iconBgClassName="" muted />
        <KpiCard title="발행률" value="—" icon={BadgePercent} iconBgClassName="" muted />
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-border bg-border sm:grid-cols-3 xl:grid-cols-5 [&>*:last-child]:col-span-2 xl:[&>*:last-child]:col-span-1">
      <KpiCard
        title="콘텐츠 전체"
        value={props.totalContents ?? '—'}
        icon={FileText}
        iconBgClassName=""
        loading={props.contentLoading && props.totalContents == null}
      />
      <KpiCard
        title="자산 전체"
        value={props.totalAssets ?? '—'}
        icon={ImageIcon}
        iconBgClassName=""
        loading={props.assetsLoading && props.totalAssets == null}
      />
      <KpiCard
        title="사용자 수"
        value={props.totalUsers ?? '—'}
        icon={Users}
        iconBgClassName=""
        loading={props.usersLoading && props.totalUsers == null}
      />
      <KpiCard
        title="발행 콘텐츠 수"
        value={props.publishedContents ?? '—'}
        icon={CheckCircle2}
        iconBgClassName=""
        loading={props.contentLoading && props.publishedContents == null}
      />
      <KpiCard
        title="발행률"
        value={publishRateText}
        icon={BadgePercent}
        iconBgClassName=""
        loading={props.contentLoading && props.totalContents == null}
      />
    </div>
  );
}
