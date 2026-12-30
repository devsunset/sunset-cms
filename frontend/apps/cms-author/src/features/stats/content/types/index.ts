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

export type ContentStatsFilterState = StatsBaseFilterState &
  Readonly<{
    status: 'ALL';
  }>;

export type ContentStatsOverview = Readonly<{
  kpis: ReadonlyArray<StatsKpiCard>;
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

