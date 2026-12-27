import { signOut } from '@/auth';
import { getAuthorSessionCookie } from '@/shared/server/author-session-cookie';

const AUTHOR_API_URL = process.env.AUTHOR_API_URL;

/** NextAuth 세션에 보관한 Spring Session 쿠키로 Author API 로그아웃( Redis 세션 삭제 ) 후 NextAuth 쿠키 무효화 */
export async function POST() {
  const authorSessionCookie = await getAuthorSessionCookie();
  const cookie = authorSessionCookie;
  if (AUTHOR_API_URL && cookie) {
    try {
      await fetch(`${AUTHOR_API_URL.replace(/\/$/, '')}/api/auth/logout`, {
        method: 'POST',
        headers: { Cookie: cookie },
      });
    } catch {
      // 네트워크 실패 시에도 클라이언트 세션은 정리
    }
  }
  await signOut({ redirect: false });
  return new Response(null, { status: 204 });
}
