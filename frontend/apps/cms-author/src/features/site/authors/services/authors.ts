import type { AuthorItem, AuthorMappedPost, AuthorWriteRequest } from '@/features/site/authors/types';

import { apiFetchJson } from '@sunset/api-common';

type AuthorListFilter = Readonly<Record<string, string>>;

export async function fetchAuthors(filters?: AuthorListFilter) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters ?? {})) {
    const trimmed = value.trim();
    if (trimmed.length > 0) params.set(key, trimmed);
  }
  const query = params.toString();
  const url = query.length > 0 ? `/api/admin/site/authors?${query}` : '/api/admin/site/authors';
  return apiFetchJson<readonly AuthorItem[]>(url);
}

export async function createAuthor(body: AuthorWriteRequest) {
  return apiFetchJson<boolean>('/api/admin/site/authors', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
}

export async function updateAuthor(id: string, body: AuthorWriteRequest) {
  return apiFetchJson<boolean>(`/api/admin/site/authors/${encodeURIComponent(id)}`, {
    method: 'PUT',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
}

export async function deleteAuthor(id: string) {
  return apiFetchJson<boolean>(`/api/admin/site/authors/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

export async function fetchAuthorMappedPosts(id: string) {
  return apiFetchJson<readonly AuthorMappedPost[]>(`/api/admin/site/authors/${encodeURIComponent(id)}/posts`);
}
