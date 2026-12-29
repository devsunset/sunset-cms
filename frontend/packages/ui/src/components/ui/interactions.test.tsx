import { describe, expect, it, vi } from 'vitest';

import { Button } from './Button';
import { EmptyState, ErrorState, LoadingState } from './FeedbackStates';
import { Input } from './Input';
import { Select } from './Select';

import '@testing-library/jest-dom/vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

/** 버튼·입력 전수 테스트의 공용 컴포넌트 몫: 클릭·입력·상태 표시가 실제로 동작하는지 확인한다. */
describe('공용 UI 상호작용', () => {
  it('Button 클릭이 핸들러를 호출하고 disabled에서는 호출하지 않는다', () => {
    const onClick = vi.fn();
    const { rerender } = render(<Button onClick={onClick}>저장</Button>);
    fireEvent.click(screen.getByRole('button', { name: '저장' }));
    expect(onClick).toHaveBeenCalledTimes(1);
    rerender(<Button disabled onClick={onClick}>저장</Button>);
    fireEvent.click(screen.getByRole('button', { name: '저장' }));
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('Input·Select 입력이 값 변경으로 반영된다', async () => {
    const onInput = vi.fn();
    const onSelect = vi.fn();
    render(
      <>
        <Input aria-label="제목" onChange={onInput} />
        <Select aria-label="상태" onChange={onSelect} defaultValue="draft">
          <option value="draft">초안</option>
          <option value="published">발행</option>
        </Select>
      </>,
    );
    fireEvent.change(screen.getByLabelText('제목'), { target: { value: '새 글' } });
    expect(onInput).toHaveBeenCalled();
    await userEvent.click(screen.getByRole('combobox', { name: '상태' }));
    await userEvent.click(screen.getByRole('option', { name: '발행' }));
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(onSelect.mock.calls[0][0].target.value).toBe('published');
  });

  it('빈·오류·로딩 상태와 재시도 버튼이 동작한다', () => {
    const onRetry = vi.fn();
    render(
      <>
        <EmptyState title="데이터 없음" />
        <ErrorState onRetry={onRetry} />
        <LoadingState />
      </>,
    );
    expect(screen.getByText('데이터 없음')).toBeInTheDocument();
    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveAttribute('aria-busy', 'true');
    fireEvent.click(screen.getByRole('button', { name: '다시 시도' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});
