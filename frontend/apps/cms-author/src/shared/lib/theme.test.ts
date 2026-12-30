import { afterEach, describe, expect, it } from 'vitest';

import {
  applySkin,
  applyTheme,
  currentSkin,
  currentTheme,
  resolveInitialSkin,
  resolveInitialTheme,
  SKIN_STORAGE_KEY,
  THEME_STORAGE_KEY,
} from './theme';

afterEach(() => {
  document.documentElement.classList.remove('dark');
  delete document.documentElement.dataset.skin;
  document.documentElement.style.colorScheme = '';
  localStorage.clear();
});

describe('resolveInitialTheme', () => {
  it('저장값을 우선하고 없으면 라이트가 기본이다', () => {
    expect(resolveInitialTheme('dark', false)).toBe('dark');
    expect(resolveInitialTheme('light', true)).toBe('light');
    expect(resolveInitialTheme(null, true)).toBe('light');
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

describe('applySkin', () => {
  it('선셋/다크/라이트 스킨을 문서에 실제로 적용하고 저장한다', () => {
    applySkin('sunset');
    expect(document.documentElement.dataset.skin).toBe('sunset');
    expect(document.documentElement.classList.contains('dark')).toBe(false);
    expect(currentSkin()).toBe('sunset');
    expect(localStorage.getItem(SKIN_STORAGE_KEY)).toBe('sunset');

    applySkin('dark');
    expect(document.documentElement.dataset.skin).toBeUndefined();
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(currentSkin()).toBe('dark');

    applySkin('light');
    expect(document.documentElement.classList.contains('dark')).toBe(false);
    expect(currentSkin()).toBe('light');
    expect(resolveInitialSkin('sunset', true)).toBe('sunset');
    expect(resolveInitialSkin('bogus', true)).toBe('light');
    expect(resolveInitialSkin(null, false)).toBe('light');
  });
});
