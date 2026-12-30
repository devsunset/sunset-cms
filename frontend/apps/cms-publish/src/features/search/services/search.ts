import type { SearchResultResponse } from '../types/search';

import { apiFetchJson, type ApiResponse } from '@sunset/api-common';

export async function searchContents(
  q: string,
  page: number,
): Promise<{ data?: SearchResultResponse; error?: string }> {
  try {
    const json = await apiFetchJson<SearchResultResponse>(
      `/api/search?q=${encodeURIComponent(q)}&page=${page}&size=20`,
      { cache: 'no-store' },
    );
    const data = json.success ? json.data ?? undefined : undefined;
    return {
      data,
      error: json.success
        ? undefined
        : (json.message ?? '검색 결과를 불러올 수 없습니다.'),
    };
  } catch (e) {
    if (e && typeof e === 'object' && 'message' in e) {
      const msg = String((e as ApiResponse<unknown> | Error).message ?? '');
      if (msg) return { error: msg };
    }
    return {
      error: e instanceof Error ? e.message : '서버에 연결할 수 없습니다.',
    };
  }
}

