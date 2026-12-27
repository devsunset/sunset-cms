# 장애 복구 검증 (8단계 최종 QA)

각 시나리오는 코드 근거(정적)와 CI 실행 검증 여부를 구분한다. CI 스텝은
`.github/workflows/ci.yml` integration 잡의 `qa-e2e.sh` 모드이며, 푸시 후 첫 CI 실행 전까지는 미검증이다.

## 1. Elasticsearch 중단

- 코드 근거(정적):
  - 공개 검색은 ES 오류 시 `SEARCH_FAILED`(HTTP 500, 명시적 오류 본문)로 실패한다.
    `backend/cms-infra/.../elasticsearch/ElasticsearchIndexService.java` `searchContent`,
    `backend/cms-common/.../ErrorCode.java`.
  - 공개 콘텐츠 조회(by-slug 등)는 DB 기반이라 ES와 무관하다. publish `PublishController`.
  - 워커 색인 실패 시 배포 이벤트 큐 행을 `processed=false`로 남겨 다음 폴링(5초)에서 재시도한다.
    `backend/cms-worker/.../contentdeploy/ContentDeployProcessor.java`.
  - `/actuator/health`(전체)는 ES 헬스 인디케이터 때문에 DOWN이 될 수 있으나
    liveness 프로브는 별도 그룹이라 UP을 유지한다.
    `backend/cms-infra/.../health/ElasticsearchHealthIndicator.java`, 각 `application.yml` probes 설정.
    주의: readiness에 ES를 포함시키면 ES 장애가 전체 트래픽 차단으로 번진다. 현재 설정은 프로브만 켠 상태다.
- CI 실행 검증: integration 잡에는 ES 서비스가 없으므로 그 자체가 ES 중단 상태다.
  `qa-e2e.sh core`가 ① 검색 명시적 실패 ② 공개 조회 지속 ③ author liveness UP을 확인한다.
- 미검증: ES 복구 후 큐 재시도로 색인이 실제로 따라잡는지, 재색인(reindex-all) 소요 시간.

## 2. Redis 중단

- 코드 근거(정적):
  - author 세션은 Spring Session(Redis) 저장소다. Redis 중단 시 신규 로그인은 세션 저장 실패로 격리되고,
    기존 세션도 조회 불가하다. `CmsRedisOptionalEnvironmentPostProcessor`(Redis 비활성 시에만 JDBC 세션 전환).
  - 캐시 오류는 `CacheErrorHandler`가 삼켜 캐시 미스로 처리한다(애플리케이션 로직 우선).
    `backend/cms-infra/.../config/RedisCacheConfig.java`.
  - 히트 수집은 Redis Streams 적재 → 워커 소비 구조라, Redis 중단 중 히트는 유실될 수 있다(통계 정확도 영향).
    `ContentHitPublicController`, `worker/processing/contenthit/ContentHitProcessor.java`(소비 오류는 로그 후 다음 주기 재시도).
- CI 실행 검증: `qa-e2e.sh redis-recovery`가 서비스 컨테이너를 실제로 중단/재기동해
  ① author/publish liveness UP ② 공개 조회 지속 ③ 신규 로그인 실패 격리 ④ 복구 후 로그인 정상화를 확인한다.
  컨테이너를 찾지 못하면 SKIP으로 남기며 그 경우 미검증이다.
- 미검증: Redis 중단 중 히트 유실량, 세션 만료 후 재로그인 UX.

## 3. Quartz 잡 실패 / 워커 중단

- 코드 근거(정적):
  - 잡 5종: 배포 폴링 5초, 히트 플러시 5초, 히트 롤업 1분, SEO 아티팩트 5분, GEO 인용 매일 06시.
    `backend/cms-worker/.../worker/schedule/*Daemon.java`. 모두 `@DisallowConcurrentExecution`,
    misfire 정책은 DoNothing(밀린 실행을 몰아서 하지 않음).
  - 잡 예외는 `JobExecutionException`으로 전파·로그되고 다음 주기에 다시 실행된다(프로세스 종료 없음).
  - 승인된 배포는 DB에 남으므로 워커가 죽어 있어도 발행만 지연되고, 재기동 후 폴링이 따라잡는다.
  - GEO 인용 잡은 자동 확인 제공자가 미구현이라 가짜 기록을 만들지 않고 로그만 남긴다.
    `worker/processing/geocitation/GeoCitationProcessor.java`.
- CI 실행 검증: `qa-e2e.sh worker-recovery`가 워커를 죽인 상태에서 콘텐츠 작성→배포 승인까지 진행하고
  미발행을 확인한 뒤, 워커 재기동 후 자동 발행(공개 조회 성공)까지 확인한다.
- 미검증: Quartz 클러스터(워커 다중 인스턴스)에서의 중복 실행 방지, 잡 장기 실패 시 알림.

## 4. 그 밖의 부분 장애

| 대상 | 동작(정적 근거) | 검증 |
|---|---|---|
| AI 제공자 미설정/장애 | 가짜 생성 없이 `GEO-AI-001` 거부. `GeoAiService` | 단위테스트, 실호출 미검증 |
| SMTP 미설정 | 로깅 어댑터로 전환, 메일만 안 나감. `MailConfiguration` | 정적 |
| DB 중단 | 전 기능 실패가 정상 동작(단일 진실 원천). 백업/복구 드릴은 deploy 잡에서 실행 검증됨 | 실행(CI) 복구 드릴 |
| 스토리지(S3/MinIO) 중단 | 자산 업로드/다운로드만 영향 추정 | 미검증 |

## 운영 권고

- readiness 프로브에 ES/Redis를 넣지 말 것(부분 장애가 전체 차단으로 번짐). 전체 `/actuator/health`는 모니터링용으로만 볼 것.
- 워커 잡 실패 알림(로그 기반)과 배포 큐 적체(`queue/summary`) 모니터링을 붙일 것.
- Redis는 세션 저장소이므로 중단 = 전원 재로그인이다. 운영에서는 Redis 영속화/HA를 전제로 할 것.
