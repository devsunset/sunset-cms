import { describe, expect, it, vi } from 'vitest';

import { EmptyState, ErrorState, TableSkeleton } from './FeedbackStates';

import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

describe('EmptyState', () => {
  it('제목·설명과 다음 행동 버튼을 렌더링한다', async () => {
    const onCreate = vi.fn();
    render(
      <EmptyState
        title="템플릿이 없습니다."
        description="새 템플릿을 만들어 보세요."
        action={
          <button type="button" onClick={onCreate}>
            템플릿 생성
          </button>
        }
      />,
    );
    expect(screen.getByText('템플릿이 없습니다.')).toBeInTheDocument();
    expect(screen.getByText('새 템플릿을 만들어 보세요.')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: '템플릿 생성' }));
    expect(onCreate).toHaveBeenCalledTimes(1);
  });
});

describe('ErrorState', () => {
  it('alert 역할로 표시하고 다시 시도 버튼이 동작한다', async () => {
    const onRetry = vi.fn();
    render(
      <ErrorState title="목록을 불러오지 못했습니다." onRetry={onRetry} />,
    );
    expect(screen.getByRole('alert')).toHaveTextContent(
      '목록을 불러오지 못했습니다.',
    );
    await userEvent.click(screen.getByRole('button', { name: '다시 시도' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('onRetry가 없으면 버튼을 보여주지 않는다', () => {
    render(<ErrorState />);
    expect(
      screen.queryByRole('button', { name: '다시 시도' }),
    ).not.toBeInTheDocument();
  });
});

describe('TableSkeleton', () => {
  it('로딩 상태임을 알리고 행 수만큼 스켈레톤을 그린다', () => {
    const { container } = render(<TableSkeleton rows={3} columns={2} />);
    const status = screen.getByRole('status');
    expect(status).toHaveAttribute('aria-busy', 'true');
    expect(container.querySelectorAll('.animate-pulse')).toHaveLength(6);
  });
});
