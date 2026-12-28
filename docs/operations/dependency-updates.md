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
  - `react`/`react-dom` 19, `zod` 4, Next.js 16, Tailwind CSS 4,
    ESLint 10, Lexical 0.54, Node.js 26 LTS는 2026-12-28 별도 작업으로
    코드 수정과 함께 올렸다. TypeScript는 7.1(native, `@typescript/native`
    별칭)과 6.0(typescript-eslint용 `typescript` 별칭)을 병행한다.
    `next-auth` v5는 아직 안정판이 없어 `5.0.0-beta.32`를 유지한다.
  - `@lexical/*`는 패키지끼리 버전이 맞아야 하므로 그룹으로 묶어
    한 PR로 올린다. 하나만 올리면 타입이 어긋나 CI가 실패한다.
  - 백엔드는 2026-12-28 별도 작업으로 Java 25, Spring Boot 4.2.1,
    Gradle 9.9.4, MyBatis 4.1.0, Elasticsearch 9.6.0(서버 이미지 포함),
    springdoc-openapi 3.3.1, poi-ooxml 6.0.1, AWS SDK BOM 2.61.7까지
    코드 수정(Boot 4 모듈 패키지, ES Rest5Client, Jackson 2 빈 등록)과
    함께 올렸다.
  - `@types/node`는 실제 런타임(Node 26 LTS)보다 높은 메이저로 올리지 않는다.
    타입만 앞서가면 없는 API를 써도 타입 검사를 통과한다.
- 취약점 스캔(gitleaks 비밀 스캔 포함)은 CI에서 강제됩니다.
