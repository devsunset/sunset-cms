export type TaxonomyGroup = {
  id: number;
  code: string;
  name: string;
  description: string | null;
  enabled: boolean;
  sortOrder: number;
  createdAt?: string | null;
  updatedAt?: string | null;
};

export type TaxonomyTreeNode = {
  id: number;
  groupId: number;
  parentId: number | null;
  code: string;
  name: string;
  enabled: boolean;
  sortOrder: number;
  childCount: number;
};

export type TaxonomyNodeUpsert = {
  code: string;
  name: string;
  description?: string | null;
  enabled: boolean;
  sortOrder: number;
};

