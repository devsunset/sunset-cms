export type SearchItem = {
  readonly id?: string | number;
  readonly title?: string;
  readonly body?: string;
  readonly contentText?: string;
  readonly status?: string;
  /** Elasticsearch 문서의 slug(문자열). */
  readonly slug?: string;
  readonly [key: string]: unknown;
};

export type SearchResultResponse = {
  readonly total: number;
  readonly page: number;
  readonly size: number;
  readonly items: SearchItem[];
};
