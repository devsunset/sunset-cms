/**
 * GEO API 호출 (BFF `/api/admin/geo/**` 경유).
 * 응답은 기존 ApiResponse 계약({success, code, message, data})을 따른다.
 */

import type {
  AiGenerateInput,
  AiGeneration,
  AiStatus,
  CitationDashboard,
  CitationImportResult,
  CitationQuery,
  CitationQueryInput,
  CitationRecord,
  CitationRecordInput,
  GeoJsonLdResult,
  GeoScoreHistoryEntry,
  GeoScoreResult,
  GeoScoreSummary,
  PublishReadiness,
} from '../types';

import { apiFetchJson } from '@sunset/api-common';

const BASE = '/api/admin/geo';

async function unwrap<T>(
  promise: Promise<{ success: boolean; message?: string; data: T | null }>,
): Promise<T> {
  const body = await promise;
  if (!body.success) {
    throw new Error(body.message ?? '요청에 실패했습니다.');
  }
  if (body.data == null) {
    throw new Error(body.message ?? '응답 데이터가 비어 있습니다.');
  }
  return body.data;
}

function get<T>(path: string): Promise<T> {
  return unwrap(apiFetchJson<T>(`${BASE}${path}`, { cache: 'no-store' }));
}

function post<T>(path: string, payload?: unknown): Promise<T> {
  return unwrap(
    apiFetchJson<T>(`${BASE}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload ?? {}),
    }),
  );
}

function put<T>(path: string, payload: unknown): Promise<T> {
  return unwrap(
    apiFetchJson<T>(`${BASE}${path}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),
  );
}

async function remove(path: string): Promise<void> {
  const body = await apiFetchJson<unknown>(`${BASE}${path}`, {
    method: 'DELETE',
  });
  if (!body.success) {
    throw new Error(body.message ?? '삭제에 실패했습니다.');
  }
}

function qs(
  params: Readonly<Record<string, string | number | undefined>>,
): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && String(value).length > 0) {
      search.set(key, String(value));
    }
  }
  const s = search.toString();
  return s.length > 0 ? `?${s}` : '';
}

export const geoApi = {
  listScores(limit = 50): Promise<GeoScoreSummary[]> {
    return get(`/scores${qs({ limit })}`);
  },
  getScore(contentId: number): Promise<GeoScoreResult> {
    return get(`/contents/${contentId}/score`);
  },
  evaluateScore(contentId: number): Promise<GeoScoreResult> {
    return post(`/contents/${contentId}/score/evaluate`);
  },
  getScoreHistory(
    contentId: number,
    limit = 20,
  ): Promise<GeoScoreHistoryEntry[]> {
    return get(`/contents/${contentId}/score/history${qs({ limit })}`);
  },
  getJsonLd(contentId: number): Promise<GeoJsonLdResult> {
    return get(`/contents/${contentId}/jsonld`);
  },
  getPublishReadiness(contentId: number): Promise<PublishReadiness> {
    return get(`/contents/${contentId}/publish-readiness`);
  },

  listCitationQueries(): Promise<CitationQuery[]> {
    return get('/citation-queries');
  },
  createCitationQuery(input: CitationQueryInput): Promise<CitationQuery> {
    return post('/citation-queries', input);
  },
  updateCitationQuery(
    id: number,
    input: CitationQueryInput,
  ): Promise<CitationQuery> {
    return put(`/citation-queries/${id}`, input);
  },
  deleteCitationQuery(id: number): Promise<void> {
    return remove(`/citation-queries/${id}`);
  },

  listCitations(
    filter: Readonly<{ engine?: string; from?: string; to?: string }>,
  ): Promise<CitationRecord[]> {
    return get(
      `/citations${qs({ engine: filter.engine, from: filter.from, to: filter.to })}`,
    );
  },
  createCitation(input: CitationRecordInput): Promise<CitationRecord> {
    return post('/citations', input);
  },
  deleteCitation(id: number): Promise<void> {
    return remove(`/citations/${id}`);
  },
  /** CSV 본문(text/csv)을 그대로 전송한다. */
  importCitationsCsv(csvText: string): Promise<CitationImportResult> {
    return unwrap(
      apiFetchJson<CitationImportResult>(`${BASE}/citations/import`, {
        method: 'POST',
        headers: { 'Content-Type': 'text/csv; charset=utf-8' },
        body: csvText,
      }),
    );
  },
  getCitationDashboard(days = 30): Promise<CitationDashboard> {
    return get(`/citations/dashboard${qs({ days })}`);
  },

  getAiStatus(): Promise<AiStatus> {
    return get('/ai/status');
  },
  generateAi(input: AiGenerateInput): Promise<AiGeneration> {
    return post('/ai/generate', input);
  },
  listAiGenerations(contentId?: number): Promise<AiGeneration[]> {
    return get(`/ai/generations${qs({ contentId })}`);
  },
  approveAiGeneration(id: number): Promise<AiGeneration> {
    return post(`/ai/generations/${id}/approve`);
  },
  rejectAiGeneration(id: number): Promise<AiGeneration> {
    return post(`/ai/generations/${id}/reject`);
  },
};
