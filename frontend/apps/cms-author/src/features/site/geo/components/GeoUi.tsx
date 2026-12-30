'use client';

/**
 * GEO 화면 공용 UI 조각 — 커스텀 드롭다운(네이티브 select 금지),
 * 섹션 카드, 로딩/빈/오류 상태, 버튼. 관리자 디자인 토큰(뉴트럴+헤어라인)을 따른다.
 */

import { type ReactNode, useEffect, useRef, useState } from 'react';

import {
  IconCheck,
  IconChevronDown,
  IconRotateCcw,
} from '@/shared/components/UiIcons';

import { cn } from '@sunset/ui';

export function SectionCard({
  title,
  description,
  actions,
  children,
}: Readonly<{
  title: string;
  description?: string;
  actions?: ReactNode;
  children: ReactNode;
}>) {
  return (
    <section className="rounded-lg border border-border bg-card p-4">
      <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="text-sm font-semibold text-foreground">{title}</h3>
          {description ? (
            <p className="mt-0.5 text-xs text-muted-foreground">{description}</p>
          ) : null}
        </div>
        {actions ? (
          <div className="flex shrink-0 items-center gap-2">{actions}</div>
        ) : null}
      </div>
      {children}
    </section>
  );
}

export function LoadingState({
  label = '불러오는 중...',
}: Readonly<{ label?: string }>) {
  return (
    <div className="flex items-center justify-center gap-2 rounded-lg border border-dashed border-border bg-muted/50 px-4 py-10 text-sm text-muted-foreground">
      <span
        className="h-4 w-4 animate-spin rounded-full border-2 border-border border-t-foreground"
        aria-hidden
      />
      {label}
    </div>
  );
}

export function EmptyState({
  title,
  description,
}: Readonly<{ title: string; description?: string }>) {
  return (
    <div className="rounded-lg border border-dashed border-border bg-muted/50 px-4 py-10 text-center">
      <p className="text-sm font-medium text-foreground">{title}</p>
      {description ? (
        <p className="mt-1 text-xs text-muted-foreground">{description}</p>
      ) : null}
    </div>
  );
}

export function ErrorState({
  message,
  onRetry,
}: Readonly<{ message: string; onRetry?: () => void }>) {
  return (
    <div
      className="rounded-lg border border-border bg-muted px-4 py-6 text-center"
      role="alert"
    >
      <p className="text-sm font-medium text-rose-800">{message}</p>
      {onRetry ? (
        <button
          type="button"
          className="mt-3 inline-flex h-9 items-center justify-center gap-1.5 rounded-md border border-input bg-card px-4 text-[13px] font-medium text-destructive hover:bg-accent"
          onClick={onRetry}
        >
          <IconRotateCcw />
          다시 시도
        </button>
      ) : null}
    </div>
  );
}

function noticeToneClass(
  tone: 'info' | 'success' | 'warning' | 'error',
): string {
  switch (tone) {
    case 'success':
      return 'border-border bg-muted text-emerald-800';
    case 'warning':
      return 'border-border bg-muted text-amber-800';
    case 'error':
      return 'border-border bg-muted text-rose-800';
    default:
      return 'border-foreground/40 bg-accent text-foreground';
  }
}

function buttonVariantClass(
  variant: 'primary' | 'secondary' | 'danger' | 'ghost',
): string {
  switch (variant) {
    case 'primary':
      return 'bg-primary text-primary-foreground hover:bg-primary/90 disabled:bg-border';
    case 'danger':
      return 'border border-input bg-card text-destructive hover:bg-accent';
    case 'ghost':
      return 'text-muted-foreground hover:bg-accent hover:text-foreground';
    default:
      return 'border border-input bg-card text-foreground hover:bg-accent';
  }
}

export function NoticeBanner({
  tone,
  children,
}: Readonly<{
  tone: 'info' | 'success' | 'warning' | 'error';
  children: ReactNode;
}>) {
  const cls = noticeToneClass(tone);
  return (
    <div
      className={cn('rounded-lg border px-3 py-2 text-sm', cls)}
      role={tone === 'error' ? 'alert' : 'status'}
    >
      {children}
    </div>
  );
}

type GeoButtonProps = Readonly<{
  children: ReactNode;
  onClick?: () => void;
  disabled?: boolean;
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost';
  className?: string;
  type?: 'button' | 'submit';
  'aria-label'?: string;
}>;

export function GeoButton({
  children,
  onClick,
  disabled,
  variant = 'secondary',
  className,
  type = 'button',
  'aria-label': ariaLabel,
}: GeoButtonProps) {
  const variantClass = buttonVariantClass(variant);
  return (
    <button
      type={type}
      disabled={disabled}
      aria-label={ariaLabel}
      onClick={onClick}
      className={cn(
        'inline-flex h-9 shrink-0 items-center justify-center gap-1 whitespace-nowrap rounded-lg px-3 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60',
        variantClass,
        className,
      )}
    >
      {children}
    </button>
  );
}

export type DropdownOption = Readonly<{ value: string; label: string }>;

/** 네이티브 select 대신 쓰는 커스텀 드롭다운. 바깥 클릭·Esc로 닫힌다. */
export function GeoDropdown({
  label,
  value,
  options,
  onChange,
  disabled = false,
  required = false,
}: Readonly<{
  label: string;
  value: string;
  options: readonly DropdownOption[];
  onChange: (value: string) => void;
  disabled?: boolean;
  required?: boolean;
}>) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const selected = options.find((o) => o.value === value);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  return (
    <div ref={rootRef} className="relative flex flex-col gap-0.5 text-xs">
      <span className="font-medium text-muted-foreground">
        {label}
        {required ? <span className="ml-0.5 text-orange-500">*</span> : null}
      </span>
      <button
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        className={cn(
          'flex w-full items-center justify-between gap-2 rounded-md border border-input bg-card px-2.5 py-1.5 text-left text-[13px] text-foreground',
          disabled && 'cursor-not-allowed bg-muted text-muted-foreground',
        )}
        onClick={() => setOpen((prev) => !prev)}
      >
        <span className="min-w-0 truncate" title={selected ? selected.label : undefined}>
          {selected ? selected.label : '선택하세요'}
        </span>
        <IconChevronDown
          className={cn(
            'h-4 w-4 shrink-0 text-muted-foreground transition-transform',
            open && 'rotate-180',
          )}
        />
      </button>
      {open ? (
        <ul
          role="listbox"
          aria-label={label}
          className="absolute inset-x-0 top-full z-30 mt-1 max-h-56 overflow-y-auto rounded-md border border-border bg-popover p-1 shadow-md"
        >
          {options.map((option) => (
            <li key={option.value}>
              <button
                type="button"
                role="option"
                aria-selected={option.value === value}
                className={cn(
                  'flex w-full items-center justify-between gap-2 rounded px-2.5 py-1.5 text-left text-[13px] hover:bg-accent',
                  option.value === value
                    ? 'font-semibold text-foreground'
                    : 'text-muted-foreground',
                )}
                onClick={() => {
                  onChange(option.value);
                  setOpen(false);
                }}
              >
                <span className="min-w-0 truncate" title={option.label}>{option.label}</span>
                {option.value === value ? (
                  <IconCheck className="h-4 w-4 shrink-0" />
                ) : null}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

/** 토글 스위치 (활성 여부 등). */
export function GeoToggle({
  label,
  checked,
  onChange,
  disabled = false,
}: Readonly<{
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
}>) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      className="inline-flex items-center gap-2 text-[13px] text-foreground disabled:cursor-not-allowed disabled:opacity-60"
      onClick={() => onChange(!checked)}
    >
      <span
        className={cn(
          'relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors',
          checked ? 'bg-primary' : 'bg-input',
        )}
        aria-hidden
      >
        <span
          className={cn(
            'inline-block h-4 w-4 rounded-full bg-white shadow transition-transform',
            checked ? 'translate-x-[18px]' : 'translate-x-0.5',
          )}
        />
      </span>
      {label}
    </button>
  );
}

/** 로딩 → 오류 → 빈 상태 → 본문 순으로 하나만 렌더한다. */
export function AsyncBlock({
  loading,
  loadingLabel,
  error,
  onRetry,
  isEmpty = false,
  emptyTitle,
  emptyDescription,
  emptyContent,
  children,
}: Readonly<{
  loading: boolean;
  loadingLabel?: string;
  error?: string | null;
  onRetry?: () => void;
  isEmpty?: boolean;
  emptyTitle?: string;
  emptyDescription?: string;
  emptyContent?: ReactNode;
  children: ReactNode;
}>) {
  if (loading) {
    return <LoadingState label={loadingLabel} />;
  }
  if (error) {
    return <ErrorState message={error} onRetry={onRetry} />;
  }
  if (isEmpty) {
    if (emptyContent) {
      return <>{emptyContent}</>;
    }
    return (
      <EmptyState
        title={emptyTitle ?? '데이터가 없습니다'}
        description={emptyDescription}
      />
    );
  }
  return <>{children}</>;
}
