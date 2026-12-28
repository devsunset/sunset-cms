'use client';

import type { ComponentType } from 'react';
import {
  BadgePercent,
  CheckCircle2,
  FileText,
  Image as ImageIcon,
  Loader2,
  Users,
} from 'lucide-react';

import { cn } from '@sunset/ui';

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
        'rounded-2xl border border-slate-200/80 bg-white p-3 shadow sm:p-4',
        props.muted && 'opacity-70',
        props.className,
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p className="break-keep text-[13px] font-semibold leading-snug text-slate-600">{props.title}</p>
          <div className="mt-1.5 flex items-baseline gap-2">
            {props.loading ? (
              <Loader2 className="h-6 w-6 animate-spin text-slate-400" aria-hidden />
            ) : (
              <p className="whitespace-nowrap text-[clamp(1.25rem,3.5vw,1.875rem)] font-bold leading-none tabular-nums tracking-tight text-slate-900">{props.value}</p>
            )}
          </div>
        </div>
        <div
          className={cn(
            'inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-white sm:h-10 sm:w-10',
            props.iconBgClassName,
          )}
        >
          <Icon className="h-4.5 w-4.5" aria-hidden />
        </div>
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
      <div className="grid grid-cols-4 gap-3 sm:grid-cols-6 xl:grid-cols-5 [&>*]:col-span-2 xl:[&>*]:col-span-1 [&>*:last-child]:col-span-4 sm:[&>*:last-child]:col-span-2 xl:[&>*:last-child]:col-span-1 sm:[&>*:nth-child(4)]:col-start-2 xl:[&>*:nth-child(4)]:col-start-auto">
        <KpiCard title="콘텐츠 전체" value="—" icon={FileText} iconBgClassName="bg-slate-400" muted />
        <KpiCard title="자산 전체" value="—" icon={ImageIcon} iconBgClassName="bg-slate-400" muted />
        <KpiCard title="사용자수" value="—" icon={Users} iconBgClassName="bg-slate-400" muted />
        <KpiCard title="발행 콘텐츠 수" value="—" icon={CheckCircle2} iconBgClassName="bg-slate-400" muted />
        <KpiCard title="발행률" value="—" icon={BadgePercent} iconBgClassName="bg-slate-400" muted />
      </div>
    );
  }

  return (
    <div className="grid grid-cols-4 gap-3 sm:grid-cols-6 xl:grid-cols-5 [&>*]:col-span-2 xl:[&>*]:col-span-1 [&>*:last-child]:col-span-4 sm:[&>*:last-child]:col-span-2 xl:[&>*:last-child]:col-span-1 sm:[&>*:nth-child(4)]:col-start-2 xl:[&>*:nth-child(4)]:col-start-auto">
      <KpiCard
        title="콘텐츠 전체"
        value={props.totalContents ?? '—'}
        icon={FileText}
        iconBgClassName="bg-blue-500"
        loading={props.contentLoading && props.totalContents == null}
      />
      <KpiCard
        title="자산 전체"
        value={props.totalAssets ?? '—'}
        icon={ImageIcon}
        iconBgClassName="bg-emerald-500"
        loading={props.assetsLoading && props.totalAssets == null}
      />
      <KpiCard
        title="사용자수"
        value={props.totalUsers ?? '—'}
        icon={Users}
        iconBgClassName="bg-orange-500"
        loading={props.usersLoading && props.totalUsers == null}
      />
      <KpiCard
        title="발행 콘텐츠 수"
        value={props.publishedContents ?? '—'}
        icon={CheckCircle2}
        iconBgClassName="bg-violet-500"
        loading={props.contentLoading && props.publishedContents == null}
      />
      <KpiCard
        title="발행률"
        value={publishRateText}
        icon={BadgePercent}
        iconBgClassName="bg-cyan-500"
        loading={props.contentLoading && props.totalContents == null}
      />
    </div>
  );
}
