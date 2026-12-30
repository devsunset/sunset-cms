# API 버전·응답 정책

현재 API는 `/api/**` 경로에 버전 접두사가 없는 상태이며, 이를 **v1**으로 간주한다. 프론트엔드 BFF와 백엔드가 같은 릴리스로 배포되는 동안에는 경로를 바꾸지 않는다.

## 버전 정책

- 현행 `/api/**`가 v1이다. 하위 호환을 깨는 변경(필드 제거·타입 변경·의미 변경)은 `/api/v2/**`를 신설해 병행 제공하고, v1은 최소 1개 마이너 릴리스 동안 유지한 뒤 제거한다.
- 하위 호환 변경(필드 추가, 새 엔드포인트, 선택 파라미터 추가)은 v1 안에서 허용한다.
- 공개(publish) API는 외부 연동 가능성이 있으므로, v2 신설 시 변경 로그와 마이그레이션 가이드를 함께 제공한다.
- OpenAPI 문서는 앱별 `/v3/api-docs`가 정본이며, 버전이 나뉘면 그룹을 분리한다.

## 응답·오류 형식

- 성공 응답은 `ApiResponse<T>` 봉투(`success`, `code`, `message`, `data`, `timestamp`)를 유지한다.
- 오류는 `GlobalExceptionHandler`가 `ErrorCode` 기반으로 통일한다. 새 오류는 반드시 `ErrorCode`에 코드와 HTTP 상태를 등록하고, 컨트롤러에서 임의 문자열 오류를 만들지 않는다.
- 클라이언트는 HTTP 상태와 오류 코드를 기준으로 분기하고, 메시지 문자열에 의존하지 않는다.
- 인증 실패(401)와 권한 부족(403)은 `ApiAwareAuthenticationEntryPoint` / `ApiAwareAccessDeniedHandler`가 같은 봉투 형식으로 응답한다.

- 오류 코드 목록은 `docs/architecture/error-codes.md`에 자동 생성된다(`scripts/generate-error-codes.py`, CI에서 최신 여부 검사).

## 외부 연동 API

- `GET /api/external/v1/contents`, `GET /api/external/v1/contents/{slug}`는 `X-API-Key` 헤더 인증이 필수다.
- 키는 `CMS_EXTERNAL_API_KEY` 환경 변수로 주입한다. 미설정·불일치는 401, 클라이언트 IP별 분당 120회 초과는 429다.
- 계약 DTO는 `cms-api-interface` 모듈에 두고 구현은 publish 앱이 담당한다.
