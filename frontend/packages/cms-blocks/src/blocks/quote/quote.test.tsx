import { describe, expect, it } from 'vitest';

import { quoteBlockDefinition } from './index';
import { QuoteBlockView } from './View';

import { render, screen } from '@testing-library/react';

describe('quoteBlockDefinition.parseData', () => {
  it('정상 입력을 그대로 유지한다', () => {
    expect(
      quoteBlockDefinition.parseData({ quote: '인용', cite: '출처', align: 'center', variant: 'emphasis' }),
    ).toEqual({ quote: '인용', cite: '출처', align: 'center', variant: 'emphasis' });
  });

  it('레거시 text 필드를 quote로 폴백한다', () => {
    expect(quoteBlockDefinition.parseData({ text: '옛 인용문' }).quote).toBe('옛 인용문');
  });

  it('quote가 있으면 레거시 text보다 우선한다', () => {
    expect(quoteBlockDefinition.parseData({ quote: '새 인용문', text: '옛 인용문' }).quote).toBe('새 인용문');
  });

  it('객체가 아닌 입력은 기본값으로 대체한다', () => {
    expect(quoteBlockDefinition.parseData(null)).toEqual({
      quote: '새 인용문',
      cite: '',
      align: 'left',
      variant: 'default',
    });
  });
});

describe('QuoteBlockView', () => {
  it('인용문과 출처를 렌더링한다', () => {
    render(
      <QuoteBlockView blockId="q1" data={{ quote: '콘텐츠는 신뢰다', cite: 'Sunset', align: 'left', variant: 'default' }} />,
    );
    expect(screen.getByText(/콘텐츠는 신뢰다/)).toBeInTheDocument();
    expect(screen.getByText(/Sunset/)).toBeInTheDocument();
  });

  it('출처가 비어 있으면 figcaption을 렌더링하지 않는다', () => {
    const { container } = render(
      <QuoteBlockView blockId="q2" data={{ quote: '출처 없음', cite: '  ', align: 'left', variant: 'default' }} />,
    );
    expect(container.querySelector('figcaption')).toBeNull();
  });
});
