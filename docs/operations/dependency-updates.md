# 의존성 업데이트 정책

- Dependabot(`.github/dependabot.yml`)이 Gradle, npm, GitHub Actions
  의존성을 주 단위로 검사합니다.
- 베이스 이미지(Temurin, Node, PostgreSQL, Redis, Elasticsearch, MinIO)는
  버전 태그를 고정하고, 보안 패치는 월 1회 이상 검토해 올립니다.
  다이제스트 고정은 릴리스 빌드에서 적용을 권고합니다.
- Elasticsearch 서버와 Java 클라이언트 버전은 함께 올립니다.
- 업데이트는 CI 전체(백엔드/프론트/통합/E2E/배포 검증) 통과 후 병합합니다.
- 취약점 스캔(gitleaks 비밀 스캔 포함)은 CI에서 강제됩니다.
