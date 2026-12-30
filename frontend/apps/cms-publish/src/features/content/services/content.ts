import type { ContentDetail, ContentListItem } from '../types/content';

import { sanitizeRichTextHtml } from '@sunset/cms-blocks';

// 시간 기반 revalidate는 폴백이다. 발행·삭제·만료·예약 반영 시 worker가
// /api/revalidate를 호출해 cms-content 태그를 즉시 만료시킨다.
const FETCH_CACHE_LIST: RequestInit = {
  next: { revalidate: 60, tags: ['cms-content'] },
};
const FETCH_CACHE_DETAIL: RequestInit = {
  next: { revalidate: 180, tags: ['cms-content'] },
};
const FETCH_CACHE_RESOLVE: RequestInit = {
  next: { revalidate: 120, tags: ['cms-content'] },
};
const FETCH_CACHE_MODULES: RequestInit = {
  next: { revalidate: 120, tags: ['cms-content'] },
};

async function fetchJson<T>(res: Response): Promise<T> {
  const json = (await res.json()) as T;
  return json;
}

function getPublishApiOrigin() {
  const url = process.env.PUBLISH_API_URL;
  if (!url) throw new Error('설정 오류: PUBLISH_API_URL 없음');
  return url.replace(/\/$/, '');
}

export function sanitizeTiptapHtml(bodyHtml = ''): string {
  return sanitizeRichTextHtml(bodyHtml);
}

export async function getPublishedContents(
  page = 0,
  size = 50,
  locale?: string,
): Promise<{ contents: ContentListItem[]; total: number; error?: string }> {
  try {
    const localeQuery = locale ? `&locale=${encodeURIComponent(locale)}` : '';
    const res = await fetch(
      `${getPublishApiOrigin()}/api/content/contents?page=${page}&size=${size}${localeQuery}`,
      FETCH_CACHE_LIST,
    );
    const json = await fetchJson<any>(res);

    if (!res.ok) {
      return {
        contents: [],
        total: 0,
        error: json.message ?? `연결 실패 (${res.status})`,
      };
    }

    const data = json.data;
    const items = data?.items ?? (Array.isArray(data) ? data : []);
    return {
      contents: json.success ? (items as ContentListItem[]) : [],
      total: json.success
        ? (data?.total ?? (items as ContentListItem[]).length)
        : 0,
      error: json.success
        ? undefined
        : (json.message ?? '목록을 불러올 수 없습니다.'),
    };
  } catch (e) {
    return {
      contents: [],
      total: 0,
      error: e instanceof Error ? e.message : '서버에 연결할 수 없습니다.',
    };
  }
}

export async function getLatestContents(
  size = 6,
  locale?: string,
): Promise<{ contents: ContentListItem[]; total: number; error?: string }> {
  return getPublishedContents(0, size, locale);
}

export async function getContentBySlug(
  slug: string,
): Promise<{ content: ContentDetail | null; error?: string; notFound?: boolean }> {
  try {
    const encoded = encodeURIComponent(slug);
    const res = await fetch(
      `${getPublishApiOrigin()}/api/content/contents/by-slug/${encoded}`,
      FETCH_CACHE_DETAIL,
    );
    const json = await fetchJson<{
      success: boolean;
      data: unknown;
      message?: string;
    }>(res);

    if (!res.ok) {
      // 없는 게시물(404)은 장애가 아니다. 호출부가 실제 404로 응답하게 구분한다.
      if (res.status === 404) return { content: null, notFound: true };
      return {
        content: null,
        error: (json as any).message ?? `연결 실패 (${res.status})`,
      };
    }

    return {
      content: json.success ? (json.data as ContentDetail) : null,
      error: json.success
        ? undefined
        : ((json as any).message ?? '콘텐츠를 불러올 수 없습니다.'),
    };
  } catch (e) {
    return {
      content: null,
      error: e instanceof Error ? e.message : '서버에 연결할 수 없습니다.',
    };
  }
}

export type ResolvedPathResult = Readonly<{
  nodeName?: string | null;
  nodeNameI18n?: Record<string, unknown> | null;
  path: string;
  nodeRole: string | null;
  bindingType: 'NONE' | 'CMS_CONTENT' | 'APP_SCREEN' | 'EXTERNAL_URL' | null;
  bindingRef: string | null;
  bindingParams: Record<string, unknown> | null;
  content: ContentDetail | null;
}>;

export type ModuleMenuItem = Readonly<{
  id: number;
  name: string;
  path: string;
  bindingRef?: string | null;
}>;

export async function resolvePublishedPath(
  path: string,
): Promise<{ resolved: ResolvedPathResult | null; error?: string; notFound?: boolean }> {
  try {
    const normalized = path.trim().length > 0 ? path : '/';
    const res = await fetch(
      `${getPublishApiOrigin()}/api/content/contents/resolve?path=${encodeURIComponent(normalized)}`,
      FETCH_CACHE_RESOLVE,
    );
    const json = await fetchJson<{
      success: boolean;
      data: unknown;
      message?: string;
    }>(res);
    if (!res.ok) {
      // 없는 경로(404)는 장애가 아니다. 호출부가 실제 404로 응답하게 구분한다.
      if (res.status === 404) return { resolved: null, notFound: true };
      return {
        resolved: null,
        error:
          (json as { message?: string }).message ?? `연결 실패 (${res.status})`,
      };
    }
    return {
      resolved: json.success ? (json.data as ResolvedPathResult) : null,
      error: json.success
        ? undefined
        : ((json as { message?: string }).message ??
          '경로를 해석할 수 없습니다.'),
    };
  } catch (e) {
    return {
      resolved: null,
      error: e instanceof Error ? e.message : '서버에 연결할 수 없습니다.',
    };
  }
}

/**
 * 상단 메뉴 중복 제거: 같은 경로(정규화 기준)의 메뉴가 데이터·캐시 병합 과정에서
 * 두 번 내려와도 한 번만 표시한다. 이름만 같고 경로가 다른 메뉴는 서로 다른
 * 목적지이므로 유지한다(운영자 명명 영역).
 */
function dedupeModuleMenus(menus: readonly ModuleMenuItem[]): ModuleMenuItem[] {
  const seen = new Set<string>();
  const result: ModuleMenuItem[] = [];
  for (const menu of menus) {
    const normalizedPath = menu.path.trim().replace(/^\/+|\/+$/g, '');
    const key =
      normalizedPath.length > 0 ? `path:${normalizedPath}` : `id:${menu.id}`;
    if (seen.has(key)) {
      continue;
    }
    seen.add(key);
    result.push(menu);
  }
  return result;
}

export async function getTopLevelModuleMenus(): Promise<{
  menus: ModuleMenuItem[];
  error?: string;
}> {
  try {
    const res = await fetch(
      `${getPublishApiOrigin()}/api/content/contents/modules/top-level`,
      FETCH_CACHE_MODULES,
    );
    const json = await fetchJson<{
      success: boolean;
      data: ModuleMenuItem[];
      message?: string;
    }>(res);
    if (!res.ok) {
      return {
        menus: [],
        error: json.message ?? `연결 실패 (${res.status})`,
      };
    }
    return {
      menus: json.success ? dedupeModuleMenus(json.data ?? []) : [],
      error: json.success
        ? undefined
        : (json.message ?? '상단 메뉴를 불러올 수 없습니다.'),
    };
  } catch (e) {
    return {
      menus: [],
      error: e instanceof Error ? e.message : '서버에 연결할 수 없습니다.',
    };
  }
}

export async function getRootNodeLabel(): Promise<{
  label: string;
  error?: string;
}> {
  const { resolved, error } = await resolvePublishedPath('/');
  if (resolved == null) {
    return {
      label: '홈',
      error: error ?? '루트 노드 정보를 불러올 수 없습니다.',
    };
  }
  return {
    label: resolved.nodeName?.trim() ? resolved.nodeName : '홈',
  };
}

export async function getPublishedContentsByPathPrefix(
  path: string,
  page = 0,
  size = 20,
  locale?: string,
): Promise<{ contents: ContentListItem[]; total: number; error?: string }> {
  try {
    const res = await fetch(
      `${getPublishApiOrigin()}/api/content/contents/by-path-prefix?path=${encodeURIComponent(path)}&page=${page}&size=${size}${locale ? `&locale=${encodeURIComponent(locale)}` : ''}`,
      FETCH_CACHE_LIST,
    );
    const json = await fetchJson<{
      success: boolean;
      data?: { total?: number; items?: ContentListItem[] };
      message?: string;
    }>(res);
    if (!res.ok) {
      return {
        contents: [],
        total: 0,
        error: json.message ?? `연결 실패 (${res.status})`,
      };
    }
    const total = json.data?.total ?? 0;
    const items = json.data?.items ?? [];
    return {
      contents: json.success ? items : [],
      total: json.success ? total : 0,
      error: json.success
        ? undefined
        : (json.message ?? '하위 콘텐츠를 불러올 수 없습니다.'),
    };
  } catch (e) {
    return {
      contents: [],
      total: 0,
      error: e instanceof Error ? e.message : '서버에 연결할 수 없습니다.',
    };
  }
}
