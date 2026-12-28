import type { NextRequest } from 'next/server';
import { NextResponse } from 'next/server';

import { parseCommaSeparatedPrefixes, resolveThemeIdFromPath } from '@sunset/cms-theme';

/** Edge 번들 분리: `packages/cms-pages`의 getPublicPathSuffix()와 동일 규칙 유지 */
function publicPathSuffixForProxy(): string {
  const raw = process.env.NEXT_PUBLIC_PATH_SUFFIX;
  if (raw === '') {
    return '';
  }
  const trimmed = (raw ?? '').trim();
  if (trimmed.length > 0) {
    return trimmed;
  }
  return '.html';
}

function withThemeRequestHeaders(
  request: NextRequest,
  themeId: string,
  pathname: string,
): Headers {
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set('x-theme-id', themeId);
  // GNB 현재 메뉴 표시(aria-current)용. 접미사(.html)를 뺀 내부 경로를 넘긴다.
  requestHeaders.set('x-pathname', pathname);
  return requestHeaders;
}

/**
 * 브라우저 주소는 `.../path.html` 형태로 두고, 내부 라우팅은 `.../path`와 동일하게 처리합니다.
 * 서버 컴포넌트에서 경로 기반 테마를 쓰기 위해 `x-theme-id` 요청 헤더를 넘깁니다.
 *
 * 미리보기 등 URL 래퍼가 다를 때는 `NEXT_PUBLIC_THEME_PATH_STRIP_PREFIXES`(쉼표 구분)로 제거 prefix를 지정.
 */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (pathname.startsWith('/_next') || pathname.startsWith('/api')) {
    return NextResponse.next();
  }

  const suffix = publicPathSuffixForProxy();
  const stripPrefixes = parseCommaSeparatedPrefixes(process.env.NEXT_PUBLIC_THEME_PATH_STRIP_PREFIXES);
  const themeId =
    resolveThemeIdFromPath({
      pathname,
      htmlSuffix: suffix,
      stripPathPrefixes: stripPrefixes,
    }) ?? '';
  const internalPathname =
    suffix !== '' && pathname.endsWith(suffix)
      ? pathname.slice(0, -suffix.length) || '/'
      : pathname;
  const requestHeaders = withThemeRequestHeaders(request, themeId, internalPathname);

  if (suffix === '') {
    return NextResponse.next({
      request: { headers: requestHeaders },
    });
  }

  if (!pathname.endsWith(suffix)) {
    return NextResponse.next({
      request: { headers: requestHeaders },
    });
  }

  const without = pathname.slice(0, -suffix.length);
  const nextPath = without === '' ? '/' : without;
  const url = request.nextUrl.clone();
  url.pathname = nextPath;
  return NextResponse.rewrite(url, {
    request: { headers: requestHeaders },
  });
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
