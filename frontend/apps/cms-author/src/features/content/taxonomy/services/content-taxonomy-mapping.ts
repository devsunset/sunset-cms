import { apiFetchJson } from '@sunset/api-common';

export type ContentTaxonomyMapResponse = {
  contentId: number;
  taxonomyId: number;
  groupId: number;
  groupCode?: string | null;
  groupName?: string | null;
  taxonomyCode?: string | null;
  taxonomyName?: string | null;
};

export async function fetchContentTaxonomyMappings(contentId: number): Promise<ContentTaxonomyMapResponse[]> {
  const res = await apiFetchJson<ContentTaxonomyMapResponse[]>(`/api/admin/content/contents/${contentId}/taxonomies`);
  return res.data ?? [];
}

export async function putContentTaxonomyMappings(contentId: number, taxonomyIds: number[]): Promise<void> {
  await apiFetchJson(`/api/admin/content/contents/${contentId}/taxonomies`, {
    method: 'PUT',
    body: JSON.stringify({ taxonomyIds }),
  });
}

/** 기존 매핑에 분류 노드를 추가한다(전체 교체 API로 구현). */
export async function attachTaxonomyToContent(contentId: number, taxonomyIdToAdd: number): Promise<void> {
  const rows = await fetchContentTaxonomyMappings(contentId);
  const ids = [...new Set(rows.map((r) => r.taxonomyId))];
  if (!ids.includes(taxonomyIdToAdd)) ids.push(taxonomyIdToAdd);
  await putContentTaxonomyMappings(contentId, ids);
}

/** 해당 콘텐츠에서 분류 노드 연결만 제거한다. */
export async function detachTaxonomyFromContent(contentId: number, taxonomyIdToRemove: number): Promise<void> {
  const rows = await fetchContentTaxonomyMappings(contentId);
  const ids = rows.map((r) => r.taxonomyId).filter((id) => id !== taxonomyIdToRemove);
  await putContentTaxonomyMappings(contentId, ids);
}

