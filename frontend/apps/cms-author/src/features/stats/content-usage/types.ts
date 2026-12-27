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

export type ContentUsageStatsFilterState = StatsBaseFilterState &
  Readonly<{
    pathScope: 'ALL';
  }>;

export type ContentUsageStatsOverview = Readonly<{
  kpis: ReadonlyArray<StatsKpiCard>;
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

