export type StatsTimePreset = 'last7d' | 'last30d' | 'thisMonth' | 'custom';

export type StatsBaseFilterState = Readonly<{
  preset: StatsTimePreset;
  from: string;
  to: string;
}>;

export type StatsKpiCard = Readonly<{
  title: string;
  value: string;
  changeLabel: string;
  tone: 'blue' | 'green' | 'purple' | 'orange' | 'slate';
  iconKey: 'file' | 'users' | 'assets' | 'clock' | 'warning';
}>;

export type AssetsStatsFilterState = StatsBaseFilterState &
  Readonly<{
    mime: 'ALL';
  }>;

export type AssetsStatsOverview = Readonly<{
  kpis: ReadonlyArray<StatsKpiCard>;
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

