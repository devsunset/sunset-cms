import { useMemo } from 'react';

import { createTag, deleteTag, fetchTags, updateTag } from '@/features/site/tags/services/tags';
import type { TagWriteRequest } from '@/features/site/tags/types';
import type { CrudField } from '@/shared/types/crud-field';

const tagFields: readonly CrudField[] = [
  { key: 'keyword', label: '태그 값', required: true },
  { key: 'displayLabel', label: '디스플레이값', required: true },
  { key: 'active', label: '사용 여부', type: 'checkbox' },
  { key: 'excluded', label: '제외 여부', type: 'checkbox' },
];

export function useTags() {
  const fields = useMemo(() => tagFields, []);
  const api = useMemo(
    () => ({
      list: fetchTags,
      create: (body: TagWriteRequest) => createTag(body),
      update: (id: string, body: TagWriteRequest) => updateTag(id, body),
      remove: (id: string) => deleteTag(id),
    }),
    [],
  );

  return {
    fields,
    api,
  };
}
