'use client';

import { createContext, useContext } from 'react';

/** 콘텐츠 스튜디오 등 호스트 앱이 제공하면 Image 블록에「자산에서 찾기」가 표시된다. */
export type StudioImageAssetPickerContextValue = Readonly<{
  pickImageAsset: () => Promise<number | null>;
}>;

export const StudioImageAssetPickerContext = createContext<StudioImageAssetPickerContextValue | null>(null);

export function useStudioImageAssetPicker(): StudioImageAssetPickerContextValue | null {
  return useContext(StudioImageAssetPickerContext);
}
