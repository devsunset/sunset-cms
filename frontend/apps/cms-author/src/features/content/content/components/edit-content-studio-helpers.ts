'use client';


import { type ContentLocalDraftPayload } from '@/features/content/content/lib/content-local-draft';
import type { ContentResponse } from '@/features/content/types/types/content';


export function cloneMetadataRecord(meta: Record<string, unknown>): Record<string, unknown> {
  return structuredClone(meta);
}

export function isMetadataRecord(value: unknown): value is Record<string, unknown> {
  return value != null && typeof value === 'object' && !Array.isArray(value);
}

/** LS 키가 없을 때·저장 직후 재시드용 — 서버에서 받은 콘텐츠 스냅샷을 편집본 페이로드 형태로 맞춘다. */

/** LS 키가 없을 때·저장 직후 재시드용 — 서버에서 받은 콘텐츠 스냅샷을 편집본 페이로드 형태로 맞춘다. */
export function buildLocalDraftPayloadFromServerContent(body: ContentResponse, contentId: number): ContentLocalDraftPayload {
  const meta = body.metadata;
  const metadataRecord = isMetadataRecord(meta) ? cloneMetadataRecord(meta) : {};
  return {
    contentId,
    savedAt: new Date().toISOString(),
    serverUpdatedAt: body.updatedAt ?? null,
    metadata: metadataRecord,
    title: body.title,
    slug: body.slug ?? null,
    siteNodeId: body.siteNodeId ?? null,
  };
}
