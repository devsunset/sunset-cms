'use client';

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { DayPicker } from 'react-day-picker';
import { createPortal } from 'react-dom';
import { ko } from 'date-fns/locale';
import { CalendarDays, Check, Eraser } from 'lucide-react';

import { RequiredMarker } from '@/shared/components/FieldLabel';
import { IconX } from '@/shared/components/UiIcons';

import 'react-day-picker/style.css';
import { cn, formatDateTimeDisplay, Select } from '@sunset/ui';

const controlClass =
  'h-9 w-full rounded-md border border-slate-200 bg-white px-2 text-sm text-slate-900 shadow-sm';

const clearButtonClass =
  'z-10 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-400 transition-colors hover:border-slate-300 hover:bg-slate-50 hover:text-slate-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-300/70';

function hasInputValue(v: string): boolean {
  return v.trim().length > 0;
}

function parseDatetimeLocalValue(value: string): {
  date: Date | undefined;
  hour: number;
  minute: number;
} {
  const t = value.trim();
  if (t.length === 0) {
    return { date: undefined, hour: 0, minute: 0 };
  }
  const d = new Date(t);
  if (Number.isNaN(d.getTime())) {
    return { date: undefined, hour: 0, minute: 0 };
  }
  return { date: d, hour: d.getHours(), minute: d.getMinutes() };
}

function mergeDatetimeLocalParts(
  date: Date,
  hour: number,
  minute: number,
): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  const h = String(hour).padStart(2, '0');
  const min = String(minute).padStart(2, '0');
  return `${y}-${m}-${day}T${h}:${min}`;
}

function formatDisplay(isoLocal: string): string {
  return formatDateTimeDisplay(isoLocal, { empty: '', invalid: 'raw' });
}

const HOURS = Array.from({ length: 24 }, (_, i) => i);
const MINUTES = Array.from({ length: 60 }, (_, i) => i);
const CALENDAR_START_MONTH = new Date(2000, 0, 1);
const CALENDAR_END_MONTH = new Date(9999, 11, 1);

function CalendarGlyph({ className }: Readonly<{ className?: string }>) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      aria-hidden
    >
      <rect x="3" y="4" width="18" height="18" rx="2" />
      <path d="M16 2v4M8 2v4M3 10h18" strokeLinecap="round" />
    </svg>
  );
}

export type DatetimeTimePreset = 'start' | 'end';

export function DatetimeLocalField({
  label,
  value,
  onChange,
  showClear = true,
  disabled = false,
  timePreset = 'start',
  labelClassName,
  labelSpanClassName,
  required = false,
}: Readonly<{
  label: string;
  value: string;
  onChange: (v: string) => void;
  showClear?: boolean;
  disabled?: boolean;
  timePreset?: DatetimeTimePreset;
  labelClassName?: string;
  labelSpanClassName?: string;
  required?: boolean;
}>) {
  const [open, setOpen] = useState(false);
  const anchorRef = useRef<HTMLDivElement>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);

  const [selectedDate, setSelectedDate] = useState<Date | undefined>(undefined);
  const [hour, setHour] = useState(0);
  const [minute, setMinute] = useState(0);

  useLayoutEffect(() => {
    if (!open) return;
    const anchor = anchorRef.current;
    const dlg = dialogRef.current;
    if (anchor == null || dlg == null) return;
    if (!dlg.open) dlg.showModal();

    const place = (): void => {
      const r = anchor.getBoundingClientRect();
      const innerW = globalThis.innerWidth;
      const innerH = globalThis.innerHeight;
      const edge = 8;
      const gap = 8;
      const w = Math.min(340, Math.max(280, innerW - 16));
      let left = r.left;
      if (left + w > innerW - edge) {
        left = Math.max(edge, innerW - edge - w);
      }
      const h = dlg.offsetHeight > 0 ? dlg.offsetHeight : 360;
      let top = r.bottom + gap;
      if (top + h > innerH - edge) {
        const above = r.top - gap - h;
        top = above >= edge ? above : Math.max(edge, innerH - edge - h);
      }
      dlg.style.top = `${top}px`;
      dlg.style.left = `${left}px`;
      dlg.style.width = `${w}px`;
    };

    place();
    const id = globalThis.requestAnimationFrame(place);
    return () => {
      globalThis.cancelAnimationFrame(id);
      if (dlg.open) dlg.close();
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const dlg = dialogRef.current;
    const anchor = anchorRef.current;
    if (dlg == null) return;

    const onPointerDownCapture = (e: PointerEvent) => {
      const target = e.target;
      if (!(target instanceof Node)) return;
      if (anchor?.contains(target)) return;
      if (target === dlg) {
        setOpen(false);
        return;
      }
      if (dlg.contains(target)) return;
      setOpen(false);
    };

    document.addEventListener('pointerdown', onPointerDownCapture, true);
    return () =>
      document.removeEventListener('pointerdown', onPointerDownCapture, true);
  }, [open]);

  const openPicker = useCallback(() => {
    if (disabled) return;
    const trimmedValue = value.trim();
    if (trimmedValue.length > 0) {
      const parsed = parseDatetimeLocalValue(trimmedValue);
      setSelectedDate(parsed.date);
      setHour(parsed.hour);
      setMinute(parsed.minute);
    } else {
      const now = new Date();
      setSelectedDate(
        new Date(now.getFullYear(), now.getMonth(), now.getDate()),
      );
      if (timePreset === 'end') {
        setHour(now.getHours());
        setMinute(now.getMinutes());
      } else {
        setHour(0);
        setMinute(0);
      }
    }
    setOpen(true);
  }, [disabled, timePreset, value]);
  const applyAndClose = useCallback(() => {
    if (selectedDate == null) onChange('');
    else onChange(mergeDatetimeLocalParts(selectedDate, hour, minute));
    setOpen(false);
  }, [selectedDate, hour, minute, onChange]);

  const clearAndClose = useCallback(() => {
    onChange('');
    setSelectedDate(undefined);
    setHour(0);
    setMinute(0);
    setOpen(false);
  }, [onChange]);

  const setTodayLocal = useCallback(() => {
    const t = new Date();
    setSelectedDate(t);
    if (timePreset === 'end') {
      setHour(t.getHours());
      setMinute(t.getMinutes());
      return;
    }
    setHour(0);
    setMinute(0);
  }, [timePreset]);

  const show = showClear && hasInputValue(value) && !disabled;
  const popover = open
    ? createPortal(
        <dialog
          ref={dialogRef}
          aria-label={`${label} 날짜 시간 선택`}
          className={cn(
            'fixed z-[90] m-0 max-h-[min(85vh,32rem)] overflow-hidden rounded-xl bg-white p-0 shadow-2xl',
            'border-2 border-slate-300 ring-2 ring-slate-300/45',
            '[&::backdrop]:bg-transparent [&::backdrop]:-0',
          )}
          onCancel={(e) => {
            e.preventDefault();
            setOpen(false);
          }}
        >
          <div className="max-h-[min(60vh,24rem)] overflow-auto px-2 pb-2 pt-1">
            <DayPicker
              mode="single"
              locale={ko}
              captionLayout="dropdown"
              navLayout="around"
              startMonth={CALENDAR_START_MONTH}
              endMonth={CALENDAR_END_MONTH}
              selected={selectedDate}
              onSelect={(d) => setSelectedDate(d)}
              defaultMonth={selectedDate ?? new Date()}
              className="mx-auto [--rdp-accent-color:hsl(var(--primary))] [--rdp-background-color:transparent]"
              classNames={{
                root: 'rdp-root',
                months: 'p-1.5',
                month: 'space-y-2',
                month_caption:
                  'pointer-events-none relative flex items-center justify-center gap-2 py-1 text-sm font-semibold text-slate-900',
                caption_label: 'text-sm font-semibold text-slate-900',
                dropdowns: 'flex items-center justify-center gap-1.5',
                months_dropdown:
                  'h-8 rounded-md border border-slate-200 bg-white px-2 text-[13px] text-slate-900 shadow-sm hover:border-slate-300 focus:outline-none focus:ring-2 focus:ring-foreground/30',
                years_dropdown:
                  'h-8 rounded-md border border-slate-200 bg-white px-2 text-[13px] text-slate-900 shadow-sm hover:border-slate-300 focus:outline-none focus:ring-2 focus:ring-foreground/30',
                nav: 'absolute inset-x-0 top-0 flex items-center justify-between px-1',
                button_previous:
                  'inline-flex h-8 w-8 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-700 shadow-sm transition-colors hover:bg-slate-50 hover:text-slate-900 focus:outline-none focus:ring-2 focus:ring-foreground/30',
                button_next:
                  'inline-flex h-8 w-8 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-700 shadow-sm transition-colors hover:bg-slate-50 hover:text-slate-900 focus:outline-none focus:ring-2 focus:ring-foreground/30',
                month_grid: 'w-full border-collapse',
                weekdays: 'flex w-full',
                weekday:
                  'w-9 py-1 text-center text-[12px] font-medium text-slate-500',
                week: 'mt-1 flex w-full',
                day: 'relative w-9 p-0 text-center',
                day_button:
                  'h-9 w-9 rounded-md text-[13px] text-slate-900 hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-foreground/30',
                selected:
                  'bg-primary text-primary-foreground hover:brightness-110',
                today: 'font-semibold text-primary',
              }}
            />
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2 border-t border-slate-300/80 bg-white px-3 py-2.5">
            <span className="w-full text-center text-xs font-medium text-slate-600">
              시간
            </span>
            <div className="flex w-full items-center justify-center gap-1.5">
              <Select
                className="h-9 w-[4.5rem] rounded-md border border-slate-300 bg-white px-2 text-sm tabular-nums text-slate-900 shadow-sm"
                value={hour}
                onChange={(e) => setHour(Number.parseInt(e.target.value, 10))}
                aria-label="시"
              >
                {HOURS.map((h) => (
                  <option key={h} value={h}>
                    {String(h).padStart(2, '0')}
                  </option>
                ))}
              </Select>
              <span className="text-slate-500">:</span>
              <Select
                className="h-9 w-[4.5rem] rounded-md border border-slate-300 bg-white px-2 text-sm tabular-nums text-slate-900 shadow-sm"
                value={minute}
                onChange={(e) => setMinute(Number.parseInt(e.target.value, 10))}
                aria-label="분"
              >
                {MINUTES.map((m) => (
                  <option key={m} value={m}>
                    {String(m).padStart(2, '0')}
                  </option>
                ))}
              </Select>
            </div>
          </div>
          <div className="flex flex-col gap-2 border-t border-slate-200 bg-slate-100/90 px-3 py-2">
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 underline-offset-2 hover:text-slate-900 hover:underline"
                onClick={clearAndClose}
              >
                <Eraser className="h-3.5 w-3.5" aria-hidden />
                지우기
              </button>
              <button
                type="button"
                className="inline-flex items-center gap-1 text-xs font-medium text-primary underline-offset-2 hover:underline"
                onClick={setTodayLocal}
              >
                <CalendarDays className="h-3.5 w-3.5" aria-hidden />
                오늘
              </button>
            </div>
            <button
              type="button"
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-primary px-3 py-2 text-sm font-medium text-primary-foreground shadow-sm transition hover:brightness-110 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              onClick={applyAndClose}
            >
              <Check className="h-4 w-4" aria-hidden />
              확인
            </button>
          </div>
        </dialog>,
        document.body,
      )
    : null;

  return (
    <label className={cn('flex flex-col gap-1 text-xs', labelClassName)}>
      <span className="flex items-start gap-1.5">
        <RequiredMarker required={required} size="xs" />
        <span
          className={cn(
            'min-w-0 flex-1 font-medium text-slate-600',
            labelSpanClassName,
          )}
        >
          {label}
        </span>
      </span>
      <div ref={anchorRef} className="relative">
        <button
          type="button"
          className={cn(
            controlClass,
            'flex w-full items-center text-left',
            show ? 'pr-12' : 'pr-9',
            disabled
              ? 'cursor-not-allowed bg-slate-50 text-slate-600'
              : 'cursor-pointer',
          )}
          data-enter-submit-search="true"
          onClick={openPicker}
          aria-expanded={open}
          aria-haspopup="dialog"
          disabled={disabled}
        >
          <span
            className={cn(
              'min-w-0 flex-1 truncate',
              !value.trim() && 'text-slate-400',
            )}
            title={value.trim() ? formatDisplay(value) : undefined}
          >
            {value.trim() ? formatDisplay(value) : '년-월-일 --:--'}
          </span>
        </button>
        <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center gap-1 pr-1.5">
          {show ? (
            <button
              type="button"
              className={cn('pointer-events-auto', clearButtonClass)}
              aria-label={`${label} 지우기`}
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onChange('');
              }}
            >
              <IconX className="h-3 w-3" />
            </button>
          ) : null}
          <button
            type="button"
            className="pointer-events-auto flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border"
            aria-label={`${label} 달력 열기`}
            onMouseDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              openPicker();
            }}
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              openPicker();
            }}
          >
            <CalendarGlyph className="h-4 w-4" />
          </button>
        </div>
      </div>
      {popover}
    </label>
  );
}
