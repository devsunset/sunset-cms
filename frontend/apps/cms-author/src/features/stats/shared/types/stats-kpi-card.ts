export type StatsKpiCard = Readonly<{
  title: string;
  value: string;
  changeLabel: string;
  tone: 'blue' | 'green' | 'purple' | 'orange' | 'slate';
  iconKey: 'file' | 'users' | 'assets' | 'clock' | 'warning';
}>;
