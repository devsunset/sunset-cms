import { toDateQuery } from '@/features/stats/content-usage/services/date-range';
import type { ContentUsageStatsFilterState, ContentUsageStatsOverview } from '@/features/stats/content-usage/types';

import { apiFetchJson } from '@sunset/api-common';

type ContentUsageStatsPayload = Readonly<{
  totalViewsInRange: number;
  viewedContentCount: number;
  averageDailyViews: number;
  peakDailyViews: number;
  viewsDaily: ReadonlyArray<{ statDate: string; count: number }>;
  referrerDistribution: ReadonlyArray<{ key: string; label: string; value: number }>;
  deviceDistribution: ReadonlyArray<{ key: string; label: string; value: number }>;
  mobileDistribution: ReadonlyArray<{ key: string; label: string; value: number }>;
  templateViewDistribution: ReadonlyArray<{ key: string; label: string; value: number }>;
  taxonomyGroupViewDistribution: ReadonlyArray<{ key: string; label: string; value: number }>;
  taxonomyPathViewDistribution: ReadonlyArray<{ key: string; label: string; value: number }>;
  topContentRows: ReadonlyArray<{
    contentId: number;
    contentTitle: string;
    totalViews: number;
    averageViewsPerDay: number;
  }>;
}>;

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

export async function fetchContentUsageStatsOverview(
  filter: ContentUsageStatsFilterState,
): Promise<ContentUsageStatsOverview> {
  const { from, to } = toDateQuery(filter);
  const qs = new URLSearchParams({ from, to });
  const res = await apiFetchJson<ContentUsageStatsPayload>(`/api/admin/stats/content-usage/overview?${qs.toString()}`, {
    credentials: 'same-origin',
  });
  if (!res.success || res.data == null) {
    throw new Error(res.message || '콘텐츠 이용 통계 데이터를 불러오지 못했습니다.');
  }
  const totalViews = safeNum(res.data.totalViewsInRange);
  const topContentViews = safeNum((res.data.topContentRows ?? [])[0]?.totalViews);
  const topContentShare = totalViews > 0 ? (topContentViews / totalViews) * 100 : 0;
  const activeDays = (res.data.viewsDaily ?? []).filter((row) => safeNum(row.count) > 0).length;

  const kpis = [
    {
      title: '총 조회수',
      value: totalViews.toLocaleString('ko-KR'),
      changeLabel: '',
      tone: 'blue',
      iconKey: 'file',
    },
    {
      title: '조회된 콘텐츠 수',
      value: safeNum(res.data.viewedContentCount).toLocaleString('ko-KR'),
      changeLabel: '',
      tone: 'green',
      iconKey: 'file',
    },
    {
      title: '일 평균 조회수',
      value: safeNum(res.data.averageDailyViews).toLocaleString('ko-KR'),
      changeLabel: '',
      tone: 'orange',
      iconKey: 'clock',
    },
    {
      title: '일 최대 조회수',
      value: safeNum(res.data.peakDailyViews).toLocaleString('ko-KR'),
      changeLabel: '',
      tone: 'purple',
      iconKey: 'warning',
    },
    {
      title: '상위 콘텐츠 조회 비중',
      value: `${topContentShare.toLocaleString('ko-KR', { maximumFractionDigits: 1 })}%`,
      changeLabel: '',
      tone: 'slate',
      iconKey: 'users',
    },
    {
      title: '조회 발생 일수',
      value: `${activeDays.toLocaleString('ko-KR')}일`,
      changeLabel: '',
      tone: 'green',
      iconKey: 'clock',
    },
  ] as const;
  return {
    kpis,
    viewsDaily: (res.data.viewsDaily ?? []).map((row) => ({ statDate: row.statDate, count: safeNum(row.count) })),
    referrerDistribution: (res.data.referrerDistribution ?? []).map((row) => ({
      key: row.key,
      label: row.label,
      value: safeNum(row.value),
    })),
    deviceDistribution: (res.data.deviceDistribution ?? []).map((row) => ({
      key: row.key,
      label: row.label,
      value: safeNum(row.value),
    })),
    mobileDistribution: (res.data.mobileDistribution ?? []).map((row) => ({
      key: row.key,
      label: row.label,
      value: safeNum(row.value),
    })),
    templateViewDistribution: (res.data.templateViewDistribution ?? []).map((row) => ({
      key: row.key,
      label: normalizeTemplateLabel(row.label),
      value: safeNum(row.value),
    })),
    taxonomyGroupViewDistribution: (res.data.taxonomyGroupViewDistribution ?? []).map((row) => ({
      key: row.key,
      label: row.label,
      value: safeNum(row.value),
    })),
    taxonomyPathViewDistribution: (res.data.taxonomyPathViewDistribution ?? []).map((row) => ({
      key: row.key,
      label: row.label,
      value: safeNum(row.value),
    })),
    topContentRows: (res.data.topContentRows ?? []).map((row) => ({
      contentId: safeNum(row.contentId),
      contentTitle: row.contentTitle,
      totalViews: safeNum(row.totalViews),
      averageViewsPerDay: safeNum(row.averageViewsPerDay),
    })),
  };
}

