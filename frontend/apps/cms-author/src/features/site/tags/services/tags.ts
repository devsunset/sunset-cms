import type { TagItem, TagMergeRequest, TagWriteRequest } from '@/features/site/tags/types';

import { apiFetchJson } from '@sunset/api-common';

type TagListFilter = Readonly<Record<string, string>>;

export async function fetchTags(filters?: TagListFilter) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters ?? {})) {
    const trimmed = value.trim();
    if (trimmed.length > 0) params.set(key, trimmed);
  }
  const query = params.toString();
  const url = query.length > 0 ? `/api/admin/site/tags?${query}` : '/api/admin/site/tags';
  return apiFetchJson<readonly TagItem[]>(url);
}

export async function createTag(body: TagWriteRequest) {
  return apiFetchJson<boolean>('/api/admin/site/tags', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
}

export async function updateTag(id: string, body: TagWriteRequest) {
  return apiFetchJson<boolean>(`/api/admin/site/tags/${encodeURIComponent(id)}`, {
    method: 'PUT',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
}

export async function deleteTag(id: string) {
  return apiFetchJson<boolean>(`/api/admin/site/tags/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

export async function mergeTags(body: TagMergeRequest) {
  return apiFetchJson<boolean>('/api/admin/site/tags/merge', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
}
