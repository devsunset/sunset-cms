-- V1 베이스라인: CMS 도메인 스키마·시드 (구 backend/sql/00-init.sql 전환, 4단계 Flyway 도입)
-- 적용 후 이 파일은 수정 금지(체크섬 검증). 스키마 변경은 새 마이그레이션(V{n}__*.sql)으로만 한다.
-- 실행 주체: cms-api-author만 migrate, cms-api-publish는 validate 전용, cms-worker는 미실행
-- (docs/operations/database-migration.md). 시드 계정은 없다(최초 관리자는 부트스트랩 환경 변수).
-- 감사 로그(cms_audit_log)·다운로드 이력(cms_export_download_log)은 LOGGED다(유실·복제 제외 방지).
-- 조회수 이벤트·집계(cms_content_hit_*)는 고빈도 적재라 UNLOGGED를 유지한다.
-- 시드 템플릿의 ${...}는 알림 치환자이므로 Flyway placeholder 치환은 비활성(placeholder-replacement=false).
--
-- [최초 설치 RBAC 요약]
--   cms_menu: 사이드바 메뉴 마스터(href, description, match_mode 등).
--   cms_role_permission: API 인가(resource:action). 앱에서 매트릭스 저장 시 재구성 가능.
--   cms_role_menu_access: 역할×메뉴 진입 허용(O/X).
--   cms_role_menu_action: 역할×메뉴 세부(조회·CRUD·엑셀). 시드는 cms_role_permission과 동일 의미로 생성.
-- [최초 설치 Publish 경로(cms_site_node) 요약]
--   루트 path '' → APP_SCREEN / HOME_MAIN(cms-publish 루트 /).
--   자식 path menu1|…|menu5 → APP_SCREEN / MENU1|…|MENU5(프론트 @sunset/cms-pages 레지스트리 키와 일치).
--   하위 발행 콘텐츠 목록은 Publish에서 path prefix 조회 후 해당 섹션 화면으로 렌더한다.
-- 1. 역할 (RBAC). 계층: SUPER_ADMIN > EDITOR > REVIEWER > AUTHOR > VIEWER
-- created_by/updated_by는 cms_user 생성 후에만 참조 가능하므로 FK 없이 컬럼만 정의
CREATE TABLE cms_role (
    role_id VARCHAR(50) PRIMARY KEY,
    label VARCHAR(100) NOT NULL,
    description VARCHAR(255),
        created_at TIMESTAMPTZ DEFAULT NOW(),
        updated_at TIMESTAMPTZ DEFAULT NOW(),
        created_by VARCHAR(50),
        updated_by VARCHAR(50)
);
COMMENT ON TABLE cms_role IS 'RBAC 역할 마스터. 역할 계층(SUPER_ADMIN > EDITOR > REVIEWER > AUTHOR > VIEWER)의 기본 단위';
COMMENT ON COLUMN cms_role.role_id IS '역할 코드(SUPER_ADMIN 등). Spring Security·API 인가용 (PK)';
COMMENT ON COLUMN cms_role.label IS '관리 화면·목록 표시용 한글명';
COMMENT ON COLUMN cms_role.description IS '역할 상세 설명';
COMMENT ON COLUMN cms_role.created_by IS '생성자 사용자 ID(초기 시드 구간은 FK 미연결)';
COMMENT ON COLUMN cms_role.updated_by IS '수정자 사용자 ID(초기 시드 구간은 FK 미연결)';
INSERT INTO cms_role (role_id, label, description)
VALUES ('SUPER_ADMIN', '최고 관리자', '시스템 전체 관리, 사용자/보안 설정'),
    ('EDITOR', '편집자', '콘텐츠 작성·수정·삭제, 승인 요청'),
    ('REVIEWER', '검토자', '콘텐츠 검토, 발행/반려'),
    ('AUTHOR', '작성자', '본인 작성 콘텐츠만 생성·수정'),
    ('VIEWER', '열람자', '읽기 전용');
-- 1b. RBAC: 사이드바 메뉴 정의 + 역할별 리소스·액션 (API 인가와 동일 코드 사용)
CREATE TABLE cms_menu (
    id BIGSERIAL PRIMARY KEY,
    group_label VARCHAR(50) NOT NULL,
    group_sort_order INT NOT NULL DEFAULT 0,
    sort_order INT NOT NULL DEFAULT 0,
    label VARCHAR(100) NOT NULL,
    href VARCHAR(255) NOT NULL,
    icon_key VARCHAR(50) NOT NULL,
    description VARCHAR(500) NOT NULL DEFAULT '',
    enabled BOOLEAN NOT NULL DEFAULT TRUE,
    sidebar_visible BOOLEAN NOT NULL DEFAULT TRUE,
    resource_code VARCHAR(64) NOT NULL,
    required_action VARCHAR(32) NOT NULL,
    match_mode VARCHAR(16) NOT NULL DEFAULT 'EXACT',
    /* 목록 XLSX/CSV 등 내보내기(다운로드) 권한 컬럼을 Action 제어에 노출할지 여부 */
    supports_excel_export BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);
COMMENT ON TABLE cms_menu IS 'Author 사이드바 메뉴. resource_code+required_action은 메뉴별 최소 진입 힌트. 사이드바 노출은 sidebar_visible + cms_role_menu_access';
COMMENT ON COLUMN cms_menu.match_mode IS 'EXACT: href 일치만, PREFIX: 현재 경로가 href로 시작하면 동일 메뉴(하위 경로 포함)';
COMMENT ON COLUMN cms_menu.supports_excel_export IS 'TRUE이면 역할×메뉴 Action 제어에 다운로드(엑셀파일) 항목 표시';
COMMENT ON COLUMN cms_menu.group_label IS '사이드바 메뉴 그룹명(예: 콘텐츠 관리, 자산 관리, 사이트 관리, 시스템 관리)';
COMMENT ON COLUMN cms_menu.group_sort_order IS '그룹 정렬 순서(오름차순)';
COMMENT ON COLUMN cms_menu.sort_order IS '동일 그룹 내 메뉴 정렬 순서(오름차순)';
COMMENT ON COLUMN cms_menu.label IS '메뉴 표시명';
COMMENT ON COLUMN cms_menu.href IS '메뉴 클릭 시 이동 경로';
COMMENT ON COLUMN cms_menu.icon_key IS '프론트 아이콘 식별 키';
COMMENT ON COLUMN cms_menu.description IS '메뉴 설명';
COMMENT ON COLUMN cms_menu.enabled IS '메뉴 활성 여부';
COMMENT ON COLUMN cms_menu.sidebar_visible IS '좌측 사이드바 노출 여부(권한 설정 매트릭스 목록에는 항상 표시)';
COMMENT ON COLUMN cms_menu.resource_code IS '메뉴 진입에 매핑되는 권한 리소스 코드';
COMMENT ON COLUMN cms_menu.required_action IS '메뉴 진입 최소 액션(READ/CREATE 등)';
CREATE TABLE cms_role_permission (
    role_id VARCHAR(50) NOT NULL REFERENCES cms_role(role_id) ON UPDATE CASCADE ON DELETE CASCADE,
    resource_code VARCHAR(64) NOT NULL,
    action VARCHAR(32) NOT NULL,
    PRIMARY KEY (role_id, resource_code, action)
);
COMMENT ON TABLE cms_role_permission IS '역할별 리소스·액션. API @PreAuthorize(@perm.has(...))와 동기화. 관리 화면 매트릭스 저장 시 이 테이블이 재작성될 수 있음';
COMMENT ON COLUMN cms_role_permission.role_id IS '역할 ID(cms_role.role_id)';
COMMENT ON COLUMN cms_role_permission.resource_code IS '인가 리소스 코드';
COMMENT ON COLUMN cms_role_permission.action IS '인가 액션(READ/CREATE/UPDATE/DELETE/EXPORT_EXCEL)';
CREATE INDEX idx_cms_role_perm_role ON cms_role_permission(role_id);
CREATE INDEX idx_cms_role_perm_res ON cms_role_permission(resource_code);
COMMENT ON INDEX idx_cms_role_perm_role IS 'role_id 기준 권한 조회 최적화';
COMMENT ON INDEX idx_cms_role_perm_res IS 'resource_code 기준 권한 조회 최적화';
-- 역할×메뉴 매트릭스 테이블(FK: cms_role, cms_menu). 행 데이터는 아래 cms_role_permission 시드 후 INSERT로 채움
CREATE TABLE cms_role_menu_access (
    role_id VARCHAR(50) NOT NULL REFERENCES cms_role(role_id) ON UPDATE CASCADE ON DELETE CASCADE,
    menu_id BIGINT NOT NULL REFERENCES cms_menu(id) ON DELETE CASCADE,
    allowed BOOLEAN NOT NULL DEFAULT FALSE,
    PRIMARY KEY (role_id, menu_id)
);
COMMENT ON TABLE cms_role_menu_access IS '역할별 메뉴(화면) 진입 허용 — 매트릭스 O/X';
COMMENT ON COLUMN cms_role_menu_access.role_id IS '역할 ID(cms_role.role_id)';
COMMENT ON COLUMN cms_role_menu_access.menu_id IS '메뉴 ID(cms_menu.id)';
COMMENT ON COLUMN cms_role_menu_access.allowed IS '역할의 메뉴 진입 허용 여부';
CREATE INDEX idx_cms_role_menu_access_menu ON cms_role_menu_access(menu_id);
COMMENT ON INDEX idx_cms_role_menu_access_menu IS '메뉴별 접근 가능 역할 조회 최적화';
CREATE TABLE cms_role_menu_action (
    role_id VARCHAR(50) NOT NULL REFERENCES cms_role(role_id) ON UPDATE CASCADE ON DELETE CASCADE,
    menu_id BIGINT NOT NULL REFERENCES cms_menu(id) ON DELETE CASCADE,
    allow_read BOOLEAN NOT NULL DEFAULT FALSE,
    allow_create BOOLEAN NOT NULL DEFAULT FALSE,
    allow_update BOOLEAN NOT NULL DEFAULT FALSE,
    allow_delete BOOLEAN NOT NULL DEFAULT FALSE,
    allow_export BOOLEAN NOT NULL DEFAULT FALSE,
    PRIMARY KEY (role_id, menu_id)
);
COMMENT ON TABLE cms_role_menu_action IS '역할×메뉴 세부: READ/CREATE/UPDATE/DELETE/엑셀(EXPORT_EXCEL 집계). 메뉴 접근이 있을 때만 의미 있음';
COMMENT ON COLUMN cms_role_menu_action.role_id IS '역할 ID(cms_role.role_id)';
COMMENT ON COLUMN cms_role_menu_action.menu_id IS '메뉴 ID(cms_menu.id)';
COMMENT ON COLUMN cms_role_menu_action.allow_read IS '메뉴 기준 조회(READ) 허용';
COMMENT ON COLUMN cms_role_menu_action.allow_create IS '메뉴 기준 생성(CREATE) 허용';
COMMENT ON COLUMN cms_role_menu_action.allow_update IS '메뉴 기준 수정(UPDATE) 허용';
COMMENT ON COLUMN cms_role_menu_action.allow_delete IS '메뉴 기준 삭제(DELETE) 허용';
COMMENT ON COLUMN cms_role_menu_action.allow_export IS '메뉴 기준 다운로드(EXPORT_EXCEL) 허용';
CREATE INDEX idx_cms_role_menu_action_menu ON cms_role_menu_action(menu_id);
COMMENT ON INDEX idx_cms_role_menu_action_menu IS '메뉴별 세부 액션 권한 조회 최적화';
-- ---------------------------------------------------------------------------
-- RBAC 시드: 메뉴 행 → 역할별 권한 → 메뉴 접근/세부 액션(동일 의미)
-- ---------------------------------------------------------------------------
INSERT INTO cms_menu (
        group_label,
        group_sort_order,
        sort_order,
        label,
        href,
        icon_key,
        description,
        enabled,
        sidebar_visible,
        resource_code,
        required_action,
        match_mode,
        supports_excel_export
    )
VALUES -- 홈
    (
        '홈',
        1,
        1,
        '대시보드',
        '/admin',
        'home',
        '운영 핵심 지표(콘텐츠·자산·결재·사용자)를 한눈에 확인합니다.',
        TRUE,
        TRUE,
        'DASHBOARD',
        'READ',
        'EXACT',
        FALSE
    ),
    -- 통계/데이터 (사이드바: 콘텐츠·사용자·발행·자산 통계만)
    (
        '통계/데이터',
        2,
        1,
        '콘텐츠 현황 통계',
        '/admin/stats/content',
        'stats-content',
        '통계를 조회합니다.',
        TRUE,
        TRUE,
        'RBAC_ADMIN',
        'READ',
        'EXACT',
        FALSE
    ),
    (
        '통계/데이터',
        2,
        2,
        '콘텐츠 이용 통계',
        '/admin/stats/content-usage',
        'stats-users',
        '통계를 조회합니다.',
        TRUE,
        TRUE,
        'RBAC_ADMIN',
        'READ',
        'EXACT',
        FALSE
    ),
    (
        '통계/데이터',
        2,
        3,
        '자산 활용 현황',
        '/admin/stats/assets',
        'stats-assets',
        '통계를 조회합니다.',
        TRUE,
        TRUE,
        'RBAC_ADMIN',
        'READ',
        'EXACT',
        FALSE
    ),
    -- 콘텐츠 관리
    (
        '콘텐츠 관리',
        3,
        1,
        '콘텐츠 작성',
        '/admin/content/contents',
        'contents',
        '콘텐츠를 작성하고 관리합니다.',
        TRUE,
        TRUE,
        'CONTENT',
        'READ',
        'PREFIX',
        TRUE
    ),
    (
        '콘텐츠 관리',
        3,
        2,
        '콘텐츠 분류 관리',
        '/admin/content/taxonomy',
        'content-category',
        '콘텐츠 분류를 관리합니다.',
        TRUE,
        TRUE,
        'TAXONOMY',
        'READ',
        'PREFIX',
        FALSE
    ),
    (
        '콘텐츠 관리',
        3,
        6,
        '콘텐츠 템플릿 관리',
        '/admin/content/types',
        'content-type',
        '콘텐츠 템플릿을 관리합니다.',
        TRUE,
        TRUE,
        'RBAC_ADMIN',
        'READ',
        'PREFIX',
        FALSE
    ),
    (
        '콘텐츠 관리',
        3,
        4,
        '콘텐츠 발행·취소 관리',
        '/admin/content/deploy',
        'deploy',
        '콘텐츠 발행 및 발행 취소 신청을 결재합니다.',
        TRUE,
        TRUE,
        'RBAC_ADMIN',
        'READ',
        'EXACT',
        FALSE
    ),
    (
        '콘텐츠 관리',
        3,
        5,
        '결재라인 설정',
        '/admin/content/approvers',
        'inbox-approvers',
        '결재 라인을 설정합니다.',
        TRUE,
        TRUE,
        'CONTENT',
        'READ',
        'EXACT',
        FALSE
    ),
    -- 자산 관리: 사이드바(자산 조회·삭제 관리). 분류 관리 URL은 유지할 수 있으나 사이드바 메뉴에서는 제외 — 운영 DB 갱신 시 menu_id·역할 매핑 마이그레이션 필요
    (
        '자산 관리',
        4,
        1,
        '자산 조회',
        '/admin/assets/list',
        'asset-list',
        '자산을 조회합니다.',
        TRUE,
        TRUE,
        'ASSET_LIST',
        'READ',
        'PREFIX',
        TRUE
    ),
    (
        '자산 관리',
        4,
        2,
        '삭제 관리',
        '/admin/assets/trash',
        'asset-trash',
        '삭제된 자산을 관리합니다.',
        TRUE,
        TRUE,
        'ASSET_TRASH',
        'READ',
        'PREFIX',
        FALSE
    ),
    -- 사이트 관리(메뉴·페이지 관리 제외; 게시물 → 팝업 → 배너 → 태그 → 작성자 순)
    (
        '사이트 관리',
        5,
        1,
        '게시물 관리',
        '/admin/site/posts',
        'site-posts',
        '게시물을 관리합니다.',
        TRUE,
        TRUE,
        'RBAC_ADMIN',
        'READ',
        'EXACT',
        FALSE
    ),
    (
        '사이트 관리',
        5,
        2,
        '팝업 관리',
        '/admin/site/popups',
        'site-popups',
        '팝업을 관리합니다.',
        TRUE,
        TRUE,
        'RBAC_ADMIN',
        'READ',
        'EXACT',
        FALSE
    ),
    (
        '사이트 관리',
        5,
        3,
        '배너 관리',
        '/admin/site/banners',
        'site-banners',
        '배너를 관리합니다.',
        TRUE,
        TRUE,
        'RBAC_ADMIN',
        'READ',
        'EXACT',
        FALSE
    ),
    (
        '사이트 관리',
        5,
        4,
        '태그 관리',
        '/admin/site/tags',
        'site-tags',
        '태그를 관리합니다.',
        TRUE,
        TRUE,
        'TAXONOMY',
        'READ',
        'EXACT',
        FALSE
    ),
    (
        '사이트 관리',
        5,
        5,
        '작성자 관리',
        '/admin/site/authors',
        'site-authors',
        '작성자를 관리합니다.',
        TRUE,
        TRUE,
        'RBAC_ADMIN',
        'READ',
        'EXACT',
        FALSE
    ),
    -- 시스템 관리
    (
        '시스템 관리',
        6,
        1,
        '사용자 관리',
        '/admin/system/users',
        'users',
        '사용자를 관리합니다.',
        TRUE,
        TRUE,
        'USER_ADMIN',
        'READ',
        'PREFIX',
        TRUE
    ),
    (
        '시스템 관리',
        6,
        2,
        '계정 신청 관리',
        '/admin/system/requests',
        'users',
        '비로그인 계정 신청을 검토합니다.',
        TRUE,
        TRUE,
        'ACCOUNT_REQUEST',
        'READ',
        'PREFIX',
        FALSE
    ),
    (
        '시스템 관리',
        6,
        3,
        '권한 관리',
        '/admin/system/rbac/menus',
        'rbac',
        '메뉴·권한을 관리합니다.',
        TRUE,
        TRUE,
        'RBAC_ADMIN',
        'READ',
        'PREFIX',
        FALSE
    ),
    (
        '시스템 관리',
        6,
        4,
        '공통코드 관리',
        '/admin/system/code',
        'common-codes',
        '공통코드를 관리합니다.',
        TRUE,
        TRUE,
        'RBAC_ADMIN',
        'READ',
        'PREFIX',
        FALSE
    ),
    (
        '시스템 관리',
        6,
        5,
        '인박스 템플릿 관리',
        '/admin/system/templates',
        'inbox',
        '인박스 알림 템플릿을 관리합니다.',
        TRUE,
        TRUE,
        'INBOX_TEMPLATE',
        'READ',
        'EXACT',
        TRUE
    ),
    (
        '사이트 관리',
        5,
        6,
        'SEO/GEO 메타 설정',
        '/admin/site/seo-geo-settings',
        'site-pages',
        '사이트 SEO/GEO 메타 정책과 sitemap/robots/ai/llm 설정을 관리합니다.',
        TRUE,
        TRUE,
        'SEO_GEO_SETTINGS',
        'READ',
        'EXACT',
        FALSE
    ),
    -- 로그 관리
    (
        '로그 관리',
        7,
        1,
        '접근 로그 조회',
        '/admin/logs/access',
        'access-log',
        '접근 로그를 조회합니다.',
        TRUE,
        TRUE,
        'AUDIT_LOG',
        'READ',
        'EXACT',
        TRUE
    ),
    (
        '로그 관리',
        7,
        2,
        '작업 로그 조회',
        '/admin/logs/audit-logs',
        'audit',
        '작업 로그를 조회합니다.',
        TRUE,
        TRUE,
        'AUDIT_LOG',
        'READ',
        'PREFIX',
        TRUE
    ),
    (
        '로그 관리',
        7,
        3,
        '다운로드 사유 관리',
        '/admin/logs/export-download-logs',
        'download',
        '다운로드 이력을 조회합니다.',
        TRUE,
        TRUE,
        'DOWNLOAD_EXPORT_LOG',
        'READ',
        'PREFIX',
        TRUE
    ),
    -- 인박스
    (
        '인박스',
        8,
        1,
        '인박스 조회',
        '/admin/notifications',
        'inbox',
        '알림을 조회합니다.',
        TRUE,
        TRUE,
        'INBOX',
        'READ',
        'EXACT',
        TRUE
    );
-- 역할별 권한 시드 (기존 hasRole / hasAnyRole 동작과 동일하게 맞춤)
-- SUPER_ADMIN: 전 리소스 전 액션
INSERT INTO cms_role_permission (role_id, resource_code, action)
SELECT r.role_id,
    v.resource_code,
    v.action
FROM cms_role r
    CROSS JOIN (
        SELECT *
        FROM (
                VALUES ('DASHBOARD', 'READ'),
                    ('CONTENT', 'READ'),
                    ('CONTENT', 'CREATE'),
                    ('CONTENT', 'UPDATE'),
                    ('CONTENT', 'DELETE'),
                    ('CONTENT', 'EXPORT_EXCEL'),
                    ('ASSET', 'READ'),
                    ('ASSET', 'CREATE'),
                    ('ASSET', 'UPDATE'),
                    ('ASSET', 'DELETE'),
                    ('ASSET', 'EXPORT_EXCEL'),
                    ('ASSET_DAM', 'READ'),
                    ('ASSET_LIST', 'READ'),
                    ('ASSET_LIST', 'EXPORT_EXCEL'),
                    ('ASSET_EDIT', 'READ'),
                    ('ASSET_EDIT', 'CREATE'),
                    ('ASSET_EDIT', 'UPDATE'),
                    ('ASSET_TRASH', 'READ'),
                    ('ASSET_TRASH', 'UPDATE'),
                    ('ASSET_TRASH', 'DELETE'),
                    ('ASSET_VERSION', 'READ'),
                    ('ASSET_VERSION', 'CREATE'),
                    ('ASSET_VERSION', 'UPDATE'),
                    ('ASSET_CATEGORY', 'READ'),
                    ('ASSET_CATEGORY', 'CREATE'),
                    ('ASSET_CATEGORY', 'UPDATE'),
                    ('ASSET_CATEGORY', 'DELETE'),
                    ('AUDIT_LOG', 'READ'),
                    ('AUDIT_LOG', 'EXPORT_EXCEL'),
                    ('USER_ADMIN', 'READ'),
                    ('USER_ADMIN', 'CREATE'),
                    ('USER_ADMIN', 'UPDATE'),
                    ('USER_ADMIN', 'DELETE'),
                    ('USER_ADMIN', 'EXPORT_EXCEL'),
                    ('GROUP_COMPANY', 'READ'),
                    ('GROUP_COMPANY', 'CREATE'),
                    ('GROUP_COMPANY', 'UPDATE'),
                    ('RBAC_ADMIN', 'READ'),
                    ('RBAC_ADMIN', 'CREATE'),
                    ('RBAC_ADMIN', 'UPDATE'),
                    ('RBAC_ADMIN', 'DELETE'),
                    ('RBAC_ADMIN', 'EXPORT_EXCEL'),
                    ('TAXONOMY', 'READ'),
                    ('TAXONOMY', 'CREATE'),
                    ('TAXONOMY', 'UPDATE'),
                    ('TAXONOMY', 'DELETE'),
                    ('INBOX', 'READ'),
                    ('INBOX', 'EXPORT_EXCEL'),
                    ('INBOX_TEMPLATE', 'READ'),
                    ('DOWNLOAD_EXPORT_LOG', 'READ'),
                    ('DOWNLOAD_EXPORT_LOG', 'EXPORT_EXCEL'),
                    ('ACCOUNT_REQUEST', 'READ'),
                    ('ACCOUNT_REQUEST', 'UPDATE'),
                    ('ACCOUNT_REQUEST', 'EXPORT_EXCEL'),
                    ('ASSET_COMPLIANCE', 'READ'),
                    ('ASSET_COMPLIANCE', 'UPDATE')
            ) AS t(resource_code, action)
    ) AS v(resource_code, action)
WHERE r.role_id = 'SUPER_ADMIN';
-- EDITOR
INSERT INTO cms_role_permission (role_id, resource_code, action)
SELECT r.role_id,
    v.resource_code,
    v.action
FROM cms_role r
    CROSS JOIN (
        SELECT *
        FROM (
                VALUES ('DASHBOARD', 'READ'),
                    ('CONTENT', 'READ'),
                    ('CONTENT', 'CREATE'),
                    ('CONTENT', 'UPDATE'),
                    ('CONTENT', 'DELETE'),
                    ('CONTENT', 'EXPORT_EXCEL'),
                    ('INBOX', 'READ'),
                    ('INBOX', 'EXPORT_EXCEL'),
                    ('ASSET', 'READ'),
                    ('ASSET', 'CREATE'),
                    ('ASSET', 'EXPORT_EXCEL'),
                    ('ASSET_DAM', 'READ'),
                    ('ASSET_LIST', 'READ'),
                    ('ASSET_LIST', 'EXPORT_EXCEL'),
                    ('ASSET_EDIT', 'READ'),
                    ('ASSET_EDIT', 'CREATE'),
                    ('ASSET_EDIT', 'UPDATE'),
                    ('ASSET_TRASH', 'READ'),
                    ('ASSET_TRASH', 'UPDATE'),
                    ('ASSET_VERSION', 'READ'),
                    ('ASSET_VERSION', 'CREATE'),
                    ('ASSET_VERSION', 'UPDATE')
            ) AS t(resource_code, action)
    ) AS v(resource_code, action)
WHERE r.role_id = 'EDITOR';
-- REVIEWER (Storage: 다운로드만 — 업로드는 SUPER_ADMIN/EDITOR/AUTHOR)
INSERT INTO cms_role_permission (role_id, resource_code, action)
SELECT r.role_id,
    v.resource_code,
    v.action
FROM cms_role r
    CROSS JOIN (
        SELECT *
        FROM (
                VALUES ('DASHBOARD', 'READ'),
                    ('CONTENT', 'READ'),
                    ('CONTENT', 'UPDATE'),
                    ('CONTENT', 'EXPORT_EXCEL'),
                    ('INBOX', 'READ'),
                    ('INBOX', 'EXPORT_EXCEL'),
                    ('ASSET', 'READ'),
                    ('ASSET_DAM', 'READ'),
                    ('ASSET_LIST', 'READ'),
                    ('ASSET_TRASH', 'READ'),
                    ('ASSET_VERSION', 'READ'),
                    ('ASSET_COMPLIANCE', 'READ'),
                    ('ASSET_COMPLIANCE', 'UPDATE')
            ) AS t(resource_code, action)
    ) AS v(resource_code, action)
WHERE r.role_id = 'REVIEWER';
-- AUTHOR
INSERT INTO cms_role_permission (role_id, resource_code, action)
SELECT r.role_id,
    v.resource_code,
    v.action
FROM cms_role r
    CROSS JOIN (
        SELECT *
        FROM (
                VALUES ('DASHBOARD', 'READ'),
                    ('CONTENT', 'READ'),
                    ('CONTENT', 'CREATE'),
                    ('CONTENT', 'UPDATE'),
                    ('CONTENT', 'DELETE'),
                    ('CONTENT', 'EXPORT_EXCEL'),
                    ('INBOX', 'READ'),
                    ('INBOX', 'EXPORT_EXCEL'),
                    ('ASSET', 'READ'),
                    ('ASSET', 'CREATE'),
                    ('ASSET_DAM', 'READ'),
                    ('ASSET_LIST', 'READ'),
                    ('ASSET_LIST', 'EXPORT_EXCEL'),
                    ('ASSET_EDIT', 'READ'),
                    ('ASSET_EDIT', 'CREATE'),
                    ('ASSET_TRASH', 'READ'),
                    ('ASSET_VERSION', 'READ'),
                    ('ASSET_VERSION', 'CREATE'),
                    ('ASSET_VERSION', 'UPDATE')
            ) AS t(resource_code, action)
    ) AS v(resource_code, action)
WHERE r.role_id = 'AUTHOR';
-- VIEWER
INSERT INTO cms_role_permission (role_id, resource_code, action)
SELECT r.role_id,
    v.resource_code,
    v.action
FROM cms_role r
    CROSS JOIN (
        SELECT *
        FROM (
                VALUES ('DASHBOARD', 'READ'),
                    ('CONTENT', 'READ'),
                    ('CONTENT', 'EXPORT_EXCEL'),
                    ('INBOX', 'READ'),
                    ('INBOX', 'EXPORT_EXCEL'),
                    ('ASSET', 'READ'),
                    ('ASSET_DAM', 'READ'),
                    ('ASSET_LIST', 'READ'),
                    ('ASSET_VERSION', 'READ')
            ) AS t(resource_code, action)
    ) AS v(resource_code, action)
WHERE r.role_id = 'VIEWER';
-- SEO/GEO 설정 권한: 시스템 관리자 전용
INSERT INTO cms_role_permission (role_id, resource_code, action)
VALUES ('SUPER_ADMIN', 'SEO_GEO_SETTINGS', 'READ'),
    ('SUPER_ADMIN', 'SEO_GEO_SETTINGS', 'UPDATE');
-- Publish 캐시 운영 메뉴(사이트 관리)
UPDATE cms_menu
SET group_label = '사이트 관리',
    group_sort_order = 5,
    sort_order = 7,
    label = '캐시 운영',
    icon_key = 'rbac',
    description = 'Publish 공개 콘텐츠 캐시 무효화 및 운영 작업을 수행합니다.',
    enabled = TRUE,
    sidebar_visible = TRUE,
    resource_code = 'RBAC_ADMIN',
    required_action = 'READ',
    match_mode = 'EXACT',
    supports_excel_export = FALSE
WHERE href = '/admin/site/cache';

INSERT INTO cms_menu (
        group_label,
        group_sort_order,
        sort_order,
        label,
        href,
        icon_key,
        description,
        enabled,
        sidebar_visible,
        resource_code,
        required_action,
        match_mode,
        supports_excel_export
    )
SELECT '사이트 관리',
    5,
    7,
    '캐시 운영',
    '/admin/site/cache',
    'rbac',
    'Publish 공개 콘텐츠 캐시 무효화 및 운영 작업을 수행합니다.',
    TRUE,
    TRUE,
    'RBAC_ADMIN',
    'READ',
    'EXACT',
    FALSE
WHERE NOT EXISTS (
        SELECT 1
        FROM cms_menu
        WHERE href = '/admin/site/cache'
    );

-- Publish 검색 인덱스 운영 메뉴(사이트 관리)
UPDATE cms_menu
SET group_label = '사이트 관리',
    group_sort_order = 5,
    sort_order = 8,
    label = '검색 운영',
    icon_key = 'download',
    description = 'Publish 검색 인덱스 재색인 및 운영 작업을 수행합니다.',
    enabled = TRUE,
    sidebar_visible = TRUE,
    resource_code = 'RBAC_ADMIN',
    required_action = 'READ',
    match_mode = 'EXACT',
    supports_excel_export = FALSE
WHERE href = '/admin/site/search-index';

INSERT INTO cms_menu (
        group_label,
        group_sort_order,
        sort_order,
        label,
        href,
        icon_key,
        description,
        enabled,
        sidebar_visible,
        resource_code,
        required_action,
        match_mode,
        supports_excel_export
    )
SELECT '사이트 관리',
    5,
    8,
    '검색 운영',
    '/admin/site/search-index',
    'download',
    'Publish 검색 인덱스 재색인 및 운영 작업을 수행합니다.',
    TRUE,
    TRUE,
    'RBAC_ADMIN',
    'READ',
    'EXACT',
    FALSE
WHERE NOT EXISTS (
        SELECT 1
        FROM cms_menu
        WHERE href = '/admin/site/search-index'
    );

-- ---------------------------------------------------------------------------
-- Publish 검색 인덱스 수동 재색인 이력
-- ---------------------------------------------------------------------------
CREATE TABLE cms_publish_search_reindex_history (
    id BIGSERIAL PRIMARY KEY,
    recreate_index BOOLEAN NOT NULL DEFAULT TRUE,
    success BOOLEAN NOT NULL,
    total_published BIGINT NOT NULL DEFAULT 0,
    indexed_count BIGINT NOT NULL DEFAULT 0,
    failed_count BIGINT NOT NULL DEFAULT 0,
    elapsed_ms BIGINT NOT NULL DEFAULT 0,
    requested_by VARCHAR(50),
    error_message VARCHAR(1000),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
COMMENT ON TABLE cms_publish_search_reindex_history IS 'Publish 검색 인덱스 수동 재색인 실행 이력';
COMMENT ON COLUMN cms_publish_search_reindex_history.recreate_index IS '인덱스 재생성 후 실행 여부';
COMMENT ON COLUMN cms_publish_search_reindex_history.success IS '재색인 실행 성공 여부';
COMMENT ON COLUMN cms_publish_search_reindex_history.total_published IS '실행 시점 전체 PUBLISHED 콘텐츠 수';
COMMENT ON COLUMN cms_publish_search_reindex_history.indexed_count IS '성공적으로 색인된 콘텐츠 수';
COMMENT ON COLUMN cms_publish_search_reindex_history.failed_count IS '색인 실패 콘텐츠 수';
COMMENT ON COLUMN cms_publish_search_reindex_history.elapsed_ms IS '실행 소요 시간(ms)';
COMMENT ON COLUMN cms_publish_search_reindex_history.requested_by IS '실행 사용자 ID(cms_user.userid)';
COMMENT ON COLUMN cms_publish_search_reindex_history.error_message IS '실패 시 에러 메시지';
CREATE INDEX idx_cms_publish_search_reindex_history_created_at ON cms_publish_search_reindex_history (created_at DESC, id DESC);
COMMENT ON INDEX idx_cms_publish_search_reindex_history_created_at IS '최근 재색인 실행 이력 조회 최적화';
-- 메뉴 접근·세부 액션: 아래 두 INSERT는 **현재 cms_menu 전 행**을 대상으로 한다(CROSS JOIN).
-- 사이드바 메뉴를 추가·삭제·순서 변경한 경우 별도의 menu_id 나열 시드가 필요 없고, 이 블록이 항상 그때그때의 메뉴와 정합된다.
-- 접근 허용(allowed)은 각 메뉴의 resource_code + required_action이 해당 역할의 cms_role_permission에 존재하는지로 결정된다.
-- 메뉴 접근: 해당 메뉴의 resource_code + required_action 조합이 cms_role_permission에 있으면 TRUE
INSERT INTO cms_role_menu_access (role_id, menu_id, allowed)
SELECT r.role_id,
    m.id,
    EXISTS (
        SELECT 1
        FROM cms_role_permission p
        WHERE p.role_id = r.role_id
            AND p.resource_code = m.resource_code
            AND p.action = m.required_action
    )
FROM cms_role r
    CROSS JOIN cms_menu m;
-- 세부 액션: 메뉴의 resource_code 기준으로 cms_role_permission의 READ/CREATE/…/EXPORT_EXCEL 존재 여부를 플래그로 복제
INSERT INTO cms_role_menu_action (
        role_id,
        menu_id,
        allow_read,
        allow_create,
        allow_update,
        allow_delete,
        allow_export
    )
SELECT r.role_id,
    m.id,
    EXISTS (
        SELECT 1
        FROM cms_role_permission p
        WHERE p.role_id = r.role_id
            AND p.resource_code = m.resource_code
            AND p.action = 'READ'
    ),
    EXISTS (
        SELECT 1
        FROM cms_role_permission p
        WHERE p.role_id = r.role_id
            AND p.resource_code = m.resource_code
            AND p.action = 'CREATE'
    ),
    EXISTS (
        SELECT 1
        FROM cms_role_permission p
        WHERE p.role_id = r.role_id
            AND p.resource_code = m.resource_code
            AND p.action = 'UPDATE'
    ),
    EXISTS (
        SELECT 1
        FROM cms_role_permission p
        WHERE p.role_id = r.role_id
            AND p.resource_code = m.resource_code
            AND p.action = 'DELETE'
    ),
    EXISTS (
        SELECT 1
        FROM cms_role_permission p
        WHERE p.role_id = r.role_id
            AND p.resource_code = m.resource_code
            AND p.action = 'EXPORT_EXCEL'
    )
FROM cms_role r
    CROSS JOIN cms_menu m;
-- 2-1. 공통 코드 그룹/상세 (신규: 계층·cascading select·확장 필드/권한 격리)
CREATE TABLE cms_common_code_group (
    id BIGSERIAL PRIMARY KEY,
    group_key VARCHAR(50) NOT NULL,
    group_name VARCHAR(100) NOT NULL,
    description VARCHAR(500),
    code_division VARCHAR(20) NOT NULL DEFAULT 'GENERAL',
    system_only BOOLEAN NOT NULL DEFAULT FALSE,
    enabled BOOLEAN NOT NULL DEFAULT TRUE,
    sort_order INT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE (group_key),
    CONSTRAINT ck_cms_common_code_group_key_format CHECK (group_key ~ '^[A-Z_]{1,49}$'),
    CONSTRAINT ck_cms_common_code_group_code_division CHECK (code_division IN ('GENERAL', 'CONTENT_TYPE', 'SYSTEM')),
    CONSTRAINT ck_cms_common_code_group_division_system_only CHECK (
        (code_division = 'SYSTEM' AND system_only = TRUE)
        OR (code_division <> 'SYSTEM' AND system_only = FALSE)
    )
);
COMMENT ON TABLE cms_common_code_group IS '공통코드 그룹(1:N). group_key로 API/화면에서 그룹 식별. system_only=TRUE인 그룹/코드는 시스템 관리자 전용(일반 사용자 미노출)';
COMMENT ON COLUMN cms_common_code_group.group_key IS '그룹 키(대문자 영문/밑줄만). 예: AREA_CODE, JOB_TYPE. 예약 키: TENANT_GROUP(계정/사용자 테넌트), ASSET_TENANT_GROUP(자산 DAM 저장소 테넌트)';
COMMENT ON COLUMN cms_common_code_group.group_name IS '그룹 표시명(한글 등)';
COMMENT ON COLUMN cms_common_code_group.description IS '그룹 설명';
COMMENT ON COLUMN cms_common_code_group.code_division IS '코드 구분(GENERAL/CONTENT_TYPE/SYSTEM). SYSTEM이면 system_only=TRUE로 고정';
COMMENT ON COLUMN cms_common_code_group.system_only IS 'TRUE면 시스템 관리자 전용(일반 사용자 조회/수정 불가)';
COMMENT ON COLUMN cms_common_code_group.enabled IS '사용 여부';
COMMENT ON COLUMN cms_common_code_group.sort_order IS '그룹 정렬 순서';
COMMENT ON CONSTRAINT ck_cms_common_code_group_key_format ON cms_common_code_group IS 'group_key 형식 제약: 대문자 영문/밑줄만, 1~49자';
COMMENT ON CONSTRAINT ck_cms_common_code_group_code_division ON cms_common_code_group IS 'code_division 허용 값 제약(GENERAL/CONTENT_TYPE/SYSTEM)';
COMMENT ON CONSTRAINT ck_cms_common_code_group_division_system_only ON cms_common_code_group IS 'SYSTEM 구분일 때만 system_only=TRUE 허용(일관성 제약)';
CREATE INDEX idx_common_code_group_enabled_sort ON cms_common_code_group (enabled, sort_order, id);
COMMENT ON INDEX idx_common_code_group_enabled_sort IS '그룹 활성/정렬 순서 기준 조회 최적화';
CREATE TABLE cms_common_code_item (
    id BIGSERIAL PRIMARY KEY,
    group_id BIGINT NOT NULL REFERENCES cms_common_code_group(id),
    parent_id BIGINT REFERENCES cms_common_code_item(id),
    code VARCHAR(50) NOT NULL,
    name VARCHAR(100) NOT NULL,
    description VARCHAR(500),
    attr1 VARCHAR(200),
    attr2 VARCHAR(200),
    attr3 VARCHAR(200),
    attr4 VARCHAR(200),
    attr5 VARCHAR(200),
    attr6 VARCHAR(200),
    attr7 VARCHAR(200),
    code_division VARCHAR(20) NOT NULL DEFAULT 'GENERAL',
    system_only BOOLEAN NOT NULL DEFAULT FALSE,
    enabled BOOLEAN NOT NULL DEFAULT TRUE,
    sort_order INT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE (group_id, code),
    CONSTRAINT ck_cms_common_code_item_code_format CHECK (code ~ '^[A-Z_]{1,49}$'),
    CONSTRAINT ck_cms_common_code_item_code_division CHECK (code_division IN ('GENERAL', 'CONTENT_TYPE', 'SYSTEM')),
    CONSTRAINT ck_cms_common_code_item_division_system_only CHECK (
        (code_division = 'SYSTEM' AND system_only = TRUE)
        OR (code_division <> 'SYSTEM' AND system_only = FALSE)
    )
);
COMMENT ON TABLE cms_common_code_item IS '공통코드 상세. parent_id로 무한 계층(트리) 구성. attr1~7 확장 필드 제공. system_only=TRUE면 시스템 관리자 전용(일반 사용자 미노출)';
COMMENT ON COLUMN cms_common_code_item.group_id IS '소속 그룹 ID(cms_common_code_group.id)';
COMMENT ON COLUMN cms_common_code_item.parent_id IS '부모 코드 ID(자기참조). NULL이면 루트. cascading select의 상위 선택값';
COMMENT ON COLUMN cms_common_code_item.code IS '그룹 내 코드값(유니크). 대문자 영문/_만 허용';
COMMENT ON COLUMN cms_common_code_item.name IS '코드 표시명';
COMMENT ON COLUMN cms_common_code_item.description IS '코드 설명';
COMMENT ON COLUMN cms_common_code_item.attr1 IS '확장 필드 1(화면/업무별 보조 값)';
COMMENT ON COLUMN cms_common_code_item.attr2 IS '확장 필드 2(화면/업무별 보조 값)';
COMMENT ON COLUMN cms_common_code_item.attr3 IS '확장 필드 3(화면/업무별 보조 값)';
COMMENT ON COLUMN cms_common_code_item.attr4 IS '확장 필드 4(화면/업무별 보조 값)';
COMMENT ON COLUMN cms_common_code_item.attr5 IS '확장 필드 5(화면/업무별 보조 값)';
COMMENT ON COLUMN cms_common_code_item.attr6 IS '확장 필드 6(예비)';
COMMENT ON COLUMN cms_common_code_item.attr7 IS '확장 필드 7(예비)';
COMMENT ON COLUMN cms_common_code_item.code_division IS '코드 구분(GENERAL/CONTENT_TYPE/SYSTEM). SYSTEM이면 system_only=TRUE로 고정';
COMMENT ON COLUMN cms_common_code_item.system_only IS 'TRUE면 시스템 관리자 전용(일반 사용자 조회/수정 불가)';
COMMENT ON COLUMN cms_common_code_item.enabled IS '사용 여부';
COMMENT ON COLUMN cms_common_code_item.sort_order IS '동일 레벨(동일 group_id + parent_id) 내 정렬 순서';
COMMENT ON CONSTRAINT ck_cms_common_code_item_code_format ON cms_common_code_item IS 'code 형식 제약: 대문자 영문/_만, 최대 49자';
COMMENT ON CONSTRAINT ck_cms_common_code_item_code_division ON cms_common_code_item IS 'code_division 허용 값 제약(GENERAL/CONTENT_TYPE/SYSTEM)';
COMMENT ON CONSTRAINT ck_cms_common_code_item_division_system_only ON cms_common_code_item IS 'SYSTEM 구분일 때만 system_only=TRUE 허용(일관성 제약)';
CREATE INDEX idx_common_code_item_group_parent_sort ON cms_common_code_item (group_id, parent_id, sort_order, id);
COMMENT ON INDEX idx_common_code_item_group_parent_sort IS 'cascading select(children 조회) 및 동일 레벨 정렬 최적화';
CREATE INDEX idx_common_code_item_group_enabled ON cms_common_code_item (group_id, enabled);
COMMENT ON INDEX idx_common_code_item_group_enabled IS '그룹별 활성 코드 조회 최적화';
CREATE INDEX idx_common_code_item_system_only ON cms_common_code_item (system_only);
COMMENT ON INDEX idx_common_code_item_system_only IS '권한 격리(system_only) 필터링 최적화';
-- 테넌트(레거시 category=GROUP 대체) 초기 데이터 — 업종 예시 없이 가상 분할 그룹(ALPHA~EPSILON)만 시드
-- - TENANT_GROUP: 사용자(cms_user.group_id)·계정 신청 등 계정/권한 테넌트(예약 group_key)
-- - ASSET_TENANT_GROUP: 자산(cms_asset.group_id)·DAM 저장소·업로드 경로 전용. code/name/sort는 TENANT_GROUP과 동일 시드로 맞추되 항목 ID는 별도.
-- - 실제 테넌트 값은 cms_common_code_item(루트: parent_id IS NULL)로 관리한다.
-- - group_key는 대문자 영문/밑줄만 허용, code는 대문자 영문/_만 허용(서비스/화면 검증 + DB CHECK 동일 적용)
INSERT INTO cms_common_code_group (
        group_key,
        group_name,
        description,
        code_division,
        system_only,
        enabled,
        sort_order
    )
VALUES (
        'TENANT_GROUP',
        '가상 테넌트 그룹',
        '계정·권한 기준 테넌트(cms_user 등). 시드 코드는 ALPHA~EPSILON 예시.',
        'GENERAL',
        FALSE,
        TRUE,
        0
    );
INSERT INTO cms_common_code_item (
        group_id,
        parent_id,
        code,
        name,
        description,
        code_division,
        system_only,
        enabled,
        sort_order
    )
SELECT g.id,
    NULL,
    v.code,
    v.name,
    NULL,
    'GENERAL',
    FALSE,
    TRUE,
    v.sort_order
FROM (
        VALUES ('ALPHA', '알파', 1),
            ('BETA', '베타', 2),
            ('GAMMA', '감마', 3),
            ('DELTA', '델타', 4),
            ('EPSILON', '엡실론', 5)
    ) AS v(code, name, sort_order)
    JOIN cms_common_code_group g ON g.group_key = 'TENANT_GROUP';
INSERT INTO cms_common_code_group (
        group_key,
        group_name,
        description,
        code_division,
        system_only,
        enabled,
        sort_order
    )
VALUES (
        'ASSET_TENANT_GROUP',
        '자산 저장소 그룹',
        'DAM 자산·파일 경로 테넌트(cms_asset.group_id). 계정 테넌트(TENANT_GROUP)와 code는 동기화하되 항목 ID는 별도.',
        'GENERAL',
        FALSE,
        TRUE,
        10
    );
INSERT INTO cms_common_code_item (
        group_id,
        parent_id,
        code,
        name,
        description,
        code_division,
        system_only,
        enabled,
        sort_order
    )
SELECT g.id,
    NULL,
    v.code,
    v.name,
    NULL,
    'GENERAL',
    FALSE,
    TRUE,
    v.sort_order
FROM (
        VALUES ('ALPHA', '알파', 1),
            ('BETA', '베타', 2),
            ('GAMMA', '감마', 3),
            ('DELTA', '델타', 4),
            ('EPSILON', '엡실론', 5)
    ) AS v(code, name, sort_order)
    JOIN cms_common_code_group g ON g.group_key = 'ASSET_TENANT_GROUP';
-- 3. 사용자 (프로필·역할 확장)
-- 3-a. 부서(계층 구조)
CREATE TABLE cms_department (
    id BIGSERIAL PRIMARY KEY,
    parent_id BIGINT REFERENCES cms_department(id) ON DELETE
    SET NULL,
        dept_code VARCHAR(50) UNIQUE NOT NULL,
        dept_name VARCHAR(100) NOT NULL,
        enabled BOOLEAN NOT NULL DEFAULT TRUE,
        sort_order INT NOT NULL DEFAULT 0,
        created_at TIMESTAMPTZ DEFAULT NOW(),
        updated_at TIMESTAMPTZ DEFAULT NOW(),
        created_by VARCHAR(50),
        updated_by VARCHAR(50)
);
COMMENT ON TABLE cms_department IS '부서 마스터. parent_id로 계층(상속) 구조 구성';
COMMENT ON COLUMN cms_department.parent_id IS '상위 부서 ID(자기참조). NULL이면 최상위';
COMMENT ON COLUMN cms_department.dept_code IS '부서 코드(유일). 외부 연계/식별용';
COMMENT ON COLUMN cms_department.dept_name IS '부서명(표시용)';
COMMENT ON COLUMN cms_department.enabled IS '사용 여부';
COMMENT ON COLUMN cms_department.sort_order IS '동일 레벨 내 정렬 순서';
CREATE INDEX idx_cms_department_parent_sort ON cms_department (parent_id, sort_order, id);
COMMENT ON INDEX idx_cms_department_parent_sort IS '부서 트리/정렬 조회 최적화';
CREATE INDEX idx_cms_department_enabled ON cms_department (enabled);
COMMENT ON INDEX idx_cms_department_enabled IS '활성 부서 조회 최적화';
-- 3-a-1. 부서 기초 데이터(테스트)
INSERT INTO cms_department (
        parent_id,
        dept_code,
        dept_name,
        enabled,
        sort_order,
        created_at,
        updated_at
    )
VALUES (NULL, 'TEST', '테스트부서', TRUE, 0, NOW(), NOW());
CREATE TABLE cms_user (
    userid VARCHAR(50) PRIMARY KEY,
    username VARCHAR(100),
    password VARCHAR(255) NOT NULL,
    -- BCrypt(pepper+비밀번호) 해시
    email VARCHAR(255) UNIQUE,
    account_status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
    -- ACTIVE, DORMANT, SUSPENDED, WITHDRAWN, LOCKED
    failed_login_count INT NOT NULL DEFAULT 0,
    -- ACTIVE 계정 비밀번호 오류 누적; 성공 로그인·ACTIVE 복귀 시 0
    must_change_password BOOLEAN NOT NULL DEFAULT FALSE,
    -- 관리자 임시 비밀번호 발급 후 최초 로그인 시 변경 강제
    last_login_at TIMESTAMPTZ,
    valid_from TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    -- 계정 사용 시작일시 (기본: 생성 시점)
    valid_until TIMESTAMPTZ NOT NULL DEFAULT '9999-12-31',
    -- 계정 사용 종료일시 (기본: 무기한, 9999-12-31)
    department_id BIGINT REFERENCES cms_department(id),
    group_id BIGINT REFERENCES cms_common_code_item(id),
    -- SUPER_ADMIN은 NULL; 테넌트 행은 group_key=TENANT_GROUP
    phone VARCHAR(50),
    timezone VARCHAR(50) DEFAULT 'Asia/Seoul',
    locale VARCHAR(10) DEFAULT 'ko',
    role_id VARCHAR(50) NOT NULL REFERENCES cms_role(role_id) ON UPDATE CASCADE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    created_by VARCHAR(50) REFERENCES cms_user(userid) ON UPDATE CASCADE,
    updated_by VARCHAR(50) REFERENCES cms_user(userid) ON UPDATE CASCADE
);
-- cms_user.department_id → cms_department 와 순환: 부서 행의 created_by/updated_by → cms_user FK 는 user 테이블 생성 뒤에만 부여 가능.
ALTER TABLE cms_department
    ADD CONSTRAINT fk_cms_department_created_by FOREIGN KEY (created_by) REFERENCES cms_user(userid) ON UPDATE CASCADE;
ALTER TABLE cms_department
    ADD CONSTRAINT fk_cms_department_updated_by FOREIGN KEY (updated_by) REFERENCES cms_user(userid) ON UPDATE CASCADE;
COMMENT ON TABLE cms_user IS 'CMS 관리자 계정/프로필/계정상태 저장. 역할(cms_role)과 1:N 관계';
COMMENT ON COLUMN cms_user.account_status IS 'ACTIVE, DORMANT, SUSPENDED, WITHDRAWN, LOCKED(비밀번호 실패 횟수 초과 시 시스템 설정)';
COMMENT ON COLUMN cms_user.failed_login_count IS '비밀번호 검증 실패 누적(ACTIVE일 때만 증가). 잠금 해제·성공 로그인 시 0';
COMMENT ON COLUMN cms_user.must_change_password IS 'TRUE: 임시 비밀번호로 로그인 후 비밀번호 변경 완료까지 일반 API 차단';
COMMENT ON COLUMN cms_user.password IS 'BCrypt(pepper+비밀번호) 해시';
COMMENT ON COLUMN cms_user.userid IS '로그인 ID(PK, 유일)';
COMMENT ON COLUMN cms_user.username IS '표시명(화면용 사용자명)';
COMMENT ON COLUMN cms_user.email IS '사용자 이메일(유일, nullable)';
COMMENT ON COLUMN cms_user.role_id IS '역할 ID(cms_role.role_id)';
COMMENT ON COLUMN cms_user.valid_from IS '계정 사용 시작 시각';
COMMENT ON COLUMN cms_user.valid_until IS '계정 사용 종료 시각';
COMMENT ON COLUMN cms_user.last_login_at IS '마지막 로그인 시각';
COMMENT ON COLUMN cms_user.department_id IS '부서 ID(cms_department.id). 부서명/코드는 조인으로 조회';
CREATE INDEX idx_user_role ON cms_user(role_id);
CREATE INDEX idx_user_account_status ON cms_user(account_status);
COMMENT ON INDEX idx_user_role IS '역할 기준 사용자 목록/통계 조회 최적화';
COMMENT ON INDEX idx_user_account_status IS '계정 상태 기준 사용자 조회 최적화';
-- 2-a. 사용자–그룹 다중 매핑(멤버십). cms_user.group_id와 병행 가능(레거시·기본값 동기화용).
CREATE TABLE cms_user_group (
    user_id VARCHAR(50) NOT NULL REFERENCES cms_user(userid) ON DELETE CASCADE ON UPDATE CASCADE,
    group_id BIGINT NOT NULL REFERENCES cms_common_code_item(id) ON DELETE CASCADE,
    is_default BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    PRIMARY KEY (user_id, group_id)
);
COMMENT ON TABLE cms_user_group IS '사용자×그룹 소속 멤버십. 다중 그룹 허용. 자산 테넌트·업로드 허용 그룹 판별에 사용';
COMMENT ON COLUMN cms_user_group.user_id IS '사용자 로그인 ID(cms_user.userid)';
COMMENT ON COLUMN cms_user_group.group_id IS '그룹(테넌트) ID — cms_common_code_item.id WHERE group_key=TENANT_GROUP';
COMMENT ON COLUMN cms_user_group.is_default IS 'TRUE: 기본 활성 그룹(사용자당 최대 1개 권장). 자산 업로드 기본값 등';
COMMENT ON COLUMN cms_user_group.created_at IS '멤버십 생성 시각';
CREATE UNIQUE INDEX uq_cms_user_group_one_default ON cms_user_group (user_id)
WHERE is_default = TRUE;
COMMENT ON INDEX uq_cms_user_group_one_default IS '사용자당 기본 그룹 최대 1개';
CREATE INDEX idx_cms_user_group_group ON cms_user_group(group_id);
COMMENT ON INDEX idx_cms_user_group_group IS '그룹별 소속 사용자 조회 최적화';
-- 2-a-2. 비로그인 계정 신청 (관리자 승인 시 cms_user 생성)
CREATE TABLE cms_account_request (
    id BIGSERIAL PRIMARY KEY,
    status VARCHAR(20) NOT NULL DEFAULT 'PENDING',
    -- PENDING, APPROVED, REJECTED
    requested_userid VARCHAR(50) NOT NULL,
    username VARCHAR(100),
    email VARCHAR(255) NOT NULL,
    phone VARCHAR(50),
    reason VARCHAR(2000),
    requested_role_id VARCHAR(50) NOT NULL REFERENCES cms_role(role_id) ON UPDATE CASCADE,
    department_id BIGINT REFERENCES cms_department(id),
    valid_from TIMESTAMPTZ,
    valid_until TIMESTAMPTZ,
    requested_group_membership_json TEXT,
    created_user_id VARCHAR(50) REFERENCES cms_user(userid) ON UPDATE CASCADE,
    -- 승인 후 생성된 사용자 ID
    reject_reason VARCHAR(2000),
    processed_at TIMESTAMPTZ,
    processed_by VARCHAR(50) REFERENCES cms_user(userid) ON UPDATE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
COMMENT ON TABLE cms_account_request IS '비로그인 계정 신청. 승인 시 cms_user 생성·거절 시 상태만 갱신';
COMMENT ON COLUMN cms_account_request.status IS 'PENDING: 대기, APPROVED: 승인(계정 생성됨), REJECTED: 거절';
COMMENT ON COLUMN cms_account_request.requested_userid IS '사용자 로그인 ID(cms_user.userid와 동일 규칙)';
COMMENT ON COLUMN cms_account_request.requested_role_id IS '신청 시 역할(cms_role.role_id). 최고관리자(SUPER_ADMIN)는 공개 신청에서 제외';
COMMENT ON COLUMN cms_account_request.department_id IS '신청 시 부서(cms_department.id)';
COMMENT ON COLUMN cms_account_request.valid_from IS '신청 시 계정 유효 시작(비우면 승인 시 서버 기본값)';
COMMENT ON COLUMN cms_account_request.valid_until IS '신청 시 계정 유효 종료(비우면 승인 시 서버 기본값)';
COMMENT ON COLUMN cms_account_request.requested_group_membership_json IS 'JSON: {"groupIds":[...],"defaultGroupId":...} 테넌트 그룹(cms_common_code_item)';
COMMENT ON COLUMN cms_account_request.created_user_id IS '승인으로 생성된 cms_user.userid';
COMMENT ON COLUMN cms_account_request.reject_reason IS '거절 사유(관리자 입력)';
CREATE UNIQUE INDEX uq_cms_account_request_pending_userid ON cms_account_request (requested_userid)
WHERE status = 'PENDING';
CREATE UNIQUE INDEX uq_cms_account_request_pending_email ON cms_account_request (lower(trim(email)))
WHERE status = 'PENDING';
CREATE INDEX idx_cms_account_request_status_created ON cms_account_request (status, created_at DESC);
COMMENT ON INDEX uq_cms_account_request_pending_userid IS '동일 사용자 ID로 PENDING 중복 방지';
COMMENT ON INDEX uq_cms_account_request_pending_email IS '동일 이메일로 PENDING 중복 방지(대소문자 무시)';
COMMENT ON INDEX idx_cms_account_request_status_created IS '상태·신청일 목록 조회';
-- 2-b. 사용자 기초데이터
-- 시드 계정(관리자·역할별 테스트 계정)은 보안상 제거했다. 알려진 비밀번호를 가진 계정을
-- 초기 스키마에 심지 않는다.
-- 최초 관리자는 백엔드 author 기동 시 환경 변수 CMS_BOOTSTRAP_ADMIN_USERID /
-- CMS_BOOTSTRAP_ADMIN_PASSWORD 로 생성되며(cms_user가 비어 있을 때만),
-- 첫 로그인 시 비밀번호 변경이 강제된다(must_change_password=TRUE).
-- 절차: docs/operations/environment-variables.md, SECURITY.md

-- 4. 자산
CREATE TABLE cms_asset (
    id BIGSERIAL PRIMARY KEY,
    group_id BIGINT NOT NULL REFERENCES cms_common_code_item(id),
    dept_code VARCHAR(100),
    file_key TEXT NOT NULL UNIQUE,
    -- {group_code}/{storage_uuid}/{vN}/{filename} (example: ALPHA/5780.../v2/image.png)
    original_name VARCHAR(255) NOT NULL,
    title VARCHAR(500) NOT NULL,
    description TEXT,
    mime_type VARCHAR(100) NOT NULL,
    file_size BIGINT NOT NULL,
    width INT,
    height INT,
    tags TEXT [] DEFAULT '{}',
    alt_text VARCHAR(500) NOT NULL,
    checksum_sha256 VARCHAR(64),
    technical_metadata JSONB NOT NULL DEFAULT '{}',
    metadata_updated_at TIMESTAMPTZ,
    creator_tool VARCHAR(255),
    approval_status VARCHAR(50) NOT NULL DEFAULT 'PENDING',
    processing_state VARCHAR(50) NOT NULL DEFAULT 'PROCESSED',
    current_version_no INT NOT NULL DEFAULT 1,
    last_modified_by VARCHAR(50) REFERENCES cms_user(userid) ON UPDATE CASCADE,
    custom_metadata JSONB NOT NULL DEFAULT '{}',
    uploaded_by VARCHAR(50) NOT NULL REFERENCES cms_user(userid) ON UPDATE CASCADE,
    uploaded_date DATE NOT NULL DEFAULT CURRENT_DATE,
    deleted BOOLEAN NOT NULL DEFAULT FALSE,
    deleted_at TIMESTAMPTZ,
    deleted_by VARCHAR(50) REFERENCES cms_user(userid) ON UPDATE CASCADE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    CONSTRAINT ck_cms_asset_approval_status CHECK (
        approval_status IN ('PENDING', 'SUBMITTED', 'APPROVED', 'REJECTED')
    ),
    CONSTRAINT ck_cms_asset_processing_state CHECK (
        processing_state IN ('PROCESSED', 'PROCESSING', 'FAILED')
    ),
    CONSTRAINT ck_cms_asset_current_version_no CHECK (current_version_no >= 1),
    CONSTRAINT ck_cms_asset_file_size_positive CHECK (file_size > 0)
);
COMMENT ON TABLE cms_asset IS '자산 메타데이터. 삭제는 소프트삭제(deleted/deleted_at/deleted_by) 후 휴지통에서 복구 또는 영구삭제한다.';
COMMENT ON COLUMN cms_asset.group_id IS '자산 저장소 테넌트 — cms_common_code_item.id WHERE group_key=ASSET_TENANT_GROUP. 계정 테넌트(TENANT_GROUP)와 code는 맞추되 항목 PK는 분리.';
COMMENT ON COLUMN cms_asset.file_key IS '스토리지 오브젝트 키. 계층형: {group_code}/{YYYY}/{MM}/{DD}/{storage_uuid}/{filename}. 레거시 opaque: asset/{uuid}';
COMMENT ON COLUMN cms_asset.approval_status IS 'PENDING=작성/심의전, SUBMITTED=심의대기, APPROVED, REJECTED';
COMMENT ON COLUMN cms_asset.processing_state IS 'PROCESSED, PROCESSING, FAILED';
COMMENT ON COLUMN cms_asset.current_version_no IS '현재 cms_asset 스냅샷이 가리키는 버전 번호. 롤백/신규버전 전환 시 갱신';
COMMENT ON COLUMN cms_asset.deleted IS '휴지통 이동 여부(TRUE면 일반 목록에서 제외)';
COMMENT ON COLUMN cms_asset.deleted_at IS '휴지통 이동 시각(UTC)';
COMMENT ON COLUMN cms_asset.deleted_by IS '휴지통 이동 수행 사용자 ID(cms_user.userid)';
CREATE INDEX idx_cms_asset_deleted_uploaded_date ON cms_asset(deleted, uploaded_date DESC, id DESC);
COMMENT ON INDEX idx_cms_asset_deleted_uploaded_date IS '일반목록(deleted=FALSE)과 휴지통(deleted=TRUE) 조회 최적화';
CREATE INDEX idx_cms_asset_group_deleted_uploaded_date ON cms_asset(group_id, deleted, uploaded_date DESC, id DESC);
COMMENT ON INDEX idx_cms_asset_group_deleted_uploaded_date IS '내부망 테넌트(group)+삭제여부+업로드일 기준 목록/패싯 핫패스 최적화';
-- 4-b. 자산 버전 관리(AEM 유사)
-- 정책: cms_asset는 “현재 버전”의 스냅샷을 유지하고, 이전/대체 버전은 cms_asset_version에 보관한다.
CREATE TABLE cms_asset_version (
    id BIGSERIAL PRIMARY KEY,
    asset_id BIGINT NOT NULL REFERENCES cms_asset(id) ON DELETE CASCADE,
    version_no INT NOT NULL,
    file_key TEXT NOT NULL,
    original_name VARCHAR(255) NOT NULL,
    title VARCHAR(500) NOT NULL,
    description TEXT,
    mime_type VARCHAR(100) NOT NULL,
    file_size BIGINT NOT NULL,
    width INT,
    height INT,
    tags TEXT [] DEFAULT '{}',
    alt_text VARCHAR(500) NOT NULL,
    checksum_sha256 VARCHAR(64),
    technical_metadata JSONB NOT NULL DEFAULT '{}',
    metadata_updated_at TIMESTAMPTZ,
    creator_tool VARCHAR(255),
    approval_status VARCHAR(50) NOT NULL DEFAULT 'PENDING',
    processing_state VARCHAR(50) NOT NULL DEFAULT 'PROCESSED',
    custom_metadata JSONB NOT NULL DEFAULT '{}',
    comment TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    created_by VARCHAR(50) REFERENCES cms_user(userid) ON UPDATE CASCADE,
    CONSTRAINT ck_cms_asset_version_approval_status CHECK (
        approval_status IN ('PENDING', 'SUBMITTED', 'APPROVED', 'REJECTED')
    ),
    CONSTRAINT ck_cms_asset_version_processing_state CHECK (
        processing_state IN ('PROCESSED', 'PROCESSING', 'FAILED')
    ),
    CONSTRAINT ck_cms_asset_version_version_no CHECK (version_no >= 1),
    CONSTRAINT ck_cms_asset_version_file_size_positive CHECK (file_size > 0)
);
COMMENT ON TABLE cms_asset_version IS '자산 버전 스냅샷(파일/렌디션/메타 포함). cms_asset가 현재 버전을 유지하며, 이전 버전은 asset_id+version_no로 보관한다.';
COMMENT ON COLUMN cms_asset_version.asset_id IS '원본 자산 ID(cms_asset.id)';
COMMENT ON COLUMN cms_asset_version.version_no IS '자산 버전 번호(1부터 증가). asset_id 내에서 유일해야 함';
COMMENT ON COLUMN cms_asset_version.file_key IS '해당 버전의 원본 스토리지 오브젝트 키. 계층형 업로드 또는 asset/{uuid}/versions/v{n}/original 등';
COMMENT ON COLUMN cms_asset_version.technical_metadata IS '렌디션 목록(technical_metadata.renditions) 등 기술 메타 스냅샷';
COMMENT ON COLUMN cms_asset_version.custom_metadata IS '커스텀 메타 스냅샷(스키마 기반 폼 포함)';
COMMENT ON COLUMN cms_asset_version.comment IS '버전 생성 사유/주석(업로드 교체/롤백/수동 저장 등)';
CREATE UNIQUE INDEX uq_cms_asset_version_asset_version_no ON cms_asset_version(asset_id, version_no);
CREATE INDEX idx_cms_asset_version_asset_version_desc ON cms_asset_version(asset_id, version_no DESC, id DESC);
CREATE INDEX idx_cms_asset_version_created_at ON cms_asset_version(created_at DESC, id DESC);
COMMENT ON INDEX uq_cms_asset_version_asset_version_no IS '자산별 버전 번호 유일성 보장';
COMMENT ON INDEX idx_cms_asset_version_asset_version_desc IS '자산별 최신 버전 히스토리 조회 최적화';
COMMENT ON INDEX idx_cms_asset_version_created_at IS '최근 생성된 버전 조회(관리/감사) 최적화';
-- 자산 준법/심의 워크플로 이력(append-only)
CREATE TABLE cms_asset_approval_log (
    id BIGSERIAL PRIMARY KEY,
    asset_id BIGINT NOT NULL REFERENCES cms_asset(id) ON DELETE CASCADE,
    action VARCHAR(32) NOT NULL,
    from_status VARCHAR(50),
    to_status VARCHAR(50),
    comment TEXT,
    actor_user_id VARCHAR(50) NOT NULL REFERENCES cms_user(userid) ON UPDATE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT ck_cms_asset_approval_log_action CHECK (
        action IN ('SUBMIT', 'APPROVE', 'REJECT', 'WITHDRAW', 'COMMENT')
    )
);
COMMENT ON TABLE cms_asset_approval_log IS '자산 심의 상신/승인/반려/취소 이력. 감사·준법 증적용.';
CREATE INDEX idx_cms_asset_approval_log_asset_created ON cms_asset_approval_log(asset_id, created_at DESC);
COMMENT ON INDEX idx_cms_asset_approval_log_asset_created IS '자산별 심의 이력 최신순';
-- 메타데이터 변경 이력(파일 교체 없이 title/tags/custom_metadata 등 변경을 추적)
CREATE TABLE cms_asset_version_metadata (
    id BIGSERIAL PRIMARY KEY,
    asset_id BIGINT NOT NULL REFERENCES cms_asset(id) ON DELETE CASCADE,
    change_no INT NOT NULL,
    metadata_snapshot JSONB NOT NULL DEFAULT '{}',
    comment TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    created_by VARCHAR(50) REFERENCES cms_user(userid) ON UPDATE CASCADE,
    CONSTRAINT ck_cms_asset_version_metadata_change_no CHECK (change_no >= 1)
);
COMMENT ON TABLE cms_asset_version_metadata IS '자산 메타데이터 변경 이력 스냅샷. 파일(바이너리) 교체 없이 메타(title/tags/custom_metadata 등) 변경을 change_no로 추적한다.';
COMMENT ON COLUMN cms_asset_version_metadata.change_no IS '자산별 메타 변경 번호(1부터 증가). asset_id 내에서 유일해야 함';
COMMENT ON COLUMN cms_asset_version_metadata.metadata_snapshot IS '메타 스냅샷(JSONB). 예: title/description/tags/alt_text/custom_metadata/technical_metadata 일부 등';
COMMENT ON COLUMN cms_asset_version_metadata.comment IS '메타 변경 사유/주석';
CREATE UNIQUE INDEX uq_cms_asset_version_metadata_asset_change_no ON cms_asset_version_metadata(asset_id, change_no);
CREATE INDEX idx_cms_asset_version_metadata_asset_change_desc ON cms_asset_version_metadata(asset_id, change_no DESC, id DESC);
CREATE INDEX idx_cms_asset_version_metadata_created_at ON cms_asset_version_metadata(created_at DESC, id DESC);
COMMENT ON INDEX uq_cms_asset_version_metadata_asset_change_no IS '자산별 메타 변경 번호 유일성 보장';
COMMENT ON INDEX idx_cms_asset_version_metadata_asset_change_desc IS '자산별 메타 변경 이력 조회 최적화';
COMMENT ON INDEX idx_cms_asset_version_metadata_created_at IS '최근 메타 변경 조회(관리/감사) 최적화';
-- 4-a. 자산 메타데이터 스키마(Phase 3)
CREATE TABLE cms_asset_metadata_schema (
    id BIGSERIAL PRIMARY KEY,
    schema_key VARCHAR(128) NOT NULL UNIQUE,
    title VARCHAR(255) NOT NULL,
    description TEXT,
    mime_exact VARCHAR(100),
    mime_prefix VARCHAR(100),
    enabled BOOLEAN NOT NULL DEFAULT TRUE,
    version INT NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    created_by VARCHAR(50) REFERENCES cms_user(userid) ON UPDATE CASCADE,
    updated_by VARCHAR(50) REFERENCES cms_user(userid) ON UPDATE CASCADE,
    CONSTRAINT ck_cms_asset_metadata_schema_version CHECK (version >= 1),
    CONSTRAINT ck_cms_asset_metadata_schema_mime_selector CHECK (
        (
            mime_exact IS NULL
            AND mime_prefix IS NULL
        )
        OR (
            mime_exact IS NOT NULL
            AND mime_prefix IS NULL
        )
        OR (
            mime_exact IS NULL
            AND mime_prefix IS NOT NULL
        )
    )
);
COMMENT ON TABLE cms_asset_metadata_schema IS '자산 메타데이터 폼 스키마 마스터. MIME별 스키마 resolve(정확일치>prefix>default) 및 version/enable 관리';
COMMENT ON COLUMN cms_asset_metadata_schema.schema_key IS '스키마 식별 키(운영·API용). 예: DEFAULT, IMAGE_DEFAULT 등';
COMMENT ON COLUMN cms_asset_metadata_schema.title IS '관리 화면·응답 표시용 스키마 제목';
COMMENT ON COLUMN cms_asset_metadata_schema.description IS '스키마 설명/용도';
COMMENT ON COLUMN cms_asset_metadata_schema.mime_exact IS '정확 MIME 매칭용. 예: image/png. NULL이면 exact 조건 미적용';
COMMENT ON COLUMN cms_asset_metadata_schema.mime_prefix IS 'MIME prefix 매칭용. 예: image/. NULL이면 prefix 조건 미적용';
COMMENT ON COLUMN cms_asset_metadata_schema.enabled IS '스키마 활성 여부(FALSE면 resolve 대상에서 제외)';
COMMENT ON COLUMN cms_asset_metadata_schema.version IS '스키마 버전(관리 변경 시 증가 권장)';
COMMENT ON COLUMN cms_asset_metadata_schema.created_by IS '생성자 사용자 ID(cms_user.userid)';
COMMENT ON COLUMN cms_asset_metadata_schema.updated_by IS '수정자 사용자 ID(cms_user.userid)';
CREATE UNIQUE INDEX uq_cms_asset_metadata_schema_mime_exact_enabled ON cms_asset_metadata_schema(mime_exact)
WHERE mime_exact IS NOT NULL
    AND enabled = TRUE;
CREATE INDEX idx_cms_asset_metadata_schema_mime_prefix_enabled ON cms_asset_metadata_schema(mime_prefix)
WHERE mime_prefix IS NOT NULL
    AND enabled = TRUE;
CREATE INDEX idx_cms_asset_metadata_schema_enabled_version ON cms_asset_metadata_schema(enabled, version DESC, id DESC);
COMMENT ON INDEX uq_cms_asset_metadata_schema_mime_exact_enabled IS 'enabled=TRUE 상태에서 mime_exact 중복 방지 및 exact resolve 최적화';
COMMENT ON INDEX idx_cms_asset_metadata_schema_mime_prefix_enabled IS 'enabled=TRUE 상태에서 mime_prefix 기반 resolve 후보 탐색 최적화';
COMMENT ON INDEX idx_cms_asset_metadata_schema_enabled_version IS 'enabled/version 최신 스키마 조회(기본값 resolve 및 목록 관리) 최적화';
CREATE TABLE cms_asset_metadata_field (
    id BIGSERIAL PRIMARY KEY,
    schema_id BIGINT NOT NULL REFERENCES cms_asset_metadata_schema(id) ON DELETE CASCADE,
    tab_key VARCHAR(32) NOT NULL DEFAULT 'BASIC',
    field_key VARCHAR(128) NOT NULL,
    label VARCHAR(255) NOT NULL,
    field_type VARCHAR(32) NOT NULL,
    required BOOLEAN NOT NULL DEFAULT FALSE,
    read_only BOOLEAN NOT NULL DEFAULT FALSE,
    enum_values TEXT [] DEFAULT '{}',
    placeholder VARCHAR(255),
    help_text TEXT,
    sort_order INT NOT NULL DEFAULT 0,
    enabled BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    created_by VARCHAR(50) REFERENCES cms_user(userid) ON UPDATE CASCADE,
    updated_by VARCHAR(50) REFERENCES cms_user(userid) ON UPDATE CASCADE,
    CONSTRAINT uq_cms_asset_metadata_field_schema_field_key UNIQUE (schema_id, field_key),
    CONSTRAINT ck_cms_asset_metadata_field_tab_key CHECK (tab_key IN ('BASIC', 'ADVANCED', 'TAGS')),
    CONSTRAINT ck_cms_asset_metadata_field_field_type CHECK (
        field_type IN (
            'TEXT',
            'TEXTAREA',
            'NUMBER',
            'DATE',
            'SELECT',
            'MULTISELECT',
            'BOOLEAN'
        )
    ),
    CONSTRAINT ck_cms_asset_metadata_field_sort_order CHECK (sort_order >= 0)
);
COMMENT ON TABLE cms_asset_metadata_field IS '메타데이터 스키마 필드 정의(탭/타입/필수/읽기전용/허용값). Asset custom_metadata/technical_metadata 검증·렌더링 기준';
COMMENT ON COLUMN cms_asset_metadata_field.schema_id IS '소속 스키마 ID(cms_asset_metadata_schema.id)';
COMMENT ON COLUMN cms_asset_metadata_field.tab_key IS '표시 탭 키(BASIC, ADVANCED, TAGS). 동적 상세 패널 탭 구성에 사용';
COMMENT ON COLUMN cms_asset_metadata_field.field_key IS '메타데이터 키(저장 키). 예: author, copyright';
COMMENT ON COLUMN cms_asset_metadata_field.label IS '필드 라벨(표시명)';
COMMENT ON COLUMN cms_asset_metadata_field.field_type IS 'TEXT, TEXTAREA, NUMBER, DATE, SELECT, MULTISELECT, BOOLEAN 등(Phase 3 표준)';
COMMENT ON COLUMN cms_asset_metadata_field.required IS 'TRUE면 값 필수(서버 검증 대상)';
COMMENT ON COLUMN cms_asset_metadata_field.read_only IS 'TRUE면 UI/서버에서 수정 차단(읽기전용)';
COMMENT ON COLUMN cms_asset_metadata_field.enum_values IS 'SELECT/MULTISELECT 허용값 목록(빈 배열이면 제한 없음)';
COMMENT ON COLUMN cms_asset_metadata_field.placeholder IS '입력 placeholder';
COMMENT ON COLUMN cms_asset_metadata_field.help_text IS '도움말/설명';
COMMENT ON COLUMN cms_asset_metadata_field.sort_order IS '동일 탭 내 표시 순서(오름차순)';
COMMENT ON COLUMN cms_asset_metadata_field.enabled IS '필드 활성 여부(FALSE면 렌더링/검증 제외)';
COMMENT ON COLUMN cms_asset_metadata_field.created_by IS '생성자 사용자 ID(cms_user.userid)';
COMMENT ON COLUMN cms_asset_metadata_field.updated_by IS '수정자 사용자 ID(cms_user.userid)';
CREATE INDEX idx_cms_asset_metadata_field_schema_tab_sort ON cms_asset_metadata_field(schema_id, tab_key, sort_order, id);
CREATE INDEX idx_cms_asset_metadata_field_schema_enabled ON cms_asset_metadata_field(schema_id, enabled);
CREATE INDEX idx_cms_asset_metadata_field_key ON cms_asset_metadata_field(field_key);
COMMENT ON INDEX idx_cms_asset_metadata_field_schema_tab_sort IS 'schema_id+tab_key 기준 필드 목록/렌더링 순서 조회 최적화';
COMMENT ON INDEX idx_cms_asset_metadata_field_schema_enabled IS '스키마별 활성 필드 조회 최적화';
COMMENT ON INDEX idx_cms_asset_metadata_field_key IS 'field_key 기반 관리 검색/중복 점검 보조';
-- 4-a-1. 자산 메타데이터 스키마/필드 seed(운영 최소 세트)
-- 목적: E2E 확인을 위해 DEFAULT 스키마 1개 + 대표 필드 몇 개를 제공한다.
-- 주의: created_by/updated_by는 초기 설치 구간에서는 NULL 허용(계정/운영 정책에 따라 추후 갱신).
WITH upsert_schema AS (
    INSERT INTO cms_asset_metadata_schema (
            schema_key,
            title,
            description,
            mime_exact,
            mime_prefix,
            enabled,
            version,
            created_by,
            updated_by
        )
    VALUES (
            'DEFAULT',
            '기본 자산 메타데이터',
            '모든 자산에 적용되는 기본 메타데이터 스키마(운영 최소 세트)',
            NULL,
            NULL,
            TRUE,
            1,
            NULL,
            NULL
        ) ON CONFLICT (schema_key) DO
    UPDATE
    SET title = EXCLUDED.title,
        description = EXCLUDED.description,
        enabled = EXCLUDED.enabled
    RETURNING id
),
schema_id AS (
    SELECT id
    FROM upsert_schema
    UNION ALL
    SELECT s.id
    FROM cms_asset_metadata_schema s
    WHERE s.schema_key = 'DEFAULT'
    LIMIT 1
)
INSERT INTO cms_asset_metadata_field (
        schema_id,
        tab_key,
        field_key,
        label,
        field_type,
        required,
        read_only,
        enum_values,
        placeholder,
        help_text,
        sort_order,
        enabled,
        created_by,
        updated_by
    )
SELECT schema_id.id,
    v.tab_key,
    v.field_key,
    v.label,
    v.field_type,
    v.required,
    v.read_only,
    v.enum_values,
    v.placeholder,
    v.help_text,
    v.sort_order,
    TRUE,
    NULL,
    NULL
FROM schema_id
    CROSS JOIN (
        VALUES -- BASIC: 운영에서 자주 쓰는 텍스트/날짜/선택 예시
            (
                'BASIC',
                'author',
                '작성자',
                'TEXT',
                FALSE,
                FALSE,
                ARRAY []::TEXT [],
                '예: 홍길동',
                '콘텐츠/자산의 실제 작성자(표시용)',
                10
            ),
            (
                'BASIC',
                'shootDate',
                '촬영일',
                'DATE',
                FALSE,
                FALSE,
                ARRAY []::TEXT [],
                'YYYY-MM-DD',
                '촬영/제작 기준 날짜',
                20
            ),
            (
                'BASIC',
                'usageRights',
                '사용권한',
                'SELECT',
                FALSE,
                FALSE,
                ARRAY ['INTERNAL','PUBLIC','RESTRICTED']::TEXT [],
                'INTERNAL',
                '발행/공개 범위. INTERNAL, PUBLIC, RESTRICTED',
                30
            ),
            -- ADVANCED: 품질/검수 관련 예시
            (
                'ADVANCED',
                'qualityGrade',
                '품질 등급 (A/B/C)',
                'SELECT',
                FALSE,
                FALSE,
                ARRAY ['A','B','C']::TEXT [],
                'A',
                NULL,
                10
            ),
            (
                'ADVANCED',
                'reviewNote',
                '검수/변경 이력 메모',
                'TEXTAREA',
                FALSE,
                FALSE,
                ARRAY []::TEXT [],
                NULL,
                NULL,
                20
            ),
            -- TAGS: 멀티 선택(예시). 실제 tags(TEXT[])와 별개로 custom_metadata 확장용
            (
                'TAGS',
                'campaign',
                '캠페인',
                'TEXT',
                FALSE,
                FALSE,
                ARRAY []::TEXT [],
                '예: 2026-봄프로모션',
                '캠페인/프로젝트 식별자',
                10
            )
    ) AS v(
        tab_key,
        field_key,
        label,
        field_type,
        required,
        read_only,
        enum_values,
        placeholder,
        help_text,
        sort_order
    ) ON CONFLICT (schema_id, field_key) DO
UPDATE
SET tab_key = EXCLUDED.tab_key,
    label = EXCLUDED.label,
    field_type = EXCLUDED.field_type,
    required = EXCLUDED.required,
    read_only = EXCLUDED.read_only,
    enum_values = EXCLUDED.enum_values,
    placeholder = EXCLUDED.placeholder,
    help_text = EXCLUDED.help_text,
    sort_order = EXCLUDED.sort_order,
    enabled = EXCLUDED.enabled;
-- 사이트 노드: Publish 공개 경로 트리(폴더/리프·바인딩). 자산(4.) 이후 스키마 정의.
CREATE TABLE cms_site_node (
    id BIGSERIAL PRIMARY KEY,
    parent_id BIGINT REFERENCES cms_site_node(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    slug_segment VARCHAR(255),
    -- 이 노드의 세그먼트
    path VARCHAR(1024) NOT NULL,
    -- 정규화된 전체 경로(선행 / 제외)
    node_role VARCHAR(20) NOT NULL DEFAULT 'FOLDER',
    -- FOLDER, LEAF_CMS, LEAF_MODULE, REDIRECT
    binding_type VARCHAR(20) NOT NULL DEFAULT 'NONE',
    -- NONE, CMS_CONTENT, APP_SCREEN, EXTERNAL_URL
    binding_ref VARCHAR(255),
    binding_params JSONB,
    status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
    -- ACTIVE, HIDDEN
    sort_order INT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);
COMMENT ON TABLE cms_site_node IS '사이트 경로 트리(폴더/콘텐츠/모듈/리다이렉트). Publish path resolve의 기준 데이터';
COMMENT ON COLUMN cms_site_node.path IS '정규화된 전체 경로(선행 / 제외). 루트는 빈 문자열('''')';
COMMENT ON COLUMN cms_site_node.binding_type IS 'NONE, CMS_CONTENT, APP_SCREEN, EXTERNAL_URL';
COMMENT ON COLUMN cms_site_node.binding_ref IS 'binding_type별 참조: CMS_CONTENT 시 식별자, APP_SCREEN 시 화면 키(예: HOME_MAIN, MENU1, DEFAULT), EXTERNAL_URL 시 URL';
COMMENT ON COLUMN cms_site_node.parent_id IS '부모 노드 ID(루트는 NULL)';
COMMENT ON COLUMN cms_site_node.slug_segment IS '부모 기준 URL 세그먼트';
COMMENT ON COLUMN cms_site_node.node_role IS 'FOLDER, LEAF_CMS, LEAF_MODULE, REDIRECT';
COMMENT ON COLUMN cms_site_node.status IS 'ACTIVE, HIDDEN';
COMMENT ON COLUMN cms_site_node.sort_order IS '동일 부모 하위 정렬 순서(오름차순)';
CREATE UNIQUE INDEX uq_site_node_path ON cms_site_node(path);
CREATE UNIQUE INDEX uq_site_node_sibling_slug ON cms_site_node(parent_id, slug_segment)
WHERE slug_segment IS NOT NULL;
CREATE INDEX idx_site_node_parent_sort ON cms_site_node(parent_id, sort_order);
CREATE INDEX idx_site_node_binding ON cms_site_node(binding_type, binding_ref);
CREATE INDEX idx_site_node_path_prefix ON cms_site_node (path text_pattern_ops);
COMMENT ON INDEX uq_site_node_path IS '사이트 트리의 정규화 path 유일성 보장';
COMMENT ON INDEX uq_site_node_sibling_slug IS '동일 부모 하위 slug_segment 중복 방지';
COMMENT ON INDEX idx_site_node_parent_sort IS '부모 노드 하위 트리 정렬 조회 최적화';
COMMENT ON INDEX idx_site_node_binding IS 'binding_type/ref 기반 resolve 및 관리 조회 최적화';
COMMENT ON INDEX idx_site_node_path_prefix IS 'path 접두사(하위 트리 starts_with/LIKE prefix) 조회 최적화';
-- 사이트 노드 시드 ① 루트: path 빈 문자열 = 공개 URL /. APP_SCREEN + HOME_MAIN(cms-publish app/page.tsx).
INSERT INTO cms_site_node (
        parent_id,
        name,
        slug_segment,
        path,
        node_role,
        binding_type,
        binding_ref,
        binding_params,
        status,
        sort_order
    )
VALUES (
        NULL,
        '홈',
        NULL,
        '',
        'LEAF_MODULE',
        'APP_SCREEN',
        'HOME_MAIN',
        '{}'::jsonb,
        'ACTIVE',
        0
    ) ON CONFLICT (path) DO NOTHING;
-- 사이트 노드 시드 ② 금융 1레벨: 부모=루트, path = 슬러그 1세그먼트(menu1 … menu5).
-- binding_ref는 APP_SCREEN 화면 키(MENU1 등). Publish resolve + path prefix 목록 API(findTopLevelModuleMenus)와 연동.
INSERT INTO cms_site_node (
        parent_id,
        name,
        slug_segment,
        path,
        node_role,
        binding_type,
        binding_ref,
        binding_params,
        status,
        sort_order
    )
SELECT r.id,
    v.name,
    v.slug_segment,
    v.path,
    'LEAF_MODULE',
    'APP_SCREEN',
    v.binding_ref,
    '{}'::jsonb,
    'ACTIVE',
    v.sort_order
FROM (
        SELECT id
        FROM cms_site_node
        WHERE parent_id IS NULL
            AND path = ''
        ORDER BY id
        LIMIT 1
    ) r
    CROSS JOIN (
        VALUES
            ('MENU1', 'menu1', 'menu1', 'MENU1', 1),
            ('MENU2', 'menu2', 'menu2', 'MENU2', 2),
            ('MENU3', 'menu3', 'menu3', 'MENU3', 3),
            ('MENU4', 'menu4', 'menu4', 'MENU4', 4),
            ('MENU5', 'menu5', 'menu5', 'MENU5', 5)
    ) AS v(name, slug_segment, path, binding_ref, sort_order)
ON CONFLICT (path) DO NOTHING;
-- 콘텐츠 유형(템플릿). cms_content / cms_content_revision 의 content_type_id FK 를 위해 마스터보다 먼저 생성.
-- 유형 정의 변경은 기존 콘텐츠 본문에 자동 반영하지 않음(작성 시 스냅샷만).
CREATE TABLE cms_content_type (
    id BIGSERIAL PRIMARY KEY,
    code VARCHAR(64) NOT NULL UNIQUE,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    status VARCHAR(20) NOT NULL DEFAULT 'DRAFT',
    -- DRAFT, ACTIVE, INACTIVE
    created_by VARCHAR(50) REFERENCES cms_user(userid) ON UPDATE CASCADE,
    updated_by VARCHAR(50) REFERENCES cms_user(userid) ON UPDATE CASCADE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);
COMMENT ON TABLE cms_content_type IS '콘텐츠 유형(템플릿) 마스터';
COMMENT ON COLUMN cms_content_type.code IS '내부 코드(유일)';
COMMENT ON COLUMN cms_content_type.status IS 'DRAFT, ACTIVE, INACTIVE';

CREATE TABLE cms_content_type_block (
    id BIGSERIAL PRIMARY KEY,
    content_type_id BIGINT NOT NULL REFERENCES cms_content_type(id) ON DELETE CASCADE,
    sort_order INT NOT NULL,
    block_type VARCHAR(32) NOT NULL,
    block_data JSONB NOT NULL DEFAULT '{}',
    UNIQUE (content_type_id, sort_order)
);
COMMENT ON TABLE cms_content_type_block IS '유형별 템플릿 블록(순서·타입·기본 data). 스튜디오 block.data와 동형';
CREATE INDEX idx_content_type_block_type ON cms_content_type_block(content_type_id, sort_order);

-- 콘텐츠 마스터·리비전·결재(cms_content 계열). 사이트 노드와 site_node_id로 선택적 연결.
CREATE TABLE cms_content (
    id BIGSERIAL PRIMARY KEY,
    title VARCHAR(255) NOT NULL,
    slug VARCHAR(1024),
    -- 공개 URL 마지막 세그먼트(비NULL 시 동일 site_node_id 범위 내 유일)
    metadata JSONB DEFAULT '{}',
    -- 유동적 메타데이터(블록·스튜디오 등)
    service_status VARCHAR(20) NOT NULL DEFAULT 'UNPUBLISHED',
    -- UNPUBLISHED, PUBLISHED, ARCHIVED
    version INT NOT NULL DEFAULT 1,
    published_at TIMESTAMPTZ,
    site_node_id BIGINT REFERENCES cms_site_node(id),
    author_id VARCHAR(50) REFERENCES cms_user(userid) ON UPDATE CASCADE,
    content_type_id BIGINT REFERENCES cms_content_type(id) ON DELETE SET NULL,
    active_revision_id BIGINT,
    created_by VARCHAR(50) REFERENCES cms_user(userid) ON UPDATE CASCADE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_by VARCHAR(50) REFERENCES cms_user(userid) ON UPDATE CASCADE,
    updated_at TIMESTAMPTZ DEFAULT NOW()
);
COMMENT ON TABLE cms_content IS '콘텐츠 마스터(LIVE 기준). 서비스 상태, 활성 리비전, 사이트 노드 연결을 보유';
COMMENT ON COLUMN cms_content.slug IS '공개 URL 마지막 세그먼트(비NULL 시 site_node_id 범위 내 유일). 다중 세그먼트 허용, 최대 1024';
COMMENT ON COLUMN cms_content.service_status IS 'UNPUBLISHED, PUBLISHED, ARCHIVED';
COMMENT ON COLUMN cms_content.active_revision_id IS '현재 편집/승인 기준이 되는 활성 리비전 ID';
COMMENT ON COLUMN cms_content.title IS '콘텐츠 제목';
COMMENT ON COLUMN cms_content.metadata IS '콘텐츠 확장 메타데이터(JSONB)';
COMMENT ON COLUMN cms_content.version IS '마스터 버전(게시/병합 시 증가)';
COMMENT ON COLUMN cms_content.published_at IS '최근 게시 시각';
COMMENT ON COLUMN cms_content.site_node_id IS '연결된 사이트 노드 ID(cms_site_node.id)';
COMMENT ON COLUMN cms_content.author_id IS '주 작성자 사용자 ID(cms_user.userid)';
COMMENT ON COLUMN cms_content.content_type_id IS '작성 시 선택한 콘텐츠 유형(출처 기록). 유형 정의 변경과 본문은 독립';
-- 동일 사이트 노드(부모 경로) 아래에서만 slug segment 유일. 전역 유일 아님(예: menu1/test vs menu2/test).
CREATE UNIQUE INDEX uq_cms_content_site_slug ON cms_content (site_node_id, slug)
WHERE slug IS NOT NULL
    AND site_node_id IS NOT NULL;
CREATE UNIQUE INDEX uq_cms_content_slug_null_site ON cms_content (slug)
WHERE slug IS NOT NULL
    AND site_node_id IS NULL;
CREATE INDEX idx_content_metadata ON cms_content USING GIN(metadata);
CREATE INDEX idx_content_service_status ON cms_content(service_status);
CREATE INDEX idx_content_author ON cms_content(author_id);
CREATE INDEX idx_content_active_revision ON cms_content(active_revision_id);
CREATE INDEX idx_content_site_node ON cms_content(site_node_id);
CREATE INDEX idx_content_content_type ON cms_content(content_type_id);
COMMENT ON INDEX uq_cms_content_site_slug IS '동일 site_node(부모 경로) 내 콘텐츠 슬러그 유일';
COMMENT ON INDEX uq_cms_content_slug_null_site IS 'site_node 미연결 콘텐츠만 slug 전역 유일(레거시/초안)';
COMMENT ON INDEX idx_content_metadata IS 'JSONB metadata 검색(GIN) 최적화';
COMMENT ON INDEX idx_content_service_status IS '콘텐츠 서비스 상태 필터링 조회 최적화';
COMMENT ON INDEX idx_content_author IS '작성자 기준 콘텐츠 조회 최적화';
COMMENT ON INDEX idx_content_active_revision IS '활성 리비전 조인/참조 조회 최적화';
COMMENT ON INDEX idx_content_site_node IS '사이트 노드 기준 콘텐츠 목록 조회 최적화';
COMMENT ON INDEX idx_content_content_type IS '콘텐츠 유형별 마스터 조회·집계 최적화';

-- Publish 공개 콘텐츠 조회 이벤트(익명·조회 1회=1행). UNLOGGED + occurred_at RANGE 파티션(2026-01~2035-12 월별 자식·DEFAULT). 고빈도 적재용(WAL 부담 완화), 비정상 종료 시 유실·물리 복제 제외.
CREATE UNLOGGED TABLE cms_content_hit_event (
    id BIGSERIAL,
    content_id BIGINT NOT NULL REFERENCES cms_content(id) ON DELETE CASCADE,
    occurred_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    hour_of_day SMALLINT NOT NULL,
    referrer_normalized VARCHAR(2048),
    user_agent VARCHAR(1024),
    source VARCHAR(32) NOT NULL,
    stream_msg_id VARCHAR(80),
    PRIMARY KEY (id, occurred_at)
) PARTITION BY RANGE (occurred_at);
COMMENT ON TABLE cms_content_hit_event IS 'cms-api-publish 발행 콘텐츠 조회수(히트) 로그(UNLOGGED). 클라이언트 비콘(POST /api/content/contents/hits) 적재. Redis 버퍼 모드 시 stream_msg_id로 중복 적재 방지';
COMMENT ON COLUMN cms_content_hit_event.content_id IS 'cms_content.id';
COMMENT ON COLUMN cms_content_hit_event.occurred_at IS '조회 시각(UTC 권장, 애플리케이션에서 일관되게 기록)';
COMMENT ON COLUMN cms_content_hit_event.hour_of_day IS '0~23(occurred_at 기준 UTC 시간대)';
COMMENT ON COLUMN cms_content_hit_event.referrer_normalized IS 'HTTP Referer 정규화·길이 제한(없으면 NULL)';
COMMENT ON COLUMN cms_content_hit_event.user_agent IS '브라우저 User-Agent 원문(길이 제한). 디바이스 추정 분석용';
COMMENT ON COLUMN cms_content_hit_event.source IS '예: CLIENT_BEACON (클라이언트 비콘). VARCHAR(32) 이하';
COMMENT ON COLUMN cms_content_hit_event.stream_msg_id IS 'Redis Stream 메시지 ID(버퍼→DB 적재 시 멱등용, 직접 DB 적재 시 NULL)';
DO $$
DECLARE
    i INT;
    ts_start TIMESTAMPTZ;
    ts_end TIMESTAMPTZ;
    p_name TEXT;
BEGIN
    FOR i IN 0..119 LOOP
        ts_start := TIMESTAMPTZ '2026-01-01 00:00:00+00' + make_interval(months => i);
        ts_end := ts_start + INTERVAL '1 month';
        p_name := 'cms_content_hit_event_p' || to_char(ts_start AT TIME ZONE 'UTC', 'YYYYMM');
        EXECUTE format(
            'CREATE TABLE %I PARTITION OF cms_content_hit_event FOR VALUES FROM (%L) TO (%L)',
            p_name,
            ts_start,
            ts_end);
    END LOOP;
END
$$;
CREATE TABLE cms_content_hit_event_default PARTITION OF cms_content_hit_event DEFAULT;
COMMENT ON TABLE cms_content_hit_event_default IS '월별 파티션 범위 밖 occurred_at(예: 2036-01 이후) 행 적재용 기본 파티션. 운영에서 기간 파티션 추가·DEFAULT 분할 권장';
CREATE INDEX idx_content_hit_event_content_time ON cms_content_hit_event (content_id, occurred_at DESC);
CREATE INDEX idx_content_hit_event_occurred ON cms_content_hit_event (occurred_at DESC);
CREATE UNIQUE INDEX uq_content_hit_event_stream_msg ON cms_content_hit_event (stream_msg_id, occurred_at)
WHERE stream_msg_id IS NOT NULL;
COMMENT ON INDEX idx_content_hit_event_content_time IS '콘텐츠별 최근 조회 이벤트(당일 raw 조회)';
COMMENT ON INDEX idx_content_hit_event_occurred IS '시간대별 이벤트 스캔';
COMMENT ON INDEX uq_content_hit_event_stream_msg IS '워커 재시도 시 동일 Stream 메시지 이중 INSERT 방지';

-- 과거 일자 조회 전용 집계(당일은 raw cms_content_hit_event 조회). UNLOGGED(이벤트와 동일 정책).
CREATE UNLOGGED TABLE cms_content_hit_day_summary (
    stat_date DATE NOT NULL,
    content_id BIGINT NOT NULL REFERENCES cms_content(id) ON DELETE CASCADE,
    view_count BIGINT NOT NULL DEFAULT 0,
    PRIMARY KEY (stat_date, content_id)
);
COMMENT ON TABLE cms_content_hit_day_summary IS '콘텐츠별 일 조회수 합계(cms-worker가 raw 적재 시 증분)';
COMMENT ON COLUMN cms_content_hit_day_summary.stat_date IS '집계 기준일(UTC 날짜 권장)';
COMMENT ON COLUMN cms_content_hit_day_summary.view_count IS '해당 일 총 조회수';

CREATE UNLOGGED TABLE cms_content_hit_day_hour_summary (
    stat_date DATE NOT NULL,
    content_id BIGINT NOT NULL REFERENCES cms_content(id) ON DELETE CASCADE,
    hour_of_day SMALLINT NOT NULL,
    view_count BIGINT NOT NULL DEFAULT 0,
    PRIMARY KEY (stat_date, content_id, hour_of_day),
    CONSTRAINT chk_content_hit_hour CHECK (
        hour_of_day >= 0
        AND hour_of_day <= 23
    )
);
COMMENT ON TABLE cms_content_hit_day_hour_summary IS '콘텐츠·일·시간대별 조회수(과거 리포트용)';
COMMENT ON COLUMN cms_content_hit_day_hour_summary.hour_of_day IS '0~23(UTC)';

CREATE UNLOGGED TABLE cms_content_hit_day_referrer_summary (
    stat_date DATE NOT NULL,
    referrer_normalized VARCHAR(2048) NOT NULL,
    view_count BIGINT NOT NULL DEFAULT 0,
    PRIMARY KEY (stat_date, referrer_normalized)
);
COMMENT ON TABLE cms_content_hit_day_referrer_summary IS '일자별 전체 유입(referrer 정규화) 조회수 요약(콘텐츠 차원 제외)';
COMMENT ON COLUMN cms_content_hit_day_referrer_summary.referrer_normalized IS '빈 문자열은 직접 DB 적재 경로에서 NULL과 동일 취급하지 않도록 저장 시 정규화';

CREATE UNLOGGED TABLE cms_content_hit_day_user_agent_summary (
    stat_date DATE NOT NULL,
    user_agent_normalized VARCHAR(1024) NOT NULL,
    view_count BIGINT NOT NULL DEFAULT 0,
    PRIMARY KEY (stat_date, user_agent_normalized)
);
COMMENT ON TABLE cms_content_hit_day_user_agent_summary IS '일자별 전체 접속 User-Agent 요약(Top-N+OTHER 배치 집계)';
COMMENT ON COLUMN cms_content_hit_day_user_agent_summary.user_agent_normalized IS '정규화한 User-Agent 버킷 값(UNKNOWN/OTHER 포함)';

CREATE INDEX idx_content_hit_day_summary_content ON cms_content_hit_day_summary (content_id, stat_date DESC);
CREATE INDEX idx_content_hit_day_hour_summary_content ON cms_content_hit_day_hour_summary (content_id, stat_date DESC);
CREATE INDEX idx_content_hit_day_referrer_summary_date ON cms_content_hit_day_referrer_summary (stat_date DESC, view_count DESC);
CREATE INDEX idx_content_hit_day_user_agent_summary_date ON cms_content_hit_day_user_agent_summary (stat_date DESC, view_count DESC);
COMMENT ON INDEX idx_content_hit_day_summary_content IS '콘텐츠별 일별 요약 시계열';
COMMENT ON INDEX idx_content_hit_day_hour_summary_content IS '콘텐츠별 시간대 요약 시계열';
COMMENT ON INDEX idx_content_hit_day_referrer_summary_date IS '일자별 전체 유입원 상위 조회수 시계열';
COMMENT ON INDEX idx_content_hit_day_user_agent_summary_date IS '일자별 전체 User-Agent 상위 조회수 시계열';

-- 콘텐츠 리비전 (작업본/결재/히스토리 스냅샷)
CREATE TABLE cms_content_revision (
    id BIGSERIAL PRIMARY KEY,
    content_id BIGINT NOT NULL REFERENCES cms_content(id) ON DELETE CASCADE,
    title VARCHAR(255) NOT NULL,
    slug VARCHAR(1024),
    metadata JSONB DEFAULT '{}',
    content_type_id BIGINT REFERENCES cms_content_type(id) ON DELETE SET NULL,
    workflow_status VARCHAR(32) NOT NULL DEFAULT 'DRAFT',
    -- DRAFT, EDITING_IN_PROGRESS, PENDING_APPROVAL, REJECTED, SCHEDULED, MERGED, SUPERSEDED, CANCELLED
    version INT NOT NULL,
    scheduled_publish_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_by VARCHAR(50) REFERENCES cms_user(userid) ON UPDATE CASCADE,
    updated_at TIMESTAMPTZ DEFAULT NOW()
);
COMMENT ON TABLE cms_content_revision IS '콘텐츠 리비전 스냅샷. 작업/결재/예약 발행 워크플로우 상태를 저장';
COMMENT ON COLUMN cms_content_revision.slug IS '리비전 기준 공개 슬러그. 다중 세그먼트 허용, 최대 1024';
COMMENT ON COLUMN cms_content_revision.workflow_status IS 'DRAFT, EDITING_IN_PROGRESS, PENDING_APPROVAL, REJECTED, SCHEDULED, MERGED, SUPERSEDED, CANCELLED';
COMMENT ON COLUMN cms_content_revision.scheduled_publish_at IS '예약 발행 대상 시각(UTC). SCHEDULED 상태에서만 의미 있음';
COMMENT ON COLUMN cms_content_revision.content_id IS '대상 콘텐츠 ID(cms_content.id)';
COMMENT ON COLUMN cms_content_revision.title IS '리비전 제목 스냅샷';
COMMENT ON COLUMN cms_content_revision.metadata IS '리비전 메타데이터 스냅샷(JSONB)';
COMMENT ON COLUMN cms_content_revision.content_type_id IS '리비전 스냅샷 시점 콘텐츠 유형(cms_content_type.id). 마스터 content_type_id와 유형별 연결 수 집계에 사용';
COMMENT ON COLUMN cms_content_revision.version IS '콘텐츠 기준 리비전 번호';
CREATE INDEX idx_content_revision_content ON cms_content_revision(content_id, updated_at DESC);
CREATE INDEX idx_content_revision_workflow ON cms_content_revision(content_id, workflow_status, updated_at DESC);
CREATE INDEX idx_content_revision_content_type ON cms_content_revision(content_type_id);
COMMENT ON INDEX idx_content_revision_content IS '콘텐츠별 리비전 최신순 조회 최적화';
COMMENT ON INDEX idx_content_revision_workflow IS '콘텐츠별 워크플로우 상태 필터 + 최신순 조회 최적화';
COMMENT ON INDEX idx_content_revision_content_type IS '콘텐츠 유형별 연결 수(최신 리비전 기준) 집계 조회 최적화';
-- cms_content ↔ cms_content_revision 순환: 마스터의 active_revision_id FK 는 리비전 테이블 생성 뒤에만 부여 가능.
ALTER TABLE cms_content
    ADD CONSTRAINT fk_cms_content_active_revision FOREIGN KEY (active_revision_id) REFERENCES cms_content_revision(id);
-- 콘텐츠 결재/워크플로 이력
CREATE TABLE cms_content_approval_log (
    id BIGSERIAL PRIMARY KEY,
    content_id BIGINT NOT NULL REFERENCES cms_content(id) ON DELETE CASCADE,
    revision_id BIGINT REFERENCES cms_content_revision(id) ON DELETE
    SET NULL,
        action VARCHAR(32) NOT NULL,
        -- SUBMIT, APPROVE, REJECT, CANCEL, SUPERSEDE, UPDATE_STATUS
        from_status VARCHAR(32),
        to_status VARCHAR(32),
        comment TEXT,
        actor_user_id VARCHAR(50) REFERENCES cms_user(userid) ON UPDATE CASCADE,
        created_at TIMESTAMPTZ DEFAULT NOW()
);
COMMENT ON TABLE cms_content_approval_log IS '콘텐츠 결재/상태전이 감사 이력. 승인/반려/취소/대체 이벤트를 순차 기록';
COMMENT ON COLUMN cms_content_approval_log.action IS 'SUBMIT, APPROVE, REJECT, CANCEL, SUPERSEDE, UPDATE_STATUS';
COMMENT ON COLUMN cms_content_approval_log.content_id IS '대상 콘텐츠 ID';
COMMENT ON COLUMN cms_content_approval_log.revision_id IS '대상 리비전 ID(삭제 시 NULL)';
COMMENT ON COLUMN cms_content_approval_log.from_status IS '전이 이전 상태';
COMMENT ON COLUMN cms_content_approval_log.to_status IS '전이 이후 상태';
COMMENT ON COLUMN cms_content_approval_log.actor_user_id IS '행위자 사용자 ID';
CREATE INDEX idx_content_approval_log_content ON cms_content_approval_log(content_id, created_at DESC);
COMMENT ON INDEX idx_content_approval_log_content IS '콘텐츠별 결재 이력 최신순 조회 최적화';

-- ---------------------------------------------------------------------------
-- 콘텐츠 텍사너미(분류) — 공통코드 미사용, 신규 테이블 기반
--  - 그룹(주제/지역/난이도 등) 여러 개 지원
--  - 노드(parent_id)로 무한 트리
--  - 조회 성능을 위해 closure table(ancestor/descendant) 유지
--  - 콘텐츠 테이블(cms_content)은 변경하지 않고 N:M 매핑 테이블로 연결
--  - 삭제 정책: 기본은 enabled=false(비활성). 물리 삭제는 자식/매핑 0건일 때만 허용(서버 검증)
-- ---------------------------------------------------------------------------
CREATE TABLE cms_taxonomy_group (
    id BIGSERIAL PRIMARY KEY,
    code VARCHAR(64) NOT NULL UNIQUE,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    enabled BOOLEAN NOT NULL DEFAULT TRUE,
    sort_order INT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    CONSTRAINT ck_taxonomy_group_sort CHECK (sort_order >= 0)
);
COMMENT ON TABLE cms_taxonomy_group IS '콘텐츠 분류(텍사너미) 그룹. 서로 다른 트리(주제/지역/난이도 등)를 분리해 운용한다.';
COMMENT ON COLUMN cms_taxonomy_group.code IS '그룹 코드(유일). 예: TOPIC, REGION, LEVEL';
COMMENT ON COLUMN cms_taxonomy_group.name IS '그룹 표시명';
COMMENT ON COLUMN cms_taxonomy_group.enabled IS '그룹 활성 여부(FALSE면 UI/선택에서 제외)';
COMMENT ON COLUMN cms_taxonomy_group.sort_order IS '그룹 정렬 순서(오름차순)';

CREATE TABLE cms_taxonomy_node (
    id BIGSERIAL PRIMARY KEY,
    group_id BIGINT NOT NULL REFERENCES cms_taxonomy_group(id) ON DELETE CASCADE,
    code VARCHAR(64) NOT NULL,
    name VARCHAR(255) NOT NULL,
    parent_id BIGINT REFERENCES cms_taxonomy_node(id) ON DELETE RESTRICT,
    sort_order INT NOT NULL DEFAULT 0,
    description TEXT,
    enabled BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    CONSTRAINT ck_taxonomy_node_sort CHECK (sort_order >= 0),
    CONSTRAINT uq_taxonomy_node_group_code UNIQUE (group_id, code)
);
COMMENT ON TABLE cms_taxonomy_node IS '콘텐츠 분류(텍사너미) 노드. group_id 범위 내에서 parent_id로 트리를 구성한다.';
COMMENT ON COLUMN cms_taxonomy_node.group_id IS '소속 그룹 ID(cms_taxonomy_group.id)';
COMMENT ON COLUMN cms_taxonomy_node.code IS '노드 코드(그룹 내 유일). 관리자 설정값';
COMMENT ON COLUMN cms_taxonomy_node.name IS '노드 표시명';
COMMENT ON COLUMN cms_taxonomy_node.parent_id IS '부모 노드 ID(루트는 NULL)';
COMMENT ON COLUMN cms_taxonomy_node.sort_order IS '동일 부모 하위 정렬 순서(오름차순)';
COMMENT ON COLUMN cms_taxonomy_node.enabled IS '노드 활성 여부(FALSE면 기본 UI/선택에서 제외)';
CREATE INDEX idx_taxonomy_node_group_parent_sort ON cms_taxonomy_node(group_id, parent_id, sort_order, id);
COMMENT ON INDEX idx_taxonomy_node_group_parent_sort IS '그룹+부모 기준 자식 노드 정렬 조회 최적화';

CREATE TABLE cms_taxonomy_closure (
    group_id BIGINT NOT NULL REFERENCES cms_taxonomy_group(id) ON DELETE CASCADE,
    ancestor_id BIGINT NOT NULL REFERENCES cms_taxonomy_node(id) ON DELETE CASCADE,
    descendant_id BIGINT NOT NULL REFERENCES cms_taxonomy_node(id) ON DELETE CASCADE,
    depth INT NOT NULL,
    PRIMARY KEY (group_id, ancestor_id, descendant_id),
    CONSTRAINT ck_taxonomy_closure_depth CHECK (depth >= 0)
);
COMMENT ON TABLE cms_taxonomy_closure IS '텍사너미 트리 조회 최적화용 closure table. ancestor 기준으로 모든 descendant를 단일 쿼리로 조회한다.';
COMMENT ON COLUMN cms_taxonomy_closure.group_id IS '소속 그룹 ID';
COMMENT ON COLUMN cms_taxonomy_closure.ancestor_id IS '상위(조상) 노드 ID';
COMMENT ON COLUMN cms_taxonomy_closure.descendant_id IS '하위(자손) 노드 ID';
COMMENT ON COLUMN cms_taxonomy_closure.depth IS 'ancestor→descendant 거리(자기 자신은 0)';
CREATE INDEX idx_taxonomy_closure_ancestor ON cms_taxonomy_closure(group_id, ancestor_id);
CREATE INDEX idx_taxonomy_closure_descendant ON cms_taxonomy_closure(group_id, descendant_id);
COMMENT ON INDEX idx_taxonomy_closure_ancestor IS '하위 포함 조회(ancestor→descendants) 최적화';
COMMENT ON INDEX idx_taxonomy_closure_descendant IS '상위 체인 조회(descendant→ancestors) 최적화';

CREATE TABLE cms_content_taxonomy_map (
    content_id BIGINT NOT NULL REFERENCES cms_content(id) ON DELETE CASCADE,
    taxonomy_id BIGINT NOT NULL REFERENCES cms_taxonomy_node(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    PRIMARY KEY (content_id, taxonomy_id)
);
COMMENT ON TABLE cms_content_taxonomy_map IS '콘텐츠-텍사너미 매핑(N:M). 콘텐츠는 여러 분류 노드에 연결될 수 있다.';
COMMENT ON COLUMN cms_content_taxonomy_map.content_id IS '콘텐츠 ID(cms_content.id)';
COMMENT ON COLUMN cms_content_taxonomy_map.taxonomy_id IS '텍사너미 노드 ID(cms_taxonomy_node.id)';
CREATE INDEX idx_content_taxonomy_taxonomy ON cms_content_taxonomy_map(taxonomy_id, content_id);
COMMENT ON INDEX idx_content_taxonomy_taxonomy IS '텍사너미 기준 콘텐츠 조회 최적화';

-- 사용자별 결재 라인(승인자 사전 설정) — 콘텐츠/자산 등 결재 워크플로에 재사용 가능
CREATE TABLE cms_approval_line (
    id BIGSERIAL PRIMARY KEY,
    owner_user_id VARCHAR(50) NOT NULL REFERENCES cms_user(userid) ON DELETE CASCADE ON UPDATE CASCADE,
    scope_type VARCHAR(32) NOT NULL DEFAULT 'USER_DEFAULT',
    -- USER_DEFAULT (향후: SITE_NODE, CONTENT_TYPE, SITE_NODE_AND_CONTENT_TYPE 등 확장)
    site_node_id BIGINT REFERENCES cms_site_node(id) ON DELETE CASCADE,
    content_type_id BIGINT REFERENCES cms_content_type(id) ON DELETE CASCADE,
    name VARCHAR(100),
    active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
COMMENT ON TABLE cms_approval_line IS '사용자별 결재 라인(승인자) 사전 설정. 결재 요청 시 단계별 승인자에게 요청을 라우팅하기 위한 기준 정보';
COMMENT ON COLUMN cms_approval_line.owner_user_id IS '결재 라인 소유자(설정한 사용자) ID';
COMMENT ON COLUMN cms_approval_line.scope_type IS '결재 라인 적용 범위 타입(초기: USER_DEFAULT)';
COMMENT ON COLUMN cms_approval_line.site_node_id IS '확장 대비: 사이트 노드 범위 지정(미사용 시 NULL)';
COMMENT ON COLUMN cms_approval_line.content_type_id IS '확장 대비: 콘텐츠 유형 범위 지정(미사용 시 NULL)';
COMMENT ON COLUMN cms_approval_line.name IS '라인 표시명(선택)';
COMMENT ON COLUMN cms_approval_line.active IS '활성 라인 여부(향후 다중 라인/버전 관리 대비)';
-- Postgres UNIQUE는 NULL을 서로 다른 값으로 취급하므로(site_node_id/content_type_id가 NULL이면 중복 허용),
-- 기본(USER_DEFAULT) 라인은 partial unique index로 1개만 허용한다.
CREATE UNIQUE INDEX uq_approval_line_user_default
ON cms_approval_line(owner_user_id)
WHERE scope_type = 'USER_DEFAULT'
  AND site_node_id IS NULL
  AND content_type_id IS NULL;
COMMENT ON INDEX uq_approval_line_user_default IS '사용자 기본 결재 라인(USER_DEFAULT) 유일성 보장';

-- 확장 대비: scope + (site_node_id, content_type_id) 조합 유일(둘 중 하나라도 지정된 경우에만 적용)
CREATE UNIQUE INDEX uq_approval_line_scoped
ON cms_approval_line(owner_user_id, scope_type, site_node_id, content_type_id)
WHERE site_node_id IS NOT NULL
   OR content_type_id IS NOT NULL;
COMMENT ON INDEX uq_approval_line_scoped IS '확장 범위 결재 라인 유일성(사이트/유형 지정 시)';
CREATE INDEX idx_approval_line_owner ON cms_approval_line(owner_user_id);
COMMENT ON INDEX idx_approval_line_owner IS '사용자별 결재 라인 조회 최적화';

CREATE TABLE cms_approval_line_stage (
    id BIGSERIAL PRIMARY KEY,
    approval_line_id BIGINT NOT NULL REFERENCES cms_approval_line(id) ON DELETE CASCADE,
    stage_no INT NOT NULL,
    rule VARCHAR(8) NOT NULL,
    -- ALL, ANY
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT ck_approval_line_stage_rule CHECK (rule IN ('ALL', 'ANY')),
    CONSTRAINT ck_approval_line_stage_no CHECK (stage_no >= 1)
);
COMMENT ON TABLE cms_approval_line_stage IS '결재 라인의 단계(1..N). 각 단계의 승인 규칙(ALL/ANY)을 저장';
COMMENT ON COLUMN cms_approval_line_stage.stage_no IS '결재 단계 번호(1부터 연속)';
COMMENT ON COLUMN cms_approval_line_stage.rule IS '단계 승인 규칙: ALL(전원 승인) / ANY(1명 승인)';
CREATE UNIQUE INDEX uq_approval_line_stage_no ON cms_approval_line_stage(approval_line_id, stage_no);
COMMENT ON INDEX uq_approval_line_stage_no IS '라인 내 단계 번호 유일성';
CREATE INDEX idx_approval_line_stage_line ON cms_approval_line_stage(approval_line_id, stage_no);
COMMENT ON INDEX idx_approval_line_stage_line IS '라인별 단계 조회 최적화';

CREATE TABLE cms_approval_line_stage_approver (
    id BIGSERIAL PRIMARY KEY,
    stage_id BIGINT NOT NULL REFERENCES cms_approval_line_stage(id) ON DELETE CASCADE,
    approver_user_id VARCHAR(50) NOT NULL REFERENCES cms_user(userid) ON DELETE CASCADE ON UPDATE CASCADE,
    sort_order INT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT ck_approval_line_stage_approver_sort CHECK (sort_order >= 0)
);
COMMENT ON TABLE cms_approval_line_stage_approver IS '결재 라인 단계별 결재자(승인자) 목록';
COMMENT ON COLUMN cms_approval_line_stage_approver.stage_id IS '결재 라인 단계 ID';
COMMENT ON COLUMN cms_approval_line_stage_approver.approver_user_id IS '결재자 사용자 ID(본인 포함 금지는 서버 검증으로 강제)';
COMMENT ON COLUMN cms_approval_line_stage_approver.sort_order IS 'UI 표시용 정렬 순서(동일 단계 내)';
CREATE UNIQUE INDEX uq_approval_line_stage_approver_user ON cms_approval_line_stage_approver(stage_id, approver_user_id);
COMMENT ON INDEX uq_approval_line_stage_approver_user IS '단계 내 결재자 중복 방지';
CREATE INDEX idx_approval_line_stage_approver_stage ON cms_approval_line_stage_approver(stage_id, sort_order, id);
COMMENT ON INDEX idx_approval_line_stage_approver_stage IS '단계별 결재자 목록 조회 최적화';

-- admin 기본 결재라인(USER_DEFAULT) 시드: 1단(ANY) + 결재자=본인(admin)
-- 여러 번 실행해도 중복/충돌 없이 동일 상태가 유지되도록 upsert로 구성한다.
WITH admin_user AS (
    SELECT userid
    FROM cms_user
    WHERE userid = 'admin'
    LIMIT 1
),
line_upsert AS (
    INSERT INTO cms_approval_line (owner_user_id, scope_type, name, active, created_at, updated_at)
    SELECT userid, 'USER_DEFAULT', '나의 결재 라인', TRUE, NOW(), NOW()
    FROM admin_user
    ON CONFLICT (owner_user_id)
        WHERE scope_type = 'USER_DEFAULT'
          AND site_node_id IS NULL
          AND content_type_id IS NULL
    DO UPDATE
    SET name = EXCLUDED.name,
        active = TRUE,
        updated_at = NOW()
    RETURNING id, owner_user_id
),
line_row AS (
    SELECT id, owner_user_id
    FROM line_upsert
    UNION ALL
    SELECT l.id, l.owner_user_id
    FROM cms_approval_line l
        JOIN admin_user a ON a.userid = l.owner_user_id
    WHERE l.scope_type = 'USER_DEFAULT'
      AND l.site_node_id IS NULL
      AND l.content_type_id IS NULL
    LIMIT 1
),
stage_upsert AS (
    INSERT INTO cms_approval_line_stage (approval_line_id, stage_no, rule, created_at, updated_at)
    SELECT id, 1, 'ANY', NOW(), NOW()
    FROM line_row
    ON CONFLICT (approval_line_id, stage_no)
    DO UPDATE
    SET rule = 'ANY',
        updated_at = NOW()
    RETURNING id, approval_line_id
),
stage_row AS (
    SELECT id, approval_line_id
    FROM stage_upsert
    UNION ALL
    SELECT s.id, s.approval_line_id
    FROM cms_approval_line_stage s
        JOIN line_row l ON l.id = s.approval_line_id
    WHERE s.stage_no = 1
    LIMIT 1
)
INSERT INTO cms_approval_line_stage_approver (stage_id, approver_user_id, sort_order, created_at)
SELECT s.id, l.owner_user_id, 0, NOW()
FROM stage_row s
    JOIN line_row l ON l.id = s.approval_line_id
ON CONFLICT (stage_id, approver_user_id)
DO UPDATE
SET sort_order = 0;

-- 발행 신청(결재 기안) — 결재라인 기반 단계별 요청/결정 및 다건 콘텐츠 묶음 처리
CREATE TABLE cms_deploy_request (
    id BIGSERIAL PRIMARY KEY,
    request_type VARCHAR(32) NOT NULL,
    -- DEPLOY, CANCEL, SCHEDULE_DEPLOY, SCHEDULE_CANCEL
    priority VARCHAR(16) NOT NULL DEFAULT 'NORMAL',
    -- NORMAL, URGENT
    requested_by VARCHAR(50) NOT NULL REFERENCES cms_user(userid) ON UPDATE CASCADE,
    requested_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    schedule_at TIMESTAMPTZ,
    message TEXT,
    status VARCHAR(24) NOT NULL DEFAULT 'SUBMITTED',
    -- DRAFT, SUBMITTED, IN_REVIEW, APPROVED, REJECTED, CANCELLED, PROCESSING, DONE, FAILED
    approval_line_id BIGINT REFERENCES cms_approval_line(id) ON DELETE SET NULL,
    current_stage_no INT NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT ck_deploy_request_type CHECK (request_type IN ('DEPLOY', 'CANCEL', 'SCHEDULE_DEPLOY', 'SCHEDULE_CANCEL')),
    CONSTRAINT ck_deploy_request_priority CHECK (priority IN ('NORMAL', 'URGENT')),
    CONSTRAINT ck_deploy_request_status CHECK (status IN ('DRAFT', 'SUBMITTED', 'IN_REVIEW', 'APPROVED', 'REJECTED', 'CANCELLED', 'PROCESSING', 'DONE', 'FAILED')),
    CONSTRAINT ck_deploy_request_stage_no CHECK (current_stage_no >= 1)
);
COMMENT ON TABLE cms_deploy_request IS '발행 신청(결재 기안) 헤더. 결재라인에 따라 단계별 승인 후 worker가 발행/취소/예약을 처리';
COMMENT ON COLUMN cms_deploy_request.request_type IS '요청 유형: DEPLOY(즉시), CANCEL(발행취소), SCHEDULE_DEPLOY(예약발행), SCHEDULE_CANCEL(예약취소)';
COMMENT ON COLUMN cms_deploy_request.priority IS '요청 우선순위: NORMAL/URGENT';
COMMENT ON COLUMN cms_deploy_request.requested_by IS '요청자 사용자 ID';
COMMENT ON COLUMN cms_deploy_request.schedule_at IS '예약 대상 시각(예약 요청에서만 사용)';
COMMENT ON COLUMN cms_deploy_request.message IS '요청 사유/전달 메모(선택)';
COMMENT ON COLUMN cms_deploy_request.status IS '요청 상태: SUBMITTED→(결재)→APPROVED/REJECTED, 이후 worker 처리 PROCESSING→DONE/FAILED';
COMMENT ON COLUMN cms_deploy_request.approval_line_id IS '요청에 사용된 결재 라인 템플릿 ID(삭제 시 NULL)';
COMMENT ON COLUMN cms_deploy_request.current_stage_no IS '현재 결재 진행 단계 번호(1..N)';
CREATE INDEX idx_deploy_request_requested_by ON cms_deploy_request(requested_by, requested_at DESC);
CREATE INDEX idx_deploy_request_status ON cms_deploy_request(status, requested_at DESC);
CREATE INDEX idx_deploy_request_current_stage ON cms_deploy_request(status, current_stage_no, requested_at DESC);
COMMENT ON INDEX idx_deploy_request_requested_by IS '요청자 기준 발행 신청 목록 조회 최적화';
COMMENT ON INDEX idx_deploy_request_status IS '상태별 발행 신청 목록 조회 최적화';
COMMENT ON INDEX idx_deploy_request_current_stage IS '결재 진행 중(IN_REVIEW 등) 현재 단계 필터링 최적화';

CREATE TABLE cms_deploy_request_item (
    id BIGSERIAL PRIMARY KEY,
    deploy_request_id BIGINT NOT NULL REFERENCES cms_deploy_request(id) ON DELETE CASCADE,
    content_id BIGINT NOT NULL REFERENCES cms_content(id) ON DELETE CASCADE,
    revision_id BIGINT REFERENCES cms_content_revision(id) ON DELETE SET NULL,
    content_snapshot JSONB DEFAULT '{}',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
COMMENT ON TABLE cms_deploy_request_item IS '발행 신청 대상 콘텐츠 목록(다건 지원). 요청 1건에 콘텐츠 N건을 연결';
COMMENT ON COLUMN cms_deploy_request_item.revision_id IS '요청 시점 작업 리비전 ID(정책에 따라 NULL 가능)';
COMMENT ON COLUMN cms_deploy_request_item.content_snapshot IS '표시용 스냅샷(JSONB). 제목/슬러그/경로 등 UI 용';
CREATE UNIQUE INDEX uq_deploy_request_item_content ON cms_deploy_request_item(deploy_request_id, content_id);
CREATE INDEX idx_deploy_request_item_request ON cms_deploy_request_item(deploy_request_id);
CREATE INDEX idx_deploy_request_item_content ON cms_deploy_request_item(content_id);
COMMENT ON INDEX uq_deploy_request_item_content IS '동일 요청 내 콘텐츠 중복 방지';

CREATE TABLE cms_deploy_request_stage (
    id BIGSERIAL PRIMARY KEY,
    deploy_request_id BIGINT NOT NULL REFERENCES cms_deploy_request(id) ON DELETE CASCADE,
    stage_no INT NOT NULL,
    rule VARCHAR(8) NOT NULL,
    status VARCHAR(16) NOT NULL DEFAULT 'PENDING',
    approved_count INT NOT NULL DEFAULT 0,
    rejected_count INT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT ck_deploy_request_stage_no CHECK (stage_no >= 1),
    CONSTRAINT ck_deploy_request_stage_rule CHECK (rule IN ('ALL', 'ANY')),
    CONSTRAINT ck_deploy_request_stage_status CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED'))
);
COMMENT ON TABLE cms_deploy_request_stage IS '발행 신청 결재 단계 실행 인스턴스. 결재라인 템플릿을 요청 생성 시 복제';
CREATE UNIQUE INDEX uq_deploy_request_stage_no ON cms_deploy_request_stage(deploy_request_id, stage_no);
CREATE INDEX idx_deploy_request_stage_request ON cms_deploy_request_stage(deploy_request_id, stage_no);
COMMENT ON INDEX uq_deploy_request_stage_no IS '요청 내 단계 번호 유일성';

CREATE TABLE cms_deploy_request_stage_approver (
    id BIGSERIAL PRIMARY KEY,
    deploy_request_stage_id BIGINT NOT NULL REFERENCES cms_deploy_request_stage(id) ON DELETE CASCADE,
    approver_user_id VARCHAR(50) NOT NULL REFERENCES cms_user(userid) ON DELETE CASCADE ON UPDATE CASCADE,
    decision VARCHAR(8) NOT NULL DEFAULT 'NONE',
    decided_at TIMESTAMPTZ,
    comment TEXT,
    sort_order INT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT ck_deploy_request_approver_decision CHECK (decision IN ('NONE', 'APPROVE', 'REJECT')),
    CONSTRAINT ck_deploy_request_approver_sort CHECK (sort_order >= 0)
);
COMMENT ON TABLE cms_deploy_request_stage_approver IS '발행 신청 단계별 결재자(승인자) 및 결정 기록';
CREATE UNIQUE INDEX uq_deploy_request_stage_approver_user ON cms_deploy_request_stage_approver(deploy_request_stage_id, approver_user_id);
CREATE INDEX idx_deploy_request_stage_approver_stage ON cms_deploy_request_stage_approver(deploy_request_stage_id, sort_order, id);
COMMENT ON INDEX uq_deploy_request_stage_approver_user IS '단계 내 결재자 중복 방지';

CREATE TABLE cms_deploy_request_check (
    id BIGSERIAL PRIMARY KEY,
    deploy_request_id BIGINT NOT NULL REFERENCES cms_deploy_request(id) ON DELETE CASCADE,
    check_code VARCHAR(50) NOT NULL,
    status VARCHAR(8) NOT NULL,
    -- PASS, FAIL, WARN
    message TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT ck_deploy_request_check_status CHECK (status IN ('PASS', 'FAIL', 'WARN'))
);
COMMENT ON TABLE cms_deploy_request_check IS '발행 신청 전 메타데이터/정합성 체크 결과. 초기에는 모두 PASS로 처리 가능';
CREATE UNIQUE INDEX uq_deploy_request_check_code ON cms_deploy_request_check(deploy_request_id, check_code);
CREATE INDEX idx_deploy_request_check_request ON cms_deploy_request_check(deploy_request_id);
COMMENT ON INDEX uq_deploy_request_check_code IS '요청 내 체크 항목(check_code) 유일성';

-- 4. 콘텐츠 발행·동기화 후처리 큐 (검색 색인·캐시 무효화 등; worker가 소비)
CREATE TABLE cms_content_deploy_event (
    id BIGSERIAL PRIMARY KEY,
    aggregate_type VARCHAR(50) NOT NULL,
    -- ex: CONTENT
    aggregate_id BIGINT NOT NULL,
    event_type VARCHAR(50) NOT NULL,
    -- ex: CONTENT_PUBLISHED, CONTENT_ARCHIVED
    payload JSONB NOT NULL,
    processed BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    created_by VARCHAR(50) REFERENCES cms_user(userid) ON UPDATE CASCADE,
    updated_by VARCHAR(50) REFERENCES cms_user(userid) ON UPDATE CASCADE,
    processed_at TIMESTAMPTZ
);
COMMENT ON TABLE cms_content_deploy_event IS '콘텐츠 발행·동기화 후처리 이벤트 큐(검색/캐시 등). Author 적재 → worker 소비';
COMMENT ON COLUMN cms_content_deploy_event.aggregate_type IS '대상 유형(예: CONTENT)';
COMMENT ON COLUMN cms_content_deploy_event.event_type IS '발행·동기화 이벤트 타입(예: CONTENT_PUBLISHED)';
COMMENT ON COLUMN cms_content_deploy_event.aggregate_id IS '대상 ID(예: content_id)';
COMMENT ON COLUMN cms_content_deploy_event.payload IS '페이로드(JSONB)';
COMMENT ON COLUMN cms_content_deploy_event.processed IS '후속 처리 완료 여부';
COMMENT ON COLUMN cms_content_deploy_event.processed_at IS '후속 처리 완료 시각';
CREATE INDEX idx_content_deploy_event_unprocessed ON cms_content_deploy_event(processed, created_at)
WHERE processed = FALSE;
COMMENT ON INDEX idx_content_deploy_event_unprocessed IS '미처리 발행 이벤트 폴링 최적화(processed=false + created_at)';
-- 4a. 인박스 알림 (Notification)
CREATE TABLE cms_notification_template (
    id BIGSERIAL PRIMARY KEY,
    template_code VARCHAR(100) NOT NULL,
    template_name VARCHAR(100) NOT NULL,
    title_tpl TEXT NOT NULL,
    body_tpl TEXT NOT NULL,
    email_title_tpl TEXT,
    email_body_tpl TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_by VARCHAR(50) REFERENCES cms_user(userid) ON UPDATE CASCADE,
    updated_by VARCHAR(50) REFERENCES cms_user(userid) ON UPDATE CASCADE,
    deleted_at TIMESTAMPTZ,
    deleted_by VARCHAR(50) REFERENCES cms_user(userid) ON UPDATE CASCADE
);
COMMENT ON TABLE cms_notification_template IS '인박스 알림 메시지 템플릿. ${key} 치환자를 포함할 수 있다';
COMMENT ON COLUMN cms_notification_template.template_code IS '템플릿 코드(예: APPROVAL_REQUESTED). 유일';
COMMENT ON COLUMN cms_notification_template.template_name IS '템플릿 표시명(인박스 필터 select 라벨 등 UI 표시용)';
COMMENT ON COLUMN cms_notification_template.title_tpl IS '제목 템플릿(${key} 치환자 지원)';
COMMENT ON COLUMN cms_notification_template.body_tpl IS '본문 템플릿(${key} 치환자 지원)';
COMMENT ON COLUMN cms_notification_template.email_title_tpl IS '메일 제목 템플릿(${key} 치환). NULL이면 인앱 제목 렌더 결과로 메일 제목 발송';
COMMENT ON COLUMN cms_notification_template.email_body_tpl IS '메일 본문 템플릿(${key} 치환). NULL이면 인앱 본문 렌더 결과로 메일 본문 발송';
COMMENT ON COLUMN cms_notification_template.created_by IS '생성자 사용자 ID(cms_user.userid)';
COMMENT ON COLUMN cms_notification_template.updated_by IS '수정자 사용자 ID(cms_user.userid)';
COMMENT ON COLUMN cms_notification_template.deleted_at IS '삭제 시각(NULL이면 활성 템플릿)';
COMMENT ON COLUMN cms_notification_template.deleted_by IS '삭제자 사용자 ID(cms_user.userid)';
CREATE UNIQUE INDEX uq_notification_template_code_active ON cms_notification_template(template_code)
WHERE deleted_at IS NULL;
COMMENT ON INDEX uq_notification_template_code_active IS '활성 템플릿(template_code) 유일성 보장(deleted_at IS NULL)';
INSERT INTO cms_notification_template (
        template_code,
        template_name,
        title_tpl,
        body_tpl,
        email_title_tpl,
        email_body_tpl
    )
VALUES (
        'APPROVAL_REQUESTED',
        '결재 요청',
        '${sender}님이 결재를 요청했습니다 — ${title}',
        E'신청 건: ${title}\n신청 내용: ${requestMessage}\n대상 콘텐츠: ${contentTitles}\n링크: ${linkLabel}',
        '[Sunset CMS] 결재 요청 — ${title}',
        E'안녕하세요.\n\nSunset CMS에서 결재 요청 알림입니다.\n\n• 요청자: ${sender}\n• 신청 건: ${title}\n• 신청 내용: ${requestMessage}\n• 대상 콘텐츠: ${contentTitles}\n• 바로가기: ${linkLabel}\n\n감사합니다.'
    ),
    (
        'APPROVAL_APPROVED',
        '결재 승인',
        '${sender}님이 결재를 승인했습니다 — ${title}',
        E'신청 건: ${title}\n신청 내용: ${requestMessage}\n대상 콘텐츠: ${contentTitles}\n링크: ${linkLabel}',
        '[Sunset CMS] 결재 승인 — ${title}',
        E'안녕하세요.\n\nSunset CMS에서 결재가 승인되었습니다.\n\n• 처리자: ${sender}\n• 신청 건: ${title}\n• 신청 내용: ${requestMessage}\n• 대상 콘텐츠: ${contentTitles}\n• 바로가기: ${linkLabel}\n\n감사합니다.'
    ),
    (
        'APPROVAL_REJECTED',
        '결재 반려',
        '${sender}님이 결재를 반려했습니다 — ${title}',
        E'신청 건: ${title}\n신청 내용: ${requestMessage}\n대상 콘텐츠: ${contentTitles}\n반려 사유: ${reason}\n링크: ${linkLabel}',
        '[Sunset CMS] 결재 반려 — ${title}',
        E'안녕하세요.\n\nSunset CMS에서 결재가 반려되었습니다.\n\n• 처리자: ${sender}\n• 신청 건: ${title}\n• 신청 내용: ${requestMessage}\n• 대상 콘텐츠: ${contentTitles}\n• 반려 사유: ${reason}\n• 바로가기: ${linkLabel}\n\n감사합니다.'
    ),
    (
        'ACCOUNT_REQUEST_SUBMITTED',
        '계정 신청 접수',
        '계정 신청: ${requestedUserid}',
        E'사용자 ID: ${requestedUserid}\n\n사용자명: ${username}\n\n이메일: ${email}\n\n신청 사유: ${reason}\n\n신청 번호: ${requestId}',
        '[Sunset CMS] 계정 신청이 접수되었습니다 (${requestedUserid})',
        E'안녕하세요.\n\nSunset CMS에 새 계정 신청이 접수되었습니다.\n\n• 신청 로그인 ID: ${requestedUserid}\n• 사용자명: ${username}\n• 이메일: ${email}\n• 신청 사유: ${reason}\n• 신청 번호: ${requestId}\n\n관리 화면에서 검토해 주세요.\n\n감사합니다.'
    ),
    (
        'DEPLOY_REQUEST_SUBMITTED',
        '발행 신청 접수(요청자)',
        '발행 신청이 접수되었습니다 (${priorityLabel}) — ${title}',
        E'신청 건: ${title}\n요청 유형: ${requestTypeLabel}\n신청 내용: ${requestMessage}\n대상 콘텐츠(${contentCount}건): ${contentTitles}\n요청자: ${sender}\n\n링크: ${linkLabel}',
        '[Sunset CMS] 발행 신청 접수 — ${requestTypeLabel} (${priorityLabel})',
        E'안녕하세요.\n\nSunset CMS에서 발행 신청이 접수되었습니다.\n\n• 신청 건: ${title}\n• 요청 유형: ${requestTypeLabel}\n• 우선순위: ${priorityLabel}\n• 신청 내용: ${requestMessage}\n• 대상 콘텐츠(${contentCount}건): ${contentTitles}\n• 요청자: ${sender}\n• 바로가기: ${linkLabel}\n\n감사합니다.'
    ),
    (
        'DEPLOY_REQUEST_ACTION_REQUIRED',
        '발행 신청 결재 필요(결재자)',
        '발행 신청 결재가 필요합니다 (${priorityLabel}) — ${title}',
        E'신청 건: ${title}\n요청 유형: ${requestTypeLabel}\n신청 내용: ${requestMessage}\n대상 콘텐츠(${contentCount}건): ${contentTitles}\n요청자: ${sender}\n현재 단계: ${stageNo}단계\n\n링크: ${linkLabel}',
        '[Sunset CMS] 발행 신청 결재 필요 — ${requestTypeLabel} (${priorityLabel})',
        E'안녕하세요.\n\nSunset CMS에서 발행 신청 결재가 필요합니다.\n\n• 신청 건: ${title}\n• 요청 유형: ${requestTypeLabel}\n• 우선순위: ${priorityLabel}\n• 신청 내용: ${requestMessage}\n• 대상 콘텐츠(${contentCount}건): ${contentTitles}\n• 요청자: ${sender}\n• 현재 단계: ${stageNo}단계\n• 바로가기: ${linkLabel}\n\n감사합니다.'
    ),
    (
        'DEPLOY_REQUEST_CANCELLED',
        '발행 신청 취소',
        '${sender}님이 발행 신청을 취소했습니다 — ${title}',
        E'신청 건: ${title}\n신청 내용: ${requestMessage}\n대상 콘텐츠: ${contentTitles}\n취소 사유: ${cancelReason}\n\n링크: ${linkLabel}',
        '[Sunset CMS] 발행 신청 취소',
        E'안녕하세요.\n\nSunset CMS에서 발행 신청이 취소되었습니다.\n\n• 신청 건: ${title}\n• 요청자: ${sender}\n• 신청 내용: ${requestMessage}\n• 대상 콘텐츠: ${contentTitles}\n• 취소 사유: ${cancelReason}\n• 바로가기: ${linkLabel}\n\n감사합니다.'
    ),
    (
        'PASSWORD_RESET_OPERATOR_HANDOFF',
        '임시 비밀번호(담당자 전달용)',
        '[임시 비밀번호] ${targetLoginId} 계정 — 담당자 확인',
        E'메일 미연동·평문 로그 모드에서 임시 비밀번호가 발급되었습니다. 대상 사용자에게 안전한 채널로 전달하세요.\n\n• 처리 담당(로그인 ID): ${operatorLoginId}\n• 대상 로그인 ID: ${targetLoginId}\n• 대상 내부 사용자 번호: ${targetUserId}\n• 등록 이메일: ${targetEmail}\n• 임시 비밀번호: ${plainTempPassword}\n\n※ 본 알림은 cms.auth.password-reset.log-plain-temp-password=true 일 때만 발송됩니다.',
        '[Sunset CMS] 임시 비밀번호 발급(담당자 안내)',
        E'안녕하세요.\n\n임시 비밀번호가 발급되었습니다.\n\n• 처리 담당(로그인 ID): ${operatorLoginId}\n• 대상 로그인 ID: ${targetLoginId}\n• 대상 내부 사용자 번호: ${targetUserId}\n\n보안을 위해 임시 비밀번호는 관리자 인박스 본문에서만 확인할 수 있습니다.\n\n감사합니다.'
    );
CREATE TABLE cms_notification (
    id BIGSERIAL PRIMARY KEY,
    type VARCHAR(50) NOT NULL,
    -- APPROVAL_REQUESTED, APPROVAL_APPROVED 등 도메인 이벤트 타입
    sender_user_id VARCHAR(50) REFERENCES cms_user(userid) ON UPDATE CASCADE,
    sender_username VARCHAR(100),
    -- 발신 시점 로그인 ID(cms_user.userid) 스냅샷
    template_code VARCHAR(100),
    title VARCHAR(255) NOT NULL,
    -- 렌더링된 제목 스냅샷
    body TEXT NOT NULL,
    -- 렌더링된 본문 스냅샷
    route_key VARCHAR(100),
    -- 딥링크 키(예: APPROVAL_DETAIL)
    route_params JSONB NOT NULL DEFAULT '{}',
    -- 딥링크 파라미터(JSON)
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_by VARCHAR(50) REFERENCES cms_user(userid) ON UPDATE CASCADE
);
COMMENT ON TABLE cms_notification IS '인박스 알림 마스터. 템플릿 렌더 결과(title/body)와 딥링크(route_key/route_params) 스냅샷을 보관';
COMMENT ON COLUMN cms_notification.type IS '알림 이벤트 타입(예: APPROVAL_REQUESTED)';
COMMENT ON COLUMN cms_notification.sender_user_id IS '발신자 사용자 ID(NULL 가능: 시스템 알림)';
COMMENT ON COLUMN cms_notification.sender_username IS '발신 시점 로그인 ID(cms_user.userid) 스냅샷';
COMMENT ON COLUMN cms_notification.template_code IS '사용한 템플릿 코드(추적용). 템플릿 삭제/변경과 무관하게 알림 본문은 스냅샷으로 유지';
COMMENT ON COLUMN cms_notification.title IS '알림 제목 스냅샷(발송 시점 렌더 결과)';
COMMENT ON COLUMN cms_notification.body IS '알림 본문 스냅샷(발송 시점 렌더 결과)';
COMMENT ON COLUMN cms_notification.route_key IS '딥링크 라우트 키(경로 변경에도 안정적). 예: APPROVAL_DETAIL';
COMMENT ON COLUMN cms_notification.route_params IS '딥링크 파라미터(JSON). 예: {\"id\":123}';
CREATE INDEX idx_notification_created_at ON cms_notification(created_at DESC);
CREATE INDEX idx_notification_sender_created ON cms_notification(sender_user_id, created_at DESC);
COMMENT ON INDEX idx_notification_created_at IS '알림 최신순 조회 최적화';
COMMENT ON INDEX idx_notification_sender_created IS '발신자별 알림 조회 최적화';
CREATE TABLE cms_notification_recipient (
    notification_id BIGINT NOT NULL REFERENCES cms_notification(id) ON DELETE CASCADE,
    receiver_user_id VARCHAR(50) NOT NULL REFERENCES cms_user(userid) ON DELETE CASCADE ON UPDATE CASCADE,
    delivered_at TIMESTAMPTZ,
    read_at TIMESTAMPTZ,
    PRIMARY KEY (notification_id, receiver_user_id)
);
COMMENT ON TABLE cms_notification_recipient IS '알림 수신자별 상태(1:N). 읽음 처리(read_at) 및 수신자 단위 추적';
COMMENT ON COLUMN cms_notification_recipient.notification_id IS '알림 ID(cms_notification.id)';
COMMENT ON COLUMN cms_notification_recipient.receiver_user_id IS '수신자 사용자 ID(cms_user.userid)';
COMMENT ON COLUMN cms_notification_recipient.delivered_at IS '인앱 노출/전달 시각(선택)';
COMMENT ON COLUMN cms_notification_recipient.read_at IS '읽음 처리 시각(NULL이면 미확인)';
CREATE INDEX idx_notification_recipient_user_unread ON cms_notification_recipient(receiver_user_id, read_at, notification_id);
COMMENT ON INDEX idx_notification_recipient_user_unread IS '사용자별 알림 조회 + 미확인 필터(read_at) 최적화';
CREATE TABLE cms_notification_delivery_log (
    id BIGSERIAL PRIMARY KEY,
    notification_id BIGINT NOT NULL REFERENCES cms_notification(id) ON DELETE CASCADE,
    channel VARCHAR(20) NOT NULL,
    -- EMAIL, MESSENGER, INTEGRATION 등
    status VARCHAR(20) NOT NULL,
    -- PENDING, SUCCESS, FAIL, SKIPPED
    attempted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    error_message VARCHAR(500)
);
COMMENT ON TABLE cms_notification_delivery_log IS '외부 연동 발송 기록(현재는 로그-only 지점). 실패해도 메인 업무 트랜잭션을 롤백하지 않는다';
COMMENT ON COLUMN cms_notification_delivery_log.channel IS '발송 채널(EMAIL/MESSENGER 등)';
COMMENT ON COLUMN cms_notification_delivery_log.status IS '발송 상태(PENDING/SUCCESS/FAIL/SKIPPED)';
COMMENT ON COLUMN cms_notification_delivery_log.error_message IS '실패/스킵 사유';
CREATE INDEX idx_notification_delivery_log_notification ON cms_notification_delivery_log(notification_id, attempted_at DESC);
CREATE INDEX idx_notification_delivery_log_status_time ON cms_notification_delivery_log(status, attempted_at DESC);
COMMENT ON INDEX idx_notification_delivery_log_notification IS '알림별 발송 이력 최신순 조회 최적화';
COMMENT ON INDEX idx_notification_delivery_log_status_time IS '상태별 발송 이력 조회 최적화';
-- 5. 감사 로그 (사용자 Action 기준,  감사 로그용)
-- request_uri: path만 저장(쿼리 스트링 미포함). client_ip: X-Forwarded-For 반영. stack_trace: 앱에서 최대 8KB 절단.
-- created_at/updated_at: 요청 시작·종료 시각(UTC, 앱에서 설정). elapsed_ms: 상기 구간 소요(ms).
-- success: 컨트롤러 정상 완료 true, 예외 시 false. resource_id: @PathVariable id만(목록 page와 무관).
-- created_by/updated_by: 사용자 PK가 아니라 로그인명(username) 스냅샷(VARCHAR).
-- 보관 정책 적용 권장(예: 1년). created_at 기준 RANGE 파티션(2026-01~2035-12 월별 자식·DEFAULT), 복합 PK(id, created_at).
CREATE TABLE cms_audit_log (
    id BIGSERIAL,
    user_id VARCHAR(50),
    username VARCHAR(50),
    role VARCHAR(50),
    action_type VARCHAR(50) NOT NULL,
    resource_type VARCHAR(50) NOT NULL,
    resource_id BIGINT,
    -- 숫자 식별자 (id)
    resource_slug VARCHAR(255),
    -- slug 기반 식별자 (URL 친화 문자열)
    request_uri VARCHAR(500),
    -- path only (no query string)
    http_method VARCHAR(10),
    client_ip VARCHAR(50),
    -- 가능 시 IPv4 문자열(IPv4-mapped IPv6 등 정규화). 순수 IPv6만 있으면 NULL
    user_agent VARCHAR(500),
    -- 저장 시 길이 제한 적용 가능
    success BOOLEAN NOT NULL,
    response_status SMALLINT,
    -- HTTP 응답 코드 (200, 401, 500 등)
    error_code VARCHAR(50),
    error_message TEXT,
    -- 긴 메시지 허용, 앱에서 길이 제한 가능
    stack_trace TEXT,
    -- 앱에서 최대 8KB 절단
    trace_id VARCHAR(100),
    elapsed_ms BIGINT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ,
    created_by VARCHAR(100),
    updated_by VARCHAR(100),
    request_snapshot TEXT,
    response_snapshot TEXT,
    PRIMARY KEY (id, created_at)
) PARTITION BY RANGE (created_at);
COMMENT ON TABLE cms_audit_log IS '관리자 API/화면 작업 감사 로그(LOGGED). 요청/응답/오류/추적ID/소요시간 저장';
COMMENT ON COLUMN cms_audit_log.user_id IS '행위 사용자 로그인 ID(cms_user.userid, 알 수 없으면 NULL)';
COMMENT ON COLUMN cms_audit_log.username IS '행위 사용자 로그인명 스냅샷';
COMMENT ON COLUMN cms_audit_log.role IS '행위 사용자 역할명 스냅샷';
COMMENT ON COLUMN cms_audit_log.action_type IS '요청 액션 유형';
COMMENT ON COLUMN cms_audit_log.resource_type IS '리소스 유형(도메인 단위)';
COMMENT ON COLUMN cms_audit_log.resource_id IS '리소스 숫자 식별자';
COMMENT ON COLUMN cms_audit_log.resource_slug IS '리소스 slug 식별자';
COMMENT ON COLUMN cms_audit_log.request_uri IS '요청 URI 경로(path only)';
COMMENT ON COLUMN cms_audit_log.http_method IS 'HTTP 메서드';
COMMENT ON COLUMN cms_audit_log.client_ip IS '클라이언트 IP';
COMMENT ON COLUMN cms_audit_log.success IS '요청 처리 성공 여부';
COMMENT ON COLUMN cms_audit_log.response_status IS 'HTTP 응답 상태 코드';
COMMENT ON COLUMN cms_audit_log.error_code IS '도메인 에러 코드';
COMMENT ON COLUMN cms_audit_log.error_message IS '에러 메시지';
COMMENT ON COLUMN cms_audit_log.trace_id IS '요청 추적 ID';
COMMENT ON COLUMN cms_audit_log.elapsed_ms IS '요청 처리 시간(ms)';
COMMENT ON COLUMN cms_audit_log.created_at IS '행 기록 시각(파티션 키, 앱 미설정 시 DB 기본값 NOW())';
COMMENT ON COLUMN cms_audit_log.request_snapshot IS '요청 스냅샷(JSON 문자열, 마스킹·길이 제한 적용). multipart 파일·바이너리 제외. 설정 cms.audit.snapshot.request-enabled';
COMMENT ON COLUMN cms_audit_log.response_snapshot IS '응답 스냅샷(JSON 문자열, 마스킹·길이 제한 적용). 파일/스트리밍 응답 제외. 설정 cms.audit.snapshot.response-enabled';
DO $$
DECLARE
    i INT;
    ts_start TIMESTAMPTZ;
    ts_end TIMESTAMPTZ;
    p_name TEXT;
BEGIN
    FOR i IN 0..119 LOOP
        ts_start := TIMESTAMPTZ '2026-01-01 00:00:00+00' + make_interval(months => i);
        ts_end := ts_start + INTERVAL '1 month';
        p_name := 'cms_audit_log_p' || to_char(ts_start AT TIME ZONE 'UTC', 'YYYYMM');
        EXECUTE format(
            'CREATE TABLE %I PARTITION OF cms_audit_log FOR VALUES FROM (%L) TO (%L)',
            p_name,
            ts_start,
            ts_end);
    END LOOP;
END
$$;
CREATE TABLE cms_audit_log_default PARTITION OF cms_audit_log DEFAULT;
COMMENT ON TABLE cms_audit_log_default IS '월별 파티션 범위 밖 created_at(예: 2036-01 이후) 행용 기본 파티션';
-- 감사 로그 인덱스 (조회/리포트용)
CREATE INDEX idx_audit_log_created_at ON cms_audit_log(created_at);
CREATE INDEX idx_audit_log_user_id ON cms_audit_log(user_id);
CREATE INDEX idx_audit_log_action_type ON cms_audit_log(action_type);
CREATE INDEX idx_audit_log_success ON cms_audit_log(success);
CREATE INDEX idx_audit_log_trace_id ON cms_audit_log(trace_id);
CREATE INDEX idx_audit_log_resource ON cms_audit_log(resource_type, resource_id);
CREATE INDEX idx_audit_log_resource_slug ON cms_audit_log(resource_type, resource_slug);
COMMENT ON INDEX idx_audit_log_created_at IS '감사 로그 기간 검색/정렬 최적화';
COMMENT ON INDEX idx_audit_log_user_id IS '사용자별 감사 로그 조회 최적화';
COMMENT ON INDEX idx_audit_log_action_type IS '액션 유형별 감사 로그 조회 최적화';
COMMENT ON INDEX idx_audit_log_success IS '성공/실패 기준 감사 로그 필터링 최적화';
COMMENT ON INDEX idx_audit_log_trace_id IS 'trace_id 기반 요청 추적 조회 최적화';
COMMENT ON INDEX idx_audit_log_resource IS '리소스 유형/ID 기준 감사 로그 조회 최적화';
COMMENT ON INDEX idx_audit_log_resource_slug IS '리소스 slug 기준 감사 로그 조회 최적화';
-- 5a. 목록 다운로드 이력 (감사·사용자 등 내보내기 사유·포맷·필터 스냅샷). LOGGED(감사 부가 로그와 동일 정책).
CREATE TABLE cms_export_download_log (
    id BIGSERIAL PRIMARY KEY,
    export_type VARCHAR(32) NOT NULL,
    download_mode VARCHAR(20) NOT NULL,
    reason VARCHAR(2000) NOT NULL,
    file_format VARCHAR(8) NOT NULL,
    row_count BIGINT NOT NULL,
    threshold_used INT,
    filter_snapshot JSONB,
    page_index INT,
    page_size INT,
    user_id VARCHAR(50),
    username VARCHAR(100),
    role_name VARCHAR(50),
    client_ip VARCHAR(100),
    user_agent VARCHAR(500),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    duration_ms BIGINT,
    success BOOLEAN NOT NULL DEFAULT FALSE,
    error_message VARCHAR(500)
);
COMMENT ON TABLE cms_export_download_log IS '관리 목록 내보내기(XLSX/CSV) 이력 및 다운로드 사유(LOGGED)';
COMMENT ON COLUMN cms_export_download_log.export_type IS '내보내기 도메인 유형(AUDIT_LOG/USER_LIST 등)';
COMMENT ON COLUMN cms_export_download_log.download_mode IS '다운로드 모드(직접/사유입력 등)';
COMMENT ON COLUMN cms_export_download_log.reason IS '다운로드 사유';
COMMENT ON COLUMN cms_export_download_log.file_format IS '파일 포맷(XLSX/CSV)';
COMMENT ON COLUMN cms_export_download_log.row_count IS '내보내기 대상 건수';
COMMENT ON COLUMN cms_export_download_log.threshold_used IS '사유 입력 임계값';
COMMENT ON COLUMN cms_export_download_log.filter_snapshot IS '조회 필터 스냅샷(JSONB)';
COMMENT ON COLUMN cms_export_download_log.user_id IS '요청 사용자 로그인 ID(cms_user.userid)';
COMMENT ON COLUMN cms_export_download_log.duration_ms IS '내보내기 처리 시간(ms)';
COMMENT ON COLUMN cms_export_download_log.success IS '내보내기 성공 여부';
CREATE INDEX idx_export_download_log_created_at ON cms_export_download_log(created_at DESC);
CREATE INDEX idx_export_download_log_type_created ON cms_export_download_log(export_type, created_at DESC);
CREATE INDEX idx_export_download_log_user_created ON cms_export_download_log(user_id, created_at DESC);
COMMENT ON INDEX idx_export_download_log_created_at IS '다운로드 이력 최신순 조회 최적화';
COMMENT ON INDEX idx_export_download_log_type_created IS '내보내기 유형별 최신 이력 조회 최적화';
COMMENT ON INDEX idx_export_download_log_user_created IS '사용자별 내보내기 이력 조회 최적화';
-- 6. 사이트 관리 기준 데이터
CREATE TABLE cms_post_group (
    id BIGSERIAL PRIMARY KEY,
    group_code VARCHAR(50) NOT NULL,
    group_name VARCHAR(100) NOT NULL,
    description VARCHAR(300),
    sort_order INT NOT NULL DEFAULT 0,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_by VARCHAR(50) REFERENCES cms_user(userid) ON UPDATE CASCADE,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_by VARCHAR(50) REFERENCES cms_user(userid) ON UPDATE CASCADE
);
COMMENT ON TABLE cms_post_group IS '게시물 그룹 기준 데이터(공지사항/QA/FAQ 등)';
COMMENT ON COLUMN cms_post_group.group_code IS '그룹 코드(유니크)';
COMMENT ON COLUMN cms_post_group.group_name IS '그룹명';
COMMENT ON COLUMN cms_post_group.description IS '그룹 설명';
COMMENT ON COLUMN cms_post_group.sort_order IS '목록 정렬 순서(낮을수록 우선)';
COMMENT ON COLUMN cms_post_group.active IS '사용 여부';
CREATE UNIQUE INDEX uq_post_group_code ON cms_post_group(group_code);
CREATE INDEX idx_post_group_active_sort ON cms_post_group(active, sort_order, id);
COMMENT ON INDEX uq_post_group_code IS '게시물 그룹 코드 중복 방지';
COMMENT ON INDEX idx_post_group_active_sort IS '게시물 그룹 활성/정렬 조회 최적화';
CREATE TABLE cms_post (
    id BIGSERIAL PRIMARY KEY,
    group_id BIGINT NOT NULL REFERENCES cms_post_group(id) ON DELETE RESTRICT,
    title VARCHAR(200) NOT NULL,
    body_html TEXT NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'DRAFT',
    expose_from TIMESTAMPTZ,
    expose_to TIMESTAMPTZ,
    view_count BIGINT NOT NULL DEFAULT 0,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_by VARCHAR(50) REFERENCES cms_user(userid) ON UPDATE CASCADE,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_by VARCHAR(50) REFERENCES cms_user(userid) ON UPDATE CASCADE,
    CONSTRAINT chk_post_status CHECK (status IN ('DRAFT', 'PUBLISHED', 'ARCHIVED')),
    CONSTRAINT chk_post_view_count CHECK (view_count >= 0)
);
COMMENT ON TABLE cms_post IS '게시물 본문 기준 데이터(Author 등록 후 Publish 소비)';
COMMENT ON COLUMN cms_post.group_id IS '게시물 그룹 ID(cms_post_group.id)';
COMMENT ON COLUMN cms_post.title IS '게시물 제목';
COMMENT ON COLUMN cms_post.body_html IS '웹 에디터 HTML 본문';
COMMENT ON COLUMN cms_post.status IS '게시 상태(DRAFT/PUBLISHED/ARCHIVED)';
COMMENT ON COLUMN cms_post.expose_from IS '게시 시작 시각';
COMMENT ON COLUMN cms_post.expose_to IS '게시 종료 시각';
COMMENT ON COLUMN cms_post.view_count IS '누적 조회수';
COMMENT ON COLUMN cms_post.active IS '사용 여부';
CREATE INDEX idx_post_group_created ON cms_post(group_id, created_at DESC);
CREATE INDEX idx_post_status_expose ON cms_post(status, expose_from, expose_to, id);
COMMENT ON INDEX idx_post_group_created IS '그룹별 게시물 최신순 조회 최적화';
COMMENT ON INDEX idx_post_status_expose IS '게시 상태/기간 조건 조회 최적화';
CREATE TABLE cms_tag (
    id BIGSERIAL PRIMARY KEY,
    keyword VARCHAR(120) NOT NULL,
    display_label VARCHAR(120) NOT NULL,
    normalized_keyword VARCHAR(120) NOT NULL,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    excluded BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_by VARCHAR(50) REFERENCES cms_user(userid) ON UPDATE CASCADE,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_by VARCHAR(50) REFERENCES cms_user(userid) ON UPDATE CASCADE
);
COMMENT ON TABLE cms_tag IS '콘텐츠/게시물 태그 기준 데이터';
COMMENT ON COLUMN cms_tag.keyword IS '원본 키워드';
COMMENT ON COLUMN cms_tag.display_label IS '노출용 디스플레이 라벨';
COMMENT ON COLUMN cms_tag.normalized_keyword IS '정규화 키워드(소문자/공백정리)';
COMMENT ON COLUMN cms_tag.active IS '사용 여부';
COMMENT ON COLUMN cms_tag.excluded IS '추천/검색 제외 여부';
CREATE UNIQUE INDEX uq_tag_normalized_keyword ON cms_tag(normalized_keyword);
CREATE INDEX idx_tag_active_keyword ON cms_tag(active, normalized_keyword, id);
COMMENT ON INDEX uq_tag_normalized_keyword IS '정규화 키워드 유니크 보장';
COMMENT ON INDEX idx_tag_active_keyword IS '태그 검색 자동완성 조회 최적화';
CREATE TABLE cms_tag_merge_history (
    id BIGSERIAL PRIMARY KEY,
    source_tag_id BIGINT NOT NULL REFERENCES cms_tag(id) ON DELETE RESTRICT,
    target_tag_id BIGINT NOT NULL REFERENCES cms_tag(id) ON DELETE RESTRICT,
    merged_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    merged_by VARCHAR(50) REFERENCES cms_user(userid) ON UPDATE CASCADE,
    CONSTRAINT chk_tag_merge_self CHECK (source_tag_id <> target_tag_id)
);
COMMENT ON TABLE cms_tag_merge_history IS '태그 병합 이력(출발 태그 -> 대상 태그)';
COMMENT ON COLUMN cms_tag_merge_history.source_tag_id IS '병합 출발 태그 ID';
COMMENT ON COLUMN cms_tag_merge_history.target_tag_id IS '병합 대상 태그 ID';
COMMENT ON COLUMN cms_tag_merge_history.merged_by IS '병합 수행 사용자';
CREATE INDEX idx_tag_merge_source ON cms_tag_merge_history(source_tag_id, merged_at DESC);
CREATE INDEX idx_tag_merge_target ON cms_tag_merge_history(target_tag_id, merged_at DESC);
COMMENT ON INDEX idx_tag_merge_source IS '출발 태그 기준 병합 이력 조회 최적화';
COMMENT ON INDEX idx_tag_merge_target IS '대상 태그 기준 병합 이력 조회 최적화';
CREATE TABLE cms_author_profile (
    id BIGSERIAL PRIMARY KEY,
    display_name VARCHAR(100) NOT NULL,
    organization VARCHAR(120),
    position_name VARCHAR(120),
    bio TEXT,
    profile_image_url VARCHAR(500),
    active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_by VARCHAR(50) REFERENCES cms_user(userid) ON UPDATE CASCADE,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_by VARCHAR(50) REFERENCES cms_user(userid) ON UPDATE CASCADE
);
COMMENT ON TABLE cms_author_profile IS '작성자 프로필 기준 데이터';
COMMENT ON COLUMN cms_author_profile.display_name IS '표시 이름';
COMMENT ON COLUMN cms_author_profile.organization IS '소속';
COMMENT ON COLUMN cms_author_profile.position_name IS '직책';
COMMENT ON COLUMN cms_author_profile.bio IS '소개';
COMMENT ON COLUMN cms_author_profile.profile_image_url IS '프로필 이미지 URL';
COMMENT ON COLUMN cms_author_profile.active IS '사용 여부';
CREATE INDEX idx_author_profile_active_name ON cms_author_profile(active, display_name, id);
COMMENT ON INDEX idx_author_profile_active_name IS '작성자 활성/이름 조회 최적화';
CREATE TABLE cms_post_tag_map (
    post_id BIGINT NOT NULL REFERENCES cms_post(id) ON DELETE CASCADE,
    tag_id BIGINT NOT NULL REFERENCES cms_tag(id) ON DELETE RESTRICT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_by VARCHAR(50) REFERENCES cms_user(userid) ON UPDATE CASCADE,
    PRIMARY KEY (post_id, tag_id)
);
COMMENT ON TABLE cms_post_tag_map IS '게시물-태그 매핑';
COMMENT ON COLUMN cms_post_tag_map.post_id IS '게시물 ID';
COMMENT ON COLUMN cms_post_tag_map.tag_id IS '태그 ID';
CREATE INDEX idx_post_tag_map_tag ON cms_post_tag_map(tag_id, post_id);
COMMENT ON INDEX idx_post_tag_map_tag IS '태그 기준 게시물 역조회 최적화';
CREATE TABLE cms_post_author_map (
    post_id BIGINT NOT NULL REFERENCES cms_post(id) ON DELETE CASCADE,
    author_id BIGINT NOT NULL REFERENCES cms_author_profile(id) ON DELETE RESTRICT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_by VARCHAR(50) REFERENCES cms_user(userid) ON UPDATE CASCADE,
    PRIMARY KEY (post_id, author_id)
);
COMMENT ON TABLE cms_post_author_map IS '게시물-작성자 매핑';
COMMENT ON COLUMN cms_post_author_map.post_id IS '게시물 ID';
COMMENT ON COLUMN cms_post_author_map.author_id IS '작성자 프로필 ID';
CREATE INDEX idx_post_author_map_author ON cms_post_author_map(author_id, post_id);
COMMENT ON INDEX idx_post_author_map_author IS '작성자 기준 게시물 역조회 최적화';
CREATE TABLE cms_popup (
    id BIGSERIAL PRIMARY KEY,
    title VARCHAR(200) NOT NULL,
    channel VARCHAR(20) NOT NULL DEFAULT 'WEB',
    target_path VARCHAR(500),
    content_type VARCHAR(20) NOT NULL DEFAULT 'HTML',
    body_html TEXT,
    image_url VARCHAR(500),
    link_url VARCHAR(500),
    open_in_new_window BOOLEAN NOT NULL DEFAULT TRUE,
    hide_for_day BOOLEAN NOT NULL DEFAULT TRUE,
    dismiss_policy VARCHAR(20) NOT NULL DEFAULT 'ONE_DAY',
    dismiss_days INT,
    expose_from TIMESTAMPTZ,
    expose_to TIMESTAMPTZ,
    priority INT NOT NULL DEFAULT 0,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_by VARCHAR(50) REFERENCES cms_user(userid) ON UPDATE CASCADE,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_by VARCHAR(50) REFERENCES cms_user(userid) ON UPDATE CASCADE,
    CONSTRAINT chk_popup_channel CHECK (channel IN ('WEB', 'MOBILE', 'ALL')),
    CONSTRAINT chk_popup_content_type CHECK (content_type IN ('HTML', 'IMAGE')),
    CONSTRAINT chk_popup_dismiss_policy CHECK (dismiss_policy IN ('NONE', 'ONE_DAY', 'DAYS', 'UNTIL_END')),
    CONSTRAINT chk_popup_dismiss_days CHECK (dismiss_days IS NULL OR dismiss_days BETWEEN 1 AND 30)
);
COMMENT ON TABLE cms_popup IS '팝업 기준 데이터(웹/모바일/경로별 노출)';
COMMENT ON COLUMN cms_popup.channel IS '대상 채널(WEB/MOBILE/ALL)';
COMMENT ON COLUMN cms_popup.target_path IS '노출 대상 경로(접두 기반)';
COMMENT ON COLUMN cms_popup.content_type IS '콘텐츠 타입(HTML/IMAGE)';
COMMENT ON COLUMN cms_popup.hide_for_day IS '오늘 하루 다시 보지 않기 지원 여부';
COMMENT ON COLUMN cms_popup.dismiss_policy IS '다시보지않기 정책(NONE/ONE_DAY/DAYS/UNTIL_END)';
COMMENT ON COLUMN cms_popup.dismiss_days IS 'dismiss_policy=DAYS일 때 유지 일수(1~30)';
COMMENT ON COLUMN cms_popup.priority IS '노출 우선순위(낮을수록 우선)';
CREATE INDEX idx_popup_active_window ON cms_popup(active, expose_from, expose_to, priority, id);
COMMENT ON INDEX idx_popup_active_window IS '팝업 활성/노출기간 조회 최적화';
CREATE TABLE cms_banner (
    id BIGSERIAL PRIMARY KEY,
    title VARCHAR(200) NOT NULL,
    placement_code VARCHAR(80) NOT NULL,
    image_url VARCHAR(500),
    body_html TEXT,
    link_url VARCHAR(500),
    target_window VARCHAR(20) NOT NULL DEFAULT 'SELF',
    sort_order INT NOT NULL DEFAULT 0,
    expose_from TIMESTAMPTZ,
    expose_to TIMESTAMPTZ,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_by VARCHAR(50) REFERENCES cms_user(userid) ON UPDATE CASCADE,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_by VARCHAR(50) REFERENCES cms_user(userid) ON UPDATE CASCADE,
    CONSTRAINT chk_banner_target_window CHECK (target_window IN ('SELF', 'BLANK'))
);
COMMENT ON TABLE cms_banner IS '배너 기준 데이터(컴포넌트 선택용)';
COMMENT ON COLUMN cms_banner.placement_code IS '배너 노출 위치 코드';
COMMENT ON COLUMN cms_banner.image_url IS '배너 이미지 URL';
COMMENT ON COLUMN cms_banner.body_html IS 'HTML 배너 본문';
COMMENT ON COLUMN cms_banner.target_window IS '링크 타겟(SELF/BLANK)';
COMMENT ON COLUMN cms_banner.sort_order IS '정렬 순서(낮을수록 우선)';
CREATE INDEX idx_banner_place_active_sort ON cms_banner(placement_code, active, sort_order, id);
COMMENT ON INDEX idx_banner_place_active_sort IS '배치 코드/활성/정렬 조회 최적화';
-- Spring Session JDBC ( cms.redis.enabled=false 시 Author API 세션 저장 ). spring.session.jdbc.table-name 과 일치(CMS_SPRING_SESSION → 속성 테이블 CMS_SPRING_SESSION_ATTRIBUTES).
CREATE TABLE CMS_SPRING_SESSION (
    PRIMARY_ID CHAR(36) NOT NULL,
    SESSION_ID CHAR(36) NOT NULL,
    CREATION_TIME BIGINT NOT NULL,
    LAST_ACCESS_TIME BIGINT NOT NULL,
    MAX_INACTIVE_INTERVAL INT NOT NULL,
    EXPIRY_TIME BIGINT NOT NULL,
    PRINCIPAL_NAME VARCHAR(100),
    CONSTRAINT CMS_SPRING_SESSION_PK PRIMARY KEY (PRIMARY_ID)
);
COMMENT ON TABLE CMS_SPRING_SESSION IS 'Spring Session JDBC — HTTP 세션(멀티 인스턴스 공유). Redis 미사용 시 Author에서 사용';
CREATE UNIQUE INDEX CMS_SPRING_SESSION_IX1 ON CMS_SPRING_SESSION (SESSION_ID);
CREATE INDEX CMS_SPRING_SESSION_IX2 ON CMS_SPRING_SESSION (EXPIRY_TIME);
CREATE INDEX CMS_SPRING_SESSION_IX3 ON CMS_SPRING_SESSION (PRINCIPAL_NAME);
CREATE TABLE CMS_SPRING_SESSION_ATTRIBUTES (
    SESSION_PRIMARY_ID CHAR(36) NOT NULL,
    ATTRIBUTE_NAME VARCHAR(200) NOT NULL,
    ATTRIBUTE_BYTES BYTEA NOT NULL,
    CONSTRAINT CMS_SPRING_SESSION_ATTRIBUTES_PK PRIMARY KEY (SESSION_PRIMARY_ID, ATTRIBUTE_NAME),
    CONSTRAINT CMS_SPRING_SESSION_ATTRIBUTES_FK FOREIGN KEY (SESSION_PRIMARY_ID) REFERENCES CMS_SPRING_SESSION (PRIMARY_ID) ON DELETE CASCADE
);
COMMENT ON TABLE CMS_SPRING_SESSION_ATTRIBUTES IS 'Spring Session JDBC — 세션 속성(SecurityContext 등) 바이너리 저장';
-- 데모 샘플 콘텐츠 시드는 제거했다(개편 4단계). 부트스트랩 관리자 생성 전에
-- 'admin' 사용자를 참조해 FK 위반이 발생했고, 상용 베이스라인에 데모 데이터는 넣지 않는다.
-- ---------------------------------------------------------------------------
-- SEO/GEO 설정 및 정적 아티팩트 캐시 원본
-- ---------------------------------------------------------------------------
CREATE TABLE cms_site_seo_geo_config (
    id BIGSERIAL PRIMARY KEY,
    site_key VARCHAR(100) NOT NULL,
    config_json JSONB NOT NULL DEFAULT '{}',
    version BIGINT NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_by VARCHAR(50),
    updated_by VARCHAR(50),
    CONSTRAINT uq_cms_site_seo_geo_config_site_key UNIQUE (site_key),
    CONSTRAINT ck_cms_site_seo_geo_config_site_key_not_blank CHECK (BTRIM(site_key) <> ''),
    CONSTRAINT ck_cms_site_seo_geo_config_version_positive CHECK (version >= 1)
);
COMMENT ON TABLE cms_site_seo_geo_config IS '사이트 단위 SEO/GEO 메타 설정 JSON 저장소';
COMMENT ON COLUMN cms_site_seo_geo_config.site_key IS '사이트 식별 키(단일 사이트는 DEFAULT 권장)';
COMMENT ON COLUMN cms_site_seo_geo_config.config_json IS 'SEO/GEO/robots/ai/llm/sitemap 생성 설정(JSONB)';
COMMENT ON COLUMN cms_site_seo_geo_config.version IS '설정 버전(낙관적 잠금/생성 이력 추적용)';
COMMENT ON COLUMN cms_site_seo_geo_config.created_by IS '최초 등록 사용자 ID(cms_user.userid)';
COMMENT ON COLUMN cms_site_seo_geo_config.updated_by IS '최종 수정 사용자 ID(cms_user.userid)';
CREATE INDEX idx_cms_site_seo_geo_config_updated_at ON cms_site_seo_geo_config (updated_at DESC, id DESC);
COMMENT ON INDEX idx_cms_site_seo_geo_config_updated_at IS '최근 수정 설정 조회 최적화';

CREATE TABLE cms_seo_artifact (
    id BIGSERIAL PRIMARY KEY,
    site_key VARCHAR(100) NOT NULL,
    artifact_type VARCHAR(30) NOT NULL,
    artifact_key VARCHAR(120) NOT NULL DEFAULT 'default',
    content_text TEXT NOT NULL,
    checksum VARCHAR(128),
    source_version BIGINT NOT NULL DEFAULT 1,
    generated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    generated_by VARCHAR(50) NOT NULL DEFAULT 'cms-worker',
    CONSTRAINT uq_cms_seo_artifact_site_type_key UNIQUE (site_key, artifact_type, artifact_key),
    CONSTRAINT ck_cms_seo_artifact_type CHECK (
        artifact_type IN (
            'SITEMAP_XML',
            'ROBOTS_TXT',
            'AI_TXT',
            'LLM_TXT',
            'SITEMAP_INDEX_XML',
            'SITEMAP_PART_XML'
        )
    ),
    CONSTRAINT ck_cms_seo_artifact_source_version_positive CHECK (source_version >= 1)
);
COMMENT ON TABLE cms_seo_artifact IS 'Publish 공개 SEO 텍스트/XML 아티팩트 최신 원문 저장소';
COMMENT ON COLUMN cms_seo_artifact.site_key IS '사이트 식별 키(단일 사이트는 DEFAULT 권장)';
COMMENT ON COLUMN cms_seo_artifact.artifact_type IS '아티팩트 유형(SITEMAP_XML, ROBOTS_TXT, AI_TXT, LLM_TXT, SITEMAP_INDEX_XML, SITEMAP_PART_XML)';
COMMENT ON COLUMN cms_seo_artifact.artifact_key IS '아티팩트 하위 키(분할 sitemap은 part-1, part-2 등)';
COMMENT ON COLUMN cms_seo_artifact.content_text IS '실제 응답 본문(XML/TXT)';
COMMENT ON COLUMN cms_seo_artifact.checksum IS '본문 무결성 확인용 체크섬(SHA-256 hex 등)';
COMMENT ON COLUMN cms_seo_artifact.source_version IS '생성 시 사용한 설정 버전';
COMMENT ON COLUMN cms_seo_artifact.generated_by IS '생성 주체(기본 cms-worker)';
CREATE INDEX idx_cms_seo_artifact_generated_at ON cms_seo_artifact (generated_at DESC, id DESC);
COMMENT ON INDEX idx_cms_seo_artifact_generated_at IS '최근 생성 아티팩트 조회 최적화';
CREATE INDEX idx_cms_seo_artifact_type_key ON cms_seo_artifact (artifact_type, artifact_key, generated_at DESC);
COMMENT ON INDEX idx_cms_seo_artifact_type_key IS '아티팩트 유형+키 조회 최적화(분할 sitemap/모니터링)';

CREATE TABLE cms_seo_artifact_refresh_event (
    id BIGSERIAL PRIMARY KEY,
    site_key VARCHAR(100) NOT NULL,
    reason VARCHAR(100) NOT NULL,
    processed BOOLEAN NOT NULL DEFAULT FALSE,
    processed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_by VARCHAR(50),
    CONSTRAINT ck_cms_seo_artifact_refresh_event_site_key_not_blank CHECK (BTRIM(site_key) <> ''),
    CONSTRAINT ck_cms_seo_artifact_refresh_event_reason_not_blank CHECK (BTRIM(reason) <> '')
);
COMMENT ON TABLE cms_seo_artifact_refresh_event IS 'SEO 아티팩트 재생성 요청 이벤트 큐(Author 설정 저장 등)';
COMMENT ON COLUMN cms_seo_artifact_refresh_event.site_key IS '사이트 식별 키(단일 사이트는 DEFAULT)';
COMMENT ON COLUMN cms_seo_artifact_refresh_event.reason IS '재생성 요청 사유(예: CONFIG_UPDATED)';
COMMENT ON COLUMN cms_seo_artifact_refresh_event.processed IS 'worker 처리 완료 여부';
COMMENT ON COLUMN cms_seo_artifact_refresh_event.processed_at IS 'worker 처리 완료 시각';
COMMENT ON COLUMN cms_seo_artifact_refresh_event.created_by IS '요청 생성 사용자 ID';
CREATE INDEX idx_cms_seo_artifact_refresh_event_pending ON cms_seo_artifact_refresh_event (processed, created_at, id);
COMMENT ON INDEX idx_cms_seo_artifact_refresh_event_pending IS '미처리 SEO 재생성 요청 조회 최적화';

-- ---------------------------------------------------------------------------
-- Publish 캐시 수동 무효화 이력
-- ---------------------------------------------------------------------------
CREATE TABLE cms_publish_cache_flush_history (
    id BIGSERIAL PRIMARY KEY,
    scope VARCHAR(32) NOT NULL,
    reason VARCHAR(500) NOT NULL,
    success BOOLEAN NOT NULL,
    deleted_keys BIGINT NOT NULL DEFAULT 0,
    elapsed_ms BIGINT NOT NULL DEFAULT 0,
    redis_enabled BOOLEAN NOT NULL DEFAULT FALSE,
    requested_by VARCHAR(50),
    error_message VARCHAR(1000),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT ck_cms_publish_cache_flush_history_scope CHECK (
        scope IN ('ALL', 'CONTENT_ONLY', 'MODULES_ONLY')
    ),
    CONSTRAINT ck_cms_publish_cache_flush_history_reason_not_blank CHECK (BTRIM(reason) <> '')
);
COMMENT ON TABLE cms_publish_cache_flush_history IS 'Publish 공개 콘텐츠 캐시 수동 무효화 실행 이력';
COMMENT ON COLUMN cms_publish_cache_flush_history.scope IS '무효화 범위(ALL|CONTENT_ONLY|MODULES_ONLY)';
COMMENT ON COLUMN cms_publish_cache_flush_history.reason IS '운영자 실행 사유';
COMMENT ON COLUMN cms_publish_cache_flush_history.success IS '실행 성공 여부';
COMMENT ON COLUMN cms_publish_cache_flush_history.deleted_keys IS '삭제된 Redis 키 개수';
COMMENT ON COLUMN cms_publish_cache_flush_history.elapsed_ms IS '실행 소요 시간(ms)';
COMMENT ON COLUMN cms_publish_cache_flush_history.redis_enabled IS '실행 시점 Redis 활성 여부';
COMMENT ON COLUMN cms_publish_cache_flush_history.requested_by IS '실행 사용자 ID(cms_user.userid)';
COMMENT ON COLUMN cms_publish_cache_flush_history.error_message IS '실패 시 에러 메시지';
CREATE INDEX idx_cms_publish_cache_flush_history_created_at ON cms_publish_cache_flush_history (created_at DESC, id DESC);
COMMENT ON INDEX idx_cms_publish_cache_flush_history_created_at IS '최근 캐시 무효화 이력 조회 최적화';
