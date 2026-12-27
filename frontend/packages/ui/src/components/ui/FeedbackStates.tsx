import * as React from 'react';
import { AlertTriangle, Inbox, Loader2 } from 'lucide-react';

import { cn } from '../../lib/utils';
import { Button } from './Button';

/**
 * 목록·패널의 빈 상태 / 오류 상태 / 로딩 상태 공용 컴포넌트.
 * 화면마다 제각각이던 "데이터가 없습니다"·"불러오는 중..." 문구를 통일한다.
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
}: StateBaseProps & {
  icon: React.ReactNode;
  action?: React.ReactNode;
  role?: string;
  ariaBusy?: boolean;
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
          'flex items-center justify-center rounded-full border border-slate-200 bg-slate-50 text-slate-400 shadow-sm',
          compact ? 'h-9 w-9' : 'h-12 w-12',
        )}
        aria-hidden
      >
        {icon}
      </span>
      {title ? (
        <p className="text-sm font-medium text-slate-700">{title}</p>
      ) : null}
      {description ? (
        <p className="max-w-md text-sm text-slate-500">{description}</p>
      ) : null}
      {action}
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
      icon={
        <AlertTriangle
          className={compact ? 'h-4 w-4 text-red-500' : 'h-5 w-5 text-red-500'}
          aria-hidden
        />
      }
      title={title}
      description={description}
      action={
        onRetry ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onRetry}
            className="mt-1"
          >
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
