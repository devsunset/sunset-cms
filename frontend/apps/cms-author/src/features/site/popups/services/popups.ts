import type { PopupItem, PopupWriteRequest } from '@/features/site/popups/types';

import { apiFetchJson } from '@sunset/api-common';

type PopupListFilter = Readonly<Record<string, string>>;

export async function fetchPopups(filters?: PopupListFilter) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters ?? {})) {
    const trimmed = value.trim();
    if (trimmed.length > 0) params.set(key, trimmed);
  }
  const query = params.toString();
  const url = query.length > 0 ? `/api/admin/site/popups?${query}` : '/api/admin/site/popups';
  return apiFetchJson<readonly PopupItem[]>(url);
}

export async function createPopup(body: PopupWriteRequest) {
  return apiFetchJson<boolean>('/api/admin/site/popups', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
}

export async function updatePopup(id: string, body: PopupWriteRequest) {
  return apiFetchJson<boolean>(`/api/admin/site/popups/${encodeURIComponent(id)}`, {
    method: 'PUT',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
}

export async function deletePopup(id: string) {
  return apiFetchJson<boolean>(`/api/admin/site/popups/${encodeURIComponent(id)}`, { method: 'DELETE' });
}
