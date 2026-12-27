import * as React from 'react';
import { AlertTriangle, Inbox, Loader2 } from 'lucide-react';

import { cn } from '../../lib/utils';
import { Button } from './Button';

/**
 * 목록·패널의 빈 상태 / 오류 상태 / 로딩 상태 공용 컴포넌트.
 * 화면마다 제각각이던 "데이터가 없습니다"·"불러오는 중..." 문구를 통일한다.
 * 빈 상태에는 다음 행동(새로 만들기·필터 초기화 등) 버튼을 `action`으로 붙인다.
 */

type StateBaseProps = {
  title?: string;
  description?: string;
  className?: string;
  /** 표 셀 안 등 좁은 영역용 축소 표시 */
  compact?: boolean;
};

function StateShell({
  icon,
  title,
  description,
  action,
  className,
  compact = false,
  role,
  ariaBusy,
  tone = 'neutral',
}: StateBaseProps & {
  icon: React.ReactNode;
  action?: React.ReactNode;
  role?: string;
  ariaBusy?: boolean;
  tone?: 'neutral' | 'danger';
}) {
  return (
    <div
      role={role}
      aria-busy={ariaBusy || undefined}
      className={cn(
        'flex flex-col items-center justify-center gap-2 text-center',
        compact ? 'px-4 py-6' : 'px-6 py-12',
        className,
      )}
    >
      <span
        className={cn(
          'flex items-center justify-center rounded-full border shadow-sm ring-1 ring-inset',
          tone === 'danger'
            ? 'border-red-200 bg-red-50 text-red-500 ring-red-100'
            : 'border-slate-200 bg-slate-50 text-slate-400 ring-white/60',
          compact ? 'h-9 w-9' : 'h-12 w-12',
        )}
        aria-hidden
      >
        {icon}
      </span>
      {title ? (
        <p className="text-sm font-semibold text-slate-700">{title}</p>
      ) : null}
      {description ? (
        <p className="max-w-md text-[13px] leading-relaxed text-slate-500">
          {description}
        </p>
      ) : null}
      {action ? (
        <div className="mt-2 flex flex-wrap items-center justify-center gap-2">
          {action}
        </div>
      ) : null}
    </div>
  );
}

export function EmptyState({
  title = '표시할 데이터가 없습니다.',
  description,
  action,
  className,
  compact,
}: StateBaseProps & { action?: React.ReactNode }) {
  return (
    <StateShell
      icon={<Inbox className={compact ? 'h-4 w-4' : 'h-5 w-5'} aria-hidden />}
      title={title}
      description={description}
      action={action}
      className={className}
      compact={compact}
    />
  );
}

export function ErrorState({
  title = '데이터를 불러오지 못했습니다.',
  description = '잠시 후 다시 시도해 주세요. 문제가 계속되면 관리자에게 문의해 주세요.',
  onRetry,
  retryLabel = '다시 시도',
  className,
  compact,
}: StateBaseProps & { onRetry?: () => void; retryLabel?: string }) {
  return (
    <StateShell
      role="alert"
      tone="danger"
      icon={
        <AlertTriangle
          className={compact ? 'h-4 w-4' : 'h-5 w-5'}
          aria-hidden
        />
      }
      title={title}
      description={description}
      action={
        onRetry ? (
          <Button type="button" variant="outline" size="sm" onClick={onRetry}>
            {retryLabel}
          </Button>
        ) : null
      }
      className={className}
      compact={compact}
    />
  );
}

export function LoadingState({
  title = '불러오는 중…',
  description,
  className,
  compact,
}: StateBaseProps) {
  return (
    <StateShell
      role="status"
      ariaBusy
      icon={
        <Loader2
          className={cn(
            'animate-spin text-slate-500',
            compact ? 'h-4 w-4' : 'h-5 w-5',
          )}
          aria-hidden
        />
      }
      title={title}
      description={description}
      className={className}
      compact={compact}
    />
  );
}

/** 버튼·인라인용 작은 스피너 (라벨은 호출처 텍스트가 담당) */
export function Spinner({ className }: { className?: string }) {
  return (
    <Loader2 className={cn('h-4 w-4 animate-spin', className)} aria-hidden />
  );
}

/**
 * 스켈레톤 블록. 실제 콘텐츠가 들어올 자리를 같은 높이로 잡아
 * 로딩 중 레이아웃이 흔들리지 않게 한다. 장식이므로 스크린리더에서는 숨긴다.
 */
export function Skeleton({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        'block animate-pulse rounded-md bg-slate-200/80',
        className,
      )}
    />
  );
}

/** 목록 표 로딩용 스켈레톤 행 묶음 (헤더 아래 본문 자리) */
export function TableSkeleton({
  rows = 6,
  columns = 4,
  className,
}: {
  rows?: number;
  columns?: number;
  className?: string;
}) {
  const widths = ['w-3/4', 'w-1/2', 'w-2/3', 'w-1/3', 'w-3/5', 'w-2/5'];
  return (
    <div
      role="status"
      aria-busy
      aria-label="목록을 불러오는 중"
      className={cn('divide-y divide-slate-100', className)}
    >
      {Array.from({ length: rows }, (_, r) => (
        <div
          key={r}
          className="grid items-center gap-4 px-4 py-3"
          style={{
            gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
          }}
        >
          {Array.from({ length: columns }, (_, c) => (
            <Skeleton
              key={c}
              className={cn('h-3.5', widths[(r + c) % widths.length])}
            />
          ))}
        </div>
      ))}
    </div>
  );
}

/** 카드·패널 로딩용 스켈레톤 (제목 줄 + 본문 줄) */
export function PanelSkeleton({
  lines = 3,
  className,
}: {
  lines?: number;
  className?: string;
}) {
  return (
    <div
      role="status"
      aria-busy
      aria-label="불러오는 중"
      className={cn('space-y-3 p-4', className)}
    >
      <Skeleton className="h-4 w-1/3" />
      {Array.from({ length: lines }, (_, i) => (
        <Skeleton
          key={i}
          className={cn('h-3.5', i === lines - 1 ? 'w-2/5' : 'w-full')}
        />
      ))}
    </div>
  );
}
