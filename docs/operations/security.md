# 보안 정책

## 비밀값 취급 원칙

- 실제 비밀값(비밀번호, 토큰, 서명 키, pepper 등)은 코드, 설정 파일, 문서, 커밋, 로그에 넣지 않는다.
- 비밀값은 실행 환경에서만 주입한다. 기본값(fallback) 비밀은 두지 않으며, 필수 변수가 없으면 기동이 실패한다.
- `.env*` 실파일은 `.gitignore`로 차단한다. 저장소에는 값 없는 `.env.example` 템플릿만 둔다.
- CI에서 비밀 스캔(gitleaks)을 실행한다.

## 주입 방법

- 로컬 개발: `backend/.env.example`을 `backend/.env`로, 프론트 각 앱의 `.env.example`을 `.env.local`로 복사해 값을 채운다.
- 단일 서버(Podman): `podman secret`으로 등록해 Quadlet `Secret=` 또는 systemd credential로 주입한다. 환경 변수 평문 노출보다 파일 마운트(`/run/secrets/...`)를 선호한다.
- Kubernetes: Kubernetes Secret을 외부에서 생성하고, 권고 방식은 External Secrets Operator로 클라우드 비밀 관리자(AWS Secrets Manager, Vault 등)와 동기화하는 것이다. Helm values에 비밀값을 적지 않는다.

변수 목록과 용도는 [환경 변수](environment-variables.md)를 참조한다.

## 최초 관리자

초기 스키마에는 시드 계정이 없다. 신규 설치 시 `CMS_BOOTSTRAP_ADMIN_USERID` /
`CMS_BOOTSTRAP_ADMIN_PASSWORD`(12자 이상)를 환경 변수로 주입하면 author 백엔드가
SUPER_ADMIN 계정을 생성하고 첫 로그인 시 비밀번호 변경을 강제한다.
생성 후에는 부트스트랩 비밀번호를 환경에서 제거한다.

## 비밀 교체(로테이션) 절차

1. 새 값을 생성한다(환경마다 다르게, 32자 이상 무작위 권장).
2. 인프라 계정 비밀번호(PostgreSQL/Redis/Elasticsearch/MinIO)는 각 서비스에서 먼저 변경한 뒤, 주입 값을 교체하고 서비스를 재시작한다.
3. `AUTH_SECRET`을 교체하면 기존 NextAuth 세션은 무효화되어 전 사용자 재로그인이 필요하다.
4. `CMS_AUTH_PASSWORD_PEPPER`를 교체하면 기존 비밀번호 해시 검증이 깨진다. 전 계정 비밀번호 재설정과 함께 계획적으로 교체한다.
5. `CMS_STORAGE_SIGNED_URL_SECRET`을 교체하면 기존 서명 URL이 무효화된다.
6. 교체 후 옛 값으로 접속이 실패하는지 확인하고, 교체 사실을 운영 기록에 남긴다. 값은 남기지 않는다.

## CSS 테마 검증

CSS 테마 본문은 저장 전에 서버(`CssThemeValidator`)에서 검증한다.
관리자 화면의 저장 전 검사와 실제 저장이 같은 기준을 쓰므로,
화면 검사를 통과한 본문만 저장·적용된다.
검증에 걸리면 줄 번호와 쉬운 설명으로 알려주고 저장을 막는다.
구조와 키 계약은 [Publish 구조](../architecture/publish-structure.md)의
"CSS 테마 구조"와 "CSS 테마 키 계약"을 참조한다.

### 차단 기준

| 대상 | 기준 |
|---|---|
| 빈 본문 | 내용이 비어 있으면 저장할 수 없다 |
| 크기 | UTF-8 기준 최대 512KB. DB 체크 제약도 같은 값으로 막는다 |
| 외부 `@import` | 스킴이 있거나 `//`로 시작하는 외부 CSS 불러오기는 차단한다. 필요한 스타일은 테마 본문 안에 직접 넣는다 |
| 스크립트 URL | `url()` 안의 `javascript:`, `vbscript:`, `livescript:`, `mocha:` 주소는 차단한다 |
| `data:` URL | `url()` 안의 `data:` 주소는 이미지(`data:image/png`, `jpeg`, `gif`, `webp`, `svg+xml`, `x-icon`, `bmp`)만 허용한다 |
| 구형 스크립트 구문 | `expression()`, `behavior` 속성, `-moz-binding`은 차단한다 |
| HTML 탈출 | CSS 안의 `</style>`, `<script>` 태그는 차단한다 |

### 우회 방지와 적용 경계

- 검사는 주석을 지우고 CSS 이스케이프를 풀어낸 사본으로 수행한다.
  주석이나 이스케이프 표기로 차단 구문을 숨겨도 걸린다.
- 스크립트·`data:` URL은 탭·줄바꿈을 끼워 넣은 표기도 검사한다.
  브라우저가 URL 해석 시 그 문자를 지우는 동작을 기준으로 한다.
- 오류 줄 번호는 원본 본문 기준이다. 검사 사본을 만들 때 줄바꿈 수를
  유지하므로 안내된 줄을 그대로 고치면 된다.
- 계약에 없는 `--sunset-*` 변수나 `sunset-*` 클래스는 보안 차단 대상이
  아니라 관리자 화면의 알 수 없는 키 경고 대상이다.
  공개 화면에 반영되지 않으므로 경고를 확인하고 저장한다.
- 공개 화면은 백엔드가 준 해시 URL
  (`/api/publish/css-theme/{64자리 해시}.css`)만 불러온다.
  임의의 외부 CSS 주소는 주입되지 않으며, 해시가 맞지 않는 본문 요청은
  찾을 수 없음으로 응답한다.
- 테마 쓰기(생성·수정·삭제·적용·해제·롤백)는 `SITE_CSS_THEME` 쓰기
  권한(편집자 이상)으로 제한한다. 조회는 전 역할이 할 수 있다.
- 관리자 미리보기는 테마 선택자를 미리보기 영역 하위로 격리하므로,
  미리보기 중인 테마가 관리자 화면 자체의 스타일을 바꾸지 않는다.

## 취약점 신고

보안 취약점을 발견하면 공개 이슈로 올리지 말고 저장소 관리자에게 비공개로 전달한다.
신고에는 재현 절차, 영향 범위, 확인한 버전을 포함하고 실제 비밀값은 포함하지 않는다.
