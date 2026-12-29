import type { NextRequest } from 'next/server';
import { NextResponse } from 'next/server';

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

function withPathnameHeader(request: NextRequest, pathname: string): Headers {
  const requestHeaders = new Headers(request.headers);
  // 접미사(.html)를 뺀 내부 경로를 서버 컴포넌트에 넘긴다.
  requestHeaders.set('x-pathname', pathname);
  return requestHeaders;
}

/**
 * 브라우저 주소는 `.../path.html` 형태로 두고, 내부 라우팅은 `.../path`와 동일하게 처리합니다.
 */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (pathname.startsWith('/_next') || pathname.startsWith('/api')) {
    return NextResponse.next();
  }

  const suffix = publicPathSuffixForProxy();
  const internalPathname =
    suffix !== '' && pathname.endsWith(suffix)
      ? pathname.slice(0, -suffix.length) || '/'
      : pathname;
  const requestHeaders = withPathnameHeader(request, internalPathname);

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
