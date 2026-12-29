export type ContentDetail = {
  id?: number;
  title: string;
  slug?: string | null;
  createdAt: string;
  status?: string;
  serviceStatus?: string;
  workflowStatus?: string | null;
  publishedAt?: string | null;
  siteNodeId?: number | null;
  /** 사이트 노드 공개 경로(모듈 prefix). 전체 공개 URL은 `{siteNodePath}/{slug}` 형태. */
  siteNodePath?: string | null;
  /** §4: schemaVersion, page, blocks */
  metadata?: Record<string, unknown> | null;
};

export type ContentListItem = {
  id: number;
  title: string;
  slug?: string | null;
  createdAt: string;
  publishedAt?: string | null;
  siteNodePath?: string | null;
  /** 목록 API도 전체 metadata를 반환한다. 카드 요약 추출용. */
  metadata?: Record<string, unknown> | null;
};
