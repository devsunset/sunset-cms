import { SAMPLE_CSS_THEME_NAMES } from '@/features/site/css-themes/lib/sample-themes';
import type {
  CssThemeApplication,
  CssThemeApplyRequest,
  CssThemeItem,
  CssThemeScope,
  CssThemeVersionItem,
  CssThemeWriteRequest,
} from '@/features/site/css-themes/types';
import { normalizeApiResponse } from '@/shared/lib/normalize-api-response';

import { apiFetchJson } from '@sunset/api-common';

const BASE = '/api/admin/site/css-themes';

/** 화면 scope -> 백엔드 scope. */
const BACKEND_SCOPE: Readonly<Record<CssThemeScope, string>> = {
  ALL: 'SITE',
  MAIN: 'HOME',
  MENU: 'MENU',
  POST: 'CONTENT',
};

/** 백엔드 scope -> 화면 scope. */
function toUiScope(scope: string): CssThemeScope {
  switch (scope) {
    case 'SITE':
      return 'ALL';
    case 'HOME':
      return 'MAIN';
    case 'MENU':
      return 'MENU';
    default:
      return 'POST';
  }
}

type BackendTheme = Readonly<{
  id: number;
  name: string;
  description?: string | null;
  cssBody?: string | null;
  version?: number | null;
  createdAt?: string | null;
  updatedAt?: string | null;
}>;

type BackendAssignment = Readonly<{
  scope: string;
  targetId?: number | null;
  targetLabel?: string | null;
  themeId: number;
  updatedAt?: string | null;
}>;

function asArray<T>(data: unknown): readonly T[] {
  return Array.isArray(data) ? (data as readonly T[]) : [];
}

function toApplication(row: BackendAssignment): CssThemeApplication {
  return {
    scope: toUiScope(row.scope),
    targetId: row.targetId ?? null,
    targetKey: row.targetId == null ? null : String(row.targetId),
    targetLabel: row.targetLabel ?? null,
    appliedAt: row.updatedAt ?? null,
  };
}

function toThemeItem(
  raw: BackendTheme,
  applications: readonly CssThemeApplication[],
): CssThemeItem {
  return {
    id: raw.id,
    name: raw.name,
    description: raw.description ?? null,
    cssText: raw.cssBody ?? '',
    // 백엔드에 출처 컬럼이 없어 샘플 이름과 같으면 샘플로 표시한다.
    source: SAMPLE_CSS_THEME_NAMES.includes(raw.name) ? 'SAMPLE' : 'MANUAL',
    versionNo: raw.version ?? 1,
    applications,
    createdAt: raw.createdAt ?? null,
    updatedAt: raw.updatedAt ?? null,
  };
}

async function fetchAssignments(): Promise<readonly BackendAssignment[]> {
  const body = normalizeApiResponse<unknown>(
    await apiFetchJson<unknown>(`${BASE}/assignments`),
  );
  if (!body.success)
    throw new Error(
      body.message || 'CSS 테마 적용 현황을 불러오지 못했습니다.',
    );
  return asArray<BackendAssignment>(body.data);
}

async function fetchThemeDetail(id: number): Promise<BackendTheme> {
  const body = normalizeApiResponse<BackendTheme>(
    await apiFetchJson<BackendTheme>(`${BASE}/${id}`),
  );
  if (!body.success || body.data == null)
    throw new Error(body.message || 'CSS 테마를 불러오지 못했습니다.');
  return body.data;
}

/**
 * 목록 API는 본문을 제외하므로, 미리보기·편집에 쓸 본문은 단건 조회로
 * 채운다. 적용 현황은 assignments를 테마별로 묶어 붙인다.
 */
export async function fetchCssThemes(): Promise<readonly CssThemeItem[]> {
  const body = normalizeApiResponse<unknown>(await apiFetchJson<unknown>(BASE));
  if (!body.success)
    throw new Error(body.message || 'CSS 테마 목록을 불러오지 못했습니다.');
  const list = asArray<BackendTheme>(body.data);
  const [assignments, details] = await Promise.all([
    fetchAssignments(),
    Promise.all(list.map((theme) => fetchThemeDetail(theme.id))),
  ]);
  return details.map((detail) =>
    toThemeItem(
      detail,
      assignments.filter((row) => row.themeId === detail.id).map(toApplication),
    ),
  );
}

/** 저장 전 검사: 차단 규칙 위반을 줄 번호 목록으로 받는다. */
export async function validateCssTheme(
  cssText: string,
): Promise<readonly string[]> {
  const body = normalizeApiResponse<{
    valid?: boolean;
    errors?: readonly { line?: number; message?: string }[];
  }>(
    await apiFetchJson(`${BASE}/validate`, {
      method: 'POST',
      body: JSON.stringify({ cssBody: cssText }),
    }),
  );
  if (!body.success)
    throw new Error(body.message || 'CSS 검사에 실패했습니다.');
  return (body.data?.errors ?? []).map(
    (error) => error.message ?? `${error.line ?? 1}번째 줄을 확인해 주세요.`,
  );
}

export async function createCssTheme(
  request: CssThemeWriteRequest,
): Promise<CssThemeItem | null> {
  const body = normalizeApiResponse<BackendTheme>(
    await apiFetchJson<BackendTheme>(BASE, {
      method: 'POST',
      body: JSON.stringify({
        name: request.name,
        description: request.description ?? null,
        cssBody: request.cssText,
      }),
    }),
  );
  if (!body.success || body.data == null)
    throw new Error(body.message || 'CSS 테마 등록에 실패했습니다.');
  return toThemeItem(body.data, []);
}

export async function updateCssTheme(
  id: number,
  request: CssThemeWriteRequest,
): Promise<void> {
  const body = normalizeApiResponse<unknown>(
    await apiFetchJson<unknown>(`${BASE}/${id}`, {
      method: 'PUT',
      body: JSON.stringify({
        name: request.name,
        description: request.description ?? null,
        cssBody: request.cssText,
      }),
    }),
  );
  if (!body.success)
    throw new Error(body.message || 'CSS 테마 수정에 실패했습니다.');
}

export async function deleteCssTheme(id: number): Promise<void> {
  const body = normalizeApiResponse<unknown>(
    await apiFetchJson<unknown>(`${BASE}/${id}`, { method: 'DELETE' }),
  );
  if (!body.success)
    throw new Error(body.message || 'CSS 테마 삭제에 실패했습니다.');
}

/** 적용 대상 id를 확정한다. POST는 slug를 게시물 id로 바꾼다. */
async function resolveTargetId(
  request: CssThemeApplyRequest,
): Promise<number | null> {
  if (request.scope === 'ALL' || request.scope === 'MAIN') return null;
  if (request.targetId != null && request.targetId > 0) return request.targetId;
  const targetKey = request.targetKey?.trim() ?? '';
  if (request.scope === 'MENU') {
    const menuId = Number(targetKey);
    if (!Number.isInteger(menuId) || menuId <= 0)
      throw new Error('적용할 메뉴를 목록에서 선택하세요.');
    return menuId;
  }
  if (!targetKey) throw new Error('적용할 게시물 slug를 입력하세요.');
  const body = normalizeApiResponse<{ id?: number }>(
    await apiFetchJson<{ id?: number }>(
      `/api/admin/content/contents/by-slug/${encodeURIComponent(targetKey)}`,
    ),
  );
  const contentId = body.success ? body.data?.id : undefined;
  if (contentId == null || contentId <= 0)
    throw new Error(
      `slug '${targetKey}'인 게시물을 찾을 수 없습니다. slug를 확인하세요.`,
    );
  return contentId;
}

/** assignments PUT으로 적용한다(같은 범위·대상의 기존 할당은 교체). */
export async function applyCssTheme(
  id: number,
  request: CssThemeApplyRequest,
): Promise<void> {
  const targetId = await resolveTargetId(request);
  const body = normalizeApiResponse<unknown>(
    await apiFetchJson<unknown>(`${BASE}/assignments`, {
      method: 'PUT',
      body: JSON.stringify({
        scope: BACKEND_SCOPE[request.scope],
        targetId,
        themeId: id,
      }),
    }),
  );
  if (!body.success)
    throw new Error(body.message || 'CSS 테마 적용에 실패했습니다.');
}

/** assignments DELETE로 해제한다. */
export async function unapplyCssTheme(
  _id: number,
  request: CssThemeApplyRequest,
): Promise<void> {
  const targetId = await resolveTargetId(request);
  const params = new URLSearchParams({ scope: BACKEND_SCOPE[request.scope] });
  if (targetId != null) params.set('targetId', String(targetId));
  const body = normalizeApiResponse<unknown>(
    await apiFetchJson<unknown>(`${BASE}/assignments?${params.toString()}`, {
      method: 'DELETE',
    }),
  );
  if (!body.success)
    throw new Error(body.message || 'CSS 테마 적용 해제에 실패했습니다.');
}

type BackendVersion = Readonly<{
  version: number;
  cssBody: string;
  note?: string | null;
  createdAt?: string | null;
  createdBy?: string | null;
  current?: boolean;
}>;

export async function fetchCssThemeVersions(
  id: number,
): Promise<readonly CssThemeVersionItem[]> {
  const body = normalizeApiResponse<unknown>(
    await apiFetchJson<unknown>(`${BASE}/${id}/versions`),
  );
  if (!body.success)
    throw new Error(body.message || '버전 이력을 불러오지 못했습니다.');
  return asArray<BackendVersion>(body.data).map((row) => ({
    versionNo: row.version,
    cssText: row.cssBody,
    note: row.note ?? null,
    createdAt: row.createdAt ?? null,
    createdBy: row.createdBy ?? null,
    current: row.current ?? false,
  }));
}

export async function rollbackCssTheme(
  id: number,
  versionNo: number,
): Promise<void> {
  const body = normalizeApiResponse<unknown>(
    await apiFetchJson<unknown>(
      `${BASE}/${id}/versions/${versionNo}/rollback`,
      {
        method: 'POST',
      },
    ),
  );
  if (!body.success) throw new Error(body.message || '롤백에 실패했습니다.');
}

/**
 * 게시물·메뉴·메인·전체 우선순위로 실제 적용될 테마 CSS 본문.
 * 오쏘링 미리보기가 상속 적용에 쓴다. 없거나 실패하면 null.
 */
export async function fetchResolvedCssThemeCss(target: {
  menuId?: number | null;
  contentId?: number | null;
  home?: boolean;
}): Promise<string | null> {
  try {
    const params = new URLSearchParams();
    if (target.contentId != null)
      params.set('contentId', String(target.contentId));
    if (target.menuId != null) params.set('menuId', String(target.menuId));
    if (target.home) params.set('home', 'true');
    const query = params.toString();
    const body = normalizeApiResponse<{ cssBody?: string } | null>(
      await apiFetchJson<{ cssBody?: string } | null>(
        `${BASE}/preview${query ? `?${query}` : ''}`,
      ),
    );
    if (!body.success || body.data == null) return null;
    return typeof body.data.cssBody === 'string' ? body.data.cssBody : null;
  } catch {
    return null;
  }
}
