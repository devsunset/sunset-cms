import type { ComponentType } from 'react';

import type { AnyStudioBlock, BlockRootProps } from './manifest';

export type HeadingBlockData = Readonly<{
  text: string;
  level: 2 | 3 | 4;
  align: 'left' | 'center' | 'right';
  variant: 'default' | 'accent';
}>;

export type QuoteBlockData = Readonly<{
  quote: string;
  cite: string;
  align: 'left' | 'center';
  variant: 'default' | 'emphasis';
}>;

export type RichTextBlockData = Readonly<{
  html: string;
}>;

export type LayoutRowData = Readonly<{
  ratio: '1:1' | '1:2' | '2:1';
  gap: 'none' | 'sm' | 'md' | 'lg';
  /**
   * 레이아웃 컨테이너 내부의 슬롯(좌/우 컬럼).
   * - 스튜디오 편집에서는 컬럼 단위로 드래그 앤 드롭을 지원한다.
   * - 렌더링 시에는 (left0,right0,left1,right1,...) 형태로 interleave 하여 2열 그리드에 배치한다.
   */
  columns: Readonly<{
    left: readonly AnyStudioBlock[];
    right: readonly AnyStudioBlock[];
  }>;
}>;

/** 자산 ID + 발행용 스토리지 UUID(32hex path segment; spec `{filekey}`). alt·캡션은 웹/모바일 각각 저장. */
export type ImageBlockData = Readonly<{
  webAssetId: number | null;
  mobileAssetId: number | null;
  webAlt: string;
  mobileAlt: string;
  webCaption: string;
  mobileCaption: string;
  webStorageUuid: string | null;
  mobileStorageUuid: string | null;
  /** Publish `GET /api/asset/{filekey}/{resource}` — original/resize/webp resource; else publish URL builder legacy fallback */
  webPublishResource?: string | null;
  mobilePublishResource?: string | null;
}>;

export type { SimpleBlockData } from './blocks/simple/definitions';

export type SerializedBlock<
  TType extends string = string,
  TData = unknown,
> = Readonly<{
  id: string;
  type: TType;
  data: TData;
}>;

/** 외부(앱)에서는 AnyStudioBlock 기반으로 다룬다. */
export type StudioBlock = AnyStudioBlock;

export type BlockViewProps<TData> = Readonly<{
  data: TData;
  blockId: string;
  /** 실제 루트 요소에 붙일 CSS 테마 키(클래스 + data-sunset-block). */
  rootProps?: BlockRootProps;
}>;

export type BlockEditorProps<TData> = Readonly<{
  data: TData;
  onChange: (next: TData) => void;
}>;

export type BlockComponentLoader<TProps> = () => Promise<ComponentType<TProps>>;

export type BlockDefinition<
  TType extends string = string,
  TData = unknown,
> = Readonly<{
  type: TType;
  label: string;
  description: string;
  icon:
    | 'heading'
    | 'quote'
    | 'richText'
    | 'layout'
    | 'image'
    | 'gallery'
    | 'video'
    | 'table'
    | 'list'
    | 'cta'
    | 'card'
    | 'accordion'
    | 'tabs'
    | 'divider'
    | 'code'
    | 'file'
    | 'banner'
    | 'quickLinks'
    | 'stats'
    | 'noticeList'
    | 'titleBanner';
  defaultData: () => TData;
  parseData: (input: unknown) => TData;
  /**
   * 스튜디오 아웃라인/목록 등에서 간단 요약을 만들 때 사용한다.
   * 새 블록 추가 시, `cms-author` 같은 소비 앱이 타입별 하드코딩을 하지 않도록 여기서 제공한다.
   */
  summarize?: (block: SerializedBlock<TType, TData>) => string;
  /** 스튜디오 블록 설정 모달 폭(앱에서 타입 하드코딩을 없애기 위한 메타) */
  editorModalSize?: 'md' | 'lg';
  /** 설정 모달 확인 가능 여부. 오류 문구를 반환하면 확인 버튼이 비활성화된다. */
  validateData?: (data: TData) => string | null;
  loadView: BlockComponentLoader<BlockViewProps<TData>>;
  loadEditor: BlockComponentLoader<BlockEditorProps<TData>>;
}>;
