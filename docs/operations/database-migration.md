# 데이터베이스 마이그레이션 운영 (Flyway)

4단계 개편에서 수동 init SQL(`backend/sql/00-init.sql`, `01-quartz-schema.sql`)을
Flyway 마이그레이션으로 전환했다. 이 문서는 설계 결정과 환경별 적용 절차를 기록한다.

## 구성

| 항목 | 내용 |
|------|------|
| 마이그레이션 위치 | `backend/cms-infra/src/main/resources/db/migration/` |
| V1 | `V1__baseline_domain_schema.sql` — 구 00-init.sql(도메인 스키마·시드). 감사 로그는 LOGGED로 전환해 반영 |
| V2 | `V2__quartz_schema.sql` — 구 01-quartz-schema.sql(Quartz JDBC JobStore, `CMS_QRTZ_*`) |
| V3 | `V3__audit_log_logged.sql` — 기존 DB의 감사 로그 UNLOGGED→LOGGED 전환(신규 DB에서는 no-op) |
| V4 | `V4__geo_core.sql` — GEO 점수 이력·인용 추적·AI 생성 이력 테이블과 GEO 권한/메뉴 시드 |
| 의존성 | `cms-infra`에 `org.flywaydb:flyway-core` + `flyway-database-postgresql`. 버전은 Spring Boot BOM(3.5.14)이 관리한다(Flyway 11.7.x). Boot 3.5에는 `spring-boot-starter-flyway`가 없으므로(Boot 4에서 도입) 선언하지 않는다 |
| 이력 테이블 | `flyway_schema_history`(기본 스키마) |

`backend/sql/` 원본은 삭제했다. 마이그레이션 파일이 단일 출처이며, 같은 DDL을 두 곳에
두면 반드시 어긋나기 때문이다. compose의 initdb 마운트도 제거했다.
스키마는 DB 컨테이너 초기화가 아니라 author 기동 시 Flyway가 만든다.

## 실행 주체 결정

**cms-api-author만 마이그레이션을 실행한다.**

| 앱 | 모드 | 설정 |
|----|------|------|
| cms-api-author | migrate | `cms.flyway.mode=migrate`(베이스 `application.yml`) |
| cms-api-publish | validate 전용 | `cms.flyway.mode=validate` → `FlywayValidateOnlyConfiguration`이 migrate 대신 `flyway.validate()`만 수행 |
| cms-worker | 미실행 | Flyway 의존성·설정 없음(cms-infra 미사용) |

근거:

- 세 앱이 모두 migrate하면 동시 기동 시 Flyway의 PostgreSQL advisory lock이 직렬화해
  기술적으로는 안전하지만, 공개 조회 앱인 publish와 배치 앱인 worker까지 DDL 실행
  책임·권한을 갖게 된다. 상용 배포에서는 DDL 실행 주체를 내부 관리자 앱 하나로 좁히는
  쪽이 안전하다. 향후 DB 사용자를 앱별로 분리할 때도 author에만 DDL 권한을 주면 된다.
- publish를 validate 전용으로 두면 스키마가 뒤처진 상태로 조용히 뜨지 않고 기동이
  실패하므로, 배포 순서 실수를 배포 단계에서 잡을 수 있다.
- worker는 cms-infra를 쓰지 않아 마이그레이션 파일을 탑재할 수 없고, Quartz
  JobStore 초기화와 마이그레이션 순서도 보장되지 않는다. worker는 스키마가 준비된
  뒤에 뜨는 것을 전제로 한다.
- author를 여러 대 띄워도 Flyway 락이 마이그레이션을 직렬화하고, 나머지는 대기 후
  적용할 것이 없음을 확인하고 기동을 계속한다.

**배포 순서: DB → author(마이그레이션 완료·헬스 확인) → publish/worker.**
publish/worker가 먼저 뜨면 validate 실패 또는 테이블 부재로 기동이 실패한다.
Pod/Kubernetes의 재시작 정책에서는 author 마이그레이션 후 자동으로 회복되지만,
순서를 지키는 배포 파이프라인(또는 init job)을 권장한다. Kubernetes에서는 Helm pre-install/pre-upgrade 훅 Job이 author 이미지로
마이그레이션만 실행하고 종료한다(`deploy/helm/sunset-cms/templates/migration-job.yaml`,
`--cms.migration.only=true`). author Pod도 기동 시 migrate를 수행하므로
훅 Job 이후에는 적용할 것이 없는 상태로 통과한다.

## 환경별 적용 절차

### 빈 DB (신규 설치)

1. 빈 PostgreSQL 데이터베이스를 준비한다(스키마 수동 적용 금지).
2. author를 기동한다. Flyway가 V1→V2→V3→V4를 순서대로 적용한다.
   `baseline-on-migrate`는 빈 스키마에서는 동작하지 않는다.
3. `cms_user`가 비어 있으면 부트스트랩 관리자 생성이 필요하다.
   `CMS_BOOTSTRAP_ADMIN_PASSWORD`(12자 이상)를 주입해 author를 기동하고,
   생성 후 환경에서 제거한다(`environment-variables.md` 참조).
   마이그레이션 시드에 계정은 없다.
4. author 헬스 확인 후 publish/worker를 기동한다.

### 기존 DB (수동 init 00+01 적용済)

1. **백업 먼저.** 마이그레이션은 되돌리는 다운그레이드를 제공하지 않는다.
2. 적용 상태 확인:

   ```sql
   SELECT to_regclass('public.cms_user') IS NOT NULL AS domain_applied,
          to_regclass('public.cms_qrtz_job_details') IS NOT NULL AS quartz_applied,
          to_regclass('public.flyway_schema_history') IS NOT NULL AS flyway_managed;
   ```

   `domain_applied`와 `quartz_applied`가 모두 true이고 `flyway_managed`가 false인
   상태가 기본 전환 대상이다.
3. author를 기동한다. `baseline-on-migrate=true`, `baseline-version=2` 설정으로
   V2까지 적용된 것으로 베이스라인을 기록하고, V3(감사 로그 LOGGED 전환)부터 실행한다.
4. 로그에서 베이스라인 기록과 V3 적용을 확인하고, publish/worker를 기동한다.
5. **전 환경 전환이 끝나면** `CMS_FLYWAY_BASELINE_ON_MIGRATE=false`로 끈다.
   켜진 상태에서는 잘못 접속한 비어 있지 않은 DB도 베이스라인으로 받아들일 수 있다.

예외 상황:

- 도메인만 적용되고 Quartz가 없는 DB: `CMS_FLYWAY_BASELINE_VERSION=1`로 author를
  기동하면 V2(Quartz)부터 실행된다.
- init 적용 이력이 불명확하거나 부분 적용된 DB: 베이스라인으로 덮지 말고,
  스키마를 V1/V2와 대조해 먼저 정리한다. 베이스라인은 "V2까지와 동일하다"는
  선언이므로, 실제와 다르면 이후 마이그레이션이 조용히 어긋난다.

### 로컬 개발

- 인프라만 compose로 띄우고 author를 먼저 실행하면 스키마가 생성된다.
- 스키마를 초기화하려면 볼륨 삭제 후 author 재기동이 정식 경로다.
  `flyway clean`은 `clean-disabled=true`로 막아 두었다.

## 마이그레이션 작성 규칙

- 적용된 마이그레이션 파일은 **절대 수정하지 않는다**(체크섬 검증 실패로 기동 중단).
  변경은 `V{다음번호}__설명.sql` 신규 파일로만 한다.
- 마이그레이션 SQL에서 Flyway 플레이스홀더(`${...}`)를 쓰지 않는다.
  시드 알림 템플릿의 `${key}` 등 치환자와 충돌하므로
  `placeholder-replacement=false`로 꺼 두었다.
- PostgreSQL 트랜잭션 DDL 범위 안에서 작성한다. `CREATE INDEX CONCURRENTLY`처럼
  트랜잭션 밖 실행이 필요한 문장은 별도 검토 후 분리한다.
- 시드 데이터 변경(역할·권한·메뉴 등)도 마이그레이션으로 배포한다.
  단, 운영 중 관리자가 바꾼 값을 덮어쓰지 않도록 멱등하게 작성한다.

## 감사 로그 LOGGED 결정

- `cms_audit_log`와 `cms_export_download_log`(다운로드 이력·사유)는 LOGGED다.
  UNLOGGED는 비정상 종료 시 유실되고 물리 복제에서 제외되어 감사 요건과 충돌한다.
  V1 베이스라인에 반영했고, 기존 DB는 V3가 리프 파티션·시퀀스까지 전환한다.
- 조회수 이벤트·집계(`cms_content_hit_*`)는 고빈도 적재라 UNLOGGED를 유지한다.
  유실 시 통계 오차로 끝나고, WAL 부담을 줄이는 이점이 크다.
- 파티션 주의: 기존 DB에서는 파티션 부모가 UNLOGGED로 남을 수 있어(버전별
  `SET LOGGED` 지원 차이), 이후 월별 파티션을 추가할 때
  `ALTER TABLE {새 파티션} SET LOGGED;`를 함께 실행한다.
  월별 파티션은 2035-12까지 미리 생성되어 있다.

## 관련 환경 변수

| 변수 | 기본값 | 설명 |
|------|--------|------|
| `CMS_FLYWAY_BASELINE_ON_MIGRATE` | `true` | 기존 DB 전환용. 전 환경 전환 후 `false` 권장 |
| `CMS_FLYWAY_BASELINE_VERSION` | `2` | 기존 DB가 적용한 것으로 간주할 버전 |

## 확인이 필요한 사항 (CI·통합 검증)

- 빈 PostgreSQL 17에서 author 기동 시 V1~V4 적용과 부트스트랩 관리자 생성.
- 구 init 적용 DB에서 베이스라인+V3 적용, 감사 로그 파티션 persistence가
  전부 `p`(permanent)로 바뀌는지(`pg_class.relpersistence`).
- publish가 스키마 미적용 DB에서 validate 실패로 기동 중단되는지,
  author 적용 후 정상 기동하는지.
- worker가 Quartz 테이블 생성 후 정상 기동하는지.
