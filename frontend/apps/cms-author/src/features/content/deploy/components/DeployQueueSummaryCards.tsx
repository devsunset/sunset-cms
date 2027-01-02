'use client';

import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import {
  AlertOctagon,
  Ban,
  CheckCircle2,
  ClipboardList,
  Inbox,
  Loader2,
  ScanSearch,
  ShieldCheck,
  XCircle,
} from 'lucide-react';

import {
  DEPLOY_QUEUE_STATUS_OPTIONS,
  type DeployQueueSummaryResponse,
} from '@/features/content/deploy/types';
import { codeLabel } from '@/shared/lib/status-labels';

import { cn } from '@sunset/ui';

type Tone =
  | 'slate'
  | 'amber'
  | 'sky'
  | 'emerald'
  | 'rose'
  | 'stone'
  | 'green'
  | 'orange';

const TONE: Record<
  Tone,
  Readonly<{ border: string; iconWrap: string; icon: string }>
> = {
  slate: {
    border: 'border-slate-200/90',
    iconWrap: 'bg-slate-100',
    icon: 'text-slate-600',
  },
  amber: {
    border: 'border-border',
    iconWrap: 'bg-muted',
    icon: 'text-amber-700',
  },
  sky: {
    border: 'border-border',
    iconWrap: 'bg-accent',
    icon: 'text-foreground',
  },
  emerald: {
    border: 'border-border',
    iconWrap: 'bg-muted',
    icon: 'text-emerald-700',
  },
  rose: {
    border: 'border-border',
    iconWrap: 'bg-muted',
    icon: 'text-rose-700',
  },
  stone: {
    border: 'border-stone-200/90',
    iconWrap: 'bg-stone-100',
    icon: 'text-stone-600',
  },
  green: {
    border: 'border-border',
    iconWrap: 'bg-muted',
    icon: 'text-emerald-700',
  },
  orange: {
    border: 'border-border',
    iconWrap: 'bg-muted',
    icon: 'text-orange-700',
  },
};

const TONE_ENTRIES = Object.entries(TONE) as ReadonlyArray<
  readonly [Tone, Readonly<{ border: string; iconWrap: string; icon: string }>]
>;

function toneStyleOf(
  tone: Tone,
): Readonly<{ border: string; iconWrap: string; icon: string }> {
  const hit = TONE_ENTRIES.find(([key]) => key === tone);
  return hit?.[1] ?? TONE.slate;
}

const STATUS_ICON: Partial<Record<string, { Icon: LucideIcon; tone: Tone }>> = {
  SUBMITTED: { Icon: Inbox, tone: 'amber' },
  IN_REVIEW: { Icon: ScanSearch, tone: 'sky' },
  APPROVED: { Icon: CheckCircle2, tone: 'emerald' },
  REJECTED: { Icon: XCircle, tone: 'rose' },
  CANCELLED: { Icon: Ban, tone: 'stone' },
  PROCESSING: { Icon: Loader2, tone: 'sky' },
  DONE: { Icon: ShieldCheck, tone: 'green' },
  FAILED: { Icon: AlertOctagon, tone: 'orange' },
};
const STATUS_ICON_ENTRIES = Object.entries(STATUS_ICON) as ReadonlyArray<
  readonly [string, { Icon: LucideIcon; tone: Tone }]
>;

function iconMetaOf(code: string): { Icon: LucideIcon; tone: Tone } {
  const entry = STATUS_ICON_ENTRIES.find(([k]) => k === code);
  return entry?.[1] ?? { Icon: Inbox, tone: 'slate' };
}

/** 요약 스트립: 그리드 헤더와 톤은 맞추되, 밝은 면·은은한 깊이로 부담 없이 구분 */
function SummaryPanel({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <div
      className={cn(
        'rounded-lg border border-border bg-card',
        'p-2.5',
      )}
    >
      {children}
    </div>
  );
}

function SummaryMiniCard({
  label,
  value,
  Icon,
  tone,
  interactive,
  selected,
  onClick,
}: Readonly<{
  label: string;
  value: number;
  Icon: LucideIcon;
  tone: Tone;
  interactive?: boolean;
  selected?: boolean;
  onClick?: () => void;
}>) {
  const t = toneStyleOf(tone);
  const body = (
    <div className="flex w-full items-center gap-2">
      <div
        className={cn(
          'flex h-7 w-7 shrink-0 items-center justify-center rounded-full',
          t.iconWrap,
        )}
        aria-hidden
      >
        <Icon className={cn('h-3.5 w-3.5', t.icon)} strokeWidth={2.25} />
      </div>
      <div className="min-w-0 flex-1">
        <p className="break-keep text-[11px] font-medium leading-snug text-slate-500" title={label}>
          {label}
        </p>
        <p className="text-[15px] font-bold tabular-nums leading-tight tracking-tight text-slate-900">
          {value}
          <span className="text-[11px] font-semibold text-slate-600">건</span>
        </p>
      </div>
    </div>
  );

  const className = cn(
    'flex h-full w-full min-w-0 rounded-lg border-2 bg-white p-2',
    'shadow-sm',
    t.border,
    interactive &&
      'cursor-pointer transition hover:bg-slate-50/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40',
    selected && 'ring-2 ring-ring/50',
  );

  if (interactive && onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className={cn(className, 'text-left font-sans')}
      >
        {body}
      </button>
    );
  }

  return <div className={className}>{body}</div>;
}

/** 전체 1 + 상태 8 */
const SKELETON_KEYS = [
  'sk-t',
  'sk-1',
  'sk-2',
  'sk-3',
  'sk-4',
  'sk-5',
  'sk-6',
  'sk-7',
  'sk-8',
  'sk-9',
] as const;

function SummarySkeleton() {
  return (
    <SummaryPanel>
      <div className="grid grid-cols-2 gap-2 md:grid-cols-5">
        {SKELETON_KEYS.map((k) => (
          <div
            key={k}
            className="h-[52px] animate-pulse rounded-lg border border-slate-200/90 bg-white/70"
          />
        ))}
      </div>
    </SummaryPanel>
  );
}

type DeployQueueSummaryCardsProps = Readonly<{
  data: DeployQueueSummaryResponse | null;
  loading: boolean;
  /** 상단 검색의 상태 값과 동기화(선택 강조용). */
  selectedStatus?: string;
  /** 카드 클릭 시 상단 상태 필터에 반영 후 검색 — 빈 문자열이면 전체. */
  onStatusPick?: (statusCode: string) => void;
}>;

/** 발행 결재 큐 — 조건 요약(총건·상태별) 컴팩트 카드. */
export function DeployQueueSummaryCards({
  data,
  loading,
  selectedStatus = '',
  onStatusPick,
}: DeployQueueSummaryCardsProps) {
  if (loading) {
    return <SummarySkeleton />;
  }
  if (data == null) {
    return null;
  }

  const { total, countByStatus, slaOverdueCount, slaDueSoonCount } = data;
  const statusCodes = DEPLOY_QUEUE_STATUS_OPTIONS.filter(
    (o) => o.value !== '',
  ).map((o) => o.value);
  const extra = Object.keys(countByStatus)
    .filter((k) => !statusCodes.includes(k))
    .sort((a, b) => a.localeCompare(b));
  const countByStatusMap = new Map<string, number>(
    Object.entries(countByStatus),
  );
  const interactive = onStatusPick != null;
  const slaOverdue = slaOverdueCount ?? 0;
  const slaDueSoon = slaDueSoonCount ?? 0;

  return (
    <SummaryPanel>
      {slaOverdue > 0 || slaDueSoon > 0 ? (
        <div
          role="alert"
          className={cn(
            'mb-2 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border px-3 py-2 text-sm font-medium',
            slaOverdue > 0
              ? 'border-rose-200 bg-rose-50 text-rose-900'
              : 'border-amber-200 bg-amber-50 text-amber-900',
          )}
        >
          <AlertOctagon className="h-4 w-4 shrink-0" aria-hidden />
          {slaOverdue > 0 ? <span>결재 기한 초과 {slaOverdue}건</span> : null}
          {slaDueSoon > 0 ? <span>결재 기한 임박 {slaDueSoon}건</span> : null}
          <span className="font-normal text-slate-600">
            기한 초과·임박 건은 결재자에게 알림이 발송됩니다.
          </span>
        </div>
      ) : null}
      <div className="grid grid-cols-2 gap-2 md:grid-cols-5">
        <SummaryMiniCard
          label="전체 (검색 조건)"
          value={total}
          Icon={ClipboardList}
          tone="slate"
          interactive={interactive}
          selected={interactive && selectedStatus === ''}
          onClick={
            interactive && onStatusPick ? () => onStatusPick('') : undefined
          }
        />
        {statusCodes.map((code) => {
          const n = countByStatusMap.get(code) ?? 0;
          const label =
            DEPLOY_QUEUE_STATUS_OPTIONS.find((o) => o.value === code)?.label ??
            code;
          const meta = iconMetaOf(code);
          return (
            <SummaryMiniCard
              key={code}
              label={label}
              value={n}
              Icon={meta.Icon}
              tone={meta.tone}
              interactive={interactive}
              selected={interactive && selectedStatus === code}
              onClick={
                interactive && onStatusPick
                  ? () => onStatusPick(code)
                  : undefined
              }
            />
          );
        })}
        {extra.map((code) => {
          const n = countByStatusMap.get(code) ?? 0;
          const meta = iconMetaOf(code);
          return (
            <SummaryMiniCard
              key={code}
              label={codeLabel(code)}
              value={n}
              Icon={meta.Icon}
              tone={meta.tone}
              interactive={interactive}
              selected={interactive && selectedStatus === code}
              onClick={
                interactive && onStatusPick
                  ? () => onStatusPick(code)
                  : undefined
              }
            />
          );
        })}
      </div>
    </SummaryPanel>
  );
}
