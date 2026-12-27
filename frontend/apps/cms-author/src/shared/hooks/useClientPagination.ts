'use client';

import { useEffect, useMemo, useState } from 'react';

/**
 * 서버 페이징이 없는 목록(전체를 한 번에 받는 화면)용 클라이언트 페이징.
 * 항목 수가 줄면 현재 페이지를 마지막 페이지로 당겨 빈 화면을 막는다.
 */
export function useClientPagination<T>(
  items: readonly T[],
  pageSize = 10,
): Readonly<{
  page: number;
  setPage: (next: number) => void;
  pageItems: readonly T[];
  totalPages: number;
  total: number;
}> {
  const [page, setPage] = useState(0);
  const total = items.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  useEffect(() => {
    if (page > totalPages - 1) {
      setPage(totalPages - 1);
    }
  }, [page, totalPages]);

  const pageItems = useMemo(
    () => items.slice(page * pageSize, page * pageSize + pageSize),
    [items, page, pageSize],
  );

  return { page, setPage, pageItems, totalPages, total };
}
