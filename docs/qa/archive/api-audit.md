# API 전수 감사 (8단계 최종 QA)

- 기준: 공개 저장소 `devsunset/sunset-cms` main `ad5773e`에서 권한 정책 정정을 적용한 작업본이다.
  컨트롤러 51개(author 44, publish 7)의 `@PreAuthorize`를 핸들러 기준으로 다시 대조했다.
  실행 검증은 CI integration 잡의 `qa-api.sh` 결과를 기준으로 한다.
- 규모: 엔드포인트 **246개** (author 229, publish 17; GET 123, POST 75, PUT 16, PATCH 14, DELETE 18).
  인증+권한 220, 공개 21, 서명 토큰 2, publish SUPER_ADMIN 필터 3.
- 권한 표기는 `@PreAuthorize` 원문이다. 공개/토큰/필터 항목은 `SecurityConfig` 필터 체인 규칙
  (`allow-public-content-read/asset-read`는 publish 프로파일에서 true) 기준이다.
- 검증 스크립트: `.github/scripts/qa-api.sh` (CI integration 잡, qa-e2e core 다음 스텝).
  전제: qa-e2e core가 먼저 실행돼 관리자 비밀번호 변경·qa-viewer/qa-author 시드·발행 콘텐츠가 존재한다.

## 검증 방식 (qa-api.sh)

| 구분 | 대상 | 기대 |
|---|---|---|
| 미인증 | 인증+권한 220 + publish SUPER_ADMIN 3 | 401/403 |
| 미인증 | 공개 21 + 토큰 2 | 401/403/500 아님 (공개 조회 200/404, 빈 본문 400, 토큰 오류 400 계열). 단 `/api/search`는 ES 부재 시 명시적 500(SEARCH-001)이 알려진 기대값 |
| 권한 부족 | VIEWER 거부 154개 | 쓰기는 400(검증 선행)/403, 조회는 403. 유효 본문 큐레이션 케이스는 403 정확히 |
| 권한 허용 | VIEWER 허용 66개 | 403/500 아님 |
| 정상 조회 | 관리자 GET 전수(목록은 200 정확히, 단건은 200/404) | 401/403/500 아님 |
| 잘못된 입력 | 본문 있는 쓰기 83개에 `{}`·깨진 JSON, 숫자 경로변수에 `abc`, 필수 쿼리 누락, 너무 긴 값·스크립트 주입 큐레이션 | 400 계열(또는 대상 없음 404/409), 500이면 실패 |
| 정상 쓰기 | 생성→조회→삭제 큐레이션(분류·공통코드·태그·배너·팝업·저자·게시물·콘텐츠타입·사이트노드·자산·메타데이터 스키마·인용·템플릿·사용자·계정신청 등) | 200/201 |
| 실무 역할 | AUTHOR 통계 3종·콘텐츠별 조회수 조회, 콘텐츠 템플릿 생성→수정→삭제 | 200/201 |
| 권한 부여 메뉴 | RBAC 관리 API로 VIEWER의 `STATS:READ` 회수 후 통계 메뉴 미노출·API 403, 재부여 후 메뉴 노출·API 200. 재부여 시 통계 메뉴 3개의 access와 READ action을 모두 켠다 | 회수·재부여가 세션 메뉴와 API에 실제 반영 |

미검증(사유 명시, 스크립트에도 `KNOWN`으로 기록):

- publish SUPER_ADMIN 3개(`/api/seo/status`, publish 재색인 2개): publish 앱에는 로그인 엔드포인트가 없어
  관리자 세션을 만들 수 없다. 미인증 거부만 검증하고 정상 호출은 미검증.
- 재색인 실행(author/publish): CI에 Elasticsearch가 없어 정상 실행 불가. 미인증·권한 거부만 검증.
- AI 생성 정상 호출: 제공자 미설정 시 `GEO-AI-001` 거부가 알려진 기대값(가짜 생성 없음). 실제 제공자 호출 미검증.
- 자산 렌디션/리사이즈 실제 변환(cwebp), 메일 실발송: 외부 도구·SMTP 의존이라 미검증.
- 워커 `ActiveQueryRow` 매핑: 활성 인용 질의를 만든 뒤 워커 스케줄 실행까지는 CI 시간 내 보장되지 않아
  정적 수정 + 질의 생성까지만 검증.

## 정적 발견·수정 결함

1. **MyBatis 생성자 매핑 기본형 불일치 (GEO 500과 동일 패턴)**: `<constructor><arg javaType="long">`는
   MyBatis 별칭 해석상 `Long`으로 풀려, 레코드 컴포넌트가 기본형(`long`)이면 생성자 조회가 실패한다
   (`NoSuchMethodException` → 500). 전 매퍼 XML의 `<constructor>` resultMap 59개를 전수 대조한 결과,
   이미 수정된 `GeoRows`(main `66965ac`, 이 작업본에는 미반영) 외에 같은 패턴이 2건 더 있었다.
   - `ContentHitDailyStatResponse.viewCount` `long` → `Long` (히트 일별 통계 조회 시 행이 있으면 500)
   - worker `GeoCitationWorkerMapper.ActiveQueryRow.id` `long` → `Long` (활성 인용 질의가 있으면 워커 처리 실패)
   - `resultType` 자동 매핑 레코드의 기본형 컴포넌트 17종(DeployListRow 등)은 대시보드
     `DeployStatusCountRow`가 CI core에서 정상 동작한 근거가 있어 건드리지 않았다.
2. **잘못된 입력이 500으로 떨어짐**: `GlobalExceptionHandler`에 타입 불일치
   (`MethodArgumentTypeMismatchException`, 예: `/api/assets/abc`), 필수 파라미터 누락
   (`MissingServletRequestParameterException`, 예: slug-availability의 slug 누락), 깨진 JSON
   (`HttpMessageNotReadableException`, 감사 어드바이스가 꺼진 publish), 없는 경로
   (`NoResourceFoundException`), 메서드/미디어타입/업로드 크기 핸들러가 없어 포괄 `Exception`
   핸들러의 500으로 응답했다. 400/404/405/413/415 핸들러를 추가했다.
3. 권한 누락은 발견되지 않았다: `@PreAuthorize` 없는 16개는 전부 공개·서명 토큰·필터 체인으로
   설명되며, 쓰기 엔드포인트 중 READ 권한으로 열리는 것은 본인 알림 읽음 처리와
   배포 신청 조회(by-content)뿐이다.

## CI 첫 실행 실패(42건) 분석·수정

main `a558705` CI: core E2E failures=0, qa-api pass=914/fail=42/known=6. 기대값을 느슨하게 바꾼 항목은
없으며, 아래는 전부 페이로드·시드·호출 방식 정정 또는 실제 결함(500) 코드 수정이다.

| 실패 | 원인(근거) | 처리 |
|---|---|---|
| 분류 노드·공통코드 그룹/아이템·템플릿 생성 400 + 후속 빈 ID 연쇄 10건 | 노드 코드 `^[A-Z_]{1,64}$`, 공통코드 groupKey/code `^[A-Z_]{1,49}$`, 템플릿 코드 `^[A-Z0-9-]+$`인데 스크립트가 숫자 접미사·`QA1`·밑줄 템플릿 코드를 사용 | 스크립트: 문자 접미사(`LETTERS`)·`QA_ITEM`·`QA-API-…`로 정정 |
| 배너 생성 500 | `targetWindow:"_self"`가 DB CHECK(`SELF`/`BLANK`) 위반인데 DTO에 패턴 검증이 없어 500 | 스크립트 `SELF`로 정정 + 코드: `BannerUpsertRequest`에 `@Pattern(SELF|BLANK)` 추가(잘못된 값은 400) |
| 게시물 생성 500 + 조회수/저자 게시물 빈 ID | 생성 응답이 `Boolean`인 API(태그·배너·팝업·저자·게시물 그룹·게시물)에서 `.data.id`를 추출해 ID가 비었고, 게시물은 groupId=0 FK 위반 500. 존재하지 않는 groupId도 500인 것은 실제 결함 | 스크립트: 고유값으로 목록 조회해 ID 확보(`lookup_id`) + 코드: `PostService`가 그룹 존재를 검증해 400 반환(`PostMapper.countGroupById`) |
| 자산 메타데이터 필드 400, 자산 등록 400 + 후속 연쇄 7건 | `sortOrder` 필수 누락, SUPER_ADMIN 자산 등록은 `groupCode` 필수 | 스크립트: `sortOrder:1`, 업로드 URL 응답의 `groupCode`를 등록에 전달 |
| VIEWER 자산/대시보드/통계 GET 403 8건 | 권한 설계가 아니라 시드 문제: VIEWER 역할에는 `ASSET_LIST/DASHBOARD READ`가 있으나 qa-viewer에 테넌트 그룹(`cms_user.group_id`, TENANT_GROUP)이 없어 서비스가 403 | 시드 보완: qa-e2e·qa-api 모두 qa-viewer(및 qa-author)에 ALPHA 그룹 지정, 기존 계정도 `ON CONFLICT DO UPDATE`로 보정 |
| VIEWER 다운로드 URL 403 | fileKey 그룹 `qa`에 대한 테넌트 격리가 정상 동작한 것 | 스크립트: `ALPHA/nonexistent.txt`로 호출해 멤버 그룹에서 URL 발급 검증 |
| VIEWER citations/import 415 | CSV 전용 엔드포인트에 JSON 본문이라 미디어타입 거부가 권한 검사보다 먼저 발생 | 스크립트: `text/csv` 유효 본문으로 호출해 403을 정확히 검증(기대값 완화 아님) |
| 내보내기 6건 400 | 내보내기는 `mode`(PAGE/FILTERED_ALL)·`reason`이 필수인 감사 설계 | 스크립트: `{"mode":"FILTERED_ALL","reason":"QA API 전수 검증"}` 유효 본문으로 200 검증 |
| 공개 자산 조회 400 | `storageUuid`는 32자 검증 | 스크립트: placeholder를 32자로 정정해 404 검증 |
| 깨진 JSON hits 401 | publish 앱에 author 세션 쿠키를 보내 인증 실패가 본문 파싱보다 먼저 발생. 공개 엔드포인트는 무인증이 올바른 호출 | 스크립트: 공개 엔드포인트의 잘못된 입력 검증은 무인증으로 호출해 400 검증 |

CI 재실행 전이므로 위 수정 후 qa-api 통과 여부는 미검증이다.

## CI 잔여 실패(7건) 분석·수정

main `04e81c2` CI: core E2E failures=0, qa-api pass=964/fail=7/known=6. 기대값을 완화한 항목은
없으며, 아래는 페이로드 정정 1건과 실제 결함 코드 수정 3종이다. 서버·PostgreSQL 로그로 원인을 확정했다.

| 실패 | 원인(근거) | 처리 |
|---|---|---|
| 자산 메타데이터 필드 생성 400 | `tabKey` 허용값은 `BASIC/ADVANCED/TAGS`인데 스크립트가 `"qa"` 전송 | 스크립트: `tabKey:"BASIC"`으로 정정 |
| 알림 템플릿 생성 500 + 조회/삭제 404 연쇄 | 매퍼가 `ON CONFLICT (template_code)` 업서트인데 V1 스키마에 `template_code` 유니크 제약이 없어 PostgreSQL이 "no unique or exclusion constraint matching the ON CONFLICT specification"으로 거부(컬럼 주석은 '유일'이라 설계 의도와 스키마 불일치) | 코드: Flyway `V5`에서 중복 행 정리(미삭제·최근 수정 우선) 후 유니크 인덱스 추가. 소프트 삭제 후 같은 코드 재생성 시 업서트가 `deleted_at/deleted_by`를 비워 되살리도록 매퍼도 수정 |
| 깨진 JSON 거부 401 (`POST /api/public/account-requests`, `POST /api/content/contents/hits`) | 두 엔드포인트 모두 공개가 맞다(`SecurityConfig` permitAll / publish `allow-public-content-read=true`, 빈 본문 `{}`는 400 통과). 깨진 JSON만 `JsonBodyXssFilter`가 `sendError(400)`을 호출해 ERROR 디스패치가 `/error`에서 `anyRequest().authenticated()`에 걸려 원래 400이 401(AUTH-001)로 가려졌다 | 코드: `SecurityConfig`에 `dispatcherTypeMatchers(DispatcherType.ERROR).permitAll()` 추가(CRLF/SQLi 필터의 `sendError`도 같은 가림 방지) + `JsonBodyXssFilter`가 표준 `ApiResponse`(COM-002) 본문으로 직접 400 반환. 기대값 400 유지 |
| 태그 병합 500 | 병합이 출발 태그를 하드 삭제한 뒤 `cms_tag_merge_history`에 이력을 넣는데, 이력 FK가 `ON DELETE RESTRICT`라 FK 위반. 순서를 바꿔도 출발 태그 삭제가 막히고, 대상 태그도 이력 때문에 삭제할 수 없는 구조였다 | 코드: Flyway `V5`에서 이력에 출발/대상 키워드 스냅샷 컬럼 추가·백필, FK를 `ON DELETE SET NULL`(ID nullable)로 변경. 서비스는 이력(스냅샷 포함)을 먼저 남기고 출발 태그를 삭제한다. 감사 기록은 키워드로 유지되고 태그 삭제가 이력에 막히지 않는다 |

위 항목은 과거 실행에서 발견된 결함의 처리 기록이다. 권한 정책 정정 후의 통과 여부는 해당 커밋의 CI integration 결과로 확인한다.

## 엔드포인트 전수 목록

| 앱 | 메서드 | 경로 | 인증 | 권한(@PreAuthorize) | 핸들러 |
|---|---|---|---|---|---|
| author | GET | `/api/assets/accessible-groups` | 인증+권한 | `@perm.has('ASSET_LIST','READ')` | AssetController.accessibleGroups |
| author | GET | `/api/assets/folders` | 인증+권한 | `@perm.has('ASSET_LIST','READ')` | AssetController.folders |
| author | GET | `/api/assets/metadata-schemas/resolve` | 인증+권한 | `@perm.has('ASSET_LIST','READ')` | AssetController.resolveMetadataSchema |
| author | GET | `/api/assets/{id}/versions` | 인증+권한 | `@perm.has('ASSET_VERSION','READ')` | AssetController.versions |
| author | GET | `/api/assets/{id}/versions/{versionNo}` | 인증+권한 | `@perm.has('ASSET_VERSION','READ')` | AssetController.versionDetail |
| author | GET | `/api/assets/{id}/versions/{versionNo}/original` | 인증+권한 | `@perm.has('ASSET_VERSION','READ')` | AssetController.redirectToVersionOriginal |
| author | GET | `/api/assets/by-storage/{storageUuid}/{resourcePath}` | 인증+권한 | `@perm.has('ASSET_LIST','READ')` | AssetController.redirectByStorageUuid |
| author | POST | `/api/assets/{id}/versions/upload-url` | 인증+권한 | `@perm.has('ASSET_VERSION','CREATE')` | AssetController.createVersionUploadUrl |
| author | POST | `/api/assets/{id}/versions/complete` | 인증+권한 | `@perm.has('ASSET_VERSION','CREATE')` | AssetController.completeVersionUpload |
| author | POST | `/api/assets/{id}/versions/{versionNo}/make-current` | 인증+권한 | `@perm.has('ASSET_VERSION','UPDATE')` | AssetController.makeCurrent |
| author | GET | `/api/assets/metadata-schemas` | 인증+권한 | `@perm.has('ASSET_CATEGORY','READ')` | AssetController.listMetadataSchemas |
| author | GET | `/api/assets/metadata-schemas/{id}` | 인증+권한 | `@perm.has('ASSET_CATEGORY','READ')` | AssetController.getMetadataSchema |
| author | POST | `/api/assets/metadata-schemas` | 인증+권한 | `@perm.has('ASSET_CATEGORY','CREATE')` | AssetController.createMetadataSchema |
| author | PATCH | `/api/assets/metadata-schemas/{id}` | 인증+권한 | `@perm.has('ASSET_CATEGORY','UPDATE')` | AssetController.updateMetadataSchema |
| author | DELETE | `/api/assets/metadata-schemas/{id}` | 인증+권한 | `@perm.has('ASSET_CATEGORY','DELETE')` | AssetController.deleteMetadataSchema |
| author | POST | `/api/assets/metadata-schemas/{schemaId}/fields` | 인증+권한 | `@perm.has('ASSET_CATEGORY','CREATE')` | AssetController.createMetadataField |
| author | PATCH | `/api/assets/metadata-schemas/{schemaId}/fields/{fieldId}` | 인증+권한 | `@perm.has('ASSET_CATEGORY','UPDATE')` | AssetController.updateMetadataField |
| author | DELETE | `/api/assets/metadata-schemas/{schemaId}/fields/{fieldId}` | 인증+권한 | `@perm.has('ASSET_CATEGORY','DELETE')` | AssetController.deleteMetadataField |
| author | GET | `/api/assets` | 인증+권한 | `@perm.has('ASSET_LIST','READ')` | AssetController.list |
| author | GET | `/api/assets/facets` | 인증+권한 | `@perm.has('ASSET_LIST','READ')` | AssetController.facets |
| author | POST | `/api/assets` | 인증+권한 | `@perm.has('ASSET_EDIT','CREATE')` | AssetController.create |
| author | GET | `/api/assets/{id}` | 인증+권한 | `@perm.has('ASSET_LIST','READ')` | AssetController.findById |
| author | GET | `/api/assets/{id}/original` | 인증+권한 | `@perm.has('ASSET_LIST','READ')` | AssetController.redirectToOriginal |
| author | POST | `/api/assets/{id}/resize` | 인증+권한 | `@perm.has('ASSET_EDIT','UPDATE')` | AssetController.resizeAssetDerivative |
| author | GET | `/api/assets/{id}/renditions/{variant:.+}` | 인증+권한 | `@perm.has('ASSET_LIST','READ')` | AssetController.redirectToRendition |
| author | PATCH | `/api/assets/{id}` | 인증+권한 | `@perm.has('ASSET_EDIT','UPDATE')` | AssetController.update |
| author | POST | `/api/assets/{id}/workflow/submit` | 인증+권한 | `@perm.has('ASSET_EDIT','UPDATE')` | AssetController.submitWorkflow |
| author | POST | `/api/assets/{id}/workflow/approve` | 인증+권한 | `@perm.has('ASSET_COMPLIANCE','UPDATE')` | AssetController.approveWorkflow |
| author | POST | `/api/assets/{id}/workflow/reject` | 인증+권한 | `@perm.has('ASSET_COMPLIANCE','UPDATE')` | AssetController.rejectWorkflow |
| author | POST | `/api/assets/{id}/workflow/withdraw` | 인증+권한 | `@perm.has('ASSET_EDIT','UPDATE')` | AssetController.withdrawWorkflow |
| author | GET | `/api/assets/{id}/workflow/logs` | 인증+권한 | `@perm.has('ASSET_LIST','READ')` | AssetController.workflowLogs |
| author | GET | `/api/assets/export` | 인증+권한 | `@perm.has('ASSET_LIST','EXPORT_EXCEL')` | AssetController.exportXlsx |
| author | DELETE | `/api/assets/{id}` | 인증+권한 | `@perm.has('ASSET_TRASH','DELETE')` | AssetController.delete |
| author | GET | `/api/assets/trash` | 인증+권한 | `@perm.has('ASSET_TRASH','READ')` | AssetController.trashList |
| author | POST | `/api/assets/{id}/restore` | 인증+권한 | `@perm.has('ASSET_TRASH','UPDATE')` | AssetController.restore |
| author | POST | `/api/assets/bulk/delete` | 인증+권한 | `@perm.has('ASSET_TRASH','DELETE')` | AssetController.bulkDelete |
| author | POST | `/api/assets/bulk/restore` | 인증+권한 | `@perm.has('ASSET_TRASH','UPDATE')` | AssetController.bulkRestore |
| author | POST | `/api/assets/bulk/purge` | 인증+권한 | `@perm.has('ASSET_TRASH','DELETE')` | AssetController.bulkPurge |
| author | POST | `/api/assets/bulk/tags/add` | 인증+권한 | `@perm.has('ASSET_EDIT','UPDATE')` | AssetController.bulkAddTags |
| author | POST | `/api/assets/bulk/tags/remove` | 인증+권한 | `@perm.has('ASSET_EDIT','UPDATE')` | AssetController.bulkRemoveTags |
| author | DELETE | `/api/assets/{id}/purge` | 인증+권한 | `@perm.has('ASSET_TRASH','DELETE')` | AssetController.purge |
| author | POST | `/api/assets/{id}/renditions/reprocess` | 인증+권한 | `@perm.has('ASSET_VERSION','UPDATE')` | AssetController.reprocessRenditions |
| author | POST | `/api/storage/upload-url` | 인증+권한 | `@perm.has('ASSET','CREATE')` | StorageController.getUploadUrl |
| author | PUT | `/api/storage/content` | 서명 토큰 | `(필터 체인)` | StorageController.putContent |
| author | GET | `/api/storage/content` | 서명 토큰 | `(필터 체인)` | StorageController.getContent |
| author | GET | `/api/storage/download-url` | 인증+권한 | `@perm.has('ASSET','READ')` | StorageController.getDownloadUrl |
| author | POST | `/api/auth/login` | 공개 | `(필터 체인)` | AuthController.login |
| author | POST | `/api/auth/login/probe` | 공개 | `(필터 체인)` | AuthController.probeLoginConflict |
| author | POST | `/api/auth/logout` | 공개 | `(필터 체인)` | AuthController.logout |
| author | POST | `/api/auth/change-password` | 인증+권한 | `isAuthenticated (필터 체인 anyRequest)` | AuthPasswordController.changePassword |
| author | GET | `/api/admin/content/approval-lines/me` | 인증+권한 | `@perm.has('CONTENT','READ')` | ApprovalLineController.getMe |
| author | PUT | `/api/admin/content/approval-lines/me` | 인증+권한 | `@perm.has('CONTENT','UPDATE')` | ApprovalLineController.putMe |
| author | GET | `/api/content/contents/slug-availability` | 인증+권한 | `@perm.has('CONTENT','READ')` | ContentController.slugAvailability |
| author | POST | `/api/content/contents` | 인증+권한 | `@perm.has('CONTENT','CREATE')` | ContentController.create |
| author | GET | `/api/content/contents/{id}` | 인증+권한 | `@perm.has('CONTENT','READ')` | ContentController.findById |
| author | GET | `/api/content/contents/{id}/live` | 인증+권한 | `@perm.has('CONTENT','READ')` | ContentController.findLiveById |
| author | GET | `/api/content/contents/{id}/revision` | 인증+권한 | `@perm.has('CONTENT','READ')` | ContentController.findActiveRevisionByContentId |
| author | GET | `/api/content/contents/by-slug/{slug}` | 인증+권한 | `@perm.has('CONTENT','READ')` | ContentController.findBySlug |
| author | GET | `/api/content/contents/by-slug/{slug}/live` | 인증+권한 | `@perm.has('CONTENT','READ')` | ContentController.findLiveBySlug |
| author | GET | `/api/content/contents/by-slug/{slug}/revision` | 인증+권한 | `@perm.has('CONTENT','READ')` | ContentController.findActiveRevisionBySlug |
| author | GET | `/api/content/contents` | 인증+권한 | `@perm.has('CONTENT','READ')` | ContentController.findAll |
| author | GET | `/api/content/contents/workflow/pending` | 인증+권한 | `@perm.has('CONTENT','READ')` | ContentController.findPendingApprovals |
| author | PUT | `/api/content/contents/{id}` | 인증+권한 | `@perm.has('CONTENT','UPDATE')` | ContentController.update |
| author | DELETE | `/api/content/contents/{id}` | 인증+권한 | `@perm.has('CONTENT','DELETE')` | ContentController.delete |
| author | POST | `/api/content/contents/{id}/publish` | 인증+권한 | `@perm.has('CONTENT','UPDATE')` | ContentController.publish |
| author | POST | `/api/content/contents/{id}/archive` | 인증+권한 | `@perm.has('CONTENT','UPDATE')` | ContentController.archive |
| author | POST | `/api/content/contents/{id}/workflow/submit` | 인증+권한 | `@perm.has('CONTENT','UPDATE')` | ContentController.submitForApproval |
| author | POST | `/api/content/contents/{id}/workflow/reject` | 인증+권한 | `@perm.has('CONTENT','UPDATE')` | ContentController.rejectPending |
| author | POST | `/api/content/contents/{id}/workflow/approve` | 인증+권한 | `@perm.has('CONTENT','UPDATE')` | ContentController.approvePending |
| author | GET | `/api/content/contents/{id}/diff` | 인증+권한 | `@perm.has('CONTENT','READ')` | ContentController.diff |
| author | GET | `/api/content/site-nodes/tree` | 인증+권한 | `@perm.has('CONTENT','READ')` | SiteNodeController.tree |
| author | GET | `/api/content/site-nodes/{id}` | 인증+권한 | `@perm.has('CONTENT','READ')` | SiteNodeController.findById |
| author | POST | `/api/content/site-nodes` | 인증+권한 | `@perm.has('CONTENT','CREATE')` | SiteNodeController.create |
| author | PUT | `/api/content/site-nodes/{id}` | 인증+권한 | `@perm.has('CONTENT','UPDATE')` | SiteNodeController.update |
| author | DELETE | `/api/content/site-nodes/{id}` | 인증+권한 | `@perm.has('CONTENT','DELETE')` | SiteNodeController.delete |
| author | GET | `/api/content/site-nodes/{id}/delete-check` | 인증+권한 | `@perm.has('CONTENT','DELETE')` | SiteNodeController.deleteCheck |
| author | POST | `/api/admin/content/deploy/check` | 인증+권한 | `@perm.has('CONTENT','UPDATE')` | DeployController.check |
| author | POST | `/api/admin/content/deploy/requests/by-content` | 인증+권한 | `@perm.has('CONTENT','READ')` | DeployController.latestRequestsByContent |
| author | POST | `/api/admin/content/deploy` | 인증+권한 | `@perm.has('CONTENT','UPDATE')` | DeployController.create |
| author | GET | `/api/admin/content/deploy` | 인증+권한 | `@perm.has('CONTENT','READ')` | DeployController.listMyRequested |
| author | GET | `/api/admin/content/deploy/queue/summary` | 인증+권한 | `@perm.has('CONTENT_DEPLOY','READ')` | DeployController.queueSummary |
| author | GET | `/api/admin/content/deploy/queue` | 인증+권한 | `@perm.has('CONTENT_DEPLOY','READ')` | DeployController.queue |
| author | POST | `/api/admin/content/deploy/{id}/cancel` | 인증+권한 | `@perm.has('CONTENT','UPDATE')` | DeployController.cancelMyRequest |
| author | GET | `/api/admin/content/deploy/{id:\\d+}` | 인증+권한 | `@perm.has('CONTENT_DEPLOY','READ')` | DeployController.getDeployDetail |
| author | POST | `/api/admin/content/deploy/{id:\\d+}/approve` | 인증+권한 | `@perm.has('CONTENT_DEPLOY','UPDATE')` | DeployController.approveDeploy |
| author | POST | `/api/admin/content/deploy/{id:\\d+}/reject` | 인증+권한 | `@perm.has('CONTENT_DEPLOY','UPDATE')` | DeployController.rejectDeploy |
| author | GET | `/api/content/contents/{contentId}/taxonomies` | 인증+권한 | `@perm.has('CONTENT','READ')` | ContentTaxonomyController.list |
| author | PUT | `/api/content/contents/{contentId}/taxonomies` | 인증+권한 | `@perm.has('CONTENT','UPDATE')` | ContentTaxonomyController.replace |
| author | GET | `/api/admin/content/taxonomies/groups` | 인증+권한 | `@perm.has('TAXONOMY','READ')` | TaxonomyAdminController.listGroups |
| author | POST | `/api/admin/content/taxonomies/groups` | 인증+권한 | `@perm.has('TAXONOMY','CREATE')` | TaxonomyAdminController.createGroup |
| author | PUT | `/api/admin/content/taxonomies/groups/{id}` | 인증+권한 | `@perm.has('TAXONOMY','UPDATE')` | TaxonomyAdminController.updateGroup |
| author | DELETE | `/api/admin/content/taxonomies/groups/{id}` | 인증+권한 | `@perm.has('TAXONOMY','DELETE')` | TaxonomyAdminController.deleteGroup |
| author | GET | `/api/admin/content/taxonomies/{groupId}/root` | 인증+권한 | `@perm.has('TAXONOMY','READ')` | TaxonomyAdminController.root |
| author | GET | `/api/admin/content/taxonomies/{groupId}/{parentId}/children` | 인증+권한 | `@perm.has('TAXONOMY','READ')` | TaxonomyAdminController.children |
| author | GET | `/api/admin/content/taxonomies/{groupId}/nodes/code-availability` | 인증+권한 | `@perm.has('TAXONOMY','READ')` | TaxonomyAdminController.nodeCodeAvailability |
| author | POST | `/api/admin/content/taxonomies/nodes` | 인증+권한 | `@perm.has('TAXONOMY','CREATE')` | TaxonomyAdminController.createNode |
| author | PUT | `/api/admin/content/taxonomies/nodes/{id}` | 인증+권한 | `@perm.has('TAXONOMY','UPDATE')` | TaxonomyAdminController.updateNode |
| author | PATCH | `/api/admin/content/taxonomies/{groupId}/move` | 인증+권한 | `@perm.has('TAXONOMY','UPDATE')` | TaxonomyAdminController.move |
| author | DELETE | `/api/admin/content/taxonomies/{groupId}/nodes/{id}` | 인증+권한 | `@perm.has('TAXONOMY','DELETE')` | TaxonomyAdminController.deleteNode |
| author | GET | `/api/admin/content/taxonomies/{groupId}/nodes/{id}/delete-check` | 인증+권한 | `@perm.has('TAXONOMY','READ')` | TaxonomyAdminController.deleteCheck |
| author | GET | `/api/admin/content/taxonomies/{groupId}/{taxonomyId}/contents` | 인증+권한 | `@perm.has('TAXONOMY','READ')` | TaxonomyAdminController.contentsByTaxonomy |
| author | GET | `/api/admin/content/taxonomies/{groupId}/search` | 인증+권한 | `@perm.has('TAXONOMY','READ')` | TaxonomyAdminController.search |
| author | GET | `/api/content/types` | 인증+권한 | `@perm.has('CONTENT_TEMPLATE','READ') or @perm.has('CONTENT','READ')` | ContentTypesController.list |
| author | GET | `/api/content/types/{id}` | 인증+권한 | `@perm.has('CONTENT_TEMPLATE','READ') or @perm.has('CONTENT','READ')` | ContentTypesController.findById |
| author | POST | `/api/content/types` | 인증+권한 | `@perm.has('CONTENT_TEMPLATE','CREATE')` | ContentTypesController.create |
| author | PUT | `/api/content/types/{id}` | 인증+권한 | `@perm.has('CONTENT_TEMPLATE','UPDATE')` | ContentTypesController.update |
| author | DELETE | `/api/content/types/{id}` | 인증+권한 | `@perm.has('CONTENT_TEMPLATE','DELETE')` | ContentTypesController.deleteDraft |
| author | GET | `/api/admin/dashboard/overview` | 인증+권한 | `@perm.has('DASHBOARD','READ')` | DashboardController.overview |
| author | GET | `/api/admin/geo/ai/status` | 인증+권한 | `@perm.has('GEO_AI','READ')` | GeoAiController.status |
| author | POST | `/api/admin/geo/ai/generate` | 인증+권한 | `@perm.has('GEO_AI','CREATE')` | GeoAiController.generate |
| author | POST | `/api/admin/geo/ai/generations/{id}/approve` | 인증+권한 | `@perm.has('GEO_AI','UPDATE')` | GeoAiController.approve |
| author | POST | `/api/admin/geo/ai/generations/{id}/reject` | 인증+권한 | `@perm.has('GEO_AI','UPDATE')` | GeoAiController.reject |
| author | GET | `/api/admin/geo/ai/generations` | 인증+권한 | `@perm.has('GEO_AI','READ')` | GeoAiController.generations |
| author | GET | `/api/admin/geo/citation-queries` | 인증+권한 | `@perm.has('GEO_CITATION','READ')` | GeoCitationController.listQueries |
| author | POST | `/api/admin/geo/citation-queries` | 인증+권한 | `@perm.has('GEO_CITATION','CREATE')` | GeoCitationController.createQuery |
| author | PUT | `/api/admin/geo/citation-queries/{id}` | 인증+권한 | `@perm.has('GEO_CITATION','UPDATE')` | GeoCitationController.updateQuery |
| author | DELETE | `/api/admin/geo/citation-queries/{id}` | 인증+권한 | `@perm.has('GEO_CITATION','DELETE')` | GeoCitationController.deleteQuery |
| author | GET | `/api/admin/geo/citations` | 인증+권한 | `@perm.has('GEO_CITATION','READ')` | GeoCitationController.listRecords |
| author | POST | `/api/admin/geo/citations` | 인증+권한 | `@perm.has('GEO_CITATION','CREATE')` | GeoCitationController.createRecord |
| author | DELETE | `/api/admin/geo/citations/{id}` | 인증+권한 | `@perm.has('GEO_CITATION','DELETE')` | GeoCitationController.deleteRecord |
| author | POST | `/api/admin/geo/citations/import` | 인증+권한 | `@perm.has('GEO_CITATION','CREATE')` | GeoCitationController.importCsv |
| author | GET | `/api/admin/geo/citations/dashboard` | 인증+권한 | `@perm.has('GEO_CITATION','READ')` | GeoCitationController.dashboard |
| author | GET | `/api/admin/geo/contents/{id}/jsonld` | 인증+권한 | `@perm.has('GEO_SCORE','READ')` | GeoContentController.jsonLd |
| author | GET | `/api/admin/geo/contents/{id}/score` | 인증+권한 | `@perm.has('GEO_SCORE','READ')` | GeoContentController.score |
| author | POST | `/api/admin/geo/contents/{id}/score/evaluate` | 인증+권한 | `@perm.has('GEO_SCORE','UPDATE')` | GeoContentController.evaluate |
| author | GET | `/api/admin/geo/contents/{id}/score/history` | 인증+권한 | `@perm.has('GEO_SCORE','READ')` | GeoContentController.scoreHistory |
| author | GET | `/api/admin/geo/scores` | 인증+권한 | `@perm.has('GEO_SCORE','READ')` | GeoContentController.scores |
| author | GET | `/api/admin/geo/contents/{id}/publish-readiness` | 인증+권한 | `@perm.has('GEO_SCORE','READ')` | GeoContentController.publishReadiness |
| author | GET | `/api/logs/audit-logs/{id}` | 인증+권한 | `@perm.has('AUDIT_LOG','READ')` | AuditLogController.getById |
| author | GET | `/api/logs/audit-logs` | 인증+권한 | `@perm.has('AUDIT_LOG','READ')` | AuditLogController.list |
| author | POST | `/api/admin/system/requests/export` | 인증+권한 | `@perm.has('ACCOUNT_REQUEST','EXPORT_EXCEL')` | AccountRequestExportController.export |
| author | POST | `/api/admin/system/users/export` | 인증+권한 | `@perm.has('USER_ADMIN','EXPORT_EXCEL')` | AdminUserExportController.export |
| author | POST | `/api/logs/audit-logs/export` | 인증+권한 | `@perm.has('AUDIT_LOG','EXPORT_EXCEL')` | AuditLogExportController.export |
| author | GET | `/api/admin/logs/export-download-logs` | 인증+권한 | `@perm.has('DOWNLOAD_EXPORT_LOG','READ')` | ExportDownloadLogController.list |
| author | POST | `/api/admin/logs/export-download-logs/export` | 인증+권한 | `@perm.has('DOWNLOAD_EXPORT_LOG','EXPORT_EXCEL')` | ExportDownloadLogController.export |
| author | POST | `/api/admin/notifications/export` | 인증+권한 | `@perm.has('INBOX','EXPORT_EXCEL')` | NotificationExportController.export |
| author | POST | `/api/admin/system/templates/export` | 인증+권한 | `@perm.has('INBOX_TEMPLATE','EXPORT_EXCEL')` | NotificationTemplateExportController.export |
| author | GET | `/api/admin/notifications` | 인증+권한 | `@perm.has('INBOX','READ')` | NotificationController.listInbox |
| author | GET | `/api/admin/notifications/{id}` | 인증+권한 | `@perm.has('INBOX','READ')` | NotificationController.getInbox |
| author | POST | `/api/admin/notifications/{id}/read` | 인증+권한 | `@perm.has('INBOX','READ')` | NotificationController.markRead |
| author | POST | `/api/admin/notifications/read-all` | 인증+권한 | `@perm.has('INBOX','READ')` | NotificationController.markAllRead |
| author | GET | `/api/admin/notifications/unread-count` | 인증+권한 | `@perm.has('INBOX','READ')` | NotificationController.unreadCount |
| author | GET | `/api/admin/notifications/sent` | 인증+권한 | `@perm.has('INBOX','READ')` | NotificationController.listSent |
| author | GET | `/api/admin/notifications/{id}/recipients` | 인증+권한 | `@perm.has('INBOX','READ')` | NotificationController.recipientsStatus |
| author | GET | `/api/admin/site/authors` | 인증+권한 | `@perm.has('SITE_AUTHOR','READ')` | AuthorController.list |
| author | GET | `/api/admin/site/authors/{id}` | 인증+권한 | `@perm.has('SITE_AUTHOR','READ')` | AuthorController.get |
| author | POST | `/api/admin/site/authors` | 인증+권한 | `@perm.has('SITE_AUTHOR','CREATE')` | AuthorController.create |
| author | PUT | `/api/admin/site/authors/{id}` | 인증+권한 | `@perm.has('SITE_AUTHOR','UPDATE')` | AuthorController.update |
| author | DELETE | `/api/admin/site/authors/{id}` | 인증+권한 | `@perm.has('SITE_AUTHOR','DELETE')` | AuthorController.delete |
| author | GET | `/api/admin/site/authors/{id}/posts` | 인증+권한 | `@perm.has('SITE_AUTHOR','READ')` | AuthorController.listMappedPosts |
| author | GET | `/api/admin/site/banners` | 인증+권한 | `@perm.has('SITE_BANNER','READ')` | BannerController.list |
| author | GET | `/api/admin/site/banners/{id}` | 인증+권한 | `@perm.has('SITE_BANNER','READ')` | BannerController.get |
| author | POST | `/api/admin/site/banners` | 인증+권한 | `@perm.has('SITE_BANNER','CREATE')` | BannerController.create |
| author | PUT | `/api/admin/site/banners/{id}` | 인증+권한 | `@perm.has('SITE_BANNER','UPDATE')` | BannerController.update |
| author | DELETE | `/api/admin/site/banners/{id}` | 인증+권한 | `@perm.has('SITE_BANNER','DELETE')` | BannerController.delete |
| author | GET | `/api/admin/site/cache/publish/status` | 인증+권한 | `@perm.has('SITE_CACHE','READ')` | PublishCacheAdminController.status |
| author | GET | `/api/admin/site/cache/publish/history` | 인증+권한 | `@perm.has('SITE_CACHE','READ')` | PublishCacheAdminController.history |
| author | POST | `/api/admin/site/cache/publish/flush` | 인증+권한 | `@perm.has('SITE_CACHE','UPDATE')` | PublishCacheAdminController.flush |
| author | GET | `/api/admin/site/popups` | 인증+권한 | `@perm.has('SITE_POPUP','READ')` | PopupController.list |
| author | GET | `/api/admin/site/popups/{id}` | 인증+권한 | `@perm.has('SITE_POPUP','READ')` | PopupController.get |
| author | POST | `/api/admin/site/popups` | 인증+권한 | `@perm.has('SITE_POPUP','CREATE')` | PopupController.create |
| author | PUT | `/api/admin/site/popups/{id}` | 인증+권한 | `@perm.has('SITE_POPUP','UPDATE')` | PopupController.update |
| author | DELETE | `/api/admin/site/popups/{id}` | 인증+권한 | `@perm.has('SITE_POPUP','DELETE')` | PopupController.delete |
| author | GET | `/api/admin/site/posts/groups` | 인증+권한 | `@perm.has('SITE_POST','READ')` | PostController.listGroups |
| author | POST | `/api/admin/site/posts/groups` | 인증+권한 | `@perm.has('SITE_POST','CREATE')` | PostController.createGroup |
| author | PUT | `/api/admin/site/posts/groups/{id}` | 인증+권한 | `@perm.has('SITE_POST','UPDATE')` | PostController.updateGroup |
| author | DELETE | `/api/admin/site/posts/groups/{id}` | 인증+권한 | `@perm.has('SITE_POST','DELETE')` | PostController.deleteGroup |
| author | GET | `/api/admin/site/posts` | 인증+권한 | `@perm.has('SITE_POST','READ')` | PostController.listPosts |
| author | GET | `/api/admin/site/posts/{id}` | 인증+권한 | `@perm.has('SITE_POST','READ')` | PostController.getPost |
| author | POST | `/api/admin/site/posts` | 인증+권한 | `@perm.has('SITE_POST','CREATE')` | PostController.createPost |
| author | PUT | `/api/admin/site/posts/{id}` | 인증+권한 | `@perm.has('SITE_POST','UPDATE')` | PostController.updatePost |
| author | DELETE | `/api/admin/site/posts/{id}` | 인증+권한 | `@perm.has('SITE_POST','DELETE')` | PostController.deletePost |
| author | PATCH | `/api/admin/site/posts/{id}/view-count` | 인증+권한 | `@perm.has('SITE_POST','UPDATE')` | PostController.incrementPostViewCount |
| author | POST | `/api/admin/site/search/reindex-all` | 인증+권한 | `@perm.has('SEARCH_INDEX','UPDATE')` | SearchAdminController.reindexAll |
| author | GET | `/api/admin/site/search/reindex-history` | 인증+권한 | `@perm.has('SEARCH_INDEX','READ')` | SearchAdminController.reindexHistory |
| author | GET | `/api/admin/site/seo-geo-settings` | 인증+권한 | `@perm.has('SEO_GEO_SETTINGS','READ')` | SeoGeoConfigController.get |
| author | PATCH | `/api/admin/site/seo-geo-settings` | 인증+권한 | `@perm.has('SEO_GEO_SETTINGS','UPDATE')` | SeoGeoConfigController.update |
| author | GET | `/api/admin/site/tags` | 인증+권한 | `@perm.has('TAXONOMY','READ')` | TagController.list |
| author | GET | `/api/admin/site/tags/{id}` | 인증+권한 | `@perm.has('TAXONOMY','READ')` | TagController.get |
| author | POST | `/api/admin/site/tags` | 인증+권한 | `@perm.has('TAXONOMY','CREATE')` | TagController.create |
| author | PUT | `/api/admin/site/tags/{id}` | 인증+권한 | `@perm.has('TAXONOMY','UPDATE')` | TagController.update |
| author | DELETE | `/api/admin/site/tags/{id}` | 인증+권한 | `@perm.has('TAXONOMY','DELETE')` | TagController.delete |
| author | POST | `/api/admin/site/tags/merge` | 인증+권한 | `@perm.has('TAXONOMY','UPDATE')` | TagController.merge |
| author | GET | `/api/admin/stats/assets/overview` | 인증+권한 | `@perm.has('STATS','READ')` | AssetStatsController.overview |
| author | GET | `/api/content-hit-stats/contents/{contentId}/daily` | 인증+권한 | `@perm.has('STATS','READ')` | ContentHitStatsController.daily |
| author | GET | `/api/admin/stats/content/overview` | 인증+권한 | `@perm.has('STATS','READ')` | ContentStatsController.overview |
| author | GET | `/api/admin/stats/content-usage/overview` | 인증+권한 | `@perm.has('STATS','READ')` | ContentUsageStatsController.overview |
| author | GET | `/api/admin/system/code/groups` | 인증+권한 | `@perm.has('COMMON_CODE','READ')` | CommonCodeController.listGroups |
| author | GET | `/api/admin/system/code/groups/{id}` | 인증+권한 | `@perm.has('COMMON_CODE','READ')` | CommonCodeController.getGroup |
| author | GET | `/api/admin/system/code/groups/by-key/{groupKey}` | 인증+권한 | `@perm.has('COMMON_CODE','READ') or @perm.has('USER_ADMIN','READ')` | CommonCodeController.getGroupByKey |
| author | POST | `/api/admin/system/code/groups` | 인증+권한 | `@perm.has('COMMON_CODE','CREATE')` | CommonCodeController.createGroup |
| author | PATCH | `/api/admin/system/code/groups/{id}` | 인증+권한 | `@perm.has('COMMON_CODE','UPDATE')` | CommonCodeController.patchGroup |
| author | POST | `/api/admin/system/code/groups/reorder` | 인증+권한 | `@perm.has('COMMON_CODE','UPDATE')` | CommonCodeController.reorderGroups |
| author | GET | `/api/admin/system/code/groups/{groupId}/items` | 인증+권한 | `@perm.has('COMMON_CODE','READ') or @perm.has('USER_ADMIN','READ')` | CommonCodeController.listChildren |
| author | GET | `/api/admin/system/code/items/{id}` | 인증+권한 | `@perm.has('COMMON_CODE','READ')` | CommonCodeController.getItem |
| author | POST | `/api/admin/system/code/items` | 인증+권한 | `@perm.has('COMMON_CODE','CREATE')` | CommonCodeController.createItem |
| author | PATCH | `/api/admin/system/code/items/{id}` | 인증+권한 | `@perm.has('COMMON_CODE','UPDATE')` | CommonCodeController.patchItem |
| author | POST | `/api/admin/system/code/groups/{groupId}/items/reorder` | 인증+권한 | `@perm.has('COMMON_CODE','UPDATE')` | CommonCodeController.reorderItems |
| author | GET | `/api/admin/system/code/groups/{groupId}/tree` | 인증+권한 | `@perm.has('COMMON_CODE','READ')` | CommonCodeController.tree |
| author | GET | `/api/admin/system/rbac/menus` | 인증+권한 | `@perm.has('RBAC_ADMIN','READ')` | RbacAdminController.listMenusForAdmin |
| author | GET | `/api/admin/system/rbac/matrix` | 인증+권한 | `@perm.has('RBAC_ADMIN','READ')` | RbacAdminController.getMatrix |
| author | PATCH | `/api/admin/system/rbac/matrix/access` | 인증+권한 | `@perm.has('RBAC_ADMIN','UPDATE')` | RbacAdminController.patchMatrixAccess |
| author | PATCH | `/api/admin/system/rbac/matrix/actions` | 인증+권한 | `@perm.has('RBAC_ADMIN','UPDATE')` | RbacAdminController.patchMatrixActions |
| author | PATCH | `/api/admin/system/rbac/menus/{id}/description` | 인증+권한 | `@perm.has('RBAC_ADMIN','UPDATE')` | RbacAdminController.updateMenuDescription |
| author | PATCH | `/api/admin/system/rbac/menus/reorder` | 인증+권한 | `@perm.has('RBAC_ADMIN','UPDATE')` | RbacAdminController.reorderMenus |
| author | GET | `/api/admin/system/rbac/session` | 인증+권한 | `isAuthenticated()` | RbacSessionController.session |
| author | GET | `/api/admin/system/requests/meta/roles` | 인증+권한 | `@perm.has('ACCOUNT_REQUEST','READ')` | AccountRequestAdminController.roleOptions |
| author | GET | `/api/admin/system/requests/meta/departments` | 인증+권한 | `@perm.has('ACCOUNT_REQUEST','READ')` | AccountRequestAdminController.departmentOptions |
| author | GET | `/api/admin/system/requests` | 인증+권한 | `@perm.has('ACCOUNT_REQUEST','READ')` | AccountRequestAdminController.list |
| author | GET | `/api/admin/system/requests/{id:\\d+}` | 인증+권한 | `@perm.has('ACCOUNT_REQUEST','READ')` | AccountRequestAdminController.getById |
| author | POST | `/api/admin/system/requests/{id:\\d+}/approve` | 인증+권한 | `@perm.has('ACCOUNT_REQUEST','UPDATE')` | AccountRequestAdminController.approve |
| author | POST | `/api/admin/system/requests/{id:\\d+}/reject` | 인증+권한 | `@perm.has('ACCOUNT_REQUEST','UPDATE')` | AccountRequestAdminController.reject |
| author | GET | `/api/public/account-requests/meta/roles` | 공개 | `(필터 체인)` | PublicAccountRequestController.roleOptions |
| author | GET | `/api/public/account-requests/meta/departments` | 공개 | `(필터 체인)` | PublicAccountRequestController.departmentOptions |
| author | GET | `/api/public/account-requests/meta/tenant-groups` | 공개 | `(필터 체인)` | PublicAccountRequestController.tenantGroups |
| author | POST | `/api/public/account-requests` | 공개 | `(필터 체인)` | PublicAccountRequestController.submit |
| author | GET | `/api/admin/system/templates` | 인증+권한 | `@perm.has('INBOX_TEMPLATE','READ')` | NotificationTemplateAdminController.list |
| author | GET | `/api/admin/system/templates/{templateCode}` | 인증+권한 | `@perm.has('INBOX_TEMPLATE','READ')` | NotificationTemplateAdminController.get |
| author | POST | `/api/admin/system/templates/{templateCode}` | 인증+권한 | `@perm.has('INBOX_TEMPLATE','CREATE')` | NotificationTemplateAdminController.upsert |
| author | PATCH | `/api/admin/system/templates/{templateCode}` | 인증+권한 | `@perm.has('INBOX_TEMPLATE','UPDATE')` | NotificationTemplateAdminController.update |
| author | PUT | `/api/admin/system/templates/{templateCode}` | 인증+권한 | `@perm.has('INBOX_TEMPLATE','UPDATE')` | NotificationTemplateAdminController.updatePut |
| author | DELETE | `/api/admin/system/templates/{templateCode}` | 인증+권한 | `@perm.has('INBOX_TEMPLATE','DELETE')` | NotificationTemplateAdminController.delete |
| author | GET | `/api/admin/system/users/meta/roles` | 인증+권한 | `@perm.has('USER_ADMIN','READ')` | AdminUserController.roleOptions |
| author | GET | `/api/admin/system/users/meta/departments` | 인증+권한 | `isAuthenticated()` | AdminUserController.departmentOptions |
| author | POST | `/api/admin/system/users` | 인증+권한 | `@perm.has('USER_ADMIN','CREATE')` | AdminUserController.create |
| author | GET | `/api/admin/system/users/{userId}` | 인증+권한 | `@perm.canAccessUser(#userId) or @perm.has('USER_ADMIN','READ')` | AdminUserController.getByUserId |
| author | POST | `/api/admin/system/users/{userId}/password-reset` | 인증+권한 | `@perm.has('USER_ADMIN','UPDATE')` | AdminUserController.resetPassword |
| author | PATCH | `/api/admin/system/users/{userId}` | 인증+권한 | `@perm.canAccessUser(#userId) or @perm.has('USER_ADMIN','UPDATE')` | AdminUserController.patch |
| author | GET | `/api/admin/system/users` | 인증+권한 | `@perm.has('USER_ADMIN','READ')` | AdminUserController.list |
| publish | GET | `/api/asset/{storageUuid}/{resourcePath}` | 공개 | `isAnonymous() or hasAnyRole('SUPER_ADMIN','EDITOR','REVIEWER','AUTHOR','VIEWER')` | PublishAssetController.getAssetObject |
| publish | GET | `/api/content/contents/by-slug/{slug}` | 공개 | `isAnonymous() or hasAnyRole('SUPER_ADMIN','EDITOR','REVIEWER','AUTHOR','VIEWER')` | PublishController.findByPublishedSlug |
| publish | GET | `/api/content/contents` | 공개 | `isAnonymous() or hasAnyRole('SUPER_ADMIN','EDITOR','REVIEWER','AUTHOR','VIEWER')` | PublishController.findAll |
| publish | GET | `/api/content/contents/by-path-prefix` | 공개 | `isAnonymous() or hasAnyRole('SUPER_ADMIN','EDITOR','REVIEWER','AUTHOR','VIEWER')` | PublishController.findByPathPrefix |
| publish | GET | `/api/content/contents/modules/top-level` | 공개 | `isAnonymous() or hasAnyRole('SUPER_ADMIN','EDITOR','REVIEWER','AUTHOR','VIEWER')` | PublishController.findTopLevelModuleMenus |
| publish | GET | `/api/content/contents/resolve` | 공개 | `isAnonymous() or hasAnyRole('SUPER_ADMIN','EDITOR','REVIEWER','AUTHOR','VIEWER')` | PublishController.resolvePath |
| publish | POST | `/api/content/contents/hits` | 공개 | `isAnonymous() or hasAnyRole('SUPER_ADMIN','EDITOR','REVIEWER','AUTHOR','VIEWER')` | ContentHitPublicController.recordHit |
| publish | POST | `/api/admin/site/search/reindex-all` | SUPER_ADMIN(필터) | `hasRole('SUPER_ADMIN')` | SearchAdminController.reindexAll |
| publish | GET | `/api/admin/site/search/reindex-history` | SUPER_ADMIN(필터) | `hasRole('SUPER_ADMIN')` | SearchAdminController.reindexHistory |
| publish | GET | `/api/search` | 공개 | `(필터 체인)` | SearchController.search |
| publish | GET | `/sitemap.xml` | 공개 | `(필터 체인)` | SeoPublicFileController.sitemapXml |
| publish | GET | `/robots.txt` | 공개 | `(필터 체인)` | SeoPublicFileController.robotsTxt |
| publish | GET | `/ai.txt` | 공개 | `(필터 체인)` | SeoPublicFileController.aiTxt |
| publish | GET | `/llm.txt` | 공개 | `(필터 체인)` | SeoPublicFileController.llmTxt |
| publish | GET | `/api/seo/status` | SUPER_ADMIN(필터) | `(필터 체인)` | SeoPublicFileController.status |
| publish | GET | `/api/site/banners` | 공개 | `isAnonymous() or hasAnyRole('SUPER_ADMIN','EDITOR','REVIEWER','AUTHOR','VIEWER')` | PublicSiteController.findBanners |
| publish | GET | `/api/site/popups` | 공개 | `isAnonymous() or hasAnyRole('SUPER_ADMIN','EDITOR','REVIEWER','AUTHOR','VIEWER')` | PublicSiteController.findPopups |
