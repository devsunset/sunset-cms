# SUNSET CMS 문서

문서는 주제별로 여섯 분류로 나눈다. 같은 주제는 한 문서에서만 다루고, 다른 문서는 링크로 참조한다.

## 사용자 매뉴얼 (`manual/`)

실제 기동 화면 캡쳐와 함께 사용 순서를 정리한다.

- [사용자 매뉴얼](manual/README.md) — 시작하기, 작성·결재·발행 흐름, 블록 21종, CSS 테마 7종과 금융형 샘플
- [관리자 메뉴 매뉴얼](manual/admin-menus.md) — 관리자 메뉴 34종 실제 로그인 화면과 작업 절차

## 아키텍처 (`architecture/`)

시스템 구조와 경계 규칙을 다룬다.

- [시스템 아키텍처](architecture/system-architecture.md) — 전체 구성도, 데이터 흐름, 캐시·검색 구조
- [백엔드 모듈 경계](architecture/module-boundaries.md) — 모듈 책임과 의존 방향
- [Publish 구조](architecture/publish-structure.md) — 코딩 구성 페이지와 게시물 authoring, 템플릿·메뉴·배너 슬롯, CSS 테마 구조와 키 계약
- [API 버전·응답 정책](architecture/api-policy.md)
- [오류 코드 목록](architecture/error-codes.md) — 자동 생성, 직접 수정 금지

## 개발 (`dev/`)

코드 작성 규칙을 다룬다. 아키텍처 설명은 `architecture/`를 참조한다.

- [코드 가이드](dev/code-guide.md) — 백엔드·프론트엔드 공통 코드 규칙
- [백엔드 개발 가이드](dev/backend-guide.md)
- [프론트엔드 개발 가이드](dev/frontend-guide.md)
- [디자인 벤치마킹 가이드](dev/design-benchmark.md)

## 설치 (`install/`)

- [개발 환경 설치 (Podman Compose)](install/development-podman.md)
- [단일 서버 설치 (루트리스 Podman + Quadlet)](install/single-server-podman.md)
- [Kubernetes 설치 (Helm)](install/kubernetes-helm.md)

## 운영 (`operations/`)

- [운영 정책](operations/policy.md) — 결재·언어·휴지통·A/B 테스트, CSS 테마 관리와 적용 범위·우선순위·롤백
- [보안 정책](operations/security.md) — 비밀값 취급, CSS 테마 검증 기준
- [환경 변수](operations/environment-variables.md)
- [데이터베이스 최초 등록 기준선](operations/database-migration.md)
- [백업과 복원](operations/backup-restore.md)
- [업그레이드와 롤백](operations/upgrade-rollback.md)
- [모니터링과 알림](operations/monitoring-alerting.md)
- [성능 측정과 캐시 정책](operations/performance.md)
- [GEO 운영 가이드](operations/geo-guide.md)
- [SSO·SCIM 운영 가이드](operations/identity-sso-scim.md)
- [CDN 캐시 무효화](operations/cdn-purge.md)
- [동영상 자산 처리](operations/video-assets.md)
- [RBAC 최고 관리자 권한 판정](operations/rbac-super-admin.md)
- [의존성 업데이트 정책](operations/dependency-updates.md)

## 상용 (`commercial/`)

- [멀티테넌시·과금·라이선스](commercial/tenancy-billing-options.md)
- [오픈소스 라이선스 의무](commercial/open-source-licenses.md)
