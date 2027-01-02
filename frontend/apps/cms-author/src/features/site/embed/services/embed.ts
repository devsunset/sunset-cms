import type { ContentEmbed, EmbedUpsertRequest } from '@/features/site/embed/types';

import { apiFetchJson } from '@sunset/api-common';

const BASE_PATH = '/api/admin/site/embeds';

export async function fetchEmbeds(): Promise<ContentEmbed[]> {
  const response = await apiFetchJson<ContentEmbed[]>(BASE_PATH, { cache: 'no-store' });
  return response.data ?? [];
}

export async function createEmbed(body: EmbedUpsertRequest): Promise<ContentEmbed> {
  const response = await apiFetchJson<ContentEmbed>(BASE_PATH, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (response.data == null) throw new Error('임베드 등록 결과가 비어 있습니다.');
  return response.data;
}

export async function updateEmbed(id: number, body: EmbedUpsertRequest): Promise<ContentEmbed> {
  const response = await apiFetchJson<ContentEmbed>(`${BASE_PATH}/${id}`, {
    method: 'PUT',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (response.data == null) throw new Error('임베드 수정 결과가 비어 있습니다.');
  return response.data;
}

export async function deleteEmbed(id: number): Promise<void> {
  await apiFetchJson<null>(`${BASE_PATH}/${id}`, { method: 'DELETE' });
}
