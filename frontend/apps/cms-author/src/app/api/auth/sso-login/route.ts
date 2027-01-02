import { NextResponse } from 'next/server';

/**
 * 브라우저를 Author API의 SSO 시작 경로로 보낸다.
 * state·nonce·PKCE 검증값은 Author 도메인 세션 쿠키에 보관되므로
 * 콜백도 같은 도메인으로 돌아와야 한다.
 */
export async function GET() {
  const authorApi = process.env.AUTHOR_API_URL;
  if (!authorApi) {
    return NextResponse.json(
      { success: false, code: 'MISSING_CONFIG', message: 'AUTHOR_API_URL이 설정되지 않았습니다.', data: null },
      { status: 500 },
    );
  }
  return NextResponse.redirect(`${authorApi.replace(/\/$/, '')}/api/auth/sso/login`);
}
