import { afterEach, describe, expect, it, vi } from 'vitest';

import { copyText } from './copy-text';

describe('copyText', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('clipboard API가 되면 그대로 복사한다', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    });
    await expect(copyText('hello')).resolves.toBe(true);
    expect(writeText).toHaveBeenCalledWith('hello');
  });

  it('clipboard API가 실패하면 textarea 폴백으로 복사한다', async () => {
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: vi.fn().mockRejectedValue(new Error('denied')) },
      configurable: true,
    });
    const execCommand = vi.fn().mockReturnValue(true);
    Object.defineProperty(document, 'execCommand', {
      value: execCommand,
      configurable: true,
    });
    await expect(copyText('fallback')).resolves.toBe(true);
    expect(execCommand).toHaveBeenCalledWith('copy');
    // 폴백 textarea가 문서에 남지 않는다.
    expect(document.querySelector('textarea')).toBeNull();
  });

  it('둘 다 실패하면 false를 돌려준다', async () => {
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: vi.fn().mockRejectedValue(new Error('denied')) },
      configurable: true,
    });
    Object.defineProperty(document, 'execCommand', {
      value: vi.fn().mockReturnValue(false),
      configurable: true,
    });
    await expect(copyText('nope')).resolves.toBe(false);
  });
});
