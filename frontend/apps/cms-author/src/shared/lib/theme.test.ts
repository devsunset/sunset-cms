import { afterEach, describe, expect, it } from 'vitest';

import { applyTheme, currentTheme, resolveInitialTheme, THEME_STORAGE_KEY } from './theme';

afterEach(() => {
  document.documentElement.classList.remove('dark');
  document.documentElement.style.colorScheme = '';
  localStorage.clear();
});

describe('resolveInitialTheme', () => {
  it('저장값을 우선하고 없으면 시스템 선호를 따른다', () => {
    expect(resolveInitialTheme('dark', false)).toBe('dark');
    expect(resolveInitialTheme('light', true)).toBe('light');
    expect(resolveInitialTheme(null, true)).toBe('dark');
    expect(resolveInitialTheme('bogus', false)).toBe('light');
  });
});

describe('applyTheme', () => {
  it('dark 클래스를 실제로 붙였다 떼고 선택값을 저장한다', () => {
    applyTheme('dark');
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(currentTheme()).toBe('dark');
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark');

    applyTheme('light');
    expect(document.documentElement.classList.contains('dark')).toBe(false);
    expect(currentTheme()).toBe('light');
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('light');
  });
});
