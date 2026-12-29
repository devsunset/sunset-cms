# 백엔드 모듈 경계와 구조 부채 정리 결과

현재 작업본 기준 모듈 경계와, 전면 통일 개편에서 정리한 중복·거대 파일의
결과를 기록한다. 패키지·계층 규칙의 정본은 `docs/dev/code-guide.md`다.

## 모듈 경계

```
cms-common (java-library, 최하위)
   ↑ api
cms-infra (java-library) ── 보안·감사·스토리지·ES·MyBatis·Flyway 기준선
   ↑ implementation
cms-api-author (bootJar)   cms-api-publish (bootJar)
cms-api-interface (계약 전용, 현재 엔드포인트 없음)
cms-worker (bootJar) ── cms-common만 의존하는 별도 데몬(cms-infra 미탑재)
```

| 모듈 | 책임 | 경계 규칙 |
|------|------|-----------|
| cms-common | 응답 규약·예외·검증·유틸·메일·캐시 설정·JsonbTypeHandler·자산 키 규칙 | infra·Spring Web 구현에 의존하지 않는다. worker와 공유하는 단일 원본이다 |
| cms-infra | author/publish 공통 웹 인프라(보안 필터 체인, 감사, 스토리지, ES, Flyway) | 도메인 규칙을 넣지 않는다. 두 앱이 함께 탑재하므로 한쪽 전용 빈은 조건부로 등록한다 |
| cms-api-author | 관리자/작성 API 전체(컨트롤러 46개), Flyway 기준선 실행 주체 | publish 전용 공개 조회 로직을 넣지 않는다 |
| cms-api-publish | 공개 발행 조회·검색·SEO 파일·조회수 수집(컨트롤러 7개), Flyway validate 전용 | DDL 실행 금지. 관리자 기능 중복 구현 금지 |
| cms-api-interface | 외부 연동 API 계약 자리(현재 비어 있음) | 실기능 전 호스트 앱·인증 방식 결정 필수, permitAll 금지 |
| cms-worker | Quartz 배치(배포 후처리·조회수·롤업·SEO 아티팩트·AI 인용) | 컨트롤러 없음. 별도 데몬 유지가 확정 결정이며 cms-infra를 탑재하지 않는다 |

주의 사항:

- author/publish는 `scanBasePackages="com.sunset.cms"`라 탑재 모듈의 빈이 전부
  스캔된다. infra/common에 빈을 추가하면 탑재 앱 모두에 들어간다는 전제로
  조건을 설계한다(예: `FlywayValidateOnlyConfiguration`은
  `cms.flyway.mode=validate`일 때만 등록).
- 같은 이름의 빈이 common과 infra에 중복 등록되면 기동이 실패한다.
  `Jackson2ObjectMapperConfiguration`, `RedisCacheConfig`, `JsonbTypeHandler`는
  worker와 공유하므로 `cms-common` 단일 원본만 둔다.

## 정리 완료된 중복

- 배치 1 패키지 재편에서 남은 옛 복수형 트리(`author/assets`, `author/logs`,
  `author/stats`, `worker/processing/contenthit` 등)와 옛 MyBatis XML·테스트
  트리를 제거했다. 패키지는 단수형으로 통일됐다.
- `dto/query` 패키지와 죽은 `*Query` DTO를 제거했다. DTO는
  `dto/request`, `dto/response`, `dto/row`, `dto/params`만 쓴다.
- common/infra 중복 빈 3종과 publish 옛 `hits` 트리를 제거했다.
- worker 복제 코드는 `cms-common` 단일 원본으로 통합됐다. worker 전용으로
  남는 것은 `WorkerElasticsearchConfig`, `WorkerMyBatisConfig`,
  `WorkerQuartzInfrastructureConfiguration`뿐이며, 이는 스캔 범위·설정 키가
  달라 의도적으로 분리한 것이다.

## 거대 파일 분해 결과

백엔드 main Java 파일은 전부 500줄 이하이며, 코드 가이드 검사의 허용 목록은
비어 있다(`scripts/check-code-guide.sh`).

| 파일 | 이전 | 결과 |
|------|-----:|------|
| `author/asset/service/AssetService` | 2,797줄 | 파사드 + 역할별 서비스 15개로 분해 |
| `author/content/deploy/service/DeployService` | 859줄 | 본체 459줄 + 지원·알림·결재라인 서비스 분리 |
| `author/content/content/service/ContentService` | 526줄 | 본체 + `ContentSupport`·`ContentWorkflowService` 분리 |
| 그 외 백엔드 최대 파일 | — | `AdminUserService` 498줄 |

프론트 1,000줄 이상 11개 파일도 전부 500줄 이하로 분해했다.
남은 500줄 초과 프론트 파일은 `frontend/docs/large-file-decomposition-plan.md`에
부채 목록으로 기록한다.

## 함께 기록하는 결정

- 스토리지 타입은 전 앱·전 프로필 `cloud` 기본으로 통일했다
  (`CMS_STORAGE_TYPE`로 전환 가능하되 전 앱 동일 설정 필수).
- worker Redis는 전 프로필 활성화했다. 끄면 조회수 flush와 publish 캐시
  무효화가 중단된다.
- api-interface 샘플 제거로 `/api/api-interface/**` permitAll 규칙도 함께 제거했다.
- DB는 마이그레이션 누적이 아닌 최초 등록 기준선 하나로 관리한다.
  상세는 `docs/operations/database-migration.md`를 본다.
