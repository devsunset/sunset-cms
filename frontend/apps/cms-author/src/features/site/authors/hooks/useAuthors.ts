import { useMemo, useState } from 'react';

import {
  createAuthor,
  deleteAuthor,
  fetchAuthorMappedPosts,
  fetchAuthors,
  updateAuthor,
} from '@/features/site/authors/services/authors';
import type { AuthorMappedPost, AuthorWriteRequest } from '@/features/site/authors/types';
import type { CrudField } from '@/shared/types/crud-field';

import type { ApiResponse } from '@sunset/api-common';

const authorFields: readonly CrudField[] = [
  { key: 'displayName', label: '이름', required: true },
  { key: 'organization', label: '소속' },
  { key: 'positionName', label: '직책' },
  { key: 'profileImageUrl', label: '프로필 이미지 URL' },
  { key: 'bio', label: '소개', type: 'textarea' },
  { key: 'active', label: '사용 여부', type: 'checkbox' },
];

export function useAuthors() {
  const [mappedPosts, setMappedPosts] = useState<readonly AuthorMappedPost[]>([]);

  const fields = useMemo(() => authorFields, []);
  const api = useMemo(
    () => ({
      list: fetchAuthors,
      create: (body: AuthorWriteRequest) => createAuthor(body),
      update: (id: string, body: AuthorWriteRequest) => updateAuthor(id, body),
      remove: (id: string) => deleteAuthor(id),
    }),
    [],
  );

  const loadMappedPosts = async (authorId: string): Promise<ApiResponse<readonly AuthorMappedPost[]>> => {
    if (authorId.trim().length === 0) {
      setMappedPosts([]);
      return {
        success: true,
        code: 'OK',
        message: '',
        data: [],
        timestamp: new Date().toISOString(),
      };
    }
    const response = await fetchAuthorMappedPosts(authorId);
    if (response.success) {
      setMappedPosts(response.data ?? []);
    }
    return response;
  };

  return {
    fields,
    api,
    mappedPosts,
    loadMappedPosts,
  };
}
