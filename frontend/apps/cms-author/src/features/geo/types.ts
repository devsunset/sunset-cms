/**
 * GEO API 계약 타입 (백엔드 `/api/admin/geo/**`, BFF 경유 동일 경로).
 * 계약에 없는 필드는 선택적으로만 선언해 백엔드 확장에도 깨지지 않게 한다.
 */

export type GeoWarning = Readonly<{
  code: string;
  message: string;
}>;

export type GeoJsonLdResult = Readonly<{
  contentId: number;
  schemaType: string;
  /** JSON-LD 본문. 객체 또는 직렬화된 문자열 모두 허용한다. */
  jsonLd: unknown;
  warnings: readonly GeoWarning[];
  valid: boolean;
}>;

export type GeoScoreItem = Readonly<{
  key: string;
  label: string;
  score: number;
  maxScore: number;
  evidence?: string | null;
  guidance?: string | null;
}>;

export type GeoScoreResult = Readonly<{
  contentId: number;
  totalScore: number;
  maxScore: number;
  grade: string;
  items: readonly GeoScoreItem[];
  evaluatedAt?: string | null;
}>;

export type GeoScoreSummary = Readonly<{
  contentId: number;
  title: string;
  totalScore: number;
  maxScore: number;
  grade: string;
  evaluatedAt?: string | null;
}>;

export type GeoScoreHistoryEntry = Readonly<{
  contentId: number;
  totalScore: number;
  maxScore: number;
  grade: string;
  evaluatedAt?: string | null;
}>;

export type CitationQuery = Readonly<{
  id: number;
  engine: string;
  queryText: string;
  contentId?: number | null;
  active: boolean;
  createdAt?: string | null;
  updatedAt?: string | null;
}>;

export type CitationQueryInput = Readonly<{
  engine: string;
  queryText: string;
  contentId?: number | null;
  active: boolean;
}>;

export type CitationRecord = Readonly<{
  id: number;
  engine: string;
  queryText?: string | null;
  citationQueryId?: number | null;
  contentId?: number | null;
  cited: boolean;
  citedUrl?: string | null;
  checkedAt?: string | null;
  createdAt?: string | null;
}>;

export type CitationRecordInput = Readonly<{
  engine: string;
  queryText?: string;
  citationQueryId?: number;
  contentId?: number;
  cited: boolean;
  citedUrl?: string;
  checkedAt?: string;
}>;

export type CitationImportResult = Readonly<{
  imported: number;
  failed: number;
  errors: readonly Readonly<{ line: number; message: string }>[];
}>;

export type CitationDashboard = Readonly<{
  totalChecks: number;
  totalCitations: number;
  citationRate: number;
  byEngine: readonly Readonly<{
    engine: string;
    checks: number;
    citations: number;
    rate: number;
  }>[];
  byDay: readonly Readonly<{
    date: string;
    checks: number;
    citations: number;
    rate: number;
  }>[];
}>;

export type AiStatus = Readonly<{
  configured: boolean;
  provider?: string | null;
  model?: string | null;
  monthlyTokenLimit?: number | null;
  monthlyTokensUsed?: number | null;
}>;

export type AiGeneration = Readonly<{
  generationId: number;
  status: string;
  output?: string | null;
  tokensUsed?: number | null;
  contentId?: number | null;
  task?: string | null;
  createdAt?: string | null;
}>;

export type AiGenerateInput = Readonly<{
  contentId?: number;
  task: string;
  prompt: string;
  sourceText: string;
}>;

export type PublishReadinessIssue = Readonly<{
  code: string;
  message: string;
  severity: string;
}>;

export type PublishReadiness = Readonly<{
  contentId: number;
  ready: boolean;
  mode?: string | null;
  issues: readonly PublishReadinessIssue[];
}>;
