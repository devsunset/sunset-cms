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
    expect(screen.getByRole('button', { name: '삭제' }).className).toContain(
      'bg-destructive',
    );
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

  it('라벨 의미에 맞는 아이콘을 앞에 자동으로 붙인다', () => {
    render(
      <>
        <Button size="sm" variant="outline">
          수정
        </Button>
        <Button>검색 초기화</Button>
        <Button variant="destructive">삭제</Button>
      </>,
    );
    const edit = screen.getByRole('button', { name: '수정' });
    expect(edit.querySelector('[data-button-icon]')).not.toBeNull();
    expect(edit.querySelector('svg')?.getAttribute('class')).toContain(
      'lucide-pencil',
    );
    expect(
      screen
        .getByRole('button', { name: '검색 초기화' })
        .querySelector('svg')
        ?.getAttribute('class'),
    ).toContain('lucide-rotate-ccw');
    expect(
      screen
        .getByRole('button', { name: '삭제' })
        .querySelector('svg')
        ?.getAttribute('class'),
    ).toContain('lucide-trash-2');
  });

  it('이미 아이콘이 있으면 중복으로 붙이지 않는다', () => {
    render(
      <Button>
        <svg aria-hidden viewBox="0 0 24 24" />
        저장
      </Button>,
    );
    expect(
      screen.getByRole('button', { name: '저장' }).querySelectorAll('svg'),
    ).toHaveLength(1);
  });

  it('icon={null}이면 아이콘을 붙이지 않는다', () => {
    render(<Button icon={null}>저장</Button>);
    expect(
      screen.getByRole('button', { name: '저장' }).querySelector('svg'),
    ).toBeNull();
  });

  it('asChild 링크에도 아이콘을 앞에 붙인다', () => {
    render(
      <Button asChild>
        <a href="/admin/content/contents">콘텐츠 목록으로</a>
      </Button>,
    );
    const link = screen.getByRole('link', { name: '콘텐츠 목록으로' });
    expect(link.querySelector('[data-button-icon]')).not.toBeNull();
  });
});
