'use client';

import { useRef } from 'react';

import { ClearableBlockTextarea, ClearableBlockTextInput } from '../../shared/ClearableFields';
import { type StudioPickedAsset,useStudioImageAssetPicker } from '../../StudioImageAssetPickerContext';
import type { BlockEditorProps } from '../../types';
import { getSimpleBlockDefinition, type SimpleBlockData, type SimpleBlockField } from './definitions';

import { Button, Select } from '@sunset/ui';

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

/** 선택한 DAM 자산을 필드 값에 반영한다(갤러리 줄 추가 / 주소 교체 / 파일 이름 채움). */
export function applyPickedAsset(
  data: SimpleBlockData,
  field: SimpleBlockField,
  picked: StudioPickedAsset,
  defaultLabel: string,
): SimpleBlockData {
  const pick = field.assetPick;
  if (pick == null) return data;
  if (pick.mode === 'append-line') {
    const alt = (picked.altText.trim() || picked.name.trim()).replaceAll('|', ' ');
    const line = alt.length > 0 ? `${picked.publishUrl} | ${alt}` : picked.publishUrl;
    const current = (data[field.key] ?? '').trim();
    return { ...data, [field.key]: current.length > 0 ? `${current}\n${line}` : line };
  }
  const next: Record<string, string> = { ...data, [field.key]: picked.publishUrl };
  if (pick.fillLabelKey != null) {
    const label = (data[pick.fillLabelKey] ?? '').trim();
    if (label.length === 0 || label === defaultLabel) {
      next[pick.fillLabelKey] = picked.name;
    }
  }
  return next;
}

const ASSET_PICK_BUTTON_LABEL: Readonly<Record<string, string>> = {
  image: '이미지 자산에서 선택',
  video: '동영상 자산에서 선택',
  file: '파일 자산에서 선택',
};

export function createSimpleBlockEditor(type: string) {
  const def = getSimpleBlockDefinition(type);
  return function SimpleBlockEditor({ data, onChange }: BlockEditorProps<SimpleBlockData>) {
    const assetPicker = useStudioImageAssetPicker();
    const dataRef = useRef(data);
    dataRef.current = data;
    return (
      <div className="space-y-4">
        {def.fields.map((field) => (
          <div key={field.key} className="space-y-1">
            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-600">{field.label}</span>
              <FieldControl field={field} value={data[field.key] ?? ''}
                onValueChange={(next) => onChange({ ...data, [field.key]: next })} />
            </label>
            {field.assetPick == null || assetPicker?.pickAsset == null ? null : (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  const pickAsset = assetPicker.pickAsset;
                  const pick = field.assetPick;
                  if (pickAsset == null || pick == null) return;
                  void (async () => {
                    const picked = await pickAsset(pick.kind);
                    if (picked == null) return;
                    const fillKey = pick.fillLabelKey;
                    // eslint-disable-next-line security/detect-object-injection -- fillKey는 블록 정의의 고정 리터럴이다.
                    const defaultLabel = fillKey == null ? '' : (def.defaults[fillKey] ?? '');
                    onChange(applyPickedAsset(dataRef.current, field, picked, defaultLabel));
                  })();
                }}
              >
                {ASSET_PICK_BUTTON_LABEL[field.assetPick.kind] ?? '자산에서 선택'}
              </Button>
            )}
            {field.help == null ? null : <span className="block text-xs leading-relaxed text-slate-500">{field.help}</span>}
          </div>
        ))}
      </div>
    );
  };
}
