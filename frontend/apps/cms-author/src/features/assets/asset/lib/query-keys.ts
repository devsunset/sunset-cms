'use client';

export type AssetListQueryKeyParams = Readonly<{
  page: number;
  size: number;
  groupCode?: string;
  deptCode?: string;
  year?: string;
  month?: string;
  day?: string;
  q?: string;
  mimeType?: string;
  fileType?: string;
  approvalStatus?: string;
  uploadedBy?: number;
  uploadedDateFrom?: string;
  uploadedDateTo?: string;
  createdAtFrom?: string;
  createdAtTo?: string;
  modifiedAtFrom?: string;
  modifiedAtTo?: string;
  sortBy?: string;
  sortDir?: string;
}>;

export type AssetFacetQueryKeyParams = Readonly<{
  groupCode?: string;
  deptCode?: string;
  year?: string;
  month?: string;
  day?: string;
  q?: string;
  mimeType?: string;
  fileType?: string;
  approvalStatus?: string;
  uploadedBy?: number;
  uploadedDateFrom?: string;
  uploadedDateTo?: string;
  createdAtFrom?: string;
  createdAtTo?: string;
  modifiedAtFrom?: string;
  modifiedAtTo?: string;
}>;

export const assetsKeys = {
  root: () => ['author-assets'] as const,
  facetsRoot: () => ['author-asset-facets'] as const,
  trashRoot: () => ['author-assets-trash'] as const,

  list: (p: AssetListQueryKeyParams) =>
    [
      'author-assets',
      p.page,
      p.size,
      p.groupCode ?? '',
      p.deptCode ?? '',
      p.year ?? '',
      p.month ?? '',
      p.day ?? '',
      p.q ?? '',
      p.mimeType ?? '',
      p.fileType ?? '',
      p.approvalStatus ?? '',
      p.uploadedBy ?? '',
      p.uploadedDateFrom ?? '',
      p.uploadedDateTo ?? '',
      p.createdAtFrom ?? '',
      p.createdAtTo ?? '',
      p.modifiedAtFrom ?? '',
      p.modifiedAtTo ?? '',
      p.sortBy ?? '',
      p.sortDir ?? '',
    ] as const,

  facets: (p: AssetFacetQueryKeyParams) =>
    [
      'author-asset-facets',
      p.groupCode ?? '',
      p.deptCode ?? '',
      p.year ?? '',
      p.month ?? '',
      p.day ?? '',
      p.q ?? '',
      p.mimeType ?? '',
      p.fileType ?? '',
      p.approvalStatus ?? '',
      p.uploadedBy ?? '',
      p.uploadedDateFrom ?? '',
      p.uploadedDateTo ?? '',
      p.createdAtFrom ?? '',
      p.createdAtTo ?? '',
      p.modifiedAtFrom ?? '',
      p.modifiedAtTo ?? '',
    ] as const,

  folders: () => ['author-assets-folders'] as const,
  trash: (p: AssetListQueryKeyParams) =>
    [
      'author-assets-trash',
      p.page,
      p.size,
      p.groupCode ?? '',
      p.deptCode ?? '',
      p.year ?? '',
      p.month ?? '',
      p.day ?? '',
      p.q ?? '',
      p.mimeType ?? '',
      p.fileType ?? '',
      p.approvalStatus ?? '',
      p.uploadedBy ?? '',
      p.uploadedDateFrom ?? '',
      p.uploadedDateTo ?? '',
      p.createdAtFrom ?? '',
      p.createdAtTo ?? '',
      p.modifiedAtFrom ?? '',
      p.modifiedAtTo ?? '',
      p.sortBy ?? '',
      p.sortDir ?? '',
    ] as const,

  versions: (assetId: number) => ['author-asset-versions', assetId] as const,
  metadataSchema: (mimeType: string) => ['author-asset-metadata-schema', mimeType] as const,
  accessibleGroups: () => ['author-assets-accessible-groups'] as const,
  approvalLogs: (assetId: number) => ['asset-approval-logs', assetId] as const,
} as const;

