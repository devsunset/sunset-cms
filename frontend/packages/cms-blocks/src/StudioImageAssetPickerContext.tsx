'use client';

import { createContext, useContext } from 'react';

/** 자산 선택 종류 — 갤러리=image, 동영상=video, 파일 다운로드=file */
export type StudioAssetKind = 'image' | 'video' | 'file';

/** DAM 자산 선택 결과. publishUrl은 공개 페이지에서 그대로 쓰는 `/assets/{uuid}/{파일명}` 경로다. */
export type StudioPickedAsset = Readonly<{
  id: number;
  publishUrl: string;
  /** 표시 이름(제목 또는 원본 파일명) */
  name: string;
  altText: string;
}>;

/** 콘텐츠 스튜디오 등 호스트 앱이 제공하면 Image·갤러리·동영상·파일 블록에「자산에서 선택」이 표시된다. */
export type StudioImageAssetPickerContextValue = Readonly<{
  pickImageAsset: () => Promise<number | null>;
  /** 종류별 자산 선택(갤러리·동영상·파일 블록용). 미제공 호스트에서는 버튼이 숨겨진다. */
  pickAsset?: (kind: StudioAssetKind) => Promise<StudioPickedAsset | null>;
}>;

export const StudioImageAssetPickerContext = createContext<StudioImageAssetPickerContextValue | null>(null);

export function useStudioImageAssetPicker(): StudioImageAssetPickerContextValue | null {
  return useContext(StudioImageAssetPickerContext);
}
