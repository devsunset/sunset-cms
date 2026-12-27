import { cookies } from 'next/headers';
import { decode } from 'next-auth/jwt';

/**
 * 백엔드(Spring Session) 쿠키 문자열을 서버에서만 읽는다.
 *
 * 이전에는 NextAuth `session` 콜백에 이 값을 실어, 클라이언트가
 * `/api/auth/session` 응답으로 백엔드 세션 쿠키를 그대로 볼 수 있었다.
 * 이제 값은 암호화된 JWT 토큰 안에만 두고, 서버 코드가 쿠키를 복호화해 읽는다.
 * 클라이언트 세션 객체에는 포함되지 않는다.
 */
const COOKIE_NAMES = ['__Secure-authjs.session-token', 'authjs.session-token'] as const;

async function readTokenCookie(name: string): Promise<string | null> {
  const store = await cookies();
  const direct = store.get(name)?.value;
  if (direct) {
    return direct;
  }
  // Auth.js는 큰 토큰을 name.0, name.1 ... 로 나눠 저장한다.
  const chunks: string[] = [];
  for (let i = 0; ; i += 1) {
    const chunk = store.get(`${name}.${i}`)?.value;
    if (!chunk) {
      break;
    }
    chunks.push(chunk);
  }
  return chunks.length > 0 ? chunks.join('') : null;
}

export async function getAuthorSessionCookie(): Promise<string | null> {
  const secret = process.env.AUTH_SECRET;
  if (!secret) {
    return null;
  }
  for (const name of COOKIE_NAMES) {
    const token = await readTokenCookie(name);
    if (!token) {
      continue;
    }
    try {
      const payload = await decode({ token, secret, salt: name });
      const cookie = payload?.authorSessionCookie;
      if (typeof cookie === 'string' && cookie.length > 0) {
        return cookie;
      }
    } catch {
      // 다른 이름/솔트로 발급된 쿠키일 수 있으므로 다음 후보를 시도한다.
    }
  }
  return null;
}
