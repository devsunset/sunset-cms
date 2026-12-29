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
      <QuoteBlockView blockId="q1" data={{ quote: '콘텐츠는 신뢰다', cite: 'SUNSET', align: 'left', variant: 'default' }} />,
    );
    expect(screen.getByText(/콘텐츠는 신뢰다/)).toBeInTheDocument();
    expect(screen.getByText(/SUNSET/)).toBeInTheDocument();
  });

  it('출처가 비어 있으면 figcaption을 렌더링하지 않는다', () => {
    const { container } = render(
      <QuoteBlockView blockId="q2" data={{ quote: '출처 없음', cite: '  ', align: 'left', variant: 'default' }} />,
    );
    expect(container.querySelector('figcaption')).toBeNull();
  });
});

import { manifest as quoteManifest } from './manifest';
import { QuoteServerView } from './View';

describe('공개 렌더링 인용 블록', () => {
  it('기본 템플릿 시드의 quote 필드를 공개 파싱에서 잃지 않는다', () => {
    const parsed = quoteManifest.parseContentBlock({
      id: 'q1',
      data: { quote: '인상적인 한 문장', cite: '출처', align: 'left', variant: 'default' },
    } as never);
    expect(parsed?.data).toMatchObject({ text: '인상적인 한 문장', cite: '출처' });
  });

  it('emphasis variant를 공개 파싱에서 잃지 않는다', () => {
    const parsed = quoteManifest.parseContentBlock({
      id: 'q3',
      data: { quote: '강조 인용', align: 'center', variant: 'emphasis' },
    } as never);
    expect(parsed?.data).toMatchObject({ text: '강조 인용', variant: 'emphasis' });
  });

  it('QuoteServerView가 quote 필드를 표시한다', () => {
    render(
      <QuoteServerView
        block={{ id: 'q2', type: 'QUOTE', data: { quote: '공개 인용문', cite: '운영 가이드' } } as never}
      />,
    );
    expect(screen.getByText(/공개 인용문/)).toBeTruthy();
    expect(screen.getByText(/운영 가이드/)).toBeTruthy();
  });
});
