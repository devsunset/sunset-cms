import { describe, expect, it, vi } from 'vitest';

import { CmsErrorPage } from './CmsErrorPage';
import { CmsNotFoundPage } from './CmsNotFoundPage';

import '@testing-library/jest-dom/vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

describe('cms-common', () => {
  it('오류 페이지 다시 시도와 홈 링크가 동작한다', async () => {
    const onRetry = vi.fn();
    render(<CmsErrorPage onRetry={onRetry} homeHref="/home" />);
    expect(screen.getByText('500')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: '다시 시도' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('link', { name: '홈으로' })).toHaveAttribute(
      'href',
      '/home',
    );
  });

  it('404 페이지가 기본 홈 링크를 렌더링한다', () => {
    render(<CmsNotFoundPage />);
    expect(screen.getByText('404')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '홈으로' })).toHaveAttribute(
      'href',
      '/',
    );
  });
});
