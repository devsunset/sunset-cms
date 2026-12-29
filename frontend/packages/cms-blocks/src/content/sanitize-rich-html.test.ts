import { describe, expect, it } from 'vitest';

import { sanitizeRichTextHtml } from './sanitize-rich-html';

describe('sanitizeRichTextHtml', () => {
  it('빈 입력은 빈 문자열을 반환한다', () => {
    expect(sanitizeRichTextHtml('')).toBe('');
    expect(sanitizeRichTextHtml('   ')).toBe('');
    expect(sanitizeRichTextHtml()).toBe('');
  });

  it('허용된 서식 태그는 유지한다', () => {
    const out = sanitizeRichTextHtml(
      '<p><strong>굵게</strong> <em>기울임</em></p><ul><li>항목</li></ul>',
    );
    expect(out).toContain('<strong>굵게</strong>');
    expect(out).toContain('<li>항목</li>');
  });

  it('script와 iframe을 제거한다', () => {
    const out = sanitizeRichTextHtml(
      '<p>본문</p><script>alert(1)</script><iframe src="https://example.com"></iframe>',
    );
    expect(out).not.toContain('<script');
    expect(out).not.toContain('<iframe');
    expect(out).toContain('본문');
  });

  it('javascript: 스킴 링크의 href를 제거한다', () => {
    const out = sanitizeRichTextHtml('<a href="javascript:alert(1)">링크</a>');
    expect(out).not.toContain('javascript:');
  });

  it('https 링크는 유지한다', () => {
    const out = sanitizeRichTextHtml(
      '<a href="https://example.com/path">링크</a>',
    );
    expect(out).toContain('href="https://example.com/path"');
  });

  it('문단·제목 정렬과 들여쓰기를 유지한다', () => {
    const out = sanitizeRichTextHtml(
      '<p style="text-align:center; margin-inline-start:40px">가운데</p><h2 style="text-align:right">제목</h2>',
    );
    expect(out).toContain('text-align:center');
    expect(out).toContain('margin-inline-start:40px');
    expect(out).toContain('text-align:right');
  });

  it('허용되지 않은 style 속성은 제거한다', () => {
    const out = sanitizeRichTextHtml(
      '<span style="position:fixed; color:#ff0000">텍스트</span>',
    );
    expect(out).not.toContain('position');
    expect(out).toContain('color:#ff0000');
  });
});
