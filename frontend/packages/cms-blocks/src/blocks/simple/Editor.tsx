'use client';

import { ClearableBlockTextarea, ClearableBlockTextInput } from '../../shared/ClearableFields';
import type { BlockEditorProps } from '../../types';
import { getSimpleBlockDefinition, type SimpleBlockData, type SimpleBlockField } from './definitions';

import { Select } from '@sunset/ui';

type FieldControlProps = Readonly<{
  field: SimpleBlockField;
  value: string;
  onValueChange: (next: string) => void;
}>;

function FieldControl({ field, value, onValueChange }: FieldControlProps) {
  if (field.kind === 'select') {
    return (
      <Select aria-label={field.label} value={value}
        onChange={(e) => onValueChange(e.target.value)}
        className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm">
        {(field.options ?? []).map((opt) => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
      </Select>
    );
  }
  if (field.kind === 'text') {
    return (
      <ClearableBlockTextInput value={value} placeholder={field.placeholder}
        clearLabel={`${field.label} 지우기`} onValueChange={onValueChange} />
    );
  }
  return (
    <ClearableBlockTextarea value={value} placeholder={field.placeholder}
      clearLabel={`${field.label} 지우기`} rows={field.kind === 'lines' ? 6 : 4}
      onValueChange={onValueChange} />
  );
}

export function createSimpleBlockEditor(type: string) {
  const def = getSimpleBlockDefinition(type);
  return function SimpleBlockEditor({ data, onChange }: BlockEditorProps<SimpleBlockData>) {
    return (
      <div className="space-y-4">
        {def.fields.map((field) => (
          <label key={field.key} className="block space-y-1">
            <span className="text-xs font-medium text-slate-600">{field.label}</span>
            <FieldControl field={field} value={data[field.key] ?? ''}
              onValueChange={(next) => onChange({ ...data, [field.key]: next })} />
            {field.help == null ? null : <span className="block text-xs leading-relaxed text-slate-500">{field.help}</span>}
          </label>
        ))}
      </div>
    );
  };
}
