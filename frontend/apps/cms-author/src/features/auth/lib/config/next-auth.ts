/**
 * NextAuth(Auth.js) 설정. `callbacks.jwt` / `session.strategy: 'jwt'` 는 **프레임워크가 암호화 브라우저 세션을
 * 만들 때 쓰는 이름**이며, 백엔드 Author API는 JWT를 사용하지 않는다. Author 연동 값은 `authorSessionCookie` 뿐이다.
 */
import type { NextAuthConfig, User } from 'next-auth';
import { CredentialsSignin } from 'next-auth';
import type { JWT } from 'next-auth/jwt';
import CredentialsProvider from 'next-auth/providers/credentials';

import { login, loginWithSsoTicket } from '@/features/auth/services/auth';

class SessionAlreadyActiveError extends CredentialsSignin {
  code = 'SESSION_ALREADY_ACTIVE';
}

class AccountLockedError extends CredentialsSignin {
  code = 'ACCOUNT_LOCKED';
}

declare module 'next-auth' {
  interface Session {
    // 백엔드 세션 쿠키는 클라이언트 세션에 싣지 않는다. 서버 전용 헬퍼
    // getAuthorSessionCookie() 로 JWT 토큰에서만 읽는다.
    user: {
      name?: string | null;
      email?: string | null;
      image?: string | null;
      id?: string;
      role?: string;
      mustChangePassword?: boolean;
    };
  }
  interface User {
    authorSessionCookie?: string;
    role?: string;
    userId?: string;
    mustChangePassword?: boolean;
  }
}

/** next-auth/jwt 의 토큰 객체 확장 — 백엔드 `SESSION` 쿠키 전체 문자열 */
type AuthorSessionToken = JWT & {
  authorSessionCookie?: string;
  role?: string;
  userId?: string;
  mustChangePassword?: boolean;
};

export const authConfig: NextAuthConfig = {
  pages: { signIn: '/login' },
  logger: {
    error(code: unknown, ...args: unknown[]) {
      const codeStr = (() => {
        if (typeof code === 'string') return code;
        if (code instanceof Error) return code.name || code.message;
        try {
          return JSON.stringify(code);
        } catch {
          return 'UnknownError';
        }
      })();
      if (codeStr === 'CredentialsSignin') {
        if (process.env.NODE_ENV === 'development') {
          console.error('[auth] 로그인 실패 (자격 증명 불일치)');
        }
        return;
      }
      console.error('[auth][error]', codeStr, ...args);
    },
  },
  providers: [
    CredentialsProvider({
      name: 'Credentials',
      credentials: {
        userId: { label: 'UserId', type: 'text' },
        password: { label: 'Password', type: 'password' },
        force: { label: 'Force', type: 'text' },
        ssoTicket: { label: 'SsoTicket', type: 'text' },
      },
      async authorize(credentials): Promise<User | null> {
        try {
          const { userId, password, force, ssoTicket } = credentials as {
            userId: string;
            password: string;
            force?: string | boolean;
            ssoTicket?: string;
          };
          const forceBool = force === true || force === 'true' || force === '1';
          const session = ssoTicket
            ? await loginWithSsoTicket(ssoTicket)
            : await login(userId, password, { force: forceBool });
          return {
            id: session.userId,
            name: session.displayName,
            authorSessionCookie: session.sessionCookie,
            role: session.role,
            userId: session.userId,
            mustChangePassword: session.mustChangePassword === true,
          };
        } catch (e) {
          if (e instanceof Error && e.message === 'SESSION_ALREADY_ACTIVE') {
            throw new SessionAlreadyActiveError();
          }
          if (e instanceof Error && e.message === 'ACCOUNT_LOCKED') {
            throw new AccountLockedError();
          }
          return null;
        }
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      const authorToken = token as AuthorSessionToken;
      if (user?.authorSessionCookie) {
        authorToken.authorSessionCookie = user.authorSessionCookie;
      }
      if (user?.role != null) {
        authorToken.role = user.role;
      }
      if (user?.userId != null) {
        authorToken.userId = user.userId;
      }
      if (user?.mustChangePassword != null) {
        authorToken.mustChangePassword = user.mustChangePassword;
      }
      return authorToken;
    },
    async session({ session, token }) {
      const authorToken = token as AuthorSessionToken;
      if (session.user) {
        session.user.role = authorToken.role;
        if (authorToken.userId != null) {
          session.user.id = String(authorToken.userId);
        }
        if (authorToken.mustChangePassword != null) {
          session.user.mustChangePassword = authorToken.mustChangePassword;
        }
      }
      return session;
    },
  },
  session: {
    strategy: 'jwt',
    maxAge: 60 * 30,
    updateAge: 60 * 5,
  },
  cookies: {
    sessionToken: {
      // `__Secure-*` / `__Host-*` prefixes are only accepted by browsers for Secure cookies.
      // 컨테이너 런타임이 `NODE_ENV=production`이더라도, 실제로는 `http://`로 접속할 수 있어
      // 그 경우 쿠키가 저장/전송되지 않아 세션이 끊기는 문제가 있다.
      // 따라서 쿠키 secure/prefix는 "프로토콜(https 여부)" 기준으로 결정한다.
      name: (process.env.AUTH_URL ?? '').startsWith('https://') ? '__Secure-authjs.session-token' : 'authjs.session-token',
      options: {
        httpOnly: true,
        sameSite: 'lax',
        path: '/',
        secure: (process.env.AUTH_URL ?? '').startsWith('https://'),
      },
    },
    csrfToken: {
      name: (process.env.AUTH_URL ?? '').startsWith('https://') ? '__Host-authjs.csrf-token' : 'authjs.csrf-token',
      options: {
        httpOnly: true,
        sameSite: 'lax',
        path: '/',
        secure: (process.env.AUTH_URL ?? '').startsWith('https://'),
      },
    },
  },
  trustHost: true,
};
