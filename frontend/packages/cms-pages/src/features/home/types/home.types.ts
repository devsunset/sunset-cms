export type HomeContentItem = Readonly<{
  id: number;
  title: string;
  slug: string | null;
  createdAt: string | null;
  publishedAt?: string | null;
  siteNodePath?: string | null;
  /** 목록 API metadata에서 추출한 카드 요약(없으면 빈 문자열). */
  summary: string;
}>;
