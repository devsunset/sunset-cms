import { apiFetchJson } from '@sunset/api-common';

export async function markNotificationRead(id: number): Promise<boolean> {
  const r = await apiFetchJson<boolean>(`/api/admin/notifications/${id}/read`, { method: 'POST' });
  return Boolean(r.success && r.data);
}
