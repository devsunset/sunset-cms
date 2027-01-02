export type SiteHealthStatus = 'UP' | 'DEGRADED' | 'DOWN' | 'DISABLED';

export type SiteHealthItem = Readonly<{
  key: string;
  label: string;
  status: SiteHealthStatus;
  detail: string;
  cause: string | null;
  action: string | null;
  latencyMs: number;
}>;

export type SiteHealthRun = Readonly<{
  id: number | null;
  overallStatus: Exclude<SiteHealthStatus, 'DISABLED'>;
  checkedBy: string | null;
  checkedAt: string | null;
  items: readonly SiteHealthItem[];
}>;
