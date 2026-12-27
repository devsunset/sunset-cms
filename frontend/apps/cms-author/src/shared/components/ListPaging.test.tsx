import { describe, expect, it, vi } from 'vitest';

import { PaginationNumberBar } from './ListPaging';

import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

describe('PaginationNumberBar', () => {
  it('현재 페이지를 aria-current로 표시한다', () => {
    render(
      <PaginationNumberBar
        page={1}
        totalPages={5}
        total={50}
        onPageChange={vi.fn()}
      />,
    );
    expect(
      screen
        .getByRole('button', { name: '2페이지' })
        .getAttribute('aria-current'),
    ).toBe('page');
  });

  it('페이지가 10개 미만이면 바로가기 입력을 보여주지 않는다', () => {
    render(
      <PaginationNumberBar
        page={0}
        totalPages={9}
        total={90}
        onPageChange={vi.fn()}
      />,
    );
    expect(screen.queryByRole('button', { name: '이동' })).toBeNull();
  });

  it('바로가기 입력으로 원하는 페이지로 이동하고 범위를 벗어나면 맞춘다', async () => {
    const onPageChange = vi.fn();
    render(
      <PaginationNumberBar
        page={0}
        totalPages={20}
        total={200}
        onPageChange={onPageChange}
      />,
    );
    const input = screen.getByLabelText(/이동할 페이지 번호/);
    await userEvent.type(input, '7');
    await userEvent.click(screen.getByRole('button', { name: '이동' }));
    expect(onPageChange).toHaveBeenCalledWith(6);

    await userEvent.type(input, '999');
    await userEvent.click(screen.getByRole('button', { name: '이동' }));
    expect(onPageChange).toHaveBeenCalledWith(19);
  });

  it('데이터가 없으면 렌더링하지 않는다', () => {
    const { container } = render(
      <PaginationNumberBar
        page={0}
        totalPages={1}
        total={0}
        onPageChange={vi.fn()}
      />,
    );
    expect(container.firstChild).toBeNull();
  });
});
