'use client';

import { Children, type ReactNode } from 'react';

import {
  DatetimeLocalField,
  SelectField,
} from '@/shared/components/FilterControls';
import { PageSizeSearchRow } from '@/shared/components/ListPaging';
import { SystemFilterPanel } from '@/shared/components/SystemFilterPanel';
import { IconRotateCcw, IconSearch } from '@/shared/components/ui-icons';

import { Button, cn } from '@sunset/ui';

export function StatsFilterPanel({
  presetOptions,
  preset,
  from,
  to,
  extraControls,
  onChangePreset,
  onChangeFrom,
  onChangeTo,
  onSearch,
  onReset,
}: Readonly<{
  presetOptions: readonly { value: string; label: string }[];
  preset: string;
  from: string;
  to: string;
  extraControls?: ReactNode;
  onChangePreset: (v: string) => void;
  onChangeFrom: (v: string) => void;
  onChangeTo: (v: string) => void;
  onSearch: () => void;
  onReset: () => void;
}>) {
  const customEnabled = preset === 'custom';
  const extraCount = Children.toArray(extraControls).length;
  const placeButtonsOnSameRow = 3 + extraCount <= 5;
  const buttonSlotClass = placeButtonsOnSameRow
    ? 'md:col-span-3 md:col-start-1 lg:col-span-1 lg:col-start-6'
    : 'md:col-span-3 md:col-start-1 lg:col-span-1 lg:col-start-6 lg:row-start-2';

  return (
    <SystemFilterPanel onEnterSearch={onSearch}>
      <div className="grid grid-cols-1 items-end gap-2 md:grid-cols-3 lg:grid-cols-6">
        <SelectField
          label="기간"
          value={preset}
          options={presetOptions}
          onChange={onChangePreset}
        />
        <div className={cn(!customEnabled && 'pointer-events-none opacity-60')}>
          <DatetimeLocalField
            label="시작"
            value={from}
            onChange={onChangeFrom}
          />
        </div>
        <div className={cn(!customEnabled && 'pointer-events-none opacity-60')}>
          <DatetimeLocalField
            label="종료"
            value={to}
            onChange={onChangeTo}
            timePreset="end"
          />
        </div>
        {extraControls}
        {placeButtonsOnSameRow ? (
          <div
            className={cn(
              'flex w-full items-end justify-end gap-2',
              buttonSlotClass,
            )}
          >
            <Button
              type="button"
              variant="outline"
              className="rounded-md"
              onClick={onReset}
            >
              <IconRotateCcw className="mr-1" />
              초기화
            </Button>
            <Button
              type="submit"
              className="!bg-primary !text-primary-foreground focus-visible:ring-ring/50 rounded-md !border-0 hover:brightness-110"
            >
              <IconSearch className="mr-1 !text-white" />
              조회
            </Button>
          </div>
        ) : (
          <PageSizeSearchRow
            variant="system"
            onReset={onReset}
            inline
            className={cn(buttonSlotClass)}
          />
        )}
      </div>
    </SystemFilterPanel>
  );
}
