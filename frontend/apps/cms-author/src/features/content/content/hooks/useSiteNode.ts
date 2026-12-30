'use client';

import type { SiteNode, SiteNodeDeleteCheck, SiteNodeUpsertRequest } from '@/features/content/types/types/site-node';

import { apiFetchJson, type ApiResponse } from '@sunset/api-common';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

export function useSiteNodeTree() {
  return useQuery({
    queryKey: ['author-site-node-tree'],
    queryFn: () => apiFetchJson<SiteNode[]>('/api/admin/content/site-nodes/tree'),
    staleTime: 0,
  });
}

async function postSiteNode(payload: SiteNodeUpsertRequest) {
  return apiFetchJson<SiteNode>('/api/admin/content/site-nodes', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

async function putSiteNode(id: number, payload: SiteNodeUpsertRequest) {
  return apiFetchJson<SiteNode>(`/api/admin/content/site-nodes/${id}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

async function deleteSiteNode(id: number) {
  return apiFetchJson<null>(`/api/admin/content/site-nodes/${id}`, { method: 'DELETE' });
}

async function getSiteNodeDeleteCheck(id: number) {
  return apiFetchJson<SiteNodeDeleteCheck>(`/api/admin/content/site-nodes/${id}/delete-check`, {
    method: 'GET',
  });
}

export function useCreateSiteNode() {
  const queryClient = useQueryClient();
  return useMutation<ApiResponse<SiteNode>, Error, SiteNodeUpsertRequest>({
    mutationFn: postSiteNode,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['author-site-node-tree'] });
    },
  });
}

export function useUpdateSiteNode() {
  const queryClient = useQueryClient();
  return useMutation<ApiResponse<SiteNode>, Error, { id: number; payload: SiteNodeUpsertRequest }>({
    mutationFn: ({ id, payload }) => putSiteNode(id, payload),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['author-site-node-tree'] });
    },
  });
}

export function useDeleteSiteNode() {
  const queryClient = useQueryClient();
  return useMutation<ApiResponse<null>, Error, number>({
    mutationFn: deleteSiteNode,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['author-site-node-tree'] });
    },
  });
}

export function useSiteNodeDeleteCheck() {
  return useMutation<ApiResponse<SiteNodeDeleteCheck>, Error, number>({
    mutationFn: getSiteNodeDeleteCheck,
  });
}
