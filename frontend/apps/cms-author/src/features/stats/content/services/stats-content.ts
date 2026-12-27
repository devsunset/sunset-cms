import { toDateQuery } from '@/features/stats/content/services/date-range';
import type { ContentStatsFilterState, ContentStatsOverview } from '@/features/stats/content/types';

import { apiFetchJson } from '@sunset/api-common';

type ContentStatsPayload = Readonly<{
  totalCreated: number;
  totalPublished: number;
  pendingCount: number;
  rejectedCount: number;
  createdDaily: ReadonlyArray<{ statDate: string; count: number }>;
  publishedDaily: ReadonlyArray<{ statDate: string; count: number }>;
  statusDistribution: ReadonlyArray<{ key: string; label: string; value: number }>;
  workflowStatusDistribution: ReadonlyArray<{ key: string; label: string; value: number }>;
  typeRows: ReadonlyArray<{
    templateLabel: string;
    createdCount: number;
    publishedCount: number;
    pendingCount: number;
  }>;
  taxonomyHierarchyRows: ReadonlyArray<{
    groupName: string;
    taxonomyPath: string;
    createdCount: number;
    publishedCount: number;
    pendingCount: number;
    publishRate: number;
    pendingRate: number;
  }>;
}>;

const CONTENT_STATUS_CARD_ORDER = [
  { key: 'UNPUBLISHED', label: '미발행' },
  { key: 'PUBLISHED', label: '발행' },
  { key: 'ARCHIVED', label: '보관' },
] as const;
const WORKFLOW_STATUS_ORDER = [
  { key: 'DRAFT', label: '초안' },
  { key: 'PENDING_APPROVAL', label: '승인 대기' },
  { key: 'APPROVED', label: '승인' },
  { key: 'REJECTED', label: '반려' },
] as const;

function safeNum(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : 0;
}

function normalizeTemplateLabel(value: unknown): string {
  const text = typeof value === 'string' ? value.trim() : '';
  if (text.length === 0 || text.toLowerCase() === 'undefined') {
    return '템플릿 미사용';
  }
  return text;
}

export async function fetchContentStatsOverview(filter: ContentStatsFilterState): Promise<ContentStatsOverview> {
  const { from, to } = toDateQuery(filter);
  const qs = new URLSearchParams({ from, to });
  const res = await apiFetchJson<ContentStatsPayload>(`/api/admin/stats/content/overview?${qs.toString()}`, {
    credentials: 'same-origin',
  });
  if (!res.success || res.data == null) {
    throw new Error(res.message || '콘텐츠 통계 데이터를 불러오지 못했습니다.');
  }
  const totalCreated = safeNum(res.data.totalCreated);
  const pendingCount = safeNum(res.data.pendingCount);
  const rejectedCount = safeNum(res.data.rejectedCount);
  const statusMap = new Map<string, { label: string; value: number }>();
  for (const row of res.data.statusDistribution ?? []) {
    statusMap.set(row.key, {
      label: row.label,
      value: safeNum(row.value),
    });
  }

  const distribution = CONTENT_STATUS_CARD_ORDER.map((status) => {
    const mapped = statusMap.get(status.key);
    return {
      key: status.key,
      label: mapped?.label ?? status.label,
      value: mapped?.value ?? 0,
    };
  });
  const workflowStatusMap = new Map<string, { label: string; value: number }>();
  for (const row of res.data.workflowStatusDistribution ?? []) {
    workflowStatusMap.set(row.key, {
      label: row.label,
      value: safeNum(row.value),
    });
  }
  const workflowDistribution = WORKFLOW_STATUS_ORDER.map((status) => {
    const mapped = workflowStatusMap.get(status.key);
    return {
      key: status.key,
      label: mapped?.label ?? status.label,
      value: mapped?.value ?? 0,
    };
  });

  const distributionCards = distribution.map((row) => {
    let tone: 'green' | 'orange' | 'slate' = 'slate';
    if (row.key === 'PUBLISHED') {
      tone = 'green';
    } else if (row.key === 'UNPUBLISHED') {
      tone = 'orange';
    }
    return {
      title: row.label,
      value: row.value.toLocaleString('ko-KR'),
      changeLabel: '',
      tone,
      iconKey: row.key === 'PUBLISHED' ? 'file' : 'warning',
    } as const;
  });

  const kpis = [
    {
      title: '총 생성',
      value: totalCreated.toLocaleString('ko-KR'),
      changeLabel: '',
      tone: 'blue',
      iconKey: 'file',
    },
    {
      title: '승인 대기',
      value: pendingCount.toLocaleString('ko-KR'),
      changeLabel: '',
      tone: 'orange',
      iconKey: 'warning',
    },
    {
      title: '반려',
      value: rejectedCount.toLocaleString('ko-KR'),
      changeLabel: '',
      tone: 'purple',
      iconKey: 'warning',
    },
    ...distributionCards,
  ] as const;
  return {
    kpis,
    createdDaily: (res.data.createdDaily ?? []).map((row) => ({
      statDate: row.statDate,
      count: safeNum(row.count),
    })),
    publishedDaily: (res.data.publishedDaily ?? []).map((row) => ({
      statDate: row.statDate,
      count: safeNum(row.count),
    })),
    statusDistribution: distribution,
    workflowStatusDistribution: workflowDistribution,
    typeRows: (res.data.typeRows ?? []).map((row) => ({
      templateLabel: normalizeTemplateLabel(row.templateLabel),
      createdCount: safeNum(row.createdCount),
      publishedCount: safeNum(row.publishedCount),
      pendingCount: safeNum(row.pendingCount),
    })),
    taxonomyHierarchyRows: (res.data.taxonomyHierarchyRows ?? []).map((row) => ({
      groupName: row.groupName,
      taxonomyPath: row.taxonomyPath,
      createdCount: safeNum(row.createdCount),
      publishedCount: safeNum(row.publishedCount),
      pendingCount: safeNum(row.pendingCount),
      publishRate: safeNum(row.publishRate),
      pendingRate: safeNum(row.pendingRate),
    })),
  };
}

