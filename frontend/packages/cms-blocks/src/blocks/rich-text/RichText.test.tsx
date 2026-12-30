import { describe, expect, it } from 'vitest';

import { richTextBlockDefinition } from './index';
import { RichTextBlockView } from './View';

import { render } from '@testing-library/react';

describe('richTextBlockDefinition.parseData', () => {
  it('html 문자열을 유지한다', () => {
    expect(richTextBlockDefinition.parseData({ html: '<p>본문</p>' })).toEqual({ html: '<p>본문</p>' });
  });

  it('html이 문자열이 아니면 빈 문자열로 대체한다', () => {
    expect(richTextBlockDefinition.parseData({ html: 123 })).toEqual({ html: '' });
    expect(richTextBlockDefinition.parseData(null)).toEqual({ html: '' });
  });

  it('summarize는 태그를 제거한 평문을 반환한다', () => {
    const summary = richTextBlockDefinition.summarize?.({
      id: 'r1',
      type: 'RICH_TEXT',
      data: { html: '<p>첫 문장</p><p>둘째 문장</p>' },
    });
    expect(summary).toBe('첫 문장 둘째 문장');
  });
});

describe('RichTextBlockView', () => {
  it('허용된 HTML은 렌더링하고 script는 제거한다', () => {
    const { container } = render(
      <RichTextBlockView
        blockId="r2"
        data={{ html: '<p>안전한 본문</p><script>alert(1)</script>' }}
      />,
    );
    expect(container.querySelector('p')?.textContent).toBe('안전한 본문');
    expect(container.querySelector('script')).toBeNull();
  });

  it('이벤트 핸들러 속성은 제거한다', () => {
    const { container } = render(
      <RichTextBlockView blockId="r3" data={{ html: '<p onclick="alert(1)">클릭</p>' }} />,
    );
    expect(container.querySelector('p')?.getAttribute('onclick')).toBeNull();
  });
});
