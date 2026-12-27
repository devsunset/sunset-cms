'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { Dispatch, SetStateAction } from 'react';

import { templateBlocksToStudioBlocks } from '@/features/content/types/lib/map-template-blocks';
import type { ContentTypesDetail, ContentTypesSummary } from '@/features/content/types/types';
import { confirmAction } from '@/shared/lib/confirm-action';

import { apiFetchJson } from '@sunset/api-common';
import type { StudioBlock } from '@sunset/cms-blocks';
import { Label, Select } from '@sunset/ui';
import { useQuery } from '@tanstack/react-query';

type ContentTypesPickerProps = Readonly<{
  studioBlocks: readonly StudioBlock[];
  setStudioBlocks: Dispatch<SetStateAction<StudioBlock[]>>;
  /** 생성 API에 넘길 `contentTypeId`(미선택 시 null) */
  onContentTypeIdChange: (id: number | null) => void;
}>;

/**
 * 신규 콘텐츠 작성(`/admin/content/contents/new`)에서만 쓰는 유형 선택·템플릿 블록 주입 UI.
 * 콘텐츠 유형 도메인은 `content-types` 피처에 둔다.
 */
export function ContentTypesPicker({
  studioBlocks,
  setStudioBlocks,
  onContentTypeIdChange,
}: ContentTypesPickerProps) {
  const [selectedContentTypeId, setSelectedContentTypeId] = useState<number | ''>('');
  const appliedTemplateTypeId = useRef<number | null>(null);

  const { data: activeTypes = [] } = useQuery({
    queryKey: ['content-types', 'active'],
    queryFn: async () => {
      const res = await apiFetchJson<ContentTypesSummary[]>('/api/admin/content/types?activeOnly=true');
      if (!res.success) {
        throw new Error(res.message ?? '콘텐츠 유형 목록을 불러오지 못했습니다.');
      }
      return res.data ?? [];
    },
  });

  const { data: selectedTypeDetail } = useQuery({
    queryKey: ['content-types', selectedContentTypeId],
    queryFn: async () => {
      const res = await apiFetchJson<ContentTypesDetail>(`/api/admin/content/types/${selectedContentTypeId}`);
      if (!res.success || res.data == null) {
        throw new Error(res.message ?? '유형 상세를 불러오지 못했습니다.');
      }
      return res.data;
    },
    enabled: typeof selectedContentTypeId === 'number',
  });

  useEffect(() => {
    if (selectedTypeDetail == null) {
      return;
    }
    if (appliedTemplateTypeId.current === selectedTypeDetail.id) {
      return;
    }
    appliedTemplateTypeId.current = selectedTypeDetail.id;
    setStudioBlocks(templateBlocksToStudioBlocks(selectedTypeDetail.blocks));
  }, [selectedTypeDetail, setStudioBlocks]);

  const onPickContentType = useCallback(
    async (next: number | '') => {
      if (next === '') {
        setSelectedContentTypeId('');
        appliedTemplateTypeId.current = null;
        onContentTypeIdChange(null);
        return;
      }
      if (studioBlocks.length > 0 && next !== selectedContentTypeId) {
        if (!(await confirmAction('캔버스를 선택한 유형의 템플릿 블록으로 교체할까요?'))) {
          return;
        }
      }
      appliedTemplateTypeId.current = null;
      setSelectedContentTypeId(next);
      onContentTypeIdChange(next);
    },
    [selectedContentTypeId, studioBlocks.length, onContentTypeIdChange],
  );

  return (
    <div className="shrink-0 rounded-lg border border-slate-200 bg-white px-4 py-3 shadow-sm">
      <div className="flex max-w-md flex-col gap-2">
        <Label htmlFor="new-content-type-pick">콘텐츠 유형 (선택)</Label>
        <Select
          id="new-content-type-pick"
          className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
          value={selectedContentTypeId === '' ? '' : String(selectedContentTypeId)}
          onChange={(e) => {
            const v = e.target.value;
            void onPickContentType(v === '' ? '' : Number(v));
          }}
        >
          <option value="">선택 안 함</option>
          {activeTypes.map((t) => (
            <option key={t.id} value={String(t.id)}>
              {t.name}
            </option>
          ))}
        </Select>
        <p className="text-xs text-slate-500">
          활성(ACTIVE) 유형만 표시됩니다. 선택 시 캔버스에 템플릿 블록이 채워집니다.
        </p>
      </div>
    </div>
  );
}
