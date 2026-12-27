'use client';

import { ClearableBlockTextarea, ClearableBlockTextInput } from '../../shared/ClearableFields';
import { FieldErrorText, RequiredMark } from '../../shared/required';
import type { BlockEditorProps, QuoteBlockData } from '../../types';

import { cn,Select } from '@sunset/ui';

type SelectProps = Readonly<{
  value: string;
  onChange: (value: string) => void;
  options: readonly { value: string; label: string }[];
  className?: string;
  ariaLabel: string;
}>;

function SelectField({ value, onChange, options, className, ariaLabel }: SelectProps) {
  return (
    <Select
      aria-label={ariaLabel}
      value={value}
      onChange={(e) => {
        onChange(e.target.value);
      }}
      className={cn(
        'h-9 w-full min-w-0 rounded-md border border-input bg-background px-3 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
        className,
      )}
    >
      {options.map((opt) => (
        <option key={opt.value} value={opt.value}>
          {opt.label}
        </option>
      ))}
    </Select>
  );
}

export function QuoteBlockEditor({ data, onChange }: BlockEditorProps<QuoteBlockData>) {
  const isQuoteBlank = data.quote.trim().length === 0;
  return (
    <div className="space-y-4">
      <label className="block space-y-1">
        <span className="flex items-center gap-2 text-xs font-medium text-slate-600">
          <span>인용문</span>
          <RequiredMark />
        </span>
        <ClearableBlockTextarea
          value={data.quote}
          onValueChange={(next) => {
            onChange({ ...data, quote: next });
          }}
          placeholder="인용할 문장을 입력하세요"
          clearLabel="인용문 지우기"
          rows={4}
        />
        {isQuoteBlank ? <FieldErrorText>인용문은 필수 입력입니다.</FieldErrorText> : null}
      </label>
      <label className="block space-y-1">
        <span className="text-xs font-medium text-slate-600">출처(선택)</span>
        <ClearableBlockTextInput
          value={data.cite}
          onValueChange={(next) => {
            onChange({ ...data, cite: next });
          }}
          placeholder="예: 홍길동, 2026 인터뷰"
          clearLabel="출처 지우기"
        />
      </label>
      <div className="grid grid-cols-[6.5rem_minmax(0,1fr)] items-center gap-x-3 gap-y-3">
        <span className="text-xs font-medium text-slate-600">정렬</span>
        <SelectField
          ariaLabel="정렬"
          value={data.align}
          onChange={(value) => {
            if (value === 'left' || value === 'center') {
              onChange({ ...data, align: value });
            }
          }}
          options={[
            { value: 'left', label: '왼쪽' },
            { value: 'center', label: '가운데' },
          ]}
        />
        <span className="text-xs font-medium text-slate-600">스타일</span>
        <SelectField
          ariaLabel="스타일"
          value={data.variant}
          onChange={(value) => {
            if (value === 'default' || value === 'emphasis') {
              onChange({ ...data, variant: value });
            }
          }}
          options={[
            { value: 'default', label: '기본' },
            { value: 'emphasis', label: '강조' },
          ]}
        />
      </div>
    </div>
  );
}

