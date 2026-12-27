export type GroupRow = Readonly<{
  id: number;
  /** 공통 코드 분류(그룹사·테넌트 = GROUP) */
  category: string;
  code: string;
  name: string;
  description: string | null;
  enabled: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}>;
