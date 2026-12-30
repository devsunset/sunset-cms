'use client';

import {
  appendContentListFilterParams,
  contentListFilterKeyParts,
  type ContentListFilters,
} from '@/features/content/content/lib/content-list-query-params';
import type {
  ContentCreateRequest,
  ContentResponse,
  ContentRevisionDiffResponse,
  ContentRevisionResponse,
  ContentUpdateRequest,
} from '@/features/content/types/types/content';
import type { SearchResultResponse } from '@/shared/types/search-result-response';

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
      apiFetchJson<SearchResultResponse<ContentResponse>>(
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
      apiFetchJson<SearchResultResponse<ContentResponse>>(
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
      await qc.invalidateQueries({ queryKey: ['author-contents-trash'] });
    },
  });
}

/** 휴지통 목록(삭제 최신순). q는 제목·슬러그 검색. */
export function useContentTrash(page = 0, size = 20, q = '') {
  const qp = new URLSearchParams();
  qp.set('page', String(page));
  qp.set('size', String(size));
  const keyword = q.trim();
  if (keyword.length > 0) qp.set('q', keyword);
  return useQuery({
    queryKey: ['author-contents-trash', page, size, keyword],
    queryFn: () =>
      apiFetchJson<SearchResultResponse<ContentResponse>>(
        `/api/admin/content/contents/trash?${qp.toString()}`,
      ),
    staleTime: 0,
  });
}

/** 리비전 이력(버전 최신순). enabled=false면 조회하지 않는다(모달 닫힘). */
export function useContentRevisions(
  id: number,
  page = 0,
  size = 20,
  options?: Readonly<{ enabled?: boolean }>,
) {
  const qp = new URLSearchParams();
  qp.set('page', String(page));
  qp.set('size', String(size));
  return useQuery({
    queryKey: ['author-content-revisions', id, page, size],
    queryFn: () =>
      apiFetchJson<SearchResultResponse<ContentRevisionResponse>>(
        `/api/admin/content/contents/${id}/revisions?${qp.toString()}`,
      ),
    enabled: id > 0 && (options?.enabled ?? true),
    staleTime: 0,
  });
}

/** 두 리비전 비교 스냅샷. 두 ID가 모두 있을 때만 조회한다. */
export function useContentRevisionDiff(
  id: number,
  fromRevisionId: number | null,
  toRevisionId: number | null,
) {
  const qp = new URLSearchParams();
  if (fromRevisionId != null) qp.set('fromRevisionId', String(fromRevisionId));
  if (toRevisionId != null) qp.set('toRevisionId', String(toRevisionId));
  return useQuery({
    queryKey: [
      'author-content-revision-diff',
      id,
      fromRevisionId ?? 0,
      toRevisionId ?? 0,
    ],
    queryFn: () =>
      apiFetchJson<ContentRevisionDiffResponse>(
        `/api/admin/content/contents/${id}/revisions/diff?${qp.toString()}`,
      ),
    enabled: id > 0 && fromRevisionId != null && toRevisionId != null,
    staleTime: 0,
  });
}
