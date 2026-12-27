export interface ContentTypesBlockDto {
  id: number;
  sortOrder: number;
  blockType: string;
  blockData: Record<string, unknown>;
}

export interface ContentTypesSummary {
  id: number;
  code: string;
  name: string;
  /** 목록 검색용 — 서버 요약 조회에 포함 */
  description: string | null;
  status: string;
  updatedAt: string;
  linkedContentCount: number;
  blockTypes: string[] | null;
  blockCount: number | null;
}

export interface ContentTypesDetail {
  id: number;
  code: string;
  name: string;
  description: string | null;
  status: string;
  createdAt: string;
  updatedAt: string;
  blocks: ContentTypesBlockDto[];
}

export interface ContentTypesBlockWriteDto {
  sortOrder: number;
  blockType: string;
  blockData: Record<string, unknown>;
}

export interface ContentTypesCreateBody {
  name: string;
  description?: string | null;
  status: string;
  blocks: ContentTypesBlockWriteDto[];
}

export interface ContentTypesUpdateBody {
  name: string;
  description?: string | null;
  status: string;
  blocks: ContentTypesBlockWriteDto[];
}
