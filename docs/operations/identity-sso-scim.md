# SSO(OIDC)·SCIM 운영 가이드

SSO와 SCIM은 **설정했을 때만 동작하는 어댑터**입니다. 기본값은 비활성이며,
설정하지 않은 설치에서는 로그인 화면에 SSO 버튼이 나타나지 않고 SCIM
엔드포인트는 모든 요청을 거부합니다. 설정은 관리자 **시스템 관리 >
SSO·SCIM 설정**에서 합니다(기본 권한: 최고 관리자만).

## 사전 준비: 비밀값 암호화 키

OIDC client secret은 DB에 평문으로 저장하지 않고 AES-256-GCM으로
암호화합니다. 키가 없으면 secret 저장을 거부합니다.

```bash
# Base64 인코딩 32바이트 키 생성
openssl rand -base64 32
```

생성한 값을 author 백엔드 환경변수 `CMS_SECRET_ENCRYPTION_KEY`로
주입합니다. 키를 잃으면 저장된 secret을 복호화할 수 없으므로 비밀 관리
도구에 보관하고, 교체 시에는 설정 화면에서 secret을 다시 입력합니다.
CDN 서명 키 암호화도 같은 키를 사용합니다.

## OIDC SSO 설정

1. 사내 IdP(Okta, Microsoft Entra ID, Keycloak, Google Workspace 등)에
   웹 애플리케이션을 등록합니다.
   - 허용 흐름: Authorization Code Flow (PKCE S256 사용)
   - Redirect URI: 설정 화면에 표시되는 값
     (`https://<author-api-도메인>/api/auth/sso/callback`)
   - scope: `openid profile email` 권장. 그룹 클레임을 쓰려면 IdP가
     요구하는 scope를 추가합니다.
2. 설정 화면에 issuer URL, client ID, client secret을 입력하고
   **SSO 활성화**를 켭니다. issuer는 https만 허용합니다(로컬 개발용
   localhost만 http 허용).
3. 클레임 이름을 IdP 응답에 맞춥니다. 기본값은 사용자 ID
   `preferred_username`, 이메일 `email`, 이름 `name`, 그룹 `groups`입니다.
4. 그룹→역할 매핑을 한 줄에 하나씩 `그룹이름=역할` 형식으로 입력합니다.
   역할은 `SUPER_ADMIN`, `EDITOR`, `REVIEWER`, `AUTHOR`, `VIEWER` 중
   하나입니다. 여러 그룹이 맞으면 가장 높은 권한이 적용되고, 로그인할
   때마다 역할이 동기화됩니다. 매핑이 맞는 그룹이 없으면 기존 역할을
   유지합니다.
5. **신규 사용자 자동 생성(JIT)**을 켜면 처음 로그인한 사용자의 계정이
   기본 역할로 만들어집니다. 끄면 미리 만들어 둔 계정(이메일 일치)만
   SSO로 로그인할 수 있습니다.

설정 화면의 **연결 테스트** 버튼은 입력한 issuer(비어 있으면 저장된 값)의
OIDC 디스커버리 문서(`{issuer}/.well-known/openid-configuration`)를 서버에서
실제로 조회해 도달성, issuer 일치, 인가·토큰·JWKS 엔드포인트 존재, 인가 응답
형식, ID 토큰 서명 알고리즘, 응답 시간을 항목별로 보여줍니다. 저장하지 않은
입력값도 테스트할 수 있고, 비밀값은 테스트에 쓰지 않습니다. 내부 네트워크
주소(localhost·사설 IP)로 풀리는 issuer는 안전을 위해 조회하지 않으며,
리다이렉트도 따라가지 않습니다. 연결 테스트는 디스커버리 문서와 설정
정합성까지만 확인하므로, 통과 후에도 테스트 계정으로 실제 로그인(client
secret 유효성, 클레임·역할 매핑 포함)을 한 번 확인하십시오. 실행에는
`SYSTEM_IDENTITY` UPDATE 권한이 필요합니다.

로그인 흐름은 Authorization Code + PKCE, state·nonce 검증, ID 토큰
JWKS 서명 검증(RS256/384/512, ES256/384), issuer·audience·만료 검증을
거칩니다. 콜백 뒤에는 60초 유효한 일회용 티켓으로 프론트 세션을
만들므로 토큰이 브라우저 주소에 남지 않습니다.

### 관련 환경변수

| 변수 | 설명 |
|---|---|
| `CMS_SECRET_ENCRYPTION_KEY` | client secret 암호화 키(Base64 32바이트). SSO·CDN 비밀값 저장에 필수 |
| `CMS_SSO_REDIRECT_URI` | IdP에 등록한 Redirect URI를 고정할 때 사용. 비우면 요청 호스트 기준으로 생성 |
| `CMS_SSO_FRONTEND_URL` | 로그인 완료 후 돌아갈 관리자 프론트 주소. 기본 `http://localhost:3001` |

프록시 뒤에서 운영하면 `X-Forwarded-Proto`·`X-Forwarded-Host`가
전달되는지 확인하거나 `CMS_SSO_REDIRECT_URI`로 고정하십시오.

## SCIM 프로비저닝

SCIM 2.0 엔드포인트는 author 백엔드의 `/scim/v2` 아래에 있습니다.

| 경로 | 동작 |
|---|---|
| `GET /scim/v2/ServiceProviderConfig` | 지원 범위 선언 |
| `GET /scim/v2/Users?filter=userName eq "..."` | 사용자 조회·목록 |
| `POST /scim/v2/Users` | 사용자 생성 |
| `GET/PUT/PATCH /scim/v2/Users/{id}` | 조회·교체·부분 수정 |
| `DELETE /scim/v2/Users/{id}` | 비활성화(계정 정지). 작성 이력 보존을 위해 실제 삭제는 하지 않음 |
| `GET /scim/v2/Groups`, `GET/PATCH /scim/v2/Groups/{id}` | 역할 그룹 조회·구성원 변경 |

- CMS 역할 5종이 SCIM 그룹으로 표현됩니다. 그룹에 구성원을 추가하면
  해당 역할로 바뀌고, 제거하면 `VIEWER`로 강등됩니다.
- 인증은 Bearer 토큰입니다. 설정 화면에서 **SCIM 활성화**를 켜고 토큰을
  발급해 IdP의 SCIM 커넥터에 등록합니다. 토큰 원문은 발급 직후 한 번만
  표시되고 DB에는 해시만 저장됩니다. 재발급하면 기존 토큰은 즉시
  무효가 됩니다.
- SCIM `password` 속성은 저장하지 않습니다. SSO 또는 관리자 재설정으로
  로그인하게 하십시오.
- 목록 filter는 `userName eq`, `externalId eq`를 지원합니다.

## 검증 범위

OIDC 토큰 서명·클레임 검증과 SCIM 사용자·그룹 처리는 자동 테스트로
검증합니다. 실제 고객 IdP와의 연동(클레임 이름, 그룹 형식, SCIM 커넥터
동작)은 IdP마다 다르므로 도입 시 테스트 테넌트로 먼저 확인하십시오.
