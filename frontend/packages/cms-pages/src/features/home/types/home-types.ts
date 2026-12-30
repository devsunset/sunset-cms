export type HomeContentItem = Readonly<{
  id: number;
  title: string;
  slug: string | null;
  createdAt: string | null;
  publishedAt?: string | null;
  siteNodePath?: string | null;
  /** 목록 API metadata에서 추출한 카드 요약(없으면 빈 문자열). */
  summary: string;
  /** metadata ogImage(없으면 빈 문자열). 있을 때만 썸네일을 표시한다. */
  ogImage: string;
}>;

/** 공개 상단 메뉴(실데이터). 홈 빠른 메뉴 타일에 쓴다. */
export type HomeMenuItem = Readonly<{
  id: number;
  name: string;
  path: string;
  nameI18n?: Record<string, unknown> | null;
}>;
