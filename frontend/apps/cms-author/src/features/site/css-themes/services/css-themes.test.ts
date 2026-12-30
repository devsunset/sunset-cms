import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ApiError } from '@sunset/api-common';

const apiFetchJson = vi.fn();

vi.mock('@sunset/api-common', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@sunset/api-common')>();
  return {
    ...actual,
    apiFetchJson: (...args: unknown[]) => apiFetchJson(...args),
  };
});

import {
  createCssTheme,
  fetchAppliedCssThemeCss,
  fetchCssThemeContentTarget,
  fetchCssThemeMenuTargets,
  fetchCssThemes,
  rollbackCssTheme,
  updateCssTheme,
} from './css-themes';

function ok<T>(data: T) {
  return { success: true, code: 'SUCCESS', message: '', data };
}

describe('CSS 테마 서비스', () => {
  beforeEach(() => {
    apiFetchJson.mockReset();
  });

  it('출처는 이름 추측이 아니라 백엔드 source 필드를 쓴다', async () => {
    apiFetchJson.mockImplementation(async (url: string) => {
      if (url.endsWith('/assignments')) return ok([]);
      if (url.endsWith('/css-themes'))
        return ok([{ id: 1, name: '기본', version: 3 }]);
      return ok({
        id: 1,
        name: '기본',
        cssBody: ':root {}',
        source: 'UPLOAD',
        version: 3,
      });
    });
    const themes = await fetchCssThemes();
    expect(themes[0].source).toBe('UPLOAD');
    expect(themes[0].versionNo).toBe(3);
  });

  it('등록·수정 본문에 source와 expectedVersion을 포함한다', async () => {
    apiFetchJson.mockResolvedValue(
      ok({ id: 2, name: 'x', cssBody: '', source: 'MANUAL', version: 1 }),
    );
    await createCssTheme({
      name: 'x',
      description: null,
      cssText: ':root {}',
      source: 'UPLOAD',
    });
    expect(JSON.parse(apiFetchJson.mock.calls[0][1].body)).toMatchObject({
      source: 'UPLOAD',
    });

    apiFetchJson.mockResolvedValue(ok(null));
    await updateCssTheme(2, {
      name: 'x',
      description: null,
      cssText: ':root {}',
      source: 'MANUAL',
      expectedVersion: 3,
    });
    expect(JSON.parse(apiFetchJson.mock.calls[1][1].body)).toMatchObject({
      source: 'MANUAL',
      expectedVersion: 3,
    });
  });

  it('롤백 본문에 expectedVersion을 포함한다', async () => {
    apiFetchJson.mockResolvedValue(ok(null));
    await rollbackCssTheme(2, 1, 3);
    expect(apiFetchJson.mock.calls[0][0]).toContain('/versions/1/rollback');
    expect(JSON.parse(apiFetchJson.mock.calls[0][1].body)).toEqual({
      expectedVersion: 3,
    });
  });

  it('메뉴 대상은 전용 엔드포인트에서 읽고 403을 그대로 던진다', async () => {
    apiFetchJson.mockResolvedValue(
      ok([{ id: 5, name: '공지사항', path: '/notice' }]),
    );
    await expect(fetchCssThemeMenuTargets()).resolves.toEqual([
      { id: 5, name: '공지사항', path: '/notice', label: '공지사항 (/notice)' },
    ]);
    expect(apiFetchJson.mock.calls[0][0]).toBe(
      '/api/admin/site/css-themes/menu-targets',
    );

    apiFetchJson.mockRejectedValue(
      new ApiError({ message: '권한 없음', status: 403 }),
    );
    await expect(fetchCssThemeMenuTargets()).rejects.toMatchObject({
      status: 403,
    });
  });

  it('게시물 대상은 content-target으로 조회하고 없으면 null이다', async () => {
    apiFetchJson.mockResolvedValue(
      ok({ id: 9, title: '가이드', slug: 'menu-guide' }),
    );
    await expect(fetchCssThemeContentTarget('menu-guide')).resolves.toEqual({
      id: 9,
      title: '가이드',
      slug: 'menu-guide',
    });
    expect(apiFetchJson.mock.calls[0][0]).toBe(
      '/api/admin/site/css-themes/content-target?slug=menu-guide',
    );

    apiFetchJson.mockRejectedValue(
      new ApiError({ message: '없음', status: 404 }),
    );
    await expect(fetchCssThemeContentTarget('nope')).resolves.toBeNull();

    apiFetchJson.mockRejectedValue(
      new ApiError({ message: '권한 없음', status: 403 }),
    );
    await expect(
      fetchCssThemeContentTarget('menu-guide'),
    ).rejects.toMatchObject({ status: 403 });
  });

  it('적용 전 기준은 범위·대상 기준 /preview 해석으로 조회한다', async () => {
    apiFetchJson.mockResolvedValue(
      ok({ cssBody: ':root { --sunset-amber: 1 2% 3%; }', themeName: '기본' }),
    );
    await expect(fetchAppliedCssThemeCss({ menuId: 5 })).resolves.toEqual({
      cssText: ':root { --sunset-amber: 1 2% 3%; }',
      themeName: '기본',
    });
    expect(apiFetchJson.mock.calls[0][0]).toBe(
      '/api/admin/site/css-themes/preview?scope=MENU&targetId=5',
    );

    apiFetchJson.mockResolvedValue(ok(null));
    await expect(fetchAppliedCssThemeCss({ home: true })).resolves.toEqual({
      cssText: '',
      themeName: null,
    });
    expect(apiFetchJson.mock.calls[1][0]).toBe(
      '/api/admin/site/css-themes/preview?scope=MAIN',
    );
  });
});
