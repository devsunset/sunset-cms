import {
  appendContentListFilterParams,
  type ContentListFilters,
} from '@/features/content/content/lib/content-list-query-params';
import type { ContentResponse } from '@/features/content/types/types/content';

import type { TaxonomyGroup, TaxonomyNodeUpsert, TaxonomyTreeNode } from '../types';

import { apiFetchJson } from '@sunset/api-common';

export type TaxonomyContentResponse = {
  id: number;
  title: string;
  siteNodeNamePath?: string | null;
  serviceStatus: string | null;
  workflowStatus: string | null;
  updatedAt: string | null;
};

export type SearchResultResponse<T> = {
  total: number;
  page: number;
  size: number;
  items: T[];
};

export type TaxonomySearchResponse = {
  id: number;
  groupId: number;
  parentId: number | null;
  code: string;
  name: string;
  sortOrder: number | null;
  description: string | null;
  enabled: boolean;
  childCount: number;
  pathText: string | null;
  pathIdsCsv: string | null;
};

export type TaxonomyNodeCreateResponse = {
  id: number;
  groupId: number;
  parentId: number | null;
  code: string;
  name: string;
  sortOrder: number | null;
  description: string | null;
  enabled: boolean;
  childCount: number | null;
};

export async function fetchTaxonomyGroups(params?: { enabled?: boolean }): Promise<TaxonomyGroup[]> {
  const qs = new URLSearchParams();
  if (params?.enabled != null) qs.set('enabled', String(params.enabled));
  const res = await apiFetchJson<TaxonomyGroup[]>(`/api/admin/content/taxonomies/groups?${qs.toString()}`);
  return res.data ?? [];
}

export async function createTaxonomyGroup(body: {
  code: string;
  name: string;
  description?: string | null;
  enabled?: boolean | null;
}): Promise<TaxonomyGroup> {
  const payload: Record<string, unknown> = {
    code: body.code,
    name: body.name,
    enabled: body.enabled ?? true,
  };
  const desc = body.description;
  if (desc != null && String(desc).trim().length > 0) {
    payload.description = desc;
  }
  const res = await apiFetchJson<TaxonomyGroup>(`/api/admin/content/taxonomies/groups`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  if (!res.data) {
    throw new Error('그룹 생성 응답이 비어있습니다.');
  }
  return res.data;
}

export async function updateTaxonomyGroup(
  id: number,
  body: {
    code: string;
    name: string;
    description?: string | null;
    enabled: boolean;
    sortOrder: number;
  },
): Promise<TaxonomyGroup> {
  const payload: Record<string, unknown> = {
    code: body.code,
    name: body.name,
    enabled: body.enabled,
    sortOrder: body.sortOrder,
  };
  const desc = body.description;
  payload.description = desc != null && String(desc).trim().length > 0 ? desc : null;
  const res = await apiFetchJson<TaxonomyGroup>(`/api/admin/content/taxonomies/groups/${id}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
  if (!res.data) {
    throw new Error('그룹 수정 응답이 비어있습니다.');
  }
  return res.data;
}

export async function deleteTaxonomyGroup(params: { id: number; hard?: boolean }) {
  const qs = new URLSearchParams();
  if (params.hard) qs.set('hard', 'true');
  const suffix = qs.toString().length > 0 ? `?${qs.toString()}` : '';
  return apiFetchJson(`/api/admin/content/taxonomies/groups/${params.id}${suffix}`, { method: 'DELETE' });
}

export async function fetchTaxonomySearch(params: {
  groupId: number;
  q: string;
  includeDisabled: boolean;
}): Promise<TaxonomySearchResponse[]> {
  const qs = new URLSearchParams();
  qs.set('q', params.q);
  qs.set('includeDisabled', String(params.includeDisabled));
  const res = await apiFetchJson<TaxonomySearchResponse[]>(
    `/api/admin/content/taxonomies/${params.groupId}/search?${qs.toString()}`,
  );
  return res.data ?? [];
}

export async function fetchTaxonomyContents(params: {
  groupId: number;
  taxonomyId: number;
  includeDescendants: boolean;
  page: number;
  size: number;
}): Promise<SearchResultResponse<TaxonomyContentResponse>> {
  const qs = new URLSearchParams();
  qs.set('includeDescendants', String(params.includeDescendants));
  qs.set('page', String(params.page));
  qs.set('size', String(params.size));
  const res = await apiFetchJson<SearchResultResponse<TaxonomyContentResponse>>(
    `/api/admin/content/taxonomies/${params.groupId}/${params.taxonomyId}/contents?${qs.toString()}`,
  );
  return res.data ?? { total: 0, page: params.page, size: params.size, items: [] };
}

export async function fetchTaxonomyRoot(params: {
  groupId: number;
  includeDisabled?: boolean;
}): Promise<TaxonomyTreeNode[]> {
  const qs = new URLSearchParams();
  if (params.includeDisabled != null) qs.set('includeDisabled', String(params.includeDisabled));
  const res = await apiFetchJson<TaxonomyTreeNode[]>(
    `/api/admin/content/taxonomies/${params.groupId}/root?${qs.toString()}`,
  );
  return res.data ?? [];
}

export async function fetchTaxonomyChildren(params: {
  groupId: number;
  parentId: number;
  includeDisabled?: boolean;
}): Promise<TaxonomyTreeNode[]> {
  const qs = new URLSearchParams();
  if (params.includeDisabled != null) qs.set('includeDisabled', String(params.includeDisabled));
  const res = await apiFetchJson<TaxonomyTreeNode[]>(
    `/api/admin/content/taxonomies/${params.groupId}/${params.parentId}/children?${qs.toString()}`,
  );
  return res.data ?? [];
}

export async function createTaxonomyNode(body: {
  groupId: number;
  parentId: number | null;
  code: string;
  name: string;
  description?: string | null;
  enabled?: boolean | null;
}): Promise<TaxonomyNodeCreateResponse> {
  const res = await apiFetchJson<TaxonomyNodeCreateResponse>(`/api/admin/content/taxonomies/nodes`, {
    method: 'POST',
    body: JSON.stringify(body),
  });
  if (!res.data) {
    throw new Error('분류 생성 응답이 비어있습니다.');
  }
  return res.data;
}

export async function updateTaxonomyNode(id: number, body: TaxonomyNodeUpsert) {
  return apiFetchJson(`/api/admin/content/taxonomies/nodes/${id}`, { method: 'PUT', body: JSON.stringify(body) });
}

export async function moveTaxonomyNode(body: { groupId: number; id: number; parentId: number | null; sortOrder: number }) {
  return apiFetchJson(`/api/admin/content/taxonomies/${body.groupId}/move`, {
    method: 'PATCH',
    body: JSON.stringify({ id: body.id, parentId: body.parentId, sortOrder: body.sortOrder }),
  });
}

export async function deleteTaxonomyNode(params: { groupId: number; id: number; hard?: boolean }) {
  const qs = new URLSearchParams();
  if (params.hard) qs.set('hard', 'true');
  const suffix = qs.toString().length > 0 ? `?${qs.toString()}` : '';
  return apiFetchJson(`/api/admin/content/taxonomies/${params.groupId}/nodes/${params.id}${suffix}`, { method: 'DELETE' });
}

export type TaxonomyNodeDeleteCheck = {
  id: number;
  groupId: number;
  childCount: number;
  mappingCount: number;
  canHardDelete: boolean;
};

export async function fetchTaxonomyNodeDeleteCheck(params: { groupId: number; id: number }): Promise<TaxonomyNodeDeleteCheck> {
  const res = await apiFetchJson<TaxonomyNodeDeleteCheck>(
    `/api/admin/content/taxonomies/${params.groupId}/nodes/${params.id}/delete-check`,
  );
  if (!res.data) {
    throw new Error('삭제 체크 결과가 비어있습니다.');
  }
  return res.data;
}

export type TaxonomyNodeCodeAvailability = {
  validFormat: boolean;
  duplicate: boolean;
  available: boolean;
};

export type ContentPickerSort = Readonly<{
  sortBy: string;
  sortDir: 'asc' | 'desc';
}>;

/** 콘텐츠 목록 API와 동일 필터로 맵핑용 후보를 조회한다(siteNode 미지정). */
export async function fetchAdminContentsForPicker(params: {
  page: number;
  size: number;
  filters: ContentListFilters | null;
  sort?: ContentPickerSort | null;
  siteNodeId?: number | null;
  taxonomyId?: number | null;
  mappingFilter?: 'all' | 'unmapped' | 'mapped';
}): Promise<SearchResultResponse<ContentResponse>> {
  const qp = new URLSearchParams();
  qp.set('page', String(params.page));
  qp.set('size', String(params.size));
  if (params.siteNodeId != null && Number.isFinite(params.siteNodeId) && params.siteNodeId > 0) {
    qp.set('siteNodeId', String(params.siteNodeId));
    qp.set('includeDescendants', 'true');
  }
  appendContentListFilterParams(qp, params.filters);
  if (params.sort?.sortBy) {
    qp.set('sortBy', params.sort.sortBy);
    qp.set('sortDir', params.sort.sortDir ?? 'desc');
  }
  if (params.taxonomyId != null && Number.isFinite(params.taxonomyId) && params.taxonomyId > 0) {
    qp.set('taxonomyId', String(params.taxonomyId));
  }
  if (params.mappingFilter != null && params.mappingFilter !== 'all') {
    qp.set('mappingFilter', params.mappingFilter);
  }
  const res = await apiFetchJson<SearchResultResponse<ContentResponse>>(`/api/admin/content/contents?${qp.toString()}`);
  return res.data ?? { total: 0, page: params.page, size: params.size, items: [] };
}

export async function fetchTaxonomyNodeCodeAvailability(params: {
  groupId: number;
  code: string;
  excludeNodeId?: number | null;
}): Promise<TaxonomyNodeCodeAvailability> {
  const qs = new URLSearchParams();
  qs.set('code', params.code);
  if (params.excludeNodeId != null) qs.set('excludeId', String(params.excludeNodeId));
  const res = await apiFetchJson<TaxonomyNodeCodeAvailability>(
    `/api/admin/content/taxonomies/${params.groupId}/nodes/code-availability?${qs.toString()}`,
  );
  if (!res.data) {
    throw new Error('코드 확인 결과가 비어있습니다.');
  }
  return res.data;
}

