import type { ComponentType, ReactNode } from 'react';

/**
 * `cms-blocks/src/blocks/<key>/manifest.ts`가 반드시 제공해야 하는 단일 진실(SSOT) 계약.
 *
 * - Studio(Author 편집)용: editor/view + default/parse/summarize
 * - Publish/Preview/Diff 공용(Content blocks)용: parse + view + placeholder + diff signature
 *
 * 생성기(codegen)는 이 파일의 타입을 기준으로 `src/generated/*`를 만든다.
 */

export type SanitizeHtmlFn = (html: string) => string;

export type AnyStudioBlock = Readonly<{
  id: string;
  type: string;
  data: unknown;
}>;

export type AnyContentBlock = Readonly<{
  id: string;
  type: string;
  data: unknown;
}>;

/**
 * CSS 테마 블록 루트 계약. 렌더러가 래퍼 div를 씌우지 않고 이 속성을
 * 뷰의 실제 루트 요소(카드 article, CTA section 등)에 붙인다. 래퍼와
 * 안쪽 요소가 각각 테두리·패딩을 가지면 테마 적용 시 이중으로 보이므로,
 * 모든 뷰는 루트 요소에 `blockRootAttrs(rootProps, 자체클래스)`를 펼쳐야 한다.
 */
export type BlockRootProps = Readonly<{
  className: string;
  'data-sunset-block': string;
}>;

export type ContentBlockViewProps = Readonly<{
  block: AnyContentBlock;
  sanitizeHtml?: SanitizeHtmlFn;
  /** 실제 루트 요소에 붙일 CSS 테마 키(클래스 + data-sunset-block). */
  rootProps?: BlockRootProps;
  /**
   * 레이아웃/중첩 블록용. leaf block은 사용하지 않아도 된다.
   * - `LAYOUT_ROW` 같은 컨테이너는 자식 블록을 렌더해야 하므로 필요.
   */
  renderChild?: (child: AnyContentBlock) => ReactNode;
}>;

export type StudioBlockViewProps<TData> = Readonly<{
  data: TData;
  blockId: string;
  /** 실제 루트 요소에 붙일 CSS 테마 키(클래스 + data-sunset-block). */
  rootProps?: BlockRootProps;
}>;

export type StudioBlockEditorProps<TData> = Readonly<{
  data: TData;
  onChange: (next: TData) => void;
}>;

export type ComponentLoader<TProps> = () => Promise<ComponentType<TProps>>;

export type ContentParseContext = Readonly<{
  /** nested blocks (`LAYOUT_ROW` children 등) 파싱에 사용 */
  parseChild: (raw: unknown) => AnyContentBlock | null;
  /** metadata에 id가 없거나 잘못된 경우 */
  newBlockId: () => string;
}>;

export type ContentBlockParser = (args: {
  readonly id: string;
  readonly data: Record<string, unknown>;
  readonly ctx: ContentParseContext;
}) => AnyContentBlock | null;

export type ContentPlaceholderFactory = (args: {
  readonly id: string;
  readonly ctx: ContentParseContext;
}) => AnyContentBlock;

export type DiffSignatureFactory = (block: AnyContentBlock) => unknown;

export type ContentViewLoaders = Readonly<{
  /**
   * Publish(SSR)·Author preview·Diff 공용 기본 renderer.
   * Server Component로 동작할 수 있어야 한다.
   */
  loadServer: ComponentLoader<ContentBlockViewProps>;
  /**
   * 브라우저 전용 API가 필요한 경우만 제공(예: 지도/차트/슬라이더).
   * 없으면 server view만 사용한다.
   */
  loadClient?: ComponentLoader<ContentBlockViewProps>;
}>;

export type StudioDefinition<TData> = Readonly<{
  defaultData: () => TData;
  parseData: (input: unknown) => TData;
  summarize?: (
    block: Readonly<{ id: string; type: string; data: TData }>,
  ) => string;
  editorModalSize?: 'md' | 'lg';
  validateData?: (data: TData) => string | null;
  loadView: ComponentLoader<StudioBlockViewProps<TData>>;
  loadEditor: ComponentLoader<StudioBlockEditorProps<TData>>;
  /**
   * 캔버스 복제(duplicate) 규칙. 중첩 블록이 있는 타입은 반드시 재귀적으로 새 id를 부여해야 한다.
   */
  duplicate: (args: {
    readonly block: Readonly<{ id: string; type: string; data: TData }>;
    readonly createId: () => string;
    readonly duplicateChild: (child: AnyStudioBlock) => AnyStudioBlock;
  }) => AnyStudioBlock;
  /**
   * Studio 블록을 publish/preview용 ContentBlock으로 변환한다.
   * - 예: `LAYOUT_ROW`는 자식 변환을 포함.
   */
  toContentBlockForPreview: (args: {
    readonly block: Readonly<{ id: string; type: string; data: TData }>;
    readonly toChild: (studio: AnyStudioBlock) => AnyContentBlock;
  }) => AnyContentBlock;
  /**
   * Studio 빈값/템플릿 프리뷰 등에 사용되는 placeholder를 제공한다(필수).
   * - 콘텐츠 타입 템플릿, 블록 팔레트, 신규 블록 삽입 직후 등의 UX 통일에 사용.
   */
  placeholderData: () => TData;
}>;

export type BlockManifest = Readonly<{
  /** 식별자(Studio type 및 metadata.blocks type 문자열과 동일하게 유지) */
  type: string;
  /** 팔레트/목록/문서용 메타 */
  label: string;
  description: string;
  /**
   * preview/diff에서 “이 블록이 데이터가 없을 때” 표시할 대표 블록(필수).
   * - publish 실페이지에는 사용하지 않지만, preview/템플릿/팔레트에서 일관된 동작을 위해 필수화.
   */
  createContentPlaceholder: ContentPlaceholderFactory;
  /**
   * diff 비교를 위한 서명 생성(필수).
   * - placeholder 적용 여부/순서 등에 영향을 받지 않도록 각 블록이 정규화 전략을 제공한다.
   */
  diffSignature: DiffSignatureFactory;
  /** metadata.blocks → ContentBlock 파싱(필수) */
  parseContentBlock: ContentBlockParser;
  /** publish/preview/diff 공용 view 로더(필수) */
  views: ContentViewLoaders;
  /**
   * Studio(Author 편집)에서만 필요한 정의(해당 블록이 Studio에서 편집 가능한 경우 필수).
   * - content-only 블록(LEAD/DIVIDER 등)은 studio가 없을 수 있다.
   */
  studio?: StudioDefinition<any>;
}>;
