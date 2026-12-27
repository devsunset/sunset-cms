import { describe, expect, it } from 'vitest';

import { headingBlockDefinition } from './index';
import { HeadingBlockView, HeadingServerView } from './View';

import { render, screen } from '@testing-library/react';

describe('headingBlockDefinition.parseData', () => {
  it('정상 입력을 그대로 유지한다', () => {
    expect(
      headingBlockDefinition.parseData({ text: '제목', level: 3, align: 'center', variant: 'accent' }),
    ).toEqual({ text: '제목', level: 3, align: 'center', variant: 'accent' });
  });

  it('객체가 아닌 입력은 기본값으로 대체한다', () => {
    expect(headingBlockDefinition.parseData(null)).toEqual({
      text: '새 제목',
      level: 2,
      align: 'left',
      variant: 'default',
    });
    expect(headingBlockDefinition.parseData('문자열')).toEqual(headingBlockDefinition.parseData(undefined));
  });

  it('허용되지 않은 level/align/variant는 기본값으로 교정한다', () => {
    expect(headingBlockDefinition.parseData({ text: 'x', level: 5, align: 'justify', variant: 'neon' })).toEqual({
      text: 'x',
      level: 2,
      align: 'left',
      variant: 'default',
    });
  });

  it('빈 문자열 text는 편집 중 상태로 유지한다', () => {
    expect(headingBlockDefinition.parseData({ text: '', level: 2 }).text).toBe('');
  });
});

describe('HeadingBlockView', () => {
  it('level에 맞는 제목 태그로 렌더링한다', () => {
    render(<HeadingBlockView blockId="b1" data={{ text: '큰 제목', level: 2, align: 'left', variant: 'default' }} />);
    expect(screen.getByRole('heading', { level: 2, name: '큰 제목' })).toBeInTheDocument();
  });

  it('level 4는 h4로 렌더링한다', () => {
    render(<HeadingBlockView blockId="b2" data={{ text: '작은 제목', level: 4, align: 'right', variant: 'accent' }} />);
    expect(screen.getByRole('heading', { level: 4, name: '작은 제목' })).toBeInTheDocument();
  });
});

describe('HeadingServerView', () => {
  it('저장된 블록 데이터에서 텍스트와 레벨을 읽는다', () => {
    render(<HeadingServerView block={{ id: 's1', type: 'HEADING', data: { level: 3, text: '서버 제목' } }} />);
    expect(screen.getByRole('heading', { level: 3, name: '서버 제목' })).toBeInTheDocument();
  });

  it('데이터가 비어 있으면 빈 h4로 렌더링한다', () => {
    const { container } = render(<HeadingServerView block={{ id: 's2', type: 'HEADING', data: {} }} />);
    expect(container.querySelector('h4')?.textContent).toBe('');
  });
});
