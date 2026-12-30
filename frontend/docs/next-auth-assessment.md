# next-auth(Auth.js) 베타 리스크 평가와 확정안

- 작성일: 2026-12-27
- 대상: `apps/cms-author` (cms-publish는 인증 없음)

## 현재 상태 (실측)

| 항목 | 값 |
|---|---|
| 선언 버전 (개편 전) | `^5.0.0-beta.25` |
| 락파일 실측 (개편 전) | `5.0.0-beta.31` |
| npm dist-tag (2026-12-27 `npm view` 실측) | `latest: 4.24.15`, `beta: 5.0.0-beta.32` |
| v5 정식 버전 | **없음.** v5는 2023-10 첫 베타 이후 정식 릴리스 없이 베타 태그로만 배포 중 |
| 유지보수 주체 | Auth.js 프로젝트가 Better Auth 팀으로 이관됨(2025-09). 신규 프로젝트는 Better Auth 사용이 권장되고, Auth.js는 보안 패치 중심 유지보수 |

## 리스크

1. **보안 패치 누락**: 2026-07 보안 권고 배치에서 v5 베타 전용 critical 취약점(fail-open 인증 우회, CVE-2026-73421 등)이 `5.0.0-beta.32`에서 수정됐다. 개편 전 락파일의 beta.31은 이 수정이 빠져 있었다.
2. **베타 API 변동**: 베타 버전은 패치 간에도 API가 바뀔 수 있다. `^5.0.0-beta.25` 같은 caret 선언은 다음 설치에서 검증되지 않은 새 베타를 끌어올 수 있다.
3. **장기 유지보수 불확실성**: 정식 릴리스 계획이 없고 유지보수가 보안 패치 중심으로 축소됐다. 상용 납품 시 "인증 핵심 라이브러리가 베타"라는 점 자체가 검수 지적 사항이 된다.

## 현재 사용 방식과 교체 영향 범위 (실측)

실제 인증 주체는 백엔드 Author API의 Spring Session(Redis) `SESSION` 쿠키다.
NextAuth는 그 쿠키 문자열을 암호화 JWT 쿠키(`authorSessionCookie`)에 담아 브라우저에 보관하고,
BFF 프록시가 이를 꺼내 백엔드로 전달하는 **세션 래퍼** 역할만 한다.
OAuth 프로바이더, DB 어댑터, 이메일 로그인은 사용하지 않는다(Credentials 1종).

직접 import 파일 11개:

- 서버 설정: `src/auth.ts`, `src/features/auth/lib/config/nextAuth.ts`, `src/shared/server/author-session-cookie.ts` (`next-auth/jwt` decode)
- 클라이언트: `src/app/providers.tsx`(SessionProvider), `SignInForm.tsx`(signIn/getSession), `ChangePasswordForm.tsx`·`useAuthorLogout.ts`·`SessionInvalidationListener.tsx`(signOut), `useContentsPageModel.ts`·`UserDetailPage.tsx`·`UnloadLogoutListener.tsx`(useSession)
- 간접: `auth()`를 쓰는 서버 컴포넌트/라우트, `src/middleware.ts`, `src/app/api/auth/[...nextauth]/route.ts`, BFF 프록시 9종과 콘텐츠 서비스의 `authorSessionCookie` 참조

교체 시 손대는 범위는 위 11개 파일 + 미들웨어 + auth 라우트 + 프록시의 쿠키 추출 지점이며,
백엔드 API 계약(로그인/세션 쿠키)은 그대로 유지할 수 있다.

## 확정안

### 단기 (이번 개편에서 적용 완료)

- `next-auth`를 보안 패치가 포함된 **`5.0.0-beta.32`로 정확히 고정(pin)** 했다.
  caret 선언을 제거해 검증되지 않은 베타가 자동으로 들어오는 경로를 막았다.
- peer 조건 확인: beta.32는 `next ^14 || ^15 || ^16`, `react ^18.2 || ^19`를 지원하므로
  현재 스택(Next 16.5.3, React 19.3.1)에서 사용 중이다.
- 업그레이드 후 lint/typecheck/단위 테스트/E2E(로그인 화면 렌더·미인증 리다이렉트) 통과를 확인했다.
  실제 로그인 성공 흐름은 백엔드가 필요해 이번 검증 범위에 포함되지 않았다.

### 중기 (별도 작업으로 제안, 이번 개편에서는 교체하지 않음)

자체 세션 BFF로 단순화하는 안을 1순위로 제안한다.

- 근거: 실제 세션은 이미 백엔드가 발급·검증한다. NextAuth가 하는 일은 백엔드 쿠키를
  암호화해 브라우저 쿠키에 넣고 꺼내는 것뿐이라, `httpOnly` 쿠키에 백엔드 세션 식별자를
  그대로(또는 서명해서) 보관하는 자체 구현으로 대체 가능하고 의존성이 하나 줄어든다.
  세션 메타(역할, 비밀번호 변경 강제 등)는 백엔드 세션 조회 API로 대체해야 한다.
- 대안 Better Auth는 자체 사용자 DB/세션 테이블을 전제로 설계돼 있어,
  백엔드 세션이 진실 원본인 현재 구조와는 이중 세션이 된다. 백엔드 인증까지
  프론트로 옮길 계획이 생길 때만 검토한다.
- v4(4.24.15, 정식 버전)로의 다운그레이드는 App Router용 `auth()` API가 없어
  코드 변경량이 자체 구현과 비슷하고, v4 역시 유지보수 축소 대상이라 채택하지 않는다.

### 운영 규칙

- 베타 보안 권고가 나오면 고정 버전을 올려 lint/typecheck/E2E로 검증한 뒤 반영한다.
- `AUTH_SECRET`은 운영 환경에서 별도 주입되는지 확인이 필요하다(저장소 `.env.example` 값과
  동일하면 세션 암호화 키가 공개된 것과 같다). 이 확인은 인프라 담당 범위다.
