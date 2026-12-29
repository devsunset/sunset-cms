# 데이터베이스 최초 등록 기준선 (Flyway)

SUNSET CMS의 DB는 마이그레이션 누적이 아니라 **최초 등록 기준선** 방식으로
관리한다. 빈 DB에 기준선 파일 하나를 적용하면 최종 스키마와 기본 시드가
한 번에 등록된다.

## 구성

| 항목 | 내용 |
|------|------|
| 기준선 위치 | `backend/cms-infra/src/main/resources/db/migration/` |
| V1 | `V1__initial_baseline.sql` — 도메인·GEO·그룹 권한·자산 분류·Quartz 스키마와 기본 시드(역할·권한·메뉴·공개 메뉴·기본 템플릿 5종·기본 페이지 10건)를 담은 단일 파일 |
| 의존성 | `cms-infra`에 `org.flywaydb:flyway-core` + `flyway-database-postgresql`. 버전은 Spring Boot BOM이 관리한다 |
| 이력 테이블 | `flyway_schema_history`(기본 스키마) |

구 V1~V9 파일은 최종 상태로 접어 기준선에 반영하고 삭제했다. 중간 과정
구문(기존 데이터 정리, UNLOGGED→LOGGED 전환, 메뉴 코드 변경 등)은 기준선에
남기지 않았고, 최종 스키마·시드를 직접 기재한다.

스키마는 DB 컨테이너 초기화가 아니라 author 기동 시 Flyway가 만든다.

## 기존 DB는 초기화해야 한다

**구 V1~V9로 만든 DB와는 호환되지 않는다.** Flyway 이력·체크섬이 기준선과
달라 author 기동이 검증 실패로 중단된다. 이는 의도된 동작이다.

- 기존 데이터가 있는 환경은 볼륨(또는 DB)을 삭제하고 빈 DB에서 다시
  등록해야 한다. full-setup 재실행 시 기존 데이터를 지우고 새로 등록하는
  것이 정식 경로다.
- `baseline-on-migrate` 기본값은 `false`다. 비어 있지 않은 DB를 기준선으로
  받아들여 조용히 어긋나는 것을 막기 위해서다.
- 운영 데이터 보존이 필요한 환경에서는 초기화 전에 백업하고, 필요한
  데이터만 별도 절차로 이관한다. 기준선 적용만으로 기존 데이터가
  보존되지는 않는다.

## 실행 주체 결정

**cms-api-author만 마이그레이션을 실행한다.**

| 앱 | 모드 | 설정 |
|----|------|------|
| cms-api-author | migrate | `cms.flyway.mode=migrate`(베이스 `application.yml`) |
| cms-api-publish | validate 전용 | `cms.flyway.mode=validate` → `FlywayValidateOnlyConfiguration`이 migrate 대신 `flyway.validate()`만 수행 |
| cms-worker | 미실행 | Flyway 의존성·설정 없음(cms-infra 미사용) |

근거:

- 세 앱이 모두 migrate하면 동시 기동 시 Flyway의 PostgreSQL advisory lock이
  직렬화해 기술적으로는 안전하지만, 공개 조회 앱인 publish와 배치 앱인
  worker까지 DDL 실행 책임·권한을 갖게 된다. 상용 배포에서는 DDL 실행
  주체를 내부 관리자 앱 하나로 좁히는 쪽이 안전하다.
- publish를 validate 전용으로 두면 스키마가 뒤처진 상태로 조용히 뜨지 않고
  기동이 실패하므로, 배포 순서 실수를 배포 단계에서 잡을 수 있다.
- worker는 cms-infra를 쓰지 않아 마이그레이션 파일을 탑재할 수 없고,
  Quartz JobStore 초기화와 마이그레이션 순서도 보장되지 않는다. worker는
  스키마가 준비된 뒤에 뜨는 것을 전제로 한다.
- author를 여러 대 띄워도 Flyway 락이 마이그레이션을 직렬화하고, 나머지는
  대기 후 적용할 것이 없음을 확인하고 기동을 계속한다.

**배포 순서: DB → author(기준선 적용 완료·헬스 확인) → publish/worker.**
publish/worker가 먼저 뜨면 validate 실패 또는 테이블 부재로 기동이 실패한다.
Kubernetes에서는 Helm pre-install/pre-upgrade 훅 Job이 author 이미지로
마이그레이션만 실행하고 종료한다
(`deploy/helm/sunset-cms/templates/migration-job.yaml`,
`--cms.migration.only=true`).

## 적용 절차 (빈 DB)

1. 빈 PostgreSQL 데이터베이스를 준비한다(스키마 수동 적용 금지).
2. author를 기동한다. Flyway가 V1 기준선 하나를 적용한다.
   기본 템플릿 5종(tpl-article/tpl-page/tpl-notice/tpl-faq/tpl-guide)과
   공개 메뉴(소개·공지사항·가이드·FAQ·자료실) 및 기본 페이지 10건이
   PUBLISHED 상태로 함께 등록된다.
3. `cms_user`가 비어 있으면 부트스트랩 관리자 생성이 필요하다.
   `CMS_BOOTSTRAP_ADMIN_PASSWORD`(12자 이상)를 주입해 author를 기동하고,
   생성 후 환경에서 제거한다(`environment-variables.md` 참조).
   기준선 시드에 계정은 없다.
4. author 헬스 확인 후 publish/worker를 기동한다.

### 로컬 개발

- 인프라만 compose로 띄우고 author를 먼저 실행하면 스키마가 생성된다.
- 스키마를 초기화하려면 볼륨 삭제 후 author 재기동이 정식 경로다.
  `flyway clean`은 `clean-disabled=true`로 막아 두었다.

## 기준선 변경 규칙

- 기준선은 최초 등록 전용이다. **이미 등록된 환경에 스키마 변경을
  배포하려면** `V{다음번호}__설명.sql` 신규 마이그레이션을 추가한다.
  기준선 파일을 수정하면 기존 환경의 체크섬 검증이 실패한다.
- 단, 아직 어떤 운영 환경에도 등록되지 않은 단계에서는 기준선 자체를
  고치고 전 환경을 초기화해 재등록하는 방식을 쓸 수 있다. 이 경우
  변경 사실을 이 문서와 릴리스 노트에 명시한다.
- 마이그레이션 SQL에서 Flyway 플레이스홀더(`${...}`)를 쓰지 않는다.
  시드 알림 템플릿의 `${key}` 등 치환자와 충돌하므로
  `placeholder-replacement=false`로 꺼 두었다.
- PostgreSQL 트랜잭션 DDL 범위 안에서 작성한다. `CREATE INDEX CONCURRENTLY`
  처럼 트랜잭션 밖 실행이 필요한 문장은 별도 검토 후 분리한다.
- 시드 데이터 변경(역할·권한·메뉴 등)도 마이그레이션으로 배포한다.
  단, 운영 중 관리자가 바꾼 값을 덮어쓰지 않도록 멱등하게 작성한다.

## 감사 로그 LOGGED 결정

- `cms_audit_log`와 `cms_export_download_log`(다운로드 이력·사유)는
  LOGGED다. UNLOGGED는 비정상 종료 시 유실되고 물리 복제에서 제외되어
  감사 요건과 충돌한다. 기준선에 최종 상태로 반영되어 있다.
- 조회수 이벤트·집계(`cms_content_hit_*`)는 고빈도 적재라 UNLOGGED를
  유지한다. 유실 시 통계 오차로 끝나고, WAL 부담을 줄이는 이점이 크다.
- 파티션 주의: 월별 파티션은 2035-12까지 미리 생성되어 있다. 이후
  파티션을 추가할 때는 부모 테이블과 같은 persistence인지 확인한다.

## 관련 환경 변수

| 변수 | 기본값 | 설명 |
|------|--------|------|
| `CMS_FLYWAY_BASELINE_ON_MIGRATE` | `false` | 비어 있지 않은 DB를 베이스라인으로 받아들일지 여부. 최초 등록 기준선 방식에서는 끈 상태가 기본 |
| `CMS_FLYWAY_BASELINE_VERSION` | `1` | 베이스라인 버전 |

## CI 검증

CI 런타임 통합 잡이 빈 PostgreSQL에서 author 기동(기준선 적용·부트스트랩
관리자 생성), 기본 템플릿·공개 메뉴·기본 페이지 시드 확인, publish 공개
조회와 JSON-LD 확인까지 실행한다(`.github/workflows/ci.yml`,
`.github/scripts/qa-baseline.sh`).
