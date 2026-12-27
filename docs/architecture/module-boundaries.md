# 백엔드 모듈 경계와 구조 부채 정리 계획

4단계 개편 시점의 모듈 경계, worker 복제 코드 인벤토리, 거대 파일 분해 제안을 기록한다.
실제 분해·통합은 회귀 테스트가 갖춰진 뒤 단계적으로 수행한다(핵심 흐름 동작 변경 금지).

## 모듈 경계

```
cms-common (java-library, 최하위)
   ↑ api
cms-infra (java-library) ── 보안·감사·스토리지·ES·Redis·MyBatis·Flyway 마이그레이션
   ↑ implementation          ↑ api: cms-common
cms-api-author (bootJar)   cms-api-publish (bootJar)   cms-api-interface (계약 전용, 엔드포인트 없음)
cms-worker (bootJar) ── 어느 모듈에도 의존하지 않음(복제 코드 보유, 아래 참조)
```

| 모듈 | 책임 | 경계 규칙 |
|------|------|-----------|
| cms-common | 응답 규약·예외·검증·유틸·자산 키 규칙 | infra·Spring Web 구현에 의존하지 않는다 |
| cms-infra | author/publish 공통 인프라(보안 필터 체인, 감사, 스토리지, ES, Redis 캐시, Flyway) | 도메인 규칙을 넣지 않는다. 두 앱이 함께 탑재하므로 한쪽 전용 빈은 조건부로 등록한다 |
| cms-api-author | 관리자/작성 API 전체, 마이그레이션 실행 주체 | publish 전용 공개 조회 로직을 넣지 않는다 |
| cms-api-publish | 공개 발행 조회·검색·SEO 파일, Flyway validate 전용 | DDL 실행 금지. 관리자 기능 중복 구현 금지(검색 재색인 중복은 정리 대상) |
| cms-api-interface | 외부 연동 API 계약 자리(현재 비어 있음) | 실기능 전 호스트 앱·인증 방식 결정 필수, permitAll 금지 |
| cms-worker | Quartz 배치(배포 후처리·조회수·SEO 아티팩트) | 컨트롤러 없음. 공유 코드 통합 전까지 복제본 수정 시 원본과 함께 고친다 |

주의 사항:

- author/publish는 `scanBasePackages="com.sunset.cms"`라 탑재 모듈의 빈이 전부
  스캔된다. infra에 빈을 추가하면 두 앱 모두에 탑재된다는 전제로 조건을 설계한다
  (예: `FlywayValidateOnlyConfiguration`은 `cms.flyway.mode=validate`일 때만 등록).
- worker는 기본 스캔(`com.sunset.cms`)이라, cms-infra를 그대로 의존하면 보안·감사·
  스토리지 빈까지 전부 스캔되어 기동 실패 또는 동작 변경이 발생한다. 이것이 아래
  복제 통합을 한 번에 하지 않는 이유다.

## worker 복제 코드 인벤토리

worker `com.sunset.cms.system.*` 아래 복제본과 공유 원본 대응표.
줄 수는 4단계 시점 실측, diff는 패키지·주석 차이를 포함한 대략치다.

| worker 복제본 | 공유 원본 | worker/원본 줄 | 비고 |
|---------------|-----------|---------------|------|
| system/common/exception/BusinessException | cms-common exception | 63/37 | worker 쪽이 더 큼(생성자·필드 차이 확인 필요) |
| system/common/exception/ErrorCode | cms-common exception | 87/86 | 코드 목록 동기화 여부 확인 필요 |
| system/common/util/CommonUtil | cms-common util | 114/249 | 부분 복제(필요 메서드만) |
| system/common/util/ContentSlug | cms-common util | 101/78 | worker 쪽이 더 큼 |
| system/mybatis/JsonbTypeHandler | cms-infra mybatis | 93/75 | TextArray/TextStringList 핸들러는 worker에 없음 |
| system/config/RedisCacheConfig | cms-infra config | 159/159 | 같은 크기, 내용 차이 존재 |
| system/config/NoOpCacheManagerConfiguration | cms-infra config | 41/26 | 로그 문구 등 차이 |
| system/config/WorkerElasticsearchConfig | cms-infra ElasticsearchConfig | 78/73 | 설정 키 동일 |
| system/config/WorkerMyBatisConfig | cms-infra MyBatisConfig | 56/71 | MapperScan 범위 차이(worker 전용) |
| system/mail/* (6파일) | cms-api-author system/mail/* | 합계 약 217/215 | 원본이 author에 있어 공유 모듈로 이동 필요 |
| system/config/WorkerQuartzInfrastructureConfiguration | (worker 전용) | — | 복제 아님, 유지 |
| yml의 storage.* 블록 | author/publish yml | — | worker Java 코드에서 미사용(설정만 복제) |

### 통합 계획 (위험 순서를 나눠 단계 적용)

1. **cms-common 의존부터**: worker에 `implementation project(':cms-common')` 추가.
   단, common의 `GlobalExceptionHandler`·`TraceIdFilter`가 worker 스캔에 들어오는
   영향을 먼저 확인한다(Actuator 오류 응답 형태 변화 가능). 예외·유틸 4종을
   common 것으로 교체하고 복제본 삭제. ErrorCode 목록 차이는 합집합으로 맞춘다.
2. **메일 이동**: author의 mail 포트/어댑터를 cms-infra(또는 common 하위)로 옮기고
   author·worker가 공유한다. author 패키지 이동은 import 변경만으로 끝나는지 확인.
3. **infra 분리 후 worker 탑재**: cms-infra를 웹/보안 계층과 코어 계층(타입핸들러·
   Redis·ES 설정)으로 나누거나, worker 스캔 범위를 `com.sunset.cms.worker` +
   명시적 `@Import`로 좁힌 뒤 infra 코어만 탑재한다. 이 단계 전까지
   JsonbTypeHandler·Redis·ES 설정 복제본은 유지하고, 수정 시 양쪽을 함께 고친다.
4. 각 단계마다 worker 기동·Quartz 잡 등록·조회수 flush를 통합 테스트로 확인한다.

이번 4단계에서는 통합을 실행하지 않았다. 컴파일·기동 검증이 CI에서 처음 이뤄지는
상황에서 스캔 범위 변경까지 겹치면 실패 원인 분리가 어렵기 때문이다.

## 거대 파일 분해 제안 (실행은 후속 단계)

| 파일 | 줄 | 제안 경계 |
|------|---:|-----------|
| author/assets/service/AssetService | 2,778 | 아래 상세 |
| author/content/deploy/service/DeployService | 915 | 검사(check)·요청 생성·승인 전이·취소로 분리 |
| author/content/content/service/ContentService | 644 | 조회/캐시·저장/리비전·상태 전이 분리 |
| author/assets/controller/AssetController | 635 | 조회·쓰기·버전·휴지통 컨트롤러 분리(경로 유지) |
| author/system/user/service/AdminUserService | 543 | 계정 CRUD·비밀번호·그룹 멤버십 분리 |
| worker ContentDeployProcessor | 537 | 예약 발행·ES 색인·캐시 무효화·SEO 이벤트 분리 |
| author/assets/service/AssetMetadataSchemaService | 525 | 스키마 관리·필드 관리·검증 분리 |

### AssetService 분해안

이미 `AssetQueryService`, `AssetMetadataSchemaService`로 일부 위임이 있고
자기 자신(`@Lazy AssetService`) 주입으로 트랜잭션 경계를 우회하는 구조다.
메서드군(148개) 기준 제안 경계:

| 신규 서비스 | 이동 메서드군 | 비고 |
|-------------|---------------|------|
| AssetQueryService (기존 확장) | findAssets·findFolders·facets·trash·findById | 조회 전용, 트랜잭션 읽기 |
| AssetCreateService | create와 검증·정규화 헬퍼, 초기 버전 스냅샷, 썸네일 보장 | 업로드 정책 검증 포함 |
| AssetVersionService | 버전 목록·상세·업로드 URL·완료·현재 버전 지정 | presigned URL 발급 포함 |
| AssetRenditionService | rendition 콜백·재처리·resize·파생 키 해석·이미지 인코딩 | AWT/ImageIO 의존 격리 |
| AssetWorkflowService | submit/approve/reject/withdraw·승인 로그·전이 | 승인 상태 정규화 포함 |
| AssetBulkService | bulkDelete/Restore/Purge/Tags | 부분 실패 응답 규약 유지 |
| AssetExportService | exportXlsx와 행 작성 | POI 의존 격리 |
| AssetMetadataValidationService | 커스텀 메타데이터 검증군(validate*Custom*) | 스키마 서비스와 협업 |
| AssetService (잔류) | update·delete·restore·purge 본체와 공통 가드 | 최종적으로 파사드 축소 또는 제거 |

진행 원칙: 한 번에 한 경계씩, 공개 메서드 시그니처와 트랜잭션 경계(@Transactional
위치)를 유지한 채 이동하고, 이동마다 자산 흐름 특성 테스트를 먼저 추가한다.
자기 주입(@Lazy self)은 분해가 끝나면 제거한다.

## 함께 기록하는 결정

- 스토리지 타입은 전 앱·전 프로필 `cloud` 기본으로 통일했다
  (`CMS_STORAGE_TYPE`로 전환 가능하되 전 앱 동일 설정 필수).
  worker yml의 storage 블록은 현재 미사용이며, 통합 계획 3단계에서 정리한다.
- worker Redis는 dev/prod 포함 전 프로필 활성화했다. 끄면 조회수 flush와
  publish 캐시 무효화가 중단된다.
- api-interface 샘플 제거로 `/api/api-interface/**` permitAll 규칙도 함께 제거했다.
