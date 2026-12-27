'use client';

import type { ApiResponse } from '@sunset/api-common';

export function normalizeApiResponse<T>(raw: unknown): ApiResponse<T> {
  if (
    raw != null &&
    typeof raw === 'object' &&
    'success' in raw &&
    'data' in raw &&
    (raw as { data?: unknown }).data != null &&
    typeof (raw as { data?: unknown }).data === 'object' &&
    'success' in ((raw as { data?: unknown }).data as object)
  ) {
    return (raw as { data: ApiResponse<T> }).data;
  }
  return raw as ApiResponse<T>;
}
