import type { AssetResponse } from '@/features/assets/asset/types/asset';

import { apiFetchJson } from '@sunset/api-common';

/** 자산 검토(심의) 이력 한 건 — Author `AssetApprovalLogResponse`와 동일 필드 */
export type AssetApprovalLogResponse = Readonly<{
  id: number;
  action: string;
  fromStatus: string | null;
  toStatus: string | null;
  comment: string | null;
  actorUserId: number;
  createdAt: string;
}>;

/** `GET /api/admin/assets/:id/workflow/logs` */
export async function getAssetWorkflowLogs(id: number): Promise<AssetApprovalLogResponse[]> {
  const res = await apiFetchJson<AssetApprovalLogResponse[]>(`/api/admin/assets/${id}/workflow/logs`, {
    credentials: 'same-origin',
  });
  return res.data ?? [];
}

/** `POST .../workflow/submit` — 심의 상신 */
export async function submitAssetWorkflow(id: number): Promise<AssetResponse> {
  const res = await apiFetchJson<AssetResponse>(`/api/admin/assets/${id}/workflow/submit`, {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: '{}',
  });
  if (!res.data) throw new Error('심의 상신에 실패했습니다.');
  return res.data;
}

/** `POST .../workflow/approve` */
export async function approveAssetWorkflow(id: number): Promise<AssetResponse> {
  const res = await apiFetchJson<AssetResponse>(`/api/admin/assets/${id}/workflow/approve`, {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: '{}',
  });
  if (!res.data) throw new Error('심의 승인에 실패했습니다.');
  return res.data;
}

/** `POST .../workflow/reject` */
export async function rejectAssetWorkflow(
  id: number,
  body: Readonly<{ comment?: string | null }>,
): Promise<AssetResponse> {
  const res = await apiFetchJson<AssetResponse>(`/api/admin/assets/${id}/workflow/reject`, {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ comment: body.comment ?? null }),
  });
  if (!res.data) throw new Error('심의 반려에 실패했습니다.');
  return res.data;
}

/** `POST .../workflow/withdraw` — 상신 취소 */
export async function withdrawAssetWorkflow(id: number): Promise<AssetResponse> {
  const res = await apiFetchJson<AssetResponse>(`/api/admin/assets/${id}/workflow/withdraw`, {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: '{}',
  });
  if (!res.data) throw new Error('상신 취소에 실패했습니다.');
  return res.data;
}

