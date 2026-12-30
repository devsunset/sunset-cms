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
 * 언어 URL 접두사(/ko, /en)와 .html 접미사를 내부 라우팅으로 바꾼다.
 * 지원 언어는 KO/EN이며 접두사가 표시 언어를 결정한다(x-locale 헤더와
 * 쿠키에 반영). 접두사 없는 경로는 기존처럼 쿠키·Accept-Language로 정한다.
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
  const localeStripped = locale ? pathname.slice(3) || '/' : pathname;
  const internalPathname =
    suffix !== '' && localeStripped.endsWith(suffix)
      ? localeStripped.slice(0, -suffix.length) || '/'
      : localeStripped;
  const requestHeaders = withPathnameHeader(request, internalPathname);
  if (locale) {
    requestHeaders.set('x-locale', locale);
  }
  const withLocaleCookie = (response: NextResponse) => {
    if (locale) {
      response.cookies.set('sunset-locale', locale, {
        path: '/',
        maxAge: 60 * 60 * 24 * 365,
        sameSite: 'lax',
      });
    }
    return response;
  };
  if (locale) {
    const url = request.nextUrl.clone();
    url.pathname = internalPathname;
    return withLocaleCookie(
      NextResponse.rewrite(url, { request: { headers: requestHeaders } }),
    );
  }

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
