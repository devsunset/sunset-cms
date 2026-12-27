export type SiteNode = Readonly<{
  id: number;
  parentId: number | null;
  name: string;
  slugSegment: string;
  path: string;
  nodeRole: string;
  bindingType: string;
  bindingRef: string | null;
  bindingParams: Record<string, unknown> | null;
  status: string;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}>;

export type SiteNodeUpsertRequest = Readonly<{
  parentId: number | null;
  name: string;
  slugSegment: string;
  nodeRole: 'FOLDER' | 'LEAF_CMS' | 'LEAF_MODULE';
  bindingType: 'NONE' | 'CMS_CONTENT' | 'APP_SCREEN';
  bindingRef: string | null;
  bindingParams: Record<string, unknown> | null;
  status: 'ACTIVE' | 'INACTIVE';
  sortOrder: number;
}>;

export type SiteNodeDeleteCheck = Readonly<{
  nodeId: number;
  nodeName: string;
  deletable: boolean;
  reason: string | null;
  descendantsCount: number;
  linkedContentsCount: number;
}>;
