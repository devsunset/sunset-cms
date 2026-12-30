import type { AssetFacetItem, AssetUploadedDateRangeBucket } from '@/features/assets/asset/services/assets';
import type { DeployQueueSummaryResponse } from '@/features/content/deploy/types';

import { apiFetchJson } from '@sunset/api-common';

type DashboardAssetFacets = Readonly<{
  approvalStatus: AssetFacetItem[];
  fileType: AssetFacetItem[];
  mimeTypeTopN: AssetFacetItem[];
  uploadedDateRangeBuckets: AssetUploadedDateRangeBucket[];
  fileExtensionTopN: AssetFacetItem[];
}>;

export type DashboardAssetBundle = Readonly<{
  facets: DashboardAssetFacets;
  totalAssets: number;
}>;

export type DashboardContentBundle = Readonly<{
  totalContents: number;
  pendingApprovals: number;
  serviceStatusCounts: Readonly<{
    UNPUBLISHED: number;
    PUBLISHED: number;
    ARCHIVED: number;
  }>;
  workflowStatusCounts: Readonly<{
    DRAFT: number;
    EDITING_IN_PROGRESS: number;
    APPLIED: number;
  }>;
}>;

export type DashboardUserBreakdown = Readonly<{
  totalUsers: number;
  byAccountStatus: ReadonlyArray<{ key: string; label: string; value: number }>;
  byRoleName: ReadonlyArray<{ key: string; label: string; value: number }>;
}>;

export type DashboardContentTemplateOverview = Readonly<{
  totalTemplates: number;
  activeTemplates: number;
  draftTemplates: number;
  templatedContents: number;
}>;

export type DashboardContentTaxonomyOverview = Readonly<{
  totalGroups: number;
  enabledGroups: number;
  totalNodes: number;
  mappedContents: number;
}>;

type DashboardOverviewPayload = Readonly<{
  assetsOverview: DashboardAssetBundle;
  contentOverview: DashboardContentOverviewApi;
  usersBreakdown: {
    totalUsers: number;
    byAccountStatus: ReadonlyArray<{ key: string; label: string; value: number }>;
    byRoleName: ReadonlyArray<{ key: string; label: string; value: number }>;
  };
  deployQueueSummary: DeployQueueSummaryResponse;
  myDeployRequestsTotal: number;
  inboxUnreadCount: number;
  contentTemplateOverview: DashboardContentTemplateOverview;
  contentTaxonomyOverview: DashboardContentTaxonomyOverview;
  contentCreatedDaily: DashboardDailyCountResponse[];
  assetsRegisteredDaily: DashboardDailyCountResponse[];
  contentViewsDaily: DashboardDailyCountResponse[];
}>;

export type DashboardOverviewBundle = Readonly<{
  assets: DashboardAssetBundle;
  content: DashboardContentBundle;
  users: DashboardUserBreakdown;
  deploySummary: DeployQueueSummaryResponse;
  myDeployRequestsTotal: number;
  inboxUnreadCount: number;
  contentTemplateOverview: DashboardContentTemplateOverview;
  contentTaxonomyOverview: DashboardContentTaxonomyOverview;
  contentCreatedDaily: DashboardDailyCountResponse[];
  assetsRegisteredDaily: DashboardDailyCountResponse[];
  contentViewsDaily: DashboardDailyCountResponse[];
}>;

/** Author {@code DashboardDailyCountResponse} JSON */
export type DashboardDailyCountResponse = Readonly<{
  statDate: string;
  count: number;
}>;

type CountMap = Readonly<Record<string, number>>;

type DashboardContentOverviewApi = Readonly<{
  totalContents: number;
  pendingApprovals: number;
  serviceStatusCounts: CountMap;
  workflowStatusCounts: CountMap;
}>;

/**
 * 대시보드 워크플로우 3분류(초안/수정중/반영완료)에서 "수정중"으로 묶는 워크플로 상태 코드.
 * 목록의 workflowStatusLabel 기본 분기(미정의 코드 → 수정중)와 동일 기준.
 */
const EDITING_LIKE_WORKFLOW_KEYS = [
  'EDITING_IN_PROGRESS',
  'PENDING_APPROVAL',
  'REJECTED',
  'SCHEDULED',
  'MERGED',
  'SUPERSEDED',
  'CANCELLED',
] as const;

function num(m: CountMap | undefined, k: string): number {
  if (m == null) {
    return 0;
  }
  const entry = Object.entries(m).find(([key]) => key === k);
  const v = entry?.[1];
  return typeof v === 'number' && Number.isFinite(v) ? v : 0;
}

function sumWorkflowEditingLike(m: CountMap | undefined): number {
  if (m == null) {
    return 0;
  }
  return EDITING_LIKE_WORKFLOW_KEYS.reduce((acc, key) => acc + num(m, key), 0);
}

function toContentBundle(raw: DashboardContentOverviewApi): DashboardContentBundle {
  const s = raw.serviceStatusCounts;
  const w = raw.workflowStatusCounts;
  return {
    totalContents: raw.totalContents,
    pendingApprovals: raw.pendingApprovals,
    serviceStatusCounts: {
      UNPUBLISHED: num(s, 'UNPUBLISHED'),
      PUBLISHED: num(s, 'PUBLISHED'),
      ARCHIVED: num(s, 'ARCHIVED'),
    },
    workflowStatusCounts: {
      DRAFT: num(w, 'DRAFT'),
      EDITING_IN_PROGRESS: sumWorkflowEditingLike(w),
      APPLIED: num(w, 'APPLIED'),
    },
  };
}

function toUserBreakdown(raw: {
  totalUsers: number;
  byAccountStatus: ReadonlyArray<{ key: string; label: string; value: number }>;
  byRoleName: ReadonlyArray<{ key: string; label: string; value: number }>;
}): DashboardUserBreakdown {
  return {
    totalUsers: raw.totalUsers,
    byAccountStatus: raw.byAccountStatus.map((r) => ({
      key: r.key,
      label: r.label,
      value: typeof r.value === 'number' && Number.isFinite(r.value) ? r.value : 0,
    })),
    byRoleName: raw.byRoleName.map((r) => ({
      key: r.key,
      label: r.label,
      value: typeof r.value === 'number' && Number.isFinite(r.value) ? r.value : 0,
    })),
  };
}

export async function fetchDashboardOverview(): Promise<DashboardOverviewBundle> {
  const res = await apiFetchJson<DashboardOverviewPayload>('/api/admin/dashboard/overview', {
    credentials: 'same-origin',
  });
  if (!res.success || res.data == null) {
    throw new Error(res.message || '대시보드 통합 데이터를 불러오지 못했습니다.');
  }
  return {
    assets: res.data.assetsOverview,
    content: toContentBundle(res.data.contentOverview),
    users: toUserBreakdown(res.data.usersBreakdown),
    deploySummary: res.data.deployQueueSummary,
    myDeployRequestsTotal:
      typeof res.data.myDeployRequestsTotal === 'number' && Number.isFinite(res.data.myDeployRequestsTotal)
        ? res.data.myDeployRequestsTotal
        : 0,
    inboxUnreadCount:
      typeof res.data.inboxUnreadCount === 'number' && Number.isFinite(res.data.inboxUnreadCount)
        ? res.data.inboxUnreadCount
        : 0,
    contentTemplateOverview: res.data.contentTemplateOverview,
    contentTaxonomyOverview: res.data.contentTaxonomyOverview,
    contentCreatedDaily: res.data.contentCreatedDaily ?? [],
    assetsRegisteredDaily: res.data.assetsRegisteredDaily ?? [],
    contentViewsDaily: res.data.contentViewsDaily ?? [],
  };
}
