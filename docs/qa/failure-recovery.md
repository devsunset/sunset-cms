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

- 실측 실패(main `d3d2968` CI integration, redis-recovery): liveness UP·로그인 실패 격리·복구 후
  정상화는 PASS였으나, 공개 조회(by-slug)가 60초 타임아웃(HTTP 000)으로 매달려 FAIL이었다.
- 원인(코드 근거):
  - publish 공개 조회는 Spring Cache 추상화(`@Cacheable`)가 아니라 수동 `StringRedisTemplate`
    read-through다(`PublishService.readThrough`, SEO 파일은 `SeoPublicFileService`). 따라서
    `RedisCacheConfig.CacheErrorHandler`(Cache 추상화 전용)는 이 경로에 적용되지 않는데,
    기존 문서는 적용되는 것처럼 적혀 있었다(정정).
  - `PublishService.readFromCache`의 GET과 `SeoPublicFileService`의 GET/SET에는 예외 격리가
    없었다(쓰기 쪽 `writeToCache`에만 있었음). 즉 타임아웃이 지나도 DB 폴백이 아니라 500이었다.
  - 전 프로필에 `spring.data.redis.timeout`/`connect-timeout` 설정이 없어 Lettuce 기본 명령
    타임아웃 60초가 적용됐고, 연결 끊김 중 명령은 기본 동작(ACCEPT_COMMANDS)으로 큐에 쌓여
    그 60초를 다 기다렸다. QA 스크립트 curl `--max-time 60`과 겹쳐 HTTP 000으로 보였다.
- 수정(publish 전용, author 세션 경로는 무변경이라 로그인 실패 격리 동작 유지):
  - `PublishService.readFromCache`/`SeoPublicFileService`: Redis GET 예외를 격리해 캐시 미스로
    처리하고 DB(없으면 기본값)로 폴백한다. GET 실패가 확인된 요청은 SET을 생략해 타임아웃을
    한 번 더 기다리지 않는다. 회귀 테스트: `PublishServiceRedisFailureTest`,
    `SeoPublicFileServiceRedisFailureTest`(GET 실패→DB 폴백·쓰기 생략, SET 실패→DB 결과 유지).
  - publish `application.yml`(전 프로필 공통): `spring.data.redis.timeout: 2s`,
    `connect-timeout: 2s`(환경 변수 `SPRING_DATA_REDIS_TIMEOUT`/
    `SPRING_DATA_REDIS_CONNECT_TIMEOUT`로 조정 가능). 근거: 캐시 GET은 동일 네트워크에서
    통상 수 ms라 2초면 충분한 여유이고, 연결은 됐으나 응답이 없는 장애에서도 공개 조회가
    GET 최대 2초 + DB 조회로 끝나 60초 매달림이 재발하지 않는다.
  - `PublishRedisClientConfiguration`: Lettuce `disconnectedBehavior=REJECT_COMMANDS`.
    연결이 끊긴 상태에서는 명령을 큐에 쌓지 않고 즉시 거부해 DB 폴백이 바로 동작한다.
    자동 재연결은 기본값 유지라 Redis 복구 후 별도 조치 없이 캐시가 다시 쓰인다.
    publish에서 Redis는 세션이 아닌 선택적 캐시/스트림이라 이 의미가 맞고,
    author(세션 저장소)에는 적용하지 않았다.
  - 히트 수집(`ContentHitService.publishToStream`)은 기존부터 예외를 흡수했고, 위 타임아웃/
    즉시 거부로 대기 시간도 함께 bounded 된다. Redis 중단 중 히트 유실 가능성은 기존과 같다.
- 코드 근거(정적, 기존 유지):
  - author 세션은 Spring Session(Redis) 저장소다. Redis 중단 시 신규 로그인은 세션 저장 실패로 격리되고,
    기존 세션도 조회 불가하다. `CmsRedisOptionalEnvironmentPostProcessor`(Redis 비활성 시에만 JDBC 세션 전환).
  - 히트 수집은 Redis Streams 적재 → 워커 소비 구조라, Redis 중단 중 히트는 유실될 수 있다(통계 정확도 영향).
    `ContentHitPublicController`, `worker/processing/contenthit/ContentHitProcessor.java`(소비 오류는 로그 후 다음 주기 재시도).
- CI 실행 검증: `qa-e2e.sh redis-recovery`가 서비스 컨테이너를 실제로 중단/재기동해
  ① author/publish liveness UP ② 공개 조회 지속 ③ 신규 로그인 실패 격리 ④ 복구 후 로그인 정상화를 확인한다.
  컨테이너를 찾지 못하면 SKIP으로 남기며 그 경우 미검증이다.
- 미검증: 위 수정은 단위 테스트와 정적 근거까지만 확인했고, CI 재실행(redis-recovery) 전까지
  실제 Redis 중단 시 공개 조회 200·응답 시간, 복구 후 캐시 재사용은 미검증이다.
  그 밖에 Redis 중단 중 히트 유실량, 세션 만료 후 재로그인 UX도 미검증이다.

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
