import type { ListStyle } from '../../../lib/binding-params';
import type { ScreenLocale } from '../../../lib/locale';
import type { ScreenBindingValues } from '../../../types';

export type DefaultContentItem = Readonly<{
  id: number;
  title: string;
  slug?: string | null;
  /** 콘텐츠가 붙은 사이트 노드 경로. 하위 노드 글 링크는 이 경로 기준이어야 한다. */
  siteNodePath?: string | null;
  createdAt: string;
  publishedAt?: string | null;
  /** 기사 행 요약·킥커·썸네일. 호출부가 metadata에서 추출해 넘긴다(없으면 숨김). */
  summary?: string;
  category?: string;
  ogImage?: string;
}>;

export type DefaultNodeContentsProps = Readonly<{
  path: string;
  nodeName?: string | null;
  total: number;
  listError?: string;
  contents: DefaultContentItem[];
  /** 사이트 노드 binding_params(제목·설명·목록 형태·페이지 크기 등). */
  bindingParams?: ScreenBindingValues;
  /** 템플릿 키가 정한 목록 형태. binding_params.listStyle이 우선한다. */
  listStyle?: ListStyle;
  /** 0부터 시작하는 현재 페이지. */
  page?: number;
  pageSize?: number;
  locale?: ScreenLocale;
  /** 언어별 메뉴 이름으로 이미 바꾼 제목(없으면 nodeName). */
  localizedNodeName?: string | null;
}>;
