import { describe, expect, it, vi } from 'vitest';

import { Button } from './Button';

import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

describe('Button', () => {
  it('버튼 텍스트를 렌더링하고 클릭 핸들러를 호출한다', async () => {
    const onClick = vi.fn();
    render(<Button onClick={onClick}>저장</Button>);
    await userEvent.click(screen.getByRole('button', { name: '저장' }));
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('disabled 상태에서는 클릭되지 않는다', async () => {
    const onClick = vi.fn();
    render(
      <Button disabled onClick={onClick}>
        저장
      </Button>,
    );
    const button = screen.getByRole('button', { name: '저장' });
    expect(button).toBeDisabled();
    await userEvent.click(button);
    expect(onClick).not.toHaveBeenCalled();
  });

  it('variant 클래스를 적용한다', () => {
    render(<Button variant="destructive">삭제</Button>);
    expect(screen.getByRole('button', { name: '삭제' }).className).toContain('bg-destructive');
  });

  it('asChild면 자식 요소를 버튼 스타일로 렌더링한다', () => {
    render(
      <Button asChild>
        <a href="/admin">관리로 이동</a>
      </Button>,
    );
    const link = screen.getByRole('link', { name: '관리로 이동' });
    expect(link).toHaveAttribute('href', '/admin');
    expect(link.className).toContain('inline-flex');
  });
});
