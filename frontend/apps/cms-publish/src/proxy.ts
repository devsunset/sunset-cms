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
 * 공개 URL은 슬러그 기반을 유지한다(언어 접두사 없음). 표시 언어는
 * KO/EN 버튼 선택(쿠키)이 결정한다. 옛 /ko·/en 접두사 주소로 들어오면
 * 선택 언어를 쿠키에 저장하고 접두사 없는 슬러그 주소로 보낸다.
 * .html 접미사는 내부 라우팅에서만 떼어 낸다.
 */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (pathname.startsWith('/_next') || pathname.startsWith('/api')) {
    return NextResponse.next();
  }

  const suffix = publicPathSuffixForProxy();
  let locale: string | undefined;
  if (pathname === '/ko' || pathname.startsWith('/ko/')) {
    locale = 'ko';
  } else if (pathname === '/en' || pathname.startsWith('/en/')) {
    locale = 'en';
  }
  if (locale) {
    const url = request.nextUrl.clone();
    url.pathname = pathname.slice(3) || '/';
    const response = NextResponse.redirect(url, 307);
    response.cookies.set('sunset-locale', locale, {
      path: '/',
      maxAge: 60 * 60 * 24 * 365,
      sameSite: 'lax',
    });
    return response;
  }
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
