import { toDateQuery } from '@/features/stats/assets/services/date-range';
import type { AssetsStatsFilterState, AssetsStatsOverview } from '@/features/stats/assets/types';

import { apiFetchJson } from '@sunset/api-common';

type AssetsStatsPayload = Readonly<{
  uploadedCount: number;
  trashedCount: number;
  activeAssetCount: number;
  totalSizeBytes: number;
  imageCount: number;
  uploadedDaily: ReadonlyArray<{ statDate: string; count: number }>;
  trashedDaily: ReadonlyArray<{ statDate: string; count: number }>;
  mimeDistribution: ReadonlyArray<{ key: string; label: string; value: number }>;
  contentTemplateUsageDistribution: ReadonlyArray<{ key: string; label: string; value: number }>;
  contentTaxonomyGroupUsageDistribution: ReadonlyArray<{ key: string; label: string; value: number }>;
  mimeRows: ReadonlyArray<{
    mimeType: string;
    uploadCount: number;
    totalSizeBytes: number;
    trashCount: number;
  }>;
}>;

function safeNum(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : 0;
}

function toMegabytes(bytes: number): string {
  return `${(bytes / 1024 / 1024).toFixed(1)}MB`;
}

export async function fetchAssetsStatsOverview(filter: AssetsStatsFilterState): Promise<AssetsStatsOverview> {
  const { from, to } = toDateQuery(filter);
  const qs = new URLSearchParams({ from, to });
  const res = await apiFetchJson<AssetsStatsPayload>(`/api/admin/stats/assets/overview?${qs.toString()}`, {
    credentials: 'same-origin',
  });
  if (!res.success || res.data == null) {
    throw new Error(res.message || '자산 통계 데이터를 불러오지 못했습니다.');
  }
  const activeAssetCount = safeNum(res.data.activeAssetCount);
  const totalSizeBytes = safeNum(res.data.totalSizeBytes);
  const imageCount = safeNum(res.data.imageCount);
  const imageRatio = activeAssetCount > 0 ? (imageCount / activeAssetCount) * 100 : 0;
  const averageAssetSizeBytes = activeAssetCount > 0 ? totalSizeBytes / activeAssetCount : 0;

  const kpis = [
    {
      title: '업로드',
      value: safeNum(res.data.uploadedCount).toLocaleString('ko-KR'),
      changeLabel: '',
      tone: 'blue',
      iconKey: 'assets',
    },
    {
      title: '휴지통 이동',
      value: safeNum(res.data.trashedCount).toLocaleString('ko-KR'),
      changeLabel: '',
      tone: 'orange',
      iconKey: 'warning',
    },
    {
      title: '활성 자산',
      value: activeAssetCount.toLocaleString('ko-KR'),
      changeLabel: '',
      tone: 'green',
      iconKey: 'assets',
    },
    {
      title: '총 용량',
      value: toMegabytes(totalSizeBytes),
      changeLabel: '',
      tone: 'purple',
      iconKey: 'assets',
    },
    {
      title: '이미지 비중',
      value: `${imageRatio.toLocaleString('ko-KR', { maximumFractionDigits: 1 })}%`,
      changeLabel: '',
      tone: 'slate',
      iconKey: 'file',
    },
    {
      title: '평균 자산 크기',
      value: toMegabytes(averageAssetSizeBytes),
      changeLabel: '',
      tone: 'green',
      iconKey: 'clock',
    },
  ] as const;
  return {
    kpis,
    uploadedDaily: (res.data.uploadedDaily ?? []).map((row) => ({ statDate: row.statDate, count: safeNum(row.count) })),
    trashedDaily: (res.data.trashedDaily ?? []).map((row) => ({ statDate: row.statDate, count: safeNum(row.count) })),
    mimeDistribution: (res.data.mimeDistribution ?? []).map((row) => ({
      key: row.key,
      label: row.label,
      value: safeNum(row.value),
    })),
    contentTemplateUsageDistribution: (res.data.contentTemplateUsageDistribution ?? []).map((row) => ({
      key: row.key,
      label: row.label,
      value: safeNum(row.value),
    })),
    contentTaxonomyGroupUsageDistribution: (res.data.contentTaxonomyGroupUsageDistribution ?? []).map((row) => ({
      key: row.key,
      label: row.label,
      value: safeNum(row.value),
    })),
    mimeRows: (res.data.mimeRows ?? []).map((row) => ({
      mimeType: row.mimeType,
      uploadCount: safeNum(row.uploadCount),
      totalSizeBytes: safeNum(row.totalSizeBytes),
      trashCount: safeNum(row.trashCount),
    })),
  };
}

