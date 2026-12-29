export type DefaultContentItem = Readonly<{
  id: number;
  title: string;
  slug?: string | null;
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
}>;
