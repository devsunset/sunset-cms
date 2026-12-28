import type {
  PostGroupItem,
  PostGroupWriteRequest,
  PostItem,
  PostWriteRequest,
} from '@/features/site/posts/types';

import { apiFetchJson } from '@sunset/api-common';

export async function fetchPostGroups() {
  return apiFetchJson<readonly PostGroupItem[]>('/api/admin/site/posts/groups');
}

export async function createPostGroup(body: PostGroupWriteRequest) {
  return apiFetchJson<boolean>('/api/admin/site/posts/groups', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
}

export async function updatePostGroup(id: string, body: PostGroupWriteRequest) {
  return apiFetchJson<boolean>(`/api/admin/site/posts/groups/${encodeURIComponent(id)}`, {
    method: 'PUT',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
}

export async function deletePostGroup(id: string) {
  return apiFetchJson<boolean>(`/api/admin/site/posts/groups/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

type PostListFilter = Readonly<{
  groupCode?: string;
  title?: string;
  status?: string;
  sortBy?: string;
  sortDir?: string;
}>;

export async function fetchPosts(filters?: PostListFilter) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters ?? {})) {
    const trimmed = String(value ?? '').trim();
    if (trimmed.length > 0) params.set(key, trimmed);
  }
  const query = params.toString();
  const url = query.length > 0 ? `/api/admin/site/posts?${query}` : '/api/admin/site/posts';
  return apiFetchJson<readonly PostItem[]>(url);
}

export async function createPost(body: PostWriteRequest) {
  return apiFetchJson<boolean>('/api/admin/site/posts', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
}

export async function updatePost(id: string, body: PostWriteRequest) {
  return apiFetchJson<boolean>(`/api/admin/site/posts/${encodeURIComponent(id)}`, {
    method: 'PUT',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
}

export async function deletePost(id: string) {
  return apiFetchJson<boolean>(`/api/admin/site/posts/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

export async function incrementPostViewCount(id: string) {
  return apiFetchJson<boolean>(`/api/admin/site/posts/${encodeURIComponent(id)}/view-count`, {
    method: 'PATCH',
  });
}
