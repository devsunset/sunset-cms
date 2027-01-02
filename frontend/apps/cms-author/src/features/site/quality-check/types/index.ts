export type QualityCheckType = 'LINK' | 'ACCESSIBILITY';

export type QualityCheckIssue = Readonly<{
  id: number;
  contentId: number;
  contentTitle: string;
  publicPath: string | null;
  editPath: string;
  blockId: string | null;
  blockType: string | null;
  ruleCode: string;
  severity: 'ERROR' | 'WARNING';
  target: string | null;
  detail: string;
  guidance: string;
  httpStatus: number | null;
}>;

export type QualityCheckRun = Readonly<{
  id: number;
  checkType: QualityCheckType;
  status: string;
  contentCount: number;
  targetCount: number;
  issueCount: number;
  errorCount: number;
  warningCount: number;
  skippedCount: number;
  includeExternal: boolean;
  startedAt: string;
  finishedAt: string | null;
  createdBy: string | null;
  issues: readonly QualityCheckIssue[];
}>;
