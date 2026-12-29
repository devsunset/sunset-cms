# 기능 인벤토리 (8단계 최종 QA)

- 기준: `main` a8a0c953 이후 작업본. README·사이드바 메뉴 시드·프론트 라우트·백엔드 컨트롤러를 실제 코드와 대조했다.
- 규모(정적 실측, 2026-12-28 `7deb6d8` 기준 재실측): 백엔드 컨트롤러 51개(author 44, publish 7), 엔드포인트 264개(author 247, publish 17), author 페이지 57개, publish 페이지 5개, author BFF 라우트 152개(`src/app/api/**/route.ts` 기준).
- 검증 구분: **실행(로컬)** = 이 QA에서 직접 실행, **실행(CI)** = GitHub Actions에서 실행됨/실행되도록 추가됨,
  **정적** = 코드·시드 대조만으로 확정, **미검증** = 실행 근거 없음.
- 메뉴 대조 결과: DB 메뉴 시드(`backend/cms-infra/src/main/resources/db/migration/` V1·V4·V6·V8)의
  `/admin*` href 33개가 전부 실제 페이지와 일치한다(스크립트 대조, 누락 0).
  메뉴에 없는 페이지는 상세/신규/미리보기 등 하위 화면이며, 알 수 없는 `/admin/*`는
  `frontend/apps/cms-author/src/app/admin/[...slug]/page.tsx`가 404를 반환한다(플레이스홀더 화면 없음).
- 반쪽 기능 전수 검색: `TODO/FIXME/준비 중/coming soon`, 빈 `onClick`, `href="#"`, `alert(` — 운영 코드에서 발견 0건.
  아래 "부분/미구현"이 전수 결과의 전부다.

## 상태 확정표

| 기능 | 상태 | 근거(파일) | 검증 |
|---|---|---|---|
| 로그인/세션/RBAC | 동작 | `author/auth/controller/AuthController.java`, `infra/security/MustChangePasswordFilter.java`, 역할 5종 시드 V1 | 실행(CI) 핵심 흐름: 미인증 거부·bootstrap 로그인·비밀번호 변경 강제·VIEWER/AUTHOR 허용/거부 |
| 대시보드 | 동작 | `author/dashboard/controller/DashboardController.java` (`/api/admin/dashboard/overview`) | 실행(CI) 핵심 흐름 |
| 콘텐츠 CRUD·리비전·워크플로 | 동작 | `author/content/content/controller/ContentController.java` (18개 엔드포인트) | 실행(CI) 작성·공개 조회, 나머지는 정적 |
| 블록 에디터 | 동작 | `frontend/packages/cms-blocks`, author studio 페이지 | 실행(로컬) 단위테스트(블록 렌더/파싱/새니타이즈) |
| 콘텐츠 타입/분류/사이트 트리 | 동작 | `ContentTypesController`, `TaxonomyAdminController`(14), `SiteNodeController` | 정적 |
| 결재 라인·배포 신청/승인/반려/취소/예약 | 동작 | `ApprovalLineController`, `DeployController`(10), `DeployService` | 실행(CI) 라인 설정→신청→승인, 단위테스트(`DeployService*Test`) |
| 배포 전 검사(SEO/GEO 경고) | 동작 | `GeoPublishReadinessService`, 경고만 기록하고 배포 차단 없음 | 실행(CI) `/deploy/check`, 단위테스트(`GeoDeployCheckTest` 등) |
| 워커 발행 파이프라인(Quartz 5초) | 동작 | `worker/schedule/ContentDeployDaemon.java`, `ContentDeployProcessor` | 실행(CI) 승인→공개, 워커 중단/복구 시나리오 |
| 자산 DAM(업로드/버전/휴지통/렌디션/분류) | 동작 | `AssetController`(42), `StorageController`, `AssetCategoryController`(분류 CRUD·검색·서버 정렬, 자산 `category_id` 연결·상세 지정·목록 필터, 연결 자산 삭제 차단, V8 메뉴) | 정적 + 단위테스트(`RenditionEnginePolicyTest`, `AssetCategoryServiceTest`). 실스토리지 업로드·분류 화면 실행은 미검증 |
| 사용자/권한/메뉴 RBAC 관리 | 동작 | `AdminUserController`, `RbacAdminController`, `RbacSessionController` | 실행(CI) VIEWER 거부, 단위테스트(`PermBeanTest`, `RbacPermissionServiceTest`) |
| 그룹(테넌트) 소속 | 동작 | 전용 화면 `/admin/system/groups` + `TenantGroupController`(목록/등록/수정/삭제/정렬/구성원 추가·제거·기본 그룹 지정/그룹 추가 권한 `cms_group_permission` — `@perm.has`·RBAC 세션 메뉴에 합산, 설정은 GROUP_COMPANY+RBAC_ADMIN UPDATE), 자산 저장소 그룹 `ASSET_TENANT_GROUP` 동기화, 사용 중 삭제 차단. 공통 코드 `TENANT_GROUP` + 사용자 `groupIds` 매핑, `AssetController /accessible-groups` | 정적 + 단위테스트(`TenantGroupServiceTest`). 실행 검증은 통합 QA에서 수행 |
| 계정 신청/승인 | 동작 | `PublicAccountRequestController`, `AccountRequestAdminController`, author `/request-account` | 정적 |
| 감사 로그/접근 로그/내보내기 로그 | 동작 | `AuditLogController`, `logs/export/controller/*`(컨트롤러 6개, 엔드포인트 7개), XLSX 내보내기 | 정적 |
| 알림 인박스/템플릿 | 동작 | `NotificationController`(7), `NotificationTemplateAdminController` | 정적. 메일은 SMTP 미설정 시 로깅 어댑터(발송 안 함) — `system/mail/config/MailConfiguration.java` |
| 공통 코드 | 동작 | `CommonCodeController`(12) | 정적 |
| 배너/팝업/저자/게시물/태그 | 동작 | `site/{banners,popups,authors,posts,tags}` 컨트롤러, publish `PublicSiteController` | 정적 |
| SEO/GEO 설정·캐시 운영·검색 인덱스 운영 | 동작 | `SeoGeoConfigController`, `PublishCacheAdminController`, `SearchAdminController`(author/publish) | 정적 |
| 통계(콘텐츠/이용/자산) | 동작 | `stats/*/controller/*`(4), 히트 롤업 워커 | 실행(CI) 콘텐츠 통계 조회, 히트 수집 |
| 공개 콘텐츠 조회/경로 해석 | 동작 | publish `PublishController`(by-slug/목록/by-path-prefix/resolve), publish 프론트 5페이지 | 실행(CI) by-slug 공개 조회 |
| 공개 검색(Elasticsearch) | 동작(ES 의존) | publish `SearchController` → `infra/elasticsearch/ElasticsearchIndexService.searchContent` | 실행(CI) ES 부재 시 명시적 실패. ES 가동 시 결과 정확도는 미검증(배포 잡은 기동만 확인) |
| SEO 공개 파일 | 동작 | publish `SeoPublicFileController`(sitemap/robots/ai.txt/llm.txt), 워커 `SeoArtifactDaemon` | 정적 |
| JSON-LD 자동 생성 | 동작 | `GeoContentController /contents/{id}/jsonld`, publish `json-ld-builder` | 실행(CI) 조회, 실행(로컬) 단위테스트 |
| GEO 점수 | 동작 | `GeoContentController /contents/{id}/score` | 실행(CI) 조회, 단위테스트(`GeoScoreAndJsonLdTest`) |
| AI 인용률 추적 | **부분** | `GeoCitationController`(9): 질의/기록 CRUD·CSV 가져오기·대시보드 동작. AI 플랫폼 자동 확인은 `GeoCitationProvider`/`GeoCitationCheckProvider`가 미구현을 명시적으로 거부(가짜 데이터 없음) | 정적 + 단위테스트(`GeoCitationServiceTest`, `CitationCsvParserTest`, `GeoCitationProcessorTest`) |
| AI 글쓰기 보조 | 동작(제공자 설정 필요) | `GeoAiController`(5). 제공자 미설정 시 `GEO-AI-001`로 거부, 가짜 생성 없음 | 정적 + 단위테스트(`GeoAiServiceTest`). 실제공자 호출은 미검증 |
| 엑셀 내보내기 | 동작 | `logs/export/controller/*`, Apache POI | 정적 |
| Swagger/OpenAPI | 동작 | 컨트롤러 `@Operation` 정비. 배포 검사 설명의 낡은 "초기 PASS" 표기는 이번 QA에서 정정 | 정적 |
| 외부 연동 API(B2B/웹훅) | **미구현(의도적)** | `cms-api-interface`는 계약 전용, 엔드포인트 없음(`apiblock/package-info.java`). 인증 방식 결정 전 추가 금지 | 실행(CI) 샘플 엔드포인트 부재 확인 |
| 로그인 화면 E2E | 동작 | `frontend/tests/login.spec.ts`(역할·텍스트 셀렉터만 사용) | 실행(CI) Playwright |

## 이번 QA에서 고친 것

1. README 기능표 정정: GEO 4종 "예정" → 실제 상태(구현/부분), 그룹 관리 "구현 완료" → 부분 구현,
   `cms-api-interface` 설명을 계약 전용으로 정정.
2. `DeployController` Swagger 설명의 낡은 "초기 PASS/추후 교체" 문구를 실제 판정 로직 설명으로 교체.
3. CI integration 잡에 핵심 흐름 E2E·RBAC·장애 복구 스텝 추가(`.github/scripts/qa-e2e.sh`,
   `docs/qa/failure-recovery.md` 참조). 이 스텝들은 푸시 후 CI에서 처음 실행되므로, 그 전까지는 **미검증**이다.

## 로컬 실행 검증 결과 (2026-12-27, Node 24)

- `npm run typecheck` 통과, `npm run lint:author`/`lint:publish` 통과,
  `npm test`(Vitest) 19파일 127개 통과. 백엔드는 VM에 Java가 없어 CI에서만 검증된다.

## 남은 리스크

- 자산 실업로드(S3/MinIO)·메일 실발송·AI 실제공자·ES 가동 검색 정확도는 실행 검증이 없다.
- 화면 단위 E2E는 로그인 스모크뿐이다. 핵심 흐름은 API 레벨로 검증하며, 디자인 개편과 충돌하지 않도록
  화면 셀렉터는 역할·텍스트만 쓴다.
