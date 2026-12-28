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

- 통계 메뉴(RBAC_ADMIN:READ, 최고 관리자만 노출)와 API 권한 불일치는 백엔드에서 해소했다.
  통계 API 3개와 콘텐츠별 조회수(`/api/content-hit-stats/**`), 공통코드
  (`/api/admin/system/code/**`)를 RBAC_ADMIN으로, 콘텐츠 템플릿 생성·수정·삭제를
  RBAC_ADMIN으로 정렬했다(템플릿 조회는 콘텐츠 작성 화면의 유형 선택·템플릿 불러오기
  소비자 때문에 CONTENT:READ 유지, 자산 분류 조회는 자산 목록 필터 소비자 때문에
  ASSET_CATEGORY OR ASSET_LIST 유지). 어노테이션 고정 테스트
  (`AdminMenuPermissionAnnotationTest`)와 CI `qa-api.sh`의 VIEWER 403/관리자 200
  케이스로 고정했다. 화면 게이트(DASHBOARD:READ)와 스펙의 `test.fixme` 해제는
  프론트 수정에서 함께 맞춘다.

## 미검증

- 실제 Redis/ES 중단 상태에서의 화면 거동(백엔드 거동은 CI integration이 검증하고,
  화면은 그 결과인 401/500/연결 끊김 형태로 목 주입 검증했다).
- 실기기·실브라우저(Chrome 외)에서의 세션/이동 거동.
- CI 실행 결과 자체(푸시 후 e2e/integration 잡에서 확인 필요).
