import type {
  CssThemeApplication,
  CssThemeApplyRequest,
  CssThemeContentTarget,
  CssThemeItem,
  CssThemeMenuTarget,
  CssThemePreviewPost,
  CssThemeScope,
  CssThemeSource,
  CssThemeVersionItem,
  CssThemeWriteRequest,
} from '@/features/site/css-themes/types';
import { normalizeApiResponse } from '@/shared/lib/normalize-api-response';

import { apiFetchJson, isApiError } from '@sunset/api-common';
import { buildPathPrefixContentHref } from '@sunset/cms-pages';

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
  /** 출처(SAMPLE/UPLOAD/MANUAL). 이름으로 추측하지 않고 백엔드 값을 쓴다. */
  source?: string | null;
  version?: number | null;
  contentHash?: string | null;
  createdAt?: string | null;
  updatedAt?: string | null;
}>;

function toSource(source: string | null | undefined): CssThemeSource {
  return source === 'SAMPLE' || source === 'UPLOAD' || source === 'MANUAL'
    ? source
    : 'MANUAL';
}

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
    source: toSource(raw.source),
    versionNo: raw.version ?? 1,
    contentHash: raw.contentHash ?? null,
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
        source: request.source,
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
        source: request.source,
        ...(request.expectedVersion == null
          ? {}
          : { expectedVersion: request.expectedVersion }),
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
  const target = await fetchCssThemeContentTarget(targetKey);
  if (target == null)
    throw new Error(
      `slug '${targetKey}'인 게시물을 찾을 수 없습니다. slug를 확인하세요.`,
    );
  return target.id;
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
  expectedVersion?: number | null,
): Promise<void> {
  const body = normalizeApiResponse<unknown>(
    await apiFetchJson<unknown>(
      `${BASE}/${id}/versions/${versionNo}/rollback`,
      {
        method: 'POST',
        body: JSON.stringify(
          expectedVersion == null ? {} : { expectedVersion },
        ),
      },
    ),
  );
  if (!body.success) throw new Error(body.message || '롤백에 실패했습니다.');
}

/**
 * 메뉴 범위 대상 목록. 사이트 노드 트리 API가 아니라 테마 권한 전용
 * 엔드포인트를 써서, 메뉴 조회 권한이 없어도 테마 권한만으로 지정할 수
 * 있게 한다. 403이면 ApiError(status 포함)를 그대로 던져 화면이 사유를
 * 표시한다.
 */
export async function fetchCssThemeMenuTargets(): Promise<
  readonly CssThemeMenuTarget[]
> {
  const body = normalizeApiResponse<unknown>(
    await apiFetchJson<unknown>(`${BASE}/menu-targets`),
  );
  if (!body.success)
    throw new Error(body.message || '메뉴 목록을 불러오지 못했습니다.');
  return asArray<Record<string, unknown>>(body.data).flatMap((row) => {
    const id = typeof row.id === 'number' ? row.id : Number(row.id);
    if (!Number.isInteger(id) || id <= 0) return [];
    const path = typeof row.path === 'string' ? row.path : '';
    let name = path;
    if (typeof row.label === 'string') name = row.label;
    if (typeof row.name === 'string' && row.name.trim().length > 0)
      name = row.name;
    return [
      {
        id,
        name,
        path,
        label: path.length > 0 && path !== '/' ? `${name} (${path})` : name,
      },
    ];
  });
}

/**
 * 게시물 범위 대상 조회(slug -> id·제목). 게시물 조회 권한이 아니라
 * 테마 권한 전용 엔드포인트를 쓴다. 없으면 null, 403 등 오류는 던진다.
 */
export async function fetchCssThemeContentTarget(
  slug: string,
): Promise<CssThemeContentTarget | null> {
  const trimmed = slug.trim().replace(/^\/+/, '');
  if (trimmed.length === 0) return null;
  let body;
  try {
    body = normalizeApiResponse<{
      id?: number;
      title?: string | null;
      slug?: string | null;
    } | null>(
      await apiFetchJson(
        `${BASE}/content-target?slug=${encodeURIComponent(trimmed)}`,
      ),
    );
  } catch (error) {
    if (isApiError(error) && error.status === 404) return null;
    throw error;
  }
  if (!body.success || body.data == null || body.data.id == null) return null;
  return {
    id: body.data.id,
    title: body.data.title?.trim() || trimmed,
    slug: body.data.slug?.trim() || trimmed,
  };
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
    if (target.contentId != null) {
      params.set('scope', 'POST');
      params.set('targetId', String(target.contentId));
    } else if (target.menuId != null) {
      params.set('scope', 'MENU');
      params.set('targetId', String(target.menuId));
    } else if (target.home) {
      params.set('scope', 'MAIN');
    } else {
      params.set('scope', 'ALL');
    }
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

/**
 * 선택 범위·대상에 지금 실제로 적용 중인 테마 CSS(적용 전 비교 기준).
 * /preview 해석 API를 범위 기준으로 조회한다. 적용된 테마가 없으면
 * cssText가 빈 문자열이고, 조회 실패(403 등)는 던져 화면이 사유를
 * 표시하게 한다.
 */
export async function fetchAppliedCssThemeCss(target: {
  menuId?: number | null;
  contentId?: number | null;
  home?: boolean;
}): Promise<Readonly<{ cssText: string; themeName: string | null }>> {
  const params = new URLSearchParams();
  if (target.contentId != null) {
    params.set('scope', 'POST');
    params.set('targetId', String(target.contentId));
  } else if (target.menuId != null) {
    params.set('scope', 'MENU');
    params.set('targetId', String(target.menuId));
  } else if (target.home) {
    params.set('scope', 'MAIN');
  } else {
    params.set('scope', 'ALL');
  }
  const query = params.toString();
  const body = normalizeApiResponse<{
    cssBody?: string | null;
    themeName?: string | null;
    name?: string | null;
  } | null>(await apiFetchJson(`${BASE}/preview${query ? `?${query}` : ''}`));
  if (!body.success)
    throw new Error(body.message || '적용 중인 테마를 불러오지 못했습니다.');
  return {
    cssText: typeof body.data?.cssBody === 'string' ? body.data.cssBody : '',
    themeName: body.data?.themeName?.trim() || body.data?.name?.trim() || null,
  };
}

/**
 * 실제 사이트 미리보기 빠른 이동용 게시물 예시 한 건(발행된 게시물).
 * 콘텐츠 조회 권한이 없거나 실패하면 null을 돌려 팝업이 기본 경로
 * (전체 게시물)로 대신한다. 미리보기 자체를 막지 않는다.
 */
export async function fetchCssThemePreviewPost(): Promise<CssThemePreviewPost | null> {
  try {
    const body = normalizeApiResponse<unknown>(
      await apiFetchJson<unknown>(
        '/api/admin/content/contents?page=0&size=20&serviceStatus=PUBLISHED',
      ),
    );
    if (!body.success) return null;
    const data: unknown = body.data;
    const rows: readonly Record<string, unknown>[] = Array.isArray(data)
      ? (data as readonly Record<string, unknown>[])
      : ((data as { content?: readonly Record<string, unknown>[] } | null)
          ?.content ?? []);
    for (const row of rows) {
      const slug = typeof row.slug === 'string' ? row.slug.trim() : '';
      if (slug.length === 0) continue;
      const title =
        typeof row.title === 'string' && row.title.trim().length > 0
          ? row.title.trim()
          : slug;
      const siteNodePath =
        typeof row.siteNodePath === 'string' ? row.siteNodePath : '';
      return {
        title,
        slug,
        path: buildPathPrefixContentHref(siteNodePath, slug),
      };
    }
    return null;
  } catch {
    return null;
  }
}
