'use client';

import { useEffect, useRef } from 'react';

import type { ContentResponse } from '@/features/content/types/types/content';

type ApiEnvelope = Readonly<{ success?: boolean; message?: string }>;

/** API가 success=false로 돌아왔을 때 한 번만 토스트(미리보기 팝업 공통). */
export function useContentPreviewNotFoundToast(input: {
  readonly isLoading: boolean;
  readonly error: unknown;
  readonly content: ContentResponse | null;
  readonly data?: ApiEnvelope | null;
  readonly pushToast: (payload: {
    title: string;
    description?: string;
    variant: 'warning';
  }) => void;
}): void {
  const { isLoading, error, content, data, pushToast } = input;
  const fired = useRef(false);

  useEffect(() => {
    if (isLoading || error != null || content != null) {
      return;
    }
    if (data == null || data.success) {
      return;
    }
    if (fired.current) {
      return;
    }
    fired.current = true;
    pushToast({
      title: '콘텐츠를 찾을 수 없습니다',
      description: data.message ?? undefined,
      variant: 'warning',
    });
  }, [isLoading, error, content, data, pushToast]);
}

export function useContentPreviewDocumentTitle(
  content: { title?: string } | null,
  fallbackTitle: string,
): void {
  useEffect(() => {
    if (content == null) {
      document.title = fallbackTitle;
      return;
    }
    document.title = content.title?.trim() || fallbackTitle;
  }, [content, fallbackTitle]);
}
