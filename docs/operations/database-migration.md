# 데이터베이스 최초 등록 기준선 (Flyway)

SUNSET CMS의 DB는 **최초 등록 기준선** 방식으로 관리한다. 빈 DB에 기준선과 후속 마이그레이션을 적용하면 스키마와 기본 시드가 한 번에 등록된다.

## 구성

| 항목 | 내용 |
|------|------|
| 기준선 위치 | `backend/cms-infra/src/main/resources/db/migration/` |
| V1 | `V1__initial_baseline.sql` — 도메인·GEO·그룹 권한·자산 분류·Quartz 스키마와 기본 시드(역할·권한·메뉴·공개 메뉴·기본 템플릿 5종·기본 페이지 10건)를 담은 단일 파일 |
| V2 | `V2__public_menu_content_binding.sql` — 전체 메뉴 하위 노드와 기본 콘텐츠 11건 연결, 운영 원칙 페이지 등록, 소개 페이지 블록 17종 완성 |
| V3 | `V3__english_default_contents.sql` — 영어 기본 콘텐츠 등록. 같은 슬러그가 있으면 건너뛴다 |
| V4 | `V4__css_theme.sql` — CSS 테마·할당 테이블, 관리자 메뉴(사이트 관리 > CSS 테마), `SITE_CSS_THEME` 권한(조회 전 역할·쓰기 편집자 이상), 샘플 테마 5종, CSS 테마 가이드 게시물 |
| V5 | `V5__english_content_active_revision.sql` — 영어 기본 콘텐츠 활성 리비전 연결 보정, 영어 시작 가이드에 CSS 테마 안내 추가. 기존 DB에도 적용되며 이미 연결된 값은 덮어쓰지 않는다 |
| V6 | `V6__css_theme_sample_contrast.sql` — 샘플 테마 히어로 대비·정렬 보정 |
| V7 | `V7__css_theme_source_and_assignment_restrict.sql` — CSS 테마 출처(source) 컬럼과 할당 FK 강화 |
| V8 | `V8__css_theme_finance_samples.sql` — 프리미엄 금융 포털형·디지털 뱅킹형 샘플 테마 2종 등록(샘플 7종) |
| V9 | `V9__finance_blocks_default_content.sql` — 소개·블록 가이드·CSS 테마 가이드 기본 콘텐츠에 빠른 메뉴·지표 카드·공지 목록 블록과 금융형 샘플 안내 추가 |
| V10 | `V10__finance_portal_samples.sql` — 금융형 샘플 2종을 대형 금융 포털·디지털 뱅킹 골격 수준으로 교체(운영자가 수정한 샘플은 보존), 홈 지표 밴드 기본값과 소개·CSS 테마 가이드 비교 블록(탭·금리표·FAQ·CTA) 추가 |
| V11 | `V11__css_theme_finance_screen_fixes.sql` — 금융 샘플 테마 2종 화면 검수 보정(히어로 소식 링크·헤더 검색 입력·주 버튼 대비·지표 숫자 줄바꿈) |
| V12 | `V12__manual_content_and_posts.sql` — 관리자 메뉴 가이드에 화면 구성·작업 절차·자주 묻는 질문 보강, 게시물 그룹별 기본 게시물 10건과 태그·작성자 연결 시드, 브랜드명 일반화 |
| V13 | `V13__finance_samples_light.sql` — 금융형 샘플 2종을 밝은 배경·둥근 카드·넉넉한 여백·부드러운 타이포·빠른 메뉴 타일의 대형 금융 사이트 느낌으로 교체(운영자가 수정한 샘플은 보존) |
| V14 | `V14__finance_samples_layout.sql` — 금융형 샘플 2종에 섹션 순서·전면 히어로·빠른 메뉴 겹침 같은 레이아웃 재배열 적용(운영자가 수정한 샘플은 보존) |
| V15 | `V15__title_banner_block.sql` — 타이틀 배너 블록(TITLE_BANNER)과 게시물 타이틀 배너, 샘플 7종 타이틀 배너 규칙, 소개·블록 가이드 기본 콘텐츠 사용 |
| V16 | `V16__css_theme_assignment_orphan_cleanup.sql` — 물리 삭제된 게시물·삭제된 메뉴를 가리키는 CSS 테마 할당 고아 행 정리(휴지통 게시물 할당은 유지) |
| V17 | `V17__finance_samples_portal_skeleton.sql` — 금융형 샘플 2종을 대형 금융 포털·디지털 뱅킹 골격으로 교체(운영자가 수정한 샘플은 보존) |
| V18 | `V18__digital_banking_navy_hero.sql` — 디지털 뱅킹형을 네이비 풀블리드 히어로·해시태그 칩·원형 카테고리 아이콘·가로 캐러셀·순위 목록 골격으로 교체(운영자가 수정한 샘플은 보존) |
| V19 | `V19__expiry_approval_sla_alerts.sql` — 콘텐츠 만료·승인 기한 알림 |
| V20 | `V20__site_quality_check.sql` — 링크·접근성 점검 실행·문제 목록, 관리자 메뉴 |
| V21 | `V21__content_lock_and_backup.sql` — 콘텐츠 편집 잠금, 백업·복원 이력, 관리자 메뉴 |
| V22 | `V22__site_branding.sql` — 브랜딩 설정, 관리자 메뉴 |
| V23 | `V23__site_feature_settings.sql` — 사이트 설정 스위치, 관리자 메뉴 |
| V24 | `V24__consent_and_privacy_policy.sql` — 동의·개인정보, 관리자 메뉴 |
| V25 | `V25__site_health_check.sql` — 사이트 상태 점검, 관리자 메뉴 |
| V26 | `V26__api_token_request.sql` — API 신청·토큰, 관리자 메뉴 |
| V27 | `V27__content_embed.sql` — 외부 임베드, 관리자 메뉴 |
| V28 | `V28__video_asset_processing.sql` — 동영상 자산 처리 상태·정보 |
| V29 | `V29__sso_scim_identity.sql` — SSO·SCIM 설정, 관리자 메뉴 |
| V30 | `V30__cdn_purge_webhook.sql` — CDN 캐시 무효화 대상·발송 이력, 관리자 메뉴 |
| V31 | `V31__default_content_final.sql` — 기본 콘텐츠와 관리자 메뉴 가이드 최종 등록 |
| V32 | `V32__guide_active_revision.sql` — 가이드 활성 리비전 연결 보정 |
| V33 | `V33__menu_access_for_health_api_token_embed.sql` — 상태 점검·API 토큰·임베드 메뉴 접근 권한 |
| V34 | `V34__install_component_dev_content_node.sql` — 설치 설명서·컴포넌트 개발 가이드 노드 연결 보정 |
| V35 | `V35__excel_export_flag_alignment.sql` — 엑셀 내보내기 플래그 정렬 |
| V36 | `V36__default_content_final_polish.sql` — 기본 콘텐츠 세부 기능 안내 보강 |
| V37 | `V37__default_content_rework.sql` — 기본 콘텐츠 전면 재작업: 자료실 제거, 제품 소개·아키텍처·구현 기술·기능·사용설명서·FAQ 체계, 관리자 메뉴 44종 가이드 화면 캡쳐·주의 사항 포함 본문 교체, 기본 게시물 재작성 |
| V38 | `V38__guide_list_ordering.sql` — 관리자 메뉴 가이드 updated_at을 published_at으로 되돌려 사용설명서·전체 콘텐츠 목록 첫 페이지에 대표 기본 페이지가 보이도록 순서 보정 |
| V32 | `V32__guide_active_revision.sql` — 발행 콘텐츠 활성 리비전 연결 보정 |
| V33 | `V33__menu_access_for_health_api_token_embed.sql` — 사이트 상태 점검·API 신청·외부 임베드 메뉴 역할 접근/액션 부여 |
| V34 | `V34__install_component_dev_content_node.sql` — 설치 설명서·컴포넌트 개발 가이드 콘텐츠를 각 메뉴 노드로 이동 |
| V35 | `V35__excel_export_flag_alignment.sql` — 콘텐츠 작성·계정 신청 관리 엑셀 내보내기 플래그를 실제 기능과 일치 |
| V36 | `V36__default_content_final_polish.sql` — 기본 콘텐츠 최종 현행화(자산 대량 업로드 진행률·실패 재시도, 미저장 이탈 가드·로컬 자동저장, 사이트 상태 점검 9개 항목, SSO 연결 테스트를 가이드·소개·FAQ 본문에 반영) |
| 의존성 | `cms-infra`에 `org.flywaydb:flyway-core` + `flyway-database-postgresql`. 버전은 Spring Boot BOM이 관리한다 |
| 이력 테이블 | `flyway_schema_history`(기본 스키마) |

스키마는 DB 컨테이너 초기화가 아니라 author 기동 시 Flyway가 만든다.

## 등록 대상 DB

기준선은 빈 DB에 적용한다. Flyway 이력·체크섬이 기준선과 다른 DB에서는 author 기동이 검증 실패로 중단된다.

- install에서 기존 데이터 처리를 `Y`(전체 설치)로 고르면 볼륨(또는 DB)을 삭제하고 빈 DB에서 다시 등록한다. `N`(유지 배포)에서는 기존 DB에 후속 마이그레이션만 적용된다.
- `baseline-on-migrate` 기본값은 `false`다. 비어 있지 않은 DB는 기준선 적용 대상이 아니다.
- 데이터 보존이 필요한 환경에서는 전체 설치 전에 백업하고, 필요한 데이터만 별도 절차로 이관한다.

## 실행 주체

**cms-api-author만 마이그레이션을 실행한다.**

| 앱 | 모드 | 설정 |
|----|------|------|
| cms-api-author | migrate | `cms.flyway.mode=migrate`(베이스 `application.yml`) |
| cms-api-publish | validate 전용 | `cms.flyway.mode=validate` → `FlywayValidateOnlyConfiguration`이 migrate 대신 `flyway.validate()`만 수행 |
| cms-worker | 미실행 | Flyway 의존성·설정 없음(cms-infra 미사용) |

근거:

- 세 앱이 모두 migrate하면 동시 기동 시 Flyway의 PostgreSQL advisory lock이 직렬화해 기술적으로는 안전하지만, 공개 조회 앱인 publish와 배치 앱인 worker까지 DDL 실행 책임·권한을 갖게 된다. 상용 배포에서는 DDL 실행 주체를 내부 관리자 앱 하나로 좁히는 쪽이 안전하다.
- publish를 validate 전용으로 두면 스키마가 뒤처진 상태로 조용히 뜨지 않고 기동이 실패하므로, 배포 순서 실수를 배포 단계에서 잡을 수 있다.
- worker는 cms-infra를 쓰지 않아 마이그레이션 파일을 탑재할 수 없고, Quartz JobStore 초기화와 마이그레이션 순서도 보장되지 않는다. worker는 스키마가 준비된 뒤에 뜨는 것을 전제로 한다.
- author를 여러 대 띄워도 Flyway 락이 마이그레이션을 직렬화하고, 나머지는 대기 후 적용할 것이 없음을 확인하고 기동을 계속한다.

**배포 순서: DB → author(기준선 적용 완료·헬스 확인) → publish/worker.** publish/worker가 먼저 뜨면 validate 실패 또는 테이블 부재로 기동이 실패한다. Kubernetes에서는 Helm pre-install/pre-upgrade 훅 Job이 author 이미지로 마이그레이션만 실행하고 종료한다 (`deploy/helm/sunset-cms/templates/migration-job.yaml`, `--cms.migration.only=true`).

## 적용 절차 (빈 DB)

1. 빈 PostgreSQL 데이터베이스를 준비한다(스키마 수동 적용 금지).
2. author를 기동한다. Flyway가 V1 기준선과 후속 마이그레이션을 차례로 적용한다. 기본 템플릿 5종(tpl-article/tpl-page/tpl-notice/tpl-faq/tpl-guide)과 공개 메뉴(제품 소개·공지사항·사용설명서·FAQ, 하위 메뉴 포함), 한국어 기본 페이지 14건과 영어 기본 콘텐츠 4건, 관리자 메뉴 44종 가이드가 PUBLISHED 상태로 함께 등록된다.
3. `cms_user`가 비어 있으면 부트스트랩 관리자 생성이 필요하다. `CMS_BOOTSTRAP_ADMIN_PASSWORD`(12자 이상)를 주입해 author를 기동하고, 생성 후 환경에서 제거한다(`environment-variables.md` 참조). 기준선 시드에 계정은 없다.
4. author 헬스 확인 후 publish/worker를 기동한다.

### 로컬 개발

- 인프라만 compose로 띄우고 author를 먼저 실행하면 스키마가 생성된다.
- 스키마를 초기화하려면 볼륨을 삭제한 뒤 author를 재기동한다. `flyway clean`은 `clean-disabled=true`로 비활성화되어 있다.

## 기준선 변경 규칙

- 기준선은 최초 등록 전용이다. **이미 등록된 환경에 스키마 변경을 배포하려면** `V{다음번호}__설명.sql` 신규 마이그레이션을 추가한다. 기준선 파일을 수정하면 기존 환경의 체크섬 검증이 실패한다.
- 마이그레이션 SQL에서 Flyway 플레이스홀더(`${...}`)를 쓰지 않는다. 시드 알림 템플릿의 `${key}` 등 치환자와 충돌하므로 `placeholder-replacement=false`로 설정되어 있다.
- PostgreSQL 트랜잭션 DDL 범위 안에서 작성한다. `CREATE INDEX CONCURRENTLY` 처럼 트랜잭션 밖 실행이 필요한 문장은 별도 검토 후 분리한다.
- 시드 데이터 변경(역할·권한·메뉴 등)도 마이그레이션으로 배포한다. 단, 운영 중 관리자가 바꾼 값을 덮어쓰지 않도록 멱등하게 작성한다.

## 감사 로그 LOGGED

- `cms_audit_log`와 `cms_export_download_log`(다운로드 이력·사유)는 LOGGED다. UNLOGGED는 비정상 종료 시 유실되고 물리 복제에서 제외되어 감사 요건과 충돌한다.
- 조회수 이벤트·집계(`cms_content_hit_*`)는 고빈도 적재라 UNLOGGED다. 유실 시 통계 오차로 끝나고, WAL 부담을 줄이는 이점이 크다.
- 파티션 주의: 월별 파티션은 기준선에 미리 생성되어 있다. 파티션을 추가할 때는 부모 테이블과 같은 persistence인지 확인한다.

## 관련 환경 변수

| 변수 | 기본값 | 설명 |
|------|--------|------|
| `CMS_FLYWAY_BASELINE_ON_MIGRATE` | `false` | 비어 있지 않은 DB를 베이스라인으로 받아들일지 여부. 최초 등록 기준선 방식에서는 끈 상태가 기본 |
| `CMS_FLYWAY_BASELINE_VERSION` | `1` | 베이스라인 버전 |

## 적용 확인

빈 PostgreSQL에서 author를 기동해 기준선 적용과 부트스트랩 관리자 생성을 확인하고, 기본 템플릿·공개 메뉴·기본 페이지 시드와 publish 공개 조회·JSON-LD를 확인한다.
