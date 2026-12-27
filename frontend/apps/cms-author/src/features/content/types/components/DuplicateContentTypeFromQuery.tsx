'use client';

import { type Dispatch, type SetStateAction, useEffect, useRef } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';

import { templateBlocksToStudioBlocks } from '@/features/content/types/lib/map-template-blocks';
import type { ContentTypesDetail } from '@/features/content/types/types';
import { useToast } from '@/shared/components/toast/ToastProvider';

import { apiFetchJson } from '@sunset/api-common';
import type { StudioBlock } from '@sunset/cms-blocks';
import { useQuery } from '@tanstack/react-query';

type DuplicateContentTypeFromQueryProps = Readonly<{
  setName: Dispatch<SetStateAction<string>>;
  setDescription: Dispatch<SetStateAction<string>>;
  setStatus: Dispatch<SetStateAction<string>>;
  setStudioBlocks: Dispatch<SetStateAction<StudioBlock[]>>;
}>;

/**
 * `/admin/content/types/new?duplicateFrom={id}` 진입 시 원본 상세를 불러와
 * 블록만 캔버스에 반영하고, 이름·설명·상태는 비운 뒤 쿼리를 제거한다.
 */
export function DuplicateContentTypeFromQuery({
  setName,
  setDescription,
  setStatus,
  setStudioBlocks,
}: DuplicateContentTypeFromQueryProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { push: toast } = useToast();
  const appliedIdRef = useRef<number | null>(null);
  const loadErrorToastRef = useRef(false);

  const raw = searchParams?.get('duplicateFrom') ?? null;
  const sourceId = raw != null && raw.trim() !== '' ? Number.parseInt(raw, 10) : Number.NaN;
  const valid = Number.isFinite(sourceId) && sourceId > 0;

  const { data, isError, error, isSuccess } = useQuery({
    queryKey: ['content-types', sourceId, 'duplicate-seed'],
    queryFn: async () => {
      const res = await apiFetchJson<ContentTypesDetail>(`/api/admin/content/types/${sourceId}`);
      if (!res.success || res.data == null) {
        throw new Error(res.message ?? '원본 유형을 불러오지 못했습니다.');
      }
      return res.data;
    },
    enabled: valid,
  });

  useEffect(() => {
    if (!valid) {
      appliedIdRef.current = null;
      loadErrorToastRef.current = false;
      return;
    }
    if (isError && !loadErrorToastRef.current) {
      loadErrorToastRef.current = true;
      toast({
        title: error instanceof Error ? error.message : '원본 유형을 불러오지 못했습니다.',
        variant: 'destructive',
      });
      router.replace('/admin/content/types/new', { scroll: false });
    }
  }, [valid, isError, error, router, toast]);

  useEffect(() => {
    if (!valid || !isSuccess || data == null) {
      return;
    }
    if (appliedIdRef.current === sourceId) {
      return;
    }
    appliedIdRef.current = sourceId;
    setName('');
    setDescription('');
    setStatus('DRAFT');
    setStudioBlocks(templateBlocksToStudioBlocks(data.blocks ?? []));
    router.replace('/admin/content/types/new', { scroll: false });
  }, [valid, isSuccess, data, sourceId, setName, setDescription, setStatus, setStudioBlocks, router]);

  return null;
}
