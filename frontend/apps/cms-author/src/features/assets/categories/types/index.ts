export type AssetCategoryItem = Readonly<{
  id: number;
  code: string;
  name: string;
  description?: string | null;
  sortOrder?: number | null;
  active: boolean;
  /** 연결된 자산 수(휴지통 포함). 0보다 크면 삭제할 수 없다. */
  assetCount: number;
  updatedAt?: string | null;
}>;

export type AssetCategoryWriteRequest = Readonly<{
  code: string;
  name: string;
  description?: string | null;
  sortOrder?: number | null;
  active: boolean;
}>;

export type AssetCategoryListFilter = Readonly<{
  q?: string;
  active?: string;
  sortBy?: string;
  sortDir?: string;
}>;
