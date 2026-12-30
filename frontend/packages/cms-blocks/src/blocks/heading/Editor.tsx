'use client';

import { ClearableBlockTextInput } from '../../shared/ClearableFields';
import { FieldErrorText, RequiredMark } from '../../shared/Required';
import type { BlockEditorProps, HeadingBlockData } from '../../types';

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

export function HeadingBlockEditor({ data, onChange }: BlockEditorProps<HeadingBlockData>) {
  const isTextBlank = data.text.trim().length === 0;
  return (
    <div className="space-y-4">
      <label className="block space-y-1">
        <span className="flex items-center gap-2 text-xs font-medium text-slate-600">
          <span>제목 텍스트</span>
          <RequiredMark />
        </span>
        <ClearableBlockTextInput
          value={data.text}
          onValueChange={(next) => {
            onChange({ ...data, text: next });
          }}
          placeholder="섹션 제목을 입력하세요"
          clearLabel="제목 텍스트 지우기"
        />
        {isTextBlank ? <FieldErrorText>제목 텍스트는 필수 입력입니다.</FieldErrorText> : null}
      </label>
      <div className="grid grid-cols-[6.5rem_minmax(0,1fr)] items-center gap-x-3 gap-y-3">
        <span className="text-xs font-medium text-slate-600">레벨</span>
        <SelectField
          ariaLabel="레벨"
          value={String(data.level)}
          onChange={(value) => {
            const level = Number(value);
            if (level === 2 || level === 3 || level === 4) {
              onChange({ ...data, level });
            }
          }}
          options={[
            { value: '2', label: 'H2' },
            { value: '3', label: 'H3' },
            { value: '4', label: 'H4' },
          ]}
        />
        <span className="text-xs font-medium text-slate-600">정렬</span>
        <SelectField
          ariaLabel="정렬"
          value={data.align}
          onChange={(value) => {
            if (value === 'left' || value === 'center' || value === 'right') {
              onChange({ ...data, align: value });
            }
          }}
          options={[
            { value: 'left', label: '왼쪽' },
            { value: 'center', label: '가운데' },
            { value: 'right', label: '오른쪽' },
          ]}
        />
        <span className="text-xs font-medium text-slate-600">스타일</span>
        <SelectField
          ariaLabel="스타일"
          value={data.variant}
          onChange={(value) => {
            if (value === 'default' || value === 'accent') {
              onChange({ ...data, variant: value });
            }
          }}
          options={[
            { value: 'default', label: '기본' },
            { value: 'accent', label: '강조' },
          ]}
        />
      </div>
    </div>
  );
}

