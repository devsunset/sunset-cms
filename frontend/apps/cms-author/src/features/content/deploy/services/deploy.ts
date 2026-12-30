'use client';

import type {
  DeployCheckResponse,
  DeployCreateResponse,
  DeployFlowType,
  DeployLatestRequestByContentResponse,
  DeployPriority,
} from '@/features/content/deploy/types';

import { apiFetchJson } from '@sunset/api-common';

export async function checkDeploy(contentIds: readonly number[]) {
  return apiFetchJson<DeployCheckResponse[]>('/api/admin/content/deploy/check', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ contentIds }),
  });
}

export async function createDeploy(params: {
  requestType: DeployFlowType;
  priority: DeployPriority;
  scheduleAt: string | null;
  message: string | null;
  contentIds: readonly number[];
}) {
  return apiFetchJson<DeployCreateResponse>('/api/admin/content/deploy', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      requestType: params.requestType,
      priority: params.priority,
      scheduleAt: params.scheduleAt,
      message: params.message,
      contentIds: params.contentIds,
    }),
  });
}

export async function cancelDeploy(deployRequestId: number, comment: string) {
  return apiFetchJson<void>(`/api/admin/content/deploy/${deployRequestId}/cancel`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ comment: comment.trim() }),
  });
}

export async function latestDeployRequestsByContentIds(contentIds: readonly number[]) {
  return apiFetchJson<DeployLatestRequestByContentResponse[]>('/api/admin/content/deploy/requests/by-content', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ contentIds }),
  });
}
