# .cursor (프로젝트 루트)

워크스페이스 루트에서 Cursor가 참조하는 규칙 폴더입니다.

## mcp.json

| 항목 | 설명 |
| --- | --- |
| `sequential-thinking` | [MCP Sequential Thinking](https://github.com/modelcontextprotocol/servers/tree/main/src/sequential-thinking) — 복잡한 문제를 단계적으로 정리하는 사고 보조 도구. 최초 실행 시 `npx`가 패키지를 받습니다. |
| `playwright` | [Playwright MCP](https://github.com/microsoft/playwright-mcp) — 브라우저 자동화(페이지 이동/클릭/폼 입력/스크린샷 등) 도구. 최초 실행 시 `npx`가 패키지를 받습니다. |
| `chrome-devtools` | Chrome DevTools 기반 MCP 도구. 최초 실행 시 `npx`가 패키지를 받습니다. |
| `next-devtools` | Next.js 개발/디버깅 보조 MCP 도구. 최초 실행 시 `npx`가 패키지를 받습니다. |

설정 반영 후 **Cursor 완전 재시작**이 필요할 수 있습니다. 전역 설정은 사용자 홈의 `~/.cursor/mcp.json`을 사용할 수 있으며, 프로젝트 파일과 병합됩니다.

## rules/

| 파일                                    | 설명                                           | 적용                       |
| --------------------------------------- | ---------------------------------------------- | -------------------------- |
| `00-project-root.mdc`                   | 루트 규칙 안내                                 | 항상                       |
| `sunset-cms-conventions.mdc`         | 모듈 구조, 명명 규칙                           | 항상                       |
| `sunset-cms-secure-coding.mdc`       | 시큐어 코딩(OWASP, Backend/Frontend)           | 항상                       |
| `sunset-cms-problems-prevention.mdc` | Problems 방지(ESLint/Sonar/Checkstyle)         | 항상                       |
| `sunset-cms-enforce-sonarlint.mdc`   | SonarLint/인스펙션 규칙 준수 강제              | 항상                       |
| `sunset-cms-config-security.mdc`     | yml, 보안 필터, Jasypt                         | yml, config, security 관련 |
| `sunset-cms-config-profiles.mdc`     | profile/dev/prod 구성 및 환경별 설정 가이드    | yml, config 관련           |
| `sunset-cms-publish-public.mdc`      | Publish 공개 API 원칙                          | cms-api-publish 하위       |
| `sunset-cms-api-validation.mdc`      | API 응답, 검증, MyBatis                        | Java 파일                  |
| `sunset-cms-frontend-patterns.mdc`   | Frontend(Next.js) 모노레포/보안/ENV/본문 문서(JSON) 직렬화 패턴 | frontend 하위              |

규칙은 루트 `.cursor/rules/` 에만 두고 여기서만 수정·관리합니다. (하위 폴더에 별도 규칙 파일을 만들지 않습니다.)
