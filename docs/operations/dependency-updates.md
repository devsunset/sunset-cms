# 의존성 업데이트 정책

- Dependabot(`.github/dependabot.yml`)이 Gradle, npm, GitHub Actions
  의존성을 주 단위로 검사합니다.
- 베이스 이미지(Temurin, Node, PostgreSQL, Redis, Elasticsearch, MinIO)는
  버전 태그를 고정하고, 보안 패치는 월 1회 이상 검토해 올립니다.
  다이제스트 고정은 릴리스 빌드에서 적용을 권고합니다.
- Elasticsearch 서버와 Java 클라이언트 버전은 함께 올립니다.
- 업데이트는 CI 전체(백엔드/프론트/통합/E2E/배포 검증) 통과 후 병합합니다.
- 메이저 버전 업데이트는 자동 병합 대상이 아닙니다. 아래는 계획 작업으로
  분리해 코드 수정과 함께 올립니다 (2026-12-27 Dependabot PR 기준).
  - `react`/`react-dom` 18→19: Dependabot npm 업데이트 런이
    `unknown_error`로 실패하는 원인. `.github/dependabot.yml`에서
    메이저를 ignore해 런 실패를 막고, 업그레이드는 별도 작업으로 한다.
  - `@lexical/*`는 패키지끼리 버전이 맞아야 하므로 그룹으로 묶어
    한 PR로 올린다. 하나만 올리면 타입이 어긋나 CI가 실패한다.
  - `zod` 3→4, `springdoc-openapi` 2→3(Spring Boot 4 계열 전제),
    `poi-ooxml` 5→6은 API 변경 확인 후 올린다.
  - `@types/node`는 실제 런타임(Node 22)보다 높은 메이저로 올리지 않는다.
    타입만 앞서가면 없는 API를 써도 타입 검사를 통과한다.
- 취약점 스캔(gitleaks 비밀 스캔 포함)은 CI에서 강제됩니다.
