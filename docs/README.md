# SUNSET CMS 문서

문서는 주제별로 나눕니다. 같은 주제는 한 문서에서만 다루고, 다른 문서는 링크로 참조합니다.

## 설치 (`install/`)

설치 방식은 규모에 따라 고릅니다. 설치를 실행하면 처음에 설정 선택이
단계별로 나오며, 기존 데이터 처리(Y: 모두 지우고 전체 설치, N: 유지하고
갱신 소스만 배포)를 가장 먼저 고릅니다.

- [개발 환경 설치 (Podman Compose)](install/development-podman.md) — 원클릭 설치, 기존 데이터 처리 정책, 모듈별 반영
- [단일 서버 설치 (루트리스 Podman + Quadlet)](install/single-server-podman.md)
- [Kubernetes 설치 (Helm)](install/kubernetes-helm.md)
- [설치 옵션](operations/install-options.md) — 기존 데이터 처리·검색·Redis·스토리지·nginx 선택과 운영 중 전환

## 사용 (`manual/`)

관리자 화면 캡쳐와 함께 사용 순서를 정리합니다.

- [사용자 매뉴얼](manual/README.md) — 시작하기, 작성·결재·발행 흐름, 블록, CSS 테마
- [관리자 메뉴 매뉴얼](manual/admin-menus.md) — 관리자 메뉴 44종 화면과 작업 절차

## 아키텍처 (`architecture/`)

시스템 구조와 경계 규칙을 다룹니다.

- [시스템 아키텍처](architecture/system-architecture.md) — 전체 구성도, 데이터 흐름, 캐시·검색 구조
- [백엔드 모듈 경계](architecture/module-boundaries.md) — 모듈 책임과 의존 방향
- [Publish 구조](architecture/publish-structure.md) — 코딩 구성 페이지와 게시물 authoring, 템플릿·메뉴·배너 슬롯, CSS 테마 구조와 키 계약
- [API 버전·응답 정책](architecture/api-policy.md)
- [오류 코드 목록](architecture/error-codes.md) — 자동 생성, 직접 수정 금지

## 개발 (`dev/`)

코드 작성 규칙을 다룹니다. 아키텍처 설명은 `architecture/`를 참조합니다.

- [코드 가이드](dev/code-guide.md) — 백엔드·프론트엔드 공통 코드 규칙
- [백엔드 개발 가이드](dev/backend-guide.md)
- [프론트엔드 개발 가이드](dev/frontend-guide.md)
- [컴포넌트 개발 가이드](dev/component-guide.md) — 본문 블록, UI 컴포넌트, CSS 테마 키
- [디자인 벤치마킹 가이드](dev/design-benchmark.md)

## 운영 (`operations/`)

- [운영 정책](operations/policy.md) — 자기 승인, 직접 발행 권한, 언어와 URL, 휴지통, 만료·승인 기한 알림, 콘텐츠 편집 잠금, CSS 테마 운영
- [운영 기능 가이드](operations/site-operations.md) — 링크·접근성 점검, 브랜딩, 사이트 설정, 동의·개인정보, 사이트 상태 점검(9개 항목), API 신청·토큰, 외부 임베드, 백업·복원, 동영상 처리, 자산 대량 업로드 진행률, 미저장 이탈 가드
- [보안 정책](operations/security.md) — 비밀값 취급, CSS 테마 검증 기준
- [환경 변수](operations/environment-variables.md)
- [설치 옵션](operations/install-options.md)
- [데이터베이스 최초 등록 기준선](operations/database-migration.md)
- [PostgreSQL 이중화](operations/database-ha.md)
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

- [테넌시·과금·라이선스](commercial/tenancy-billing-options.md)
- [오픈소스 라이선스 의무](commercial/open-source-licenses.md)
