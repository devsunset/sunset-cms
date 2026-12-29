import { describe, expect, it, vi } from 'vitest';

import { LexicalBodyEditor } from './LexicalBodyEditor';

import { render, screen } from '@testing-library/react';

describe('LexicalBodyEditor', () => {
  it('빈 본문으로 초기화된다', () => {
    render(<LexicalBodyEditor value="" onChange={vi.fn()} />);
    expect(screen.getByTestId('lexical-body-editor')).toBeTruthy();
  });
  it('기존 HTML 본문으로 초기화된다', () => {
    render(<LexicalBodyEditor value="<p>hello</p>" onChange={vi.fn()} />);
    expect(screen.getByTestId('lexical-body-editor')).toBeTruthy();
  });
});
