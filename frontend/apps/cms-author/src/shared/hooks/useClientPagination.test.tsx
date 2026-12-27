import { describe, expect, it } from 'vitest';

import { useClientPagination } from './useClientPagination';

import { act, renderHook } from '@testing-library/react';

describe('useClientPagination', () => {
  it('페이지 크기로 나눠 현재 페이지 항목만 돌려준다', () => {
    const items = Array.from({ length: 25 }, (_, i) => i + 1);
    const { result } = renderHook(() => useClientPagination(items, 10));
    expect(result.current.total).toBe(25);
    expect(result.current.totalPages).toBe(3);
    expect(result.current.pageItems).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);

    act(() => result.current.setPage(2));
    expect(result.current.pageItems).toEqual([21, 22, 23, 24, 25]);
  });

  it('항목이 줄면 현재 페이지를 마지막 페이지로 당긴다', () => {
    const many = Array.from({ length: 30 }, (_, i) => i);
    const few = [1, 2, 3];
    const { result, rerender } = renderHook(
      ({ items }: { items: readonly number[] }) =>
        useClientPagination(items, 10),
      { initialProps: { items: many } },
    );
    act(() => result.current.setPage(2));
    expect(result.current.page).toBe(2);

    rerender({ items: few });
    expect(result.current.page).toBe(0);
    expect(result.current.pageItems).toEqual([1, 2, 3]);
  });

  it('빈 목록은 1페이지로 취급한다', () => {
    const { result } = renderHook(() => useClientPagination([], 10));
    expect(result.current.totalPages).toBe(1);
    expect(result.current.pageItems).toEqual([]);
  });
});
