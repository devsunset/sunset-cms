'use client';

import { RequiredMarker } from '@/shared/components/field-label';
import { IconX } from '@/shared/components/ui-icons';

import { cn,Select } from '@sunset/ui';

const controlClass =
  'h-9 w-full rounded-md border border-slate-200 bg-white px-2 text-sm text-slate-900 shadow-sm';

/** 검색·폼에서 select 등 입력과 동일한 테두리 스타일 */
export const FILTER_CONTROL_CLASS = controlClass;

function hasInputValue(v: string): boolean {
  return v.trim().length > 0;
}

const clearButtonClass =
  'z-10 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-400 transition-colors hover:border-slate-300 hover:bg-slate-50 hover:text-slate-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-300/70';

/** 텍스트 입력 오른쪽: 값이 있을 때만 표시되는 초기화(×) */
function FieldClearButtonText({
  label,
  onClear,
}: Readonly<{
  label: string;
  onClear: () => void;
}>) {
  return (
    <button
      type="button"
      className={cn(
        'absolute top-1/2 right-1 z-20 -translate-y-1/2',
        clearButtonClass,
      )}
      aria-label={`${label} 지우기`}
      onClick={(e) => {
        e.preventDefault();
        onClear();
      }}
    >
      <IconX className="h-3 w-3" />
    </button>
  );
}

export { DatetimeLocalField, type DatetimeTimePreset } from '@/shared/components/DatetimeLocalPopoverField';

export function TextField({
  label,
  value,
  onChange,
  placeholder,
  showClear = true,
  disabled = false,
  inputType = 'text',
  autoComplete,
  labelClassName,
  labelSpanClassName,
  inputClassName,
  required = false,
  maxLength,
}: Readonly<{
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  /** 입력 최대 길이(백엔드 @Size 제한과 동일하게 맞출 때 사용) */
  maxLength?: number;
  /** 값이 있을 때 오른쪽 ×로 비우기 (select 제외 공통 검색 필드용) */
  showClear?: boolean;
  disabled?: boolean;
  inputType?: 'text' | 'email' | 'tel' | 'url' | 'password';
  autoComplete?: string;
  /** 폼 등에서 검색 필터와 다른 레이블 타이포그래피 */
  labelClassName?: string;
  labelSpanClassName?: string;
  inputClassName?: string;
  /** 필수 필드 시 주황 * 표시(비필수는 동일 너비로 입력 열 정렬) */
  required?: boolean;
}>) {
  const show = showClear && hasInputValue(value) && !disabled;
  return (
    <label className={cn('flex flex-col gap-0.5 text-xs', labelClassName)}>
      <span className="flex items-start gap-1.5">
        <RequiredMarker required={required} size="xs" />
        <span className={cn('min-w-0 flex-1 font-medium text-muted-foreground', labelSpanClassName)}>{label}</span>
      </span>
      <div className="relative isolate">
        <input
          type={inputType}
          className={cn(
            controlClass,
            show && 'pr-10',
            disabled && 'cursor-not-allowed bg-slate-50 text-slate-600',
            inputClassName,
          )}
          value={value}
          disabled={disabled}
          required={required}
          maxLength={maxLength}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          autoComplete={autoComplete}
        />
        {show ? <FieldClearButtonText label={label} onClear={() => onChange('')} /> : null}
      </div>
    </label>
  );
}

export function SelectField({
  label,
  value,
  onChange,
  options,
  required = false,
  disabled = false,
}: Readonly<{
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: readonly { value: string; label: string }[];
  required?: boolean;
  disabled?: boolean;
}>) {
  return (
    <label className="flex flex-col gap-0.5 text-xs">
      <span className="flex items-start gap-1.5">
        <RequiredMarker required={required} size="xs" />
        <span className="min-w-0 flex-1 font-medium text-muted-foreground">{label}</span>
      </span>
      <Select
        className={cn(controlClass, disabled && 'cursor-not-allowed bg-slate-50 text-slate-600')}
        value={value}
        required={required}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
      >
        {options.map((o, i) => (
          <option key={`${o.value}-${i}`} value={o.value}>
            {o.label}
          </option>
        ))}
      </Select>
    </label>
  );
}

