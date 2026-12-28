'use client';

import {
  appendContentListFilterParams,
  contentListFilterKeyParts,
  type ContentListFilters,
} from '@/features/content/content/lib/content-list-query-params';
import type {
  ContentCreateRequest,
  ContentResponse,
  ContentUpdateRequest,
} from '@/features/content/types/Content';
import type { SearchResult } from '@/shared/types/search-result';

import { apiFetchJson } from '@sunset/api-common';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

export type { ContentListFilters } from '@/features/content/content/lib/content-list-query-params';

export type ServerSortDirection = 'asc' | 'desc';
export type ServerSort = Readonly<{
  sortBy: string;
  sortDir: ServerSortDirection;
}>;

export function useContent(
  id: number,
  options?: Readonly<{
    refetchOnWindowFocus?: boolean;
    /** false: mount 시 서버 refetch 안 함(예: 로컬 복구 오버라이드와의 경합 완화) */
    refetchOnMount?: boolean | 'always';
    /** false: 재연결 시 자동 refetch 안 함 */
    refetchOnReconnect?: boolean | 'always';
  }>,
) {
  return useQuery({
    queryKey: ['author-content', id],
    queryFn: () => apiFetchJson<ContentResponse>(`/api/admin/content/contents/${id}`),
    enabled: id > 0,
    staleTime: 0,
    refetchOnWindowFocus: options?.refetchOnWindowFocus ?? true,
    refetchOnMount: options?.refetchOnMount ?? true,
    refetchOnReconnect: options?.refetchOnReconnect ?? true,
  });
}

export function useContentBySlug(slug: string) {
  const trimmed = slug.trim();
  return useQuery({
    queryKey: ['author-content-slug', trimmed],
    queryFn: () =>
      apiFetchJson<ContentResponse>(`/api/admin/content/contents/by-slug/${encodeURIComponent(trimmed)}`),
    enabled: trimmed.length > 0,
    staleTime: 0,
  });
}

export function useContentLiveBySlug(slug: string) {
  const trimmed = slug.trim();
  return useQuery({
    queryKey: ['author-content-live-slug', trimmed],
    queryFn: () =>
      apiFetchJson<ContentResponse>(
        `/api/admin/content/contents/by-slug/${encodeURIComponent(trimmed)}/live`,
      ),
    enabled: trimmed.length > 0,
    staleTime: 0,
  });
}

/** cms_content 마스터만 id로 조회(발행 상태·슬러그와 무관). 목록 미리보기 등에 사용. */
export function useContentLiveById(id: number) {
  return useQuery({
    queryKey: ['author-content-live-id', id],
    queryFn: () => apiFetchJson<ContentResponse>(`/api/admin/content/contents/${id}/live`),
    enabled: id > 0,
    staleTime: 0,
  });
}

export function useContentRevisionBySlug(
  slug: string,
  options?: Readonly<{ enabled?: boolean }>,
) {
  const trimmed = slug.trim();
  const enabled = (options?.enabled ?? true) && trimmed.length > 0;
  return useQuery({
    queryKey: ['author-content-revision-slug', trimmed],
    queryFn: () =>
      apiFetchJson<ContentResponse>(
        `/api/admin/content/contents/by-slug/${encodeURIComponent(trimmed)}/revision`,
      ),
    enabled,
    staleTime: 0,
  });
}

/** 활성 리비전만 콘텐츠 id로 조회(슬러그 없이 목록·결재 등에서 사용). */
export function useContentRevisionById(id: number) {
  return useQuery({
    queryKey: ['author-content-revision-id', id],
    queryFn: () => apiFetchJson<ContentResponse>(`/api/admin/content/contents/${id}/revision`),
    enabled: id > 0,
    staleTime: 0,
  });
}

export function useContentList(page = 0, size = 10) {
  return useContentListWithNodeFilter(page, size, null, true);
}

export function useContentListWithNodeFilter(
  page = 0,
  size = 10,
  siteNodeId: number | null = null,
  includeDescendants = true,
  sort?: ServerSort | null,
  filters?: ContentListFilters | null,
  searchSeq = 0,
) {
  const qp = new URLSearchParams();
  qp.set('page', String(page));
  qp.set('size', String(size));
  if (siteNodeId != null && Number.isFinite(siteNodeId)) {
    qp.set('siteNodeId', String(siteNodeId));
    qp.set('includeDescendants', includeDescendants ? 'true' : 'false');
  }
  if (sort != null) {
    qp.set('sortBy', sort.sortBy);
    qp.set('sortDir', sort.sortDir);
  }
  appendContentListFilterParams(qp, filters ?? null);
  const fk = contentListFilterKeyParts(filters ?? null);
  return useQuery({
    queryKey: [
      'author-contents',
      searchSeq,
      page,
      size,
      siteNodeId,
      includeDescendants,
      sort?.sortBy ?? '',
      sort?.sortDir ?? '',
      fk[0],
      fk[1],
      fk[2],
      fk[3],
      fk[4],
      fk[5],
    ],
    queryFn: () =>
      apiFetchJson<SearchResult<ContentResponse>>(
        `/api/admin/content/contents?${qp.toString()}`,
      ),
    staleTime: 0,
  });
}

export type PendingApprovalListOptions = Readonly<{
  /** 제목·슬러그·작성자·ID 검색어 */
  q?: string;
  sortBy?: string;
  sortDir?: ServerSortDirection;
}>;

export function usePendingApprovalList(
  page = 0,
  size = 10,
  options?: PendingApprovalListOptions,
) {
  const qp = new URLSearchParams();
  qp.set('page', String(page));
  qp.set('size', String(size));
  const q = options?.q?.trim() ?? '';
  if (q.length > 0) qp.set('q', q);
  if (options?.sortBy != null && options.sortBy.length > 0) {
    qp.set('sortBy', options.sortBy);
    qp.set('sortDir', options.sortDir ?? 'desc');
  }
  return useQuery({
    queryKey: [
      'author-contents-pending',
      page,
      size,
      q,
      options?.sortBy ?? '',
      options?.sortDir ?? '',
    ],
    queryFn: () =>
      apiFetchJson<SearchResult<ContentResponse>>(
        `/api/admin/content/contents/workflow/pending?${qp.toString()}`,
      ),
    staleTime: 0,
  });
}

export function useCreateContent() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: ContentCreateRequest) =>
      apiFetchJson<ContentResponse>('/api/admin/content/contents', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['author-contents'] }),
  });
}

export function useUpdateContent(id: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: ContentUpdateRequest) =>
      apiFetchJson<ContentResponse>(`/api/admin/content/contents/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['author-contents'] });
      qc.invalidateQueries({ queryKey: ['author-content', id] });
    },
  });
}

export function useDeleteContent() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) =>
      apiFetchJson<unknown>(`/api/admin/content/contents/${id}`, { method: 'DELETE' }),
    onSuccess: async (_data, id) => {
      await qc.cancelQueries({ queryKey: ['author-content', id] });
      qc.removeQueries({ queryKey: ['author-content', id] });
      await qc.invalidateQueries({ queryKey: ['author-contents'] });
    },
  });
}
