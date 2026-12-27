'use client';

import type { BlockEditorProps, LayoutRowData } from '../../types';

import { cn,Select } from '@sunset/ui';

const RATIO_OPTIONS = [
  { value: '1:1', label: '1:1 (동일)' },
  { value: '1:2', label: '1:2 (오른쪽 넓음)' },
  { value: '2:1', label: '2:1 (왼쪽 넓음)' },
] as const;

const GAP_OPTIONS = [
  { value: 'none', label: '없음' },
  { value: 'sm', label: '좁음' },
  { value: 'md', label: '보통' },
  { value: 'lg', label: '넓음' },
] as const;

type SelectFieldProps = Readonly<{
  label: string;
  value: string;
  options: readonly { value: string; label: string }[];
  onChange: (value: string) => void;
}>;

function SelectField({ label, value, options, onChange }: SelectFieldProps) {
  return (
    <label className="block space-y-1">
      <span className="text-xs font-medium text-slate-600">{label}</span>
      <Select
        aria-label={label}
        value={value}
        onChange={(e) => {
          onChange(e.target.value);
        }}
        className={cn(
          'h-9 w-full min-w-0 rounded-md border border-input bg-background px-3 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
        )}
      >
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </Select>
    </label>
  );
}

export function LayoutRowBlockEditor({ data, onChange }: BlockEditorProps<LayoutRowData>) {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <SelectField
          label="열 비율"
          value={data.ratio}
          options={RATIO_OPTIONS}
          onChange={(value) => {
            if (value === '1:1' || value === '1:2' || value === '2:1') {
              onChange({ ...data, ratio: value });
            }
          }}
        />
        <SelectField
          label="열 간격"
          value={data.gap}
          options={GAP_OPTIONS}
          onChange={(value) => {
            if (value === 'none' || value === 'sm' || value === 'md' || value === 'lg') {
              onChange({ ...data, gap: value });
            }
          }}
        />
      </div>

      <div className="rounded-md border border-dashed border-slate-200 bg-slate-50/80 px-3 py-3 text-xs text-slate-600">
        자식 블록은 캔버스에서 레이아웃 내부(좌/우 컬럼)에 드래그하여 배치합니다.
      </div>
    </div>
  );
}
