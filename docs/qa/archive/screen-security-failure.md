# 화면 관점 권한/보안·장애 검증 (배치 D)

프론트(cms-author) 관점에서 권한·세션·잘못된 입력·장애 상황을 브라우저로 실행 검증한 기록이다.
백엔드 자체의 계약·장애 거동은 CI integration 잡의 `qa-e2e.sh`/`qa-api.sh`가 검증한다.

## 실행 방법

- 목 기반: `frontend/tests/qa-security-failure.spec.ts` + `tests/helpers/mock-author-api.ts`.
  목은 실제 백엔드 계약(ApiResponse, SESSION 쿠키, AUTH-* 코드, RBAC 메뉴/권한)을 흉내 내고
  장애(500/401 세션 만료/연결 끊김/2.5초 지연)를 주입한다. NextAuth 로그인, proxy 가드,
  BFF 프록시, 메뉴/버튼 렌더, 폼 검증은 실제 코드가 실행된다.
  CI e2e 잡은 개발 서버가 아닌 프로덕션 빌드로 실행한다(개발 모드에서만 꺼지는 동작이
  배포본 결함을 가린 사례가 있었다).
- 실백엔드: `frontend/tests/qa-fullstack.spec.ts` (QA_FULLSTACK=1).
  CI integration 잡에서 qa-e2e core 시드(qa-viewer/qa-author) 후 실제 Author API에 붙여 실행한다.

## 발견·수정한 결함

1. **직접 URL 이동 시 세션 강제 로그아웃** (프로덕션만 재현): `pagehide` 자동 로그아웃이
   탭 종료와 주소창 이동/북마크 진입을 구분하지 못해, 전체 페이지 이동마다 Spring 세션과
   NextAuth가 함께 지워졌다. 리스너를 제거하고 명시적 로그아웃·만료·중복 로그인 강제 흐름으로 정리.
2. **백슬래시 callbackUrl 오픈 리다이렉트**: `/\example.com`이 접두사 검사를 통과해 외부로 이동했다.
   `shared/lib/callback-url.ts`에서 URL 파싱 origin 기준으로 내부 경로만 허용.
3. **사용자 관리 직접 URL 접근 시 거부 화면 없음**: 검색 UI와 "목록을 불러오지 못했습니다"만 떴다.
   USER_ADMIN:READ 없으면 거부 화면을 보여주고 목록 쿼리도 보내지 않는다.
4. **백엔드 중단 시 관리자 홈 진입이 로그인으로 튕김**: RBAC 조회 실패를 인증 실패와 구분하지 않았다.
   장애(unavailable)에서는 셸 오류 상태를 보여주고, 인증 거부(401/403)일 때만 로그인으로 보낸다.
5. **커스텀 검증 메시지 도달 불가**: 계정 신청·사용자 등록/상세 폼에서 브라우저 기본 검증이
   제출을 막아 준비된 한국어 검증 메시지가 뜨지 않았다. 해당 폼에 `noValidate` 적용.

## 남은 항목

- 권한 정책은 전용 코드로 정정했다. 통계는 `STATS:READ`(전 역할 기본), 콘텐츠 템플릿은
  `CONTENT_TEMPLATE` 액션(EDITOR/AUTHOR 전체, REVIEWER READ·UPDATE, VIEWER READ), 공통코드는
  `COMMON_CODE` 액션(SUPER_ADMIN 기본, 권한 부여 메뉴로 위임 가능), 게시물·팝업·배너·작성자는
  각각 `SITE_POST`·`SITE_POPUP`·`SITE_BANNER`·`SITE_AUTHOR`, 발행 결재는 `CONTENT_DEPLOY`,
  캐시·검색 운영은 `SITE_CACHE`·`SEARCH_INDEX`를 메뉴·라우트 게이트·버튼·API에 동일하게 적용한다.
  `RBAC_ADMIN`은 권한 관리 메뉴 전용으로 남긴다.
- 자산 분류 조회는 자산 목록 필터 소비자 때문에 `ASSET_CATEGORY OR ASSET_LIST` 예외를 유지한다.
  공통코드 그룹 by-key/items 조회는 사용자 편집 화면 소비자 때문에
  `COMMON_CODE:READ or USER_ADMIN:READ` 예외를 유지하며, 시스템 전용 행은 서비스가 숨긴다.
- 프론트 목·스펙은 VIEWER/AUTHOR 통계 메뉴 노출과 진입, `STATS:READ`가 회수된 계정의 통계 메뉴
  미노출과 직접 URL 거부, 전용 코드별 직접 URL 거부를 검증한다. 실제 스택에서는 CI `qa-api.sh`가
  AUTHOR 통계·템플릿 CRUD와 VIEWER `STATS:READ` 회수·재부여 후 메뉴·API 반영을 검증한다.

## 미검증

- 실제 Redis/ES 중단 상태에서의 화면 거동(백엔드 거동은 CI integration이 검증하고,
  화면은 그 결과인 401/500/연결 끊김 형태로 목 주입 검증했다).
- 실기기·실브라우저(Chrome 외)에서의 세션/이동 거동.
- CI 실행 결과 자체(푸시 후 e2e/integration 잡에서 확인 필요).
