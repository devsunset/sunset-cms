-- V1 최초 등록 기준선: SUNSET CMS 기본 스키마·시드 (단일 파일)
--
-- 이 파일은 마이그레이션 누적이 아니라 "최초 등록 기준"이다. 빈 DB에 이 파일
-- 하나를 적용하면 최종 스키마(도메인·GEO·그룹 권한·자산 분류·Quartz)와
-- 기본 시드(역할·권한·메뉴·공개 메뉴·기본 템플릿·기본 페이지)가 한 번에
-- 등록된다. 구 V1~V9의 중간 과정(정리·전환 구문)은 최종 상태로 접어 넣었다.
--
-- 기존 DB 주의: 구 V1~V9로 만든 DB와는 호환되지 않는다(Flyway 체크섬·이력
-- 불일치로 기동이 중단된다). 기존 데이터는 초기화(볼륨 삭제) 후 재등록해야
-- 하며, full-setup 재실행 시 기존 데이터를 지우고 새로 등록하는 것이 정식
-- 경로다(docs/operations/database-migration.md).
--
-- 실행 주체: cms-api-author만 migrate, cms-api-publish는 validate 전용,
-- cms-worker는 미실행. 시드 계정은 없다(최초 관리자는 부트스트랩 환경 변수).
-- 감사 로그(cms_audit_log)·다운로드 이력(cms_export_download_log)은 LOGGED다.
-- 조회수 이벤트·집계(cms_content_hit_*)는 고빈도 적재라 UNLOGGED를 유지한다.
-- 시드 템플릿의 ${...}는 알림 치환자이므로 Flyway placeholder 치환은 비활성.
--
-- [공개 메뉴(cms_site_node)] 루트 홈 + 소개(menu1)·공지사항(menu2)·
-- 가이드(menu3)·FAQ(menu4)·자료실(menu5). 경로는 테마 규칙(menu1~5 prefix)과
-- 정합을 유지하고 이름만 기본형으로 둔다. 각 메뉴에는 기본 페이지가
-- PUBLISHED로 등록돼 있다(파일 하단 기본 콘텐츠 시드).
-- [기본 템플릿] tpl-article/tpl-page/tpl-notice/tpl-faq/tpl-guide (ACTIVE).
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
        'STATS',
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
        'STATS',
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
        'STATS',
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
        '콘텐츠 유형 관리',
        '/admin/content/types',
        'content-type',
        '콘텐츠 유형을 관리합니다.',
        TRUE,
        TRUE,
        'CONTENT_TEMPLATE',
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
        'CONTENT_DEPLOY',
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
        'SITE_POST',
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
        'SITE_POPUP',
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
        'SITE_BANNER',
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
        'SITE_AUTHOR',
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
        'COMMON_CODE',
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
                    ('CONTENT', 'PUBLISH'),
                    ('CONTENT', 'APPROVE'),
                    ('ASSET', 'READ'),
                    ('ASSET', 'CREATE'),
                    ('ASSET', 'UPDATE'),
                    ('ASSET', 'DELETE'),
                    ('ASSET', 'EXPORT_EXCEL'),
                    ('ASSET_LIST', 'READ'),
                    ('ASSET_LIST', 'EXPORT_EXCEL'),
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
                    ('RBAC_ADMIN', 'UPDATE'),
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
                    ('CONTENT', 'PUBLISH'),
                    ('CONTENT', 'APPROVE'),
                    ('INBOX', 'READ'),
                    ('INBOX', 'EXPORT_EXCEL'),
                    ('ASSET', 'READ'),
                    ('ASSET', 'CREATE'),
                    ('ASSET', 'EXPORT_EXCEL'),
                    ('ASSET_LIST', 'READ'),
                    ('ASSET_LIST', 'EXPORT_EXCEL'),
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
                    ('CONTENT', 'APPROVE'),
                    ('INBOX', 'READ'),
                    ('INBOX', 'EXPORT_EXCEL'),
                    ('ASSET', 'READ'),
                    ('ASSET_LIST', 'READ'),
                    ('ASSET_TRASH', 'READ'),
                    ('ASSET_VERSION', 'READ'),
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
                    ('INBOX', 'READ'),
                    ('INBOX', 'EXPORT_EXCEL'),
                    ('ASSET', 'READ'),
                    ('ASSET', 'CREATE'),
                    ('ASSET_LIST', 'READ'),
                    ('ASSET_LIST', 'EXPORT_EXCEL'),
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
                    ('INBOX', 'READ'),
                    ('INBOX', 'EXPORT_EXCEL'),
                    ('ASSET', 'READ'),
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
    'SITE_CACHE',
    'READ',
    'EXACT',
    FALSE
WHERE NOT EXISTS (
        SELECT 1
        FROM cms_menu
        WHERE href = '/admin/site/cache'
    );

-- Publish 검색 인덱스 운영 메뉴(사이트 관리)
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
    'SEARCH_INDEX',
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

-- GEO·그룹·자산 분류 메뉴와 전용 권한 코드 시드(최종 상태)
-- ---------------------------------------------------------------------------
-- 4. GEO 권한 시드 (역할별 최소 권한 원칙)
--    SUPER_ADMIN 전권 / EDITOR 운영 전권 / REVIEWER 조회+AI 승인(검수) /
--    AUTHOR 점수·인용 등록·AI 생성 / VIEWER 조회만
-- ---------------------------------------------------------------------------
INSERT INTO cms_role_permission (role_id, resource_code, action)
SELECT r.role_id, v.resource_code, v.action
FROM cms_role r
    CROSS JOIN (
        VALUES ('GEO_SCORE', 'READ'),
            ('GEO_SCORE', 'UPDATE'),
            ('GEO_CITATION', 'READ'),
            ('GEO_CITATION', 'CREATE'),
            ('GEO_CITATION', 'UPDATE'),
            ('GEO_CITATION', 'DELETE'),
            ('GEO_AI', 'READ'),
            ('GEO_AI', 'CREATE'),
            ('GEO_AI', 'UPDATE')
    ) AS v(resource_code, action)
WHERE r.role_id IN ('SUPER_ADMIN', 'EDITOR')
ON CONFLICT (role_id, resource_code, action) DO NOTHING;

INSERT INTO cms_role_permission (role_id, resource_code, action)
SELECT r.role_id, v.resource_code, v.action
FROM cms_role r
    CROSS JOIN (
        VALUES ('GEO_SCORE', 'READ'),
            ('GEO_CITATION', 'READ'),
            ('GEO_AI', 'READ'),
            ('GEO_AI', 'UPDATE')
    ) AS v(resource_code, action)
WHERE r.role_id = 'REVIEWER'
ON CONFLICT (role_id, resource_code, action) DO NOTHING;

INSERT INTO cms_role_permission (role_id, resource_code, action)
SELECT r.role_id, v.resource_code, v.action
FROM cms_role r
    CROSS JOIN (
        VALUES ('GEO_SCORE', 'READ'),
            ('GEO_SCORE', 'UPDATE'),
            ('GEO_CITATION', 'READ'),
            ('GEO_CITATION', 'CREATE'),
            ('GEO_AI', 'READ'),
            ('GEO_AI', 'CREATE')
    ) AS v(resource_code, action)
WHERE r.role_id = 'AUTHOR'
ON CONFLICT (role_id, resource_code, action) DO NOTHING;

INSERT INTO cms_role_permission (role_id, resource_code, action)
SELECT r.role_id, v.resource_code, v.action
FROM cms_role r
    CROSS JOIN (
        VALUES ('GEO_SCORE', 'READ'),
            ('GEO_CITATION', 'READ')
    ) AS v(resource_code, action)
WHERE r.role_id = 'VIEWER'
ON CONFLICT (role_id, resource_code, action) DO NOTHING;

INSERT INTO cms_menu (
        group_label, group_sort_order, sort_order, label, href, icon_key,
        description, enabled, sidebar_visible, resource_code,
        required_action, match_mode, supports_excel_export
    )
SELECT '사이트 관리', 5, 9, 'GEO 관리', '/admin/geo', 'geo',
    '콘텐츠별 GEO 점수와 JSON-LD, 배포 준비 상태를 확인합니다.',
    TRUE, TRUE, 'GEO_SCORE', 'READ', 'PREFIX', FALSE
;

INSERT INTO cms_menu (
        group_label, group_sort_order, sort_order, label, href, icon_key,
        description, enabled, sidebar_visible, resource_code,
        required_action, match_mode, supports_excel_export
    )
SELECT '사이트 관리', 5, 10, 'GEO 인용 추적', '/admin/geo?tab=citation', 'site-pages',
    'AI 엔진 질의 세트와 인용 기록, 인용률 대시보드를 관리합니다.',
    TRUE, FALSE, 'GEO_CITATION', 'READ', 'PREFIX', FALSE
;

INSERT INTO cms_menu (
        group_label, group_sort_order, sort_order, label, href, icon_key,
        description, enabled, sidebar_visible, resource_code,
        required_action, match_mode, supports_excel_export
    )
SELECT '사이트 관리', 5, 11, 'GEO AI 글쓰기', '/admin/geo?tab=ai', 'site-pages',
    'AI 초안·요약·제목·FAQ 생성과 승인, 사용 이력을 관리합니다.',
    TRUE, FALSE, 'GEO_AI', 'READ', 'PREFIX', FALSE
;

-- 1. 삭제 권한: 최고 관리자만 (기존 READ/CREATE/UPDATE 시드는 그대로 둔다)
INSERT INTO cms_role_permission (role_id, resource_code, action)
VALUES ('SUPER_ADMIN', 'GROUP_COMPANY', 'DELETE')
ON CONFLICT (role_id, resource_code, action) DO NOTHING;

-- 2. 메뉴 행: 시스템 관리 그룹 맨 뒤에 추가 (관리자가 바꾼 기존 순서는 건드리지 않음)
INSERT INTO cms_menu (
        group_label, group_sort_order, sort_order, label, href, icon_key,
        description, enabled, sidebar_visible, resource_code,
        required_action, match_mode, supports_excel_export
    )
SELECT '시스템 관리', 6,
    COALESCE((SELECT MAX(sort_order) + 1 FROM cms_menu WHERE group_label = '시스템 관리'), 6),
    '그룹(테넌트) 관리', '/admin/system/groups', 'users',
    '사용자 소속과 자산 저장소를 나누는 그룹(테넌트)을 등록·수정·삭제하고 소속 사용자를 확인합니다.',
    TRUE, TRUE, 'GROUP_COMPANY', 'READ', 'PREFIX', FALSE
;

-- 3. 메뉴 행: 자산 관리 그룹 맨 뒤에 하나만 추가
INSERT INTO cms_menu (
        group_label, group_sort_order, sort_order, label, href, icon_key,
        description, enabled, sidebar_visible, resource_code,
        required_action, match_mode, supports_excel_export
    )
SELECT '자산 관리', 4,
    COALESCE((SELECT MAX(sort_order) + 1 FROM cms_menu WHERE group_label = '자산 관리'), 3),
    '자산 분류 관리', '/admin/assets/categories/manage', 'asset-category',
    '자산 분류를 등록·수정·삭제하고 분류별 연결 자산 수를 확인합니다.',
    TRUE, TRUE, 'ASSET_CATEGORY', 'READ', 'PREFIX', FALSE
;

-- 2. 역할별 기본 권한 시드
INSERT INTO cms_role_permission (role_id, resource_code, action)
VALUES
    -- 통계: 실무자 전원 조회
    ('SUPER_ADMIN', 'STATS', 'READ'),
    ('EDITOR', 'STATS', 'READ'),
    ('REVIEWER', 'STATS', 'READ'),
    ('AUTHOR', 'STATS', 'READ'),
    ('VIEWER', 'STATS', 'READ'),
    -- 콘텐츠 템플릿: 실무자 작성·수정·삭제, 검토자는 조회·수정(이전 실효 복원), 열람은 조회
    ('SUPER_ADMIN', 'CONTENT_TEMPLATE', 'READ'),
    ('SUPER_ADMIN', 'CONTENT_TEMPLATE', 'CREATE'),
    ('SUPER_ADMIN', 'CONTENT_TEMPLATE', 'UPDATE'),
    ('SUPER_ADMIN', 'CONTENT_TEMPLATE', 'DELETE'),
    ('EDITOR', 'CONTENT_TEMPLATE', 'READ'),
    ('EDITOR', 'CONTENT_TEMPLATE', 'CREATE'),
    ('EDITOR', 'CONTENT_TEMPLATE', 'UPDATE'),
    ('EDITOR', 'CONTENT_TEMPLATE', 'DELETE'),
    ('AUTHOR', 'CONTENT_TEMPLATE', 'READ'),
    ('AUTHOR', 'CONTENT_TEMPLATE', 'CREATE'),
    ('AUTHOR', 'CONTENT_TEMPLATE', 'UPDATE'),
    ('AUTHOR', 'CONTENT_TEMPLATE', 'DELETE'),
    ('REVIEWER', 'CONTENT_TEMPLATE', 'READ'),
    ('REVIEWER', 'CONTENT_TEMPLATE', 'UPDATE'),
    ('VIEWER', 'CONTENT_TEMPLATE', 'READ'),
    -- 공통코드: 최고 관리자만 기본, 권한 부여 메뉴에서 위임 가능
    ('SUPER_ADMIN', 'COMMON_CODE', 'READ'),
    ('SUPER_ADMIN', 'COMMON_CODE', 'CREATE'),
    ('SUPER_ADMIN', 'COMMON_CODE', 'UPDATE'),
    ('SUPER_ADMIN', 'COMMON_CODE', 'DELETE'),
    -- 게시물/팝업/배너/작성자: 실무 기능 기본 부여
    ('SUPER_ADMIN', 'SITE_POST', 'READ'),
    ('SUPER_ADMIN', 'SITE_POST', 'CREATE'),
    ('SUPER_ADMIN', 'SITE_POST', 'UPDATE'),
    ('SUPER_ADMIN', 'SITE_POST', 'DELETE'),
    ('EDITOR', 'SITE_POST', 'READ'),
    ('EDITOR', 'SITE_POST', 'CREATE'),
    ('EDITOR', 'SITE_POST', 'UPDATE'),
    ('EDITOR', 'SITE_POST', 'DELETE'),
    ('AUTHOR', 'SITE_POST', 'READ'),
    ('AUTHOR', 'SITE_POST', 'CREATE'),
    ('AUTHOR', 'SITE_POST', 'UPDATE'),
    ('REVIEWER', 'SITE_POST', 'READ'),
    ('VIEWER', 'SITE_POST', 'READ'),
    ('SUPER_ADMIN', 'SITE_POPUP', 'READ'),
    ('SUPER_ADMIN', 'SITE_POPUP', 'CREATE'),
    ('SUPER_ADMIN', 'SITE_POPUP', 'UPDATE'),
    ('SUPER_ADMIN', 'SITE_POPUP', 'DELETE'),
    ('EDITOR', 'SITE_POPUP', 'READ'),
    ('EDITOR', 'SITE_POPUP', 'CREATE'),
    ('EDITOR', 'SITE_POPUP', 'UPDATE'),
    ('EDITOR', 'SITE_POPUP', 'DELETE'),
    ('AUTHOR', 'SITE_POPUP', 'READ'),
    ('AUTHOR', 'SITE_POPUP', 'CREATE'),
    ('AUTHOR', 'SITE_POPUP', 'UPDATE'),
    ('REVIEWER', 'SITE_POPUP', 'READ'),
    ('VIEWER', 'SITE_POPUP', 'READ'),
    ('SUPER_ADMIN', 'SITE_BANNER', 'READ'),
    ('SUPER_ADMIN', 'SITE_BANNER', 'CREATE'),
    ('SUPER_ADMIN', 'SITE_BANNER', 'UPDATE'),
    ('SUPER_ADMIN', 'SITE_BANNER', 'DELETE'),
    ('EDITOR', 'SITE_BANNER', 'READ'),
    ('EDITOR', 'SITE_BANNER', 'CREATE'),
    ('EDITOR', 'SITE_BANNER', 'UPDATE'),
    ('EDITOR', 'SITE_BANNER', 'DELETE'),
    ('AUTHOR', 'SITE_BANNER', 'READ'),
    ('AUTHOR', 'SITE_BANNER', 'CREATE'),
    ('AUTHOR', 'SITE_BANNER', 'UPDATE'),
    ('REVIEWER', 'SITE_BANNER', 'READ'),
    ('VIEWER', 'SITE_BANNER', 'READ'),
    ('SUPER_ADMIN', 'SITE_AUTHOR', 'READ'),
    ('SUPER_ADMIN', 'SITE_AUTHOR', 'CREATE'),
    ('SUPER_ADMIN', 'SITE_AUTHOR', 'UPDATE'),
    ('SUPER_ADMIN', 'SITE_AUTHOR', 'DELETE'),
    ('EDITOR', 'SITE_AUTHOR', 'READ'),
    ('EDITOR', 'SITE_AUTHOR', 'CREATE'),
    ('EDITOR', 'SITE_AUTHOR', 'UPDATE'),
    ('EDITOR', 'SITE_AUTHOR', 'DELETE'),
    ('AUTHOR', 'SITE_AUTHOR', 'READ'),
    ('AUTHOR', 'SITE_AUTHOR', 'CREATE'),
    ('AUTHOR', 'SITE_AUTHOR', 'UPDATE'),
    ('REVIEWER', 'SITE_AUTHOR', 'READ'),
    ('VIEWER', 'SITE_AUTHOR', 'READ'),
    -- 분류·태그: 기존 SUPER_ADMIN 시드에 실무 역할 추가
    ('EDITOR', 'TAXONOMY', 'READ'),
    ('EDITOR', 'TAXONOMY', 'CREATE'),
    ('EDITOR', 'TAXONOMY', 'UPDATE'),
    ('EDITOR', 'TAXONOMY', 'DELETE'),
    ('AUTHOR', 'TAXONOMY', 'READ'),
    ('AUTHOR', 'TAXONOMY', 'CREATE'),
    ('AUTHOR', 'TAXONOMY', 'UPDATE'),
    -- 인박스 템플릿: SUPER 전체(기존 READ에 추가), EDITOR CRUD
    ('SUPER_ADMIN', 'INBOX_TEMPLATE', 'CREATE'),
    ('SUPER_ADMIN', 'INBOX_TEMPLATE', 'UPDATE'),
    ('SUPER_ADMIN', 'INBOX_TEMPLATE', 'DELETE'),
    ('SUPER_ADMIN', 'INBOX_TEMPLATE', 'EXPORT_EXCEL'),
    ('EDITOR', 'INBOX_TEMPLATE', 'READ'),
    ('EDITOR', 'INBOX_TEMPLATE', 'CREATE'),
    ('EDITOR', 'INBOX_TEMPLATE', 'UPDATE'),
    ('EDITOR', 'INBOX_TEMPLATE', 'DELETE'),
    -- 발행·취소 결재
    ('SUPER_ADMIN', 'CONTENT_DEPLOY', 'READ'),
    ('SUPER_ADMIN', 'CONTENT_DEPLOY', 'UPDATE'),
    ('EDITOR', 'CONTENT_DEPLOY', 'READ'),
    ('EDITOR', 'CONTENT_DEPLOY', 'UPDATE'),
    -- 캐시/검색 운영: 최고 관리자만 기본, 위임 가능
    ('SUPER_ADMIN', 'SITE_CACHE', 'READ'),
    ('SUPER_ADMIN', 'SITE_CACHE', 'UPDATE'),
    ('SUPER_ADMIN', 'SEARCH_INDEX', 'READ'),
    ('SUPER_ADMIN', 'SEARCH_INDEX', 'UPDATE')
ON CONFLICT (role_id, resource_code, action) DO NOTHING;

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
    locked_until TIMESTAMPTZ,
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
    admin_skin VARCHAR(20) NOT NULL DEFAULT 'dark'
        CHECK (admin_skin IN ('light', 'dark', 'sunset')),
    -- 관리자 개인 스킨(라이트/다크/선셋). 계정별 저장, 재로그인 유지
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
COMMENT ON COLUMN cms_user.locked_until IS '계정 잠금 만료 시각. 지나면 로그인 시도 시 자동 해제';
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
COMMENT ON COLUMN cms_user.admin_skin IS '관리자 개인 스킨 light/dark/sunset (계정별 저장)';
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
-- 1. 자산 분류 기준 데이터
CREATE TABLE cms_asset_category (
    id BIGSERIAL PRIMARY KEY,
    code VARCHAR(50) NOT NULL,
    name VARCHAR(100) NOT NULL,
    description VARCHAR(500),
    sort_order INT NOT NULL DEFAULT 0,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_by VARCHAR(50) REFERENCES cms_user(userid) ON UPDATE CASCADE,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_by VARCHAR(50) REFERENCES cms_user(userid) ON UPDATE CASCADE,
    CONSTRAINT uq_cms_asset_category_code UNIQUE (code),
    CONSTRAINT ck_cms_asset_category_code_format CHECK (code ~ '^[A-Z][A-Z0-9_]{0,49}$')
);
COMMENT ON TABLE cms_asset_category IS '자산(DAM) 분류 기준 데이터. 자산은 cms_asset.category_id로 최대 1개 분류에 속한다.';
COMMENT ON COLUMN cms_asset_category.code IS '분류 코드(대문자 영문으로 시작, 영문/숫자/밑줄). 자산 연결은 ID 기준이라 코드 변경이 연결을 깨지 않는다.';
COMMENT ON COLUMN cms_asset_category.name IS '분류 표시명';
COMMENT ON COLUMN cms_asset_category.active IS 'FALSE면 신규 자산 지정 불가(기존 연결은 유지)';

CREATE TABLE cms_asset (
    id BIGSERIAL PRIMARY KEY,
    group_id BIGINT NOT NULL REFERENCES cms_common_code_item(id),
    category_id BIGINT REFERENCES cms_asset_category(id) ON DELETE RESTRICT,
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
COMMENT ON COLUMN cms_asset.category_id IS '자산 분류(cms_asset_category.id). NULL이면 미분류.';
COMMENT ON COLUMN cms_asset.group_id IS '자산 저장소 테넌트 — cms_common_code_item.id WHERE group_key=ASSET_TENANT_GROUP. 계정 테넌트(TENANT_GROUP)와 code는 맞추되 항목 PK는 분리.';
COMMENT ON COLUMN cms_asset.file_key IS '스토리지 오브젝트 키. 계층형: {group_code}/{YYYY}/{MM}/{DD}/{storage_uuid}/{filename}. 레거시 opaque: asset/{uuid}';
COMMENT ON COLUMN cms_asset.approval_status IS 'PENDING=작성/심의전, SUBMITTED=심의대기, APPROVED, REJECTED';
COMMENT ON COLUMN cms_asset.processing_state IS 'PROCESSED, PROCESSING, FAILED';
COMMENT ON COLUMN cms_asset.current_version_no IS '현재 cms_asset 스냅샷이 가리키는 버전 번호. 롤백/신규버전 전환 시 갱신';
COMMENT ON COLUMN cms_asset.deleted IS '휴지통 이동 여부(TRUE면 일반 목록에서 제외)';
COMMENT ON COLUMN cms_asset.deleted_at IS '휴지통 이동 시각(UTC)';
COMMENT ON COLUMN cms_asset.deleted_by IS '휴지통 이동 수행 사용자 ID(cms_user.userid)';
CREATE INDEX idx_cms_asset_category_id ON cms_asset(category_id);
COMMENT ON INDEX idx_cms_asset_category_id IS '분류별 자산 목록 필터·연결 건수 조회 최적화';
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
    name_i18n JSONB,
    -- 언어별 메뉴 이름 {"en": "About"}. 없으면 name(기본 언어)을 쓴다.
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
COMMENT ON COLUMN cms_site_node.name_i18n IS '언어별 메뉴 이름 JSONB({"en":"About"}). publish 언어 전환 시 name 대신 표시';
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
        name_i18n,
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
        '{"title": "SUNSET CMS"}'::jsonb,
        '{"en": "Home"}'::jsonb,
        'ACTIVE',
        0
    ) ON CONFLICT (path) DO NOTHING;
-- 사이트 노드 시드 ② 공개 메뉴 1레벨: 부모=루트, path = 슬러그 1세그먼트(menu1 … menu5).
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
        name_i18n,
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
    v.name_i18n::jsonb,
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
            ('소개', 'menu1', 'menu1', 'MENU1', 1, '{"en": "About"}'),
            ('공지사항', 'menu2', 'menu2', 'MENU2', 2, '{"en": "Notices"}'),
            ('가이드', 'menu3', 'menu3', 'MENU3', 3, '{"en": "Guide"}'),
            ('FAQ', 'menu4', 'menu4', 'MENU4', 4, '{"en": "FAQ"}'),
            ('자료실', 'menu5', 'menu5', 'MENU5', 5, '{"en": "Resources"}')
    ) AS v(name, slug_segment, path, binding_ref, sort_order, name_i18n)
ON CONFLICT (path) DO NOTHING;
-- 사이트 노드 시드 ③ 하위 메뉴: 설치 직후 메가메뉴·LNB·푸터 사이트맵이 실제로
-- 보이는지 확인할 수 있도록 폴더형 하위 메뉴를 둔다(폴더는 섹션 허브로 렌더된다).
INSERT INTO cms_site_node (parent_id, name, slug_segment, path, node_role, binding_type, binding_ref, binding_params, name_i18n, status, sort_order)
SELECT p.id, v.name, v.slug_segment, v.path, 'FOLDER', 'NONE', NULL, '{}'::jsonb, v.name_i18n::jsonb, 'ACTIVE', v.sort_order
FROM cms_site_node p
CROSS JOIN (VALUES
    ('menu1', '제품 소개', 'overview', 'menu1/overview', 1, '{"en": "Overview"}'),
    ('menu1', '운영 원칙', 'principles', 'menu1/principles', 2, '{"en": "Principles"}'),
    ('menu3', '시작 가이드', 'start', 'menu3/start', 1, '{"en": "Getting started"}'),
    ('menu3', '운영 가이드', 'operations', 'menu3/operations', 2, '{"en": "Operations"}')
) AS v(parent_path, name, slug_segment, path, sort_order, name_i18n)
WHERE p.path = v.parent_path
ON CONFLICT (path) DO NOTHING;
-- 가이드 목록은 페이지네이션이 설치 직후 확인되도록 페이지 크기를 작게 둔다.
UPDATE cms_site_node SET binding_params = '{"pageSize": 2}'::jsonb WHERE path = 'menu3';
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
    expires_at TIMESTAMPTZ,
    -- 발행 만료 시각. 지나면 공개 조회에서 제외되고 worker가 ARCHIVED로 전환한다(NULL=만료 없음)
    deleted_at TIMESTAMPTZ,
    -- 휴지통 이동 시각(NULL=정상). 물리 삭제는 휴지통에서만, 보존 기간 경과 시 worker가 영구 삭제한다
    deleted_by VARCHAR(50) REFERENCES cms_user(userid) ON UPDATE CASCADE,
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
-- 휴지통 콘텐츠는 슬러그를 점유하지 않는다(복원 시 충돌은 서비스가 검사해 거부한다).
CREATE UNIQUE INDEX uq_cms_content_site_slug ON cms_content (site_node_id, slug)
WHERE slug IS NOT NULL
    AND site_node_id IS NOT NULL
    AND deleted_at IS NULL;
CREATE UNIQUE INDEX uq_cms_content_slug_null_site ON cms_content (slug)
WHERE slug IS NOT NULL
    AND site_node_id IS NULL
    AND deleted_at IS NULL;
CREATE INDEX idx_content_trash_deleted_at ON cms_content (deleted_at DESC)
WHERE deleted_at IS NOT NULL;
CREATE INDEX idx_content_expires_at ON cms_content (expires_at)
WHERE expires_at IS NOT NULL AND deleted_at IS NULL;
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
    expires_at TIMESTAMPTZ,
    -- 리비전 스냅샷의 만료 시각. 머지(발행·승인·예약) 시 마스터 expires_at으로 복사된다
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
CREATE UNIQUE INDEX uq_content_revision_content_version ON cms_content_revision(content_id, version);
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
COMMENT ON COLUMN cms_content_approval_log.action IS 'SUBMIT, APPROVE, REJECT, CANCEL, SUPERSEDE, UPDATE_STATUS, SCHEDULE, SCHEDULE_CANCEL, RESTORE, TRASH, RESTORE_TRASH, EXPIRE';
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
CREATE UNIQUE INDEX uq_notification_template_code ON cms_notification_template (template_code);
COMMENT ON INDEX uq_notification_template_code IS '템플릿 코드 유일성(ON CONFLICT 업서트 대상). 삭제는 소프트 삭제이며 업서트 시 되살린다';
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
        '[SUNSET CMS] 결재 요청 — ${title}',
        E'안녕하세요.\n\nSUNSET CMS에서 결재 요청 알림입니다.\n\n• 요청자: ${sender}\n• 신청 건: ${title}\n• 신청 내용: ${requestMessage}\n• 대상 콘텐츠: ${contentTitles}\n• 바로가기: ${linkLabel}\n\n감사합니다.'
    ),
    (
        'APPROVAL_APPROVED',
        '결재 승인',
        '${sender}님이 결재를 승인했습니다 — ${title}',
        E'신청 건: ${title}\n신청 내용: ${requestMessage}\n대상 콘텐츠: ${contentTitles}\n링크: ${linkLabel}',
        '[SUNSET CMS] 결재 승인 — ${title}',
        E'안녕하세요.\n\nSUNSET CMS에서 결재가 승인되었습니다.\n\n• 처리자: ${sender}\n• 신청 건: ${title}\n• 신청 내용: ${requestMessage}\n• 대상 콘텐츠: ${contentTitles}\n• 바로가기: ${linkLabel}\n\n감사합니다.'
    ),
    (
        'APPROVAL_REJECTED',
        '결재 반려',
        '${sender}님이 결재를 반려했습니다 — ${title}',
        E'신청 건: ${title}\n신청 내용: ${requestMessage}\n대상 콘텐츠: ${contentTitles}\n반려 사유: ${reason}\n링크: ${linkLabel}',
        '[SUNSET CMS] 결재 반려 — ${title}',
        E'안녕하세요.\n\nSUNSET CMS에서 결재가 반려되었습니다.\n\n• 처리자: ${sender}\n• 신청 건: ${title}\n• 신청 내용: ${requestMessage}\n• 대상 콘텐츠: ${contentTitles}\n• 반려 사유: ${reason}\n• 바로가기: ${linkLabel}\n\n감사합니다.'
    ),
    (
        'ACCOUNT_REQUEST_SUBMITTED',
        '계정 신청 접수',
        '계정 신청: ${requestedUserid}',
        E'사용자 ID: ${requestedUserid}\n\n사용자명: ${username}\n\n이메일: ${email}\n\n신청 사유: ${reason}\n\n신청 번호: ${requestId}',
        '[SUNSET CMS] 계정 신청이 접수되었습니다 (${requestedUserid})',
        E'안녕하세요.\n\nSUNSET CMS에 새 계정 신청이 접수되었습니다.\n\n• 신청 로그인 ID: ${requestedUserid}\n• 사용자명: ${username}\n• 이메일: ${email}\n• 신청 사유: ${reason}\n• 신청 번호: ${requestId}\n\n관리 화면에서 검토해 주세요.\n\n감사합니다.'
    ),
    (
        'DEPLOY_REQUEST_SUBMITTED',
        '발행 신청 접수(요청자)',
        '발행 신청이 접수되었습니다 (${priorityLabel}) — ${title}',
        E'신청 건: ${title}\n요청 유형: ${requestTypeLabel}\n신청 내용: ${requestMessage}\n대상 콘텐츠(${contentCount}건): ${contentTitles}\n요청자: ${sender}\n\n링크: ${linkLabel}',
        '[SUNSET CMS] 발행 신청 접수 — ${requestTypeLabel} (${priorityLabel})',
        E'안녕하세요.\n\nSUNSET CMS에서 발행 신청이 접수되었습니다.\n\n• 신청 건: ${title}\n• 요청 유형: ${requestTypeLabel}\n• 우선순위: ${priorityLabel}\n• 신청 내용: ${requestMessage}\n• 대상 콘텐츠(${contentCount}건): ${contentTitles}\n• 요청자: ${sender}\n• 바로가기: ${linkLabel}\n\n감사합니다.'
    ),
    (
        'DEPLOY_REQUEST_ACTION_REQUIRED',
        '발행 신청 결재 필요(결재자)',
        '발행 신청 결재가 필요합니다 (${priorityLabel}) — ${title}',
        E'신청 건: ${title}\n요청 유형: ${requestTypeLabel}\n신청 내용: ${requestMessage}\n대상 콘텐츠(${contentCount}건): ${contentTitles}\n요청자: ${sender}\n현재 단계: ${stageNo}단계\n\n링크: ${linkLabel}',
        '[SUNSET CMS] 발행 신청 결재 필요 — ${requestTypeLabel} (${priorityLabel})',
        E'안녕하세요.\n\nSUNSET CMS에서 발행 신청 결재가 필요합니다.\n\n• 신청 건: ${title}\n• 요청 유형: ${requestTypeLabel}\n• 우선순위: ${priorityLabel}\n• 신청 내용: ${requestMessage}\n• 대상 콘텐츠(${contentCount}건): ${contentTitles}\n• 요청자: ${sender}\n• 현재 단계: ${stageNo}단계\n• 바로가기: ${linkLabel}\n\n감사합니다.'
    ),
    (
        'DEPLOY_REQUEST_CANCELLED',
        '발행 신청 취소',
        '${sender}님이 발행 신청을 취소했습니다 — ${title}',
        E'신청 건: ${title}\n신청 내용: ${requestMessage}\n대상 콘텐츠: ${contentTitles}\n취소 사유: ${cancelReason}\n\n링크: ${linkLabel}',
        '[SUNSET CMS] 발행 신청 취소',
        E'안녕하세요.\n\nSUNSET CMS에서 발행 신청이 취소되었습니다.\n\n• 신청 건: ${title}\n• 요청자: ${sender}\n• 신청 내용: ${requestMessage}\n• 대상 콘텐츠: ${contentTitles}\n• 취소 사유: ${cancelReason}\n• 바로가기: ${linkLabel}\n\n감사합니다.'
    ),
    (
        'PASSWORD_RESET_OPERATOR_HANDOFF',
        '임시 비밀번호(담당자 전달용)',
        '[임시 비밀번호] ${targetLoginId} 계정 — 담당자 확인',
        E'메일 미연동·평문 로그 모드에서 임시 비밀번호가 발급되었습니다. 대상 사용자에게 안전한 채널로 전달하세요.\n\n• 처리 담당(로그인 ID): ${operatorLoginId}\n• 대상 로그인 ID: ${targetLoginId}\n• 대상 내부 사용자 번호: ${targetUserId}\n• 등록 이메일: ${targetEmail}\n• 임시 비밀번호: ${plainTempPassword}\n\n※ 본 알림은 cms.auth.password-reset.log-plain-temp-password=true 일 때만 발송됩니다.',
        '[SUNSET CMS] 임시 비밀번호 발급(담당자 안내)',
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
    source_tag_id BIGINT REFERENCES cms_tag(id) ON DELETE SET NULL,
    target_tag_id BIGINT REFERENCES cms_tag(id) ON DELETE SET NULL,
    source_keyword VARCHAR(120),
    target_keyword VARCHAR(120),
    merged_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    merged_by VARCHAR(50) REFERENCES cms_user(userid) ON UPDATE CASCADE,
    CONSTRAINT chk_tag_merge_self CHECK (source_tag_id <> target_tag_id)
);
COMMENT ON TABLE cms_tag_merge_history IS '태그 병합 이력(출발 태그 -> 대상 태그). 감사 스냅샷이라 태그 삭제 시 ID만 NULL로 비우고 키워드를 남긴다';
COMMENT ON COLUMN cms_tag_merge_history.source_tag_id IS '병합 출발 태그 ID(태그 삭제 시 NULL, 키워드 스냅샷으로 추적)';
COMMENT ON COLUMN cms_tag_merge_history.target_tag_id IS '병합 대상 태그 ID(태그 삭제 시 NULL, 키워드 스냅샷으로 추적)';
COMMENT ON COLUMN cms_tag_merge_history.source_keyword IS '병합 당시 출발 태그 키워드 스냅샷(태그 삭제 후에도 감사 기록 유지)';
COMMENT ON COLUMN cms_tag_merge_history.target_keyword IS '병합 당시 대상 태그 키워드 스냅샷';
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
    locale VARCHAR(10),
    -- 노출 언어(ko/en 등). NULL이면 모든 언어에 노출한다.
    targeting JSONB,
    -- 개인화 노출 규칙 {"visitor":"NEW|RETURNING","device":"MOBILE|DESKTOP|TABLET","hourFrom":9,"hourTo":18,"weekdays":[1,2,3,4,5]}
    ab_group VARCHAR(80),
    -- A/B 테스트 그룹 코드. 같은 placement+ab_group 배너 중 방문자별로 하나만 노출한다.
    ab_variant VARCHAR(20),
    ab_weight INT NOT NULL DEFAULT 50,
    -- 그룹 내 노출 비율 가중치(0~100). 합이 100이 아니어도 비율로 정규화한다.
    ab_winner_at TIMESTAMPTZ,
    -- A/B 승자 자동 적용 시각. 그룹 전 변형에 같은 값이 들어가며, 있으면 자동 재판정하지 않는다.
    -- 이후 관리자가 가중치를 수동 조정하면 그 값이 그대로 유지된다(자동으로 되돌리지 않음).
    active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_by VARCHAR(50) REFERENCES cms_user(userid) ON UPDATE CASCADE,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_by VARCHAR(50) REFERENCES cms_user(userid) ON UPDATE CASCADE,
    CONSTRAINT chk_banner_target_window CHECK (target_window IN ('SELF', 'BLANK')),
    CONSTRAINT chk_banner_locale CHECK (locale IS NULL OR locale ~ '^[a-z]{2}(-[A-Z]{2})?$'),
    CONSTRAINT chk_banner_ab_weight CHECK (ab_weight BETWEEN 0 AND 100),
    CONSTRAINT chk_banner_ab_pair CHECK ((ab_group IS NULL) = (ab_variant IS NULL))
);
COMMENT ON TABLE cms_banner IS '배너 기준 데이터(컴포넌트 선택용)';
COMMENT ON COLUMN cms_banner.placement_code IS '배너 노출 위치 코드';
COMMENT ON COLUMN cms_banner.image_url IS '배너 이미지 URL';
COMMENT ON COLUMN cms_banner.body_html IS 'HTML 배너 본문';
COMMENT ON COLUMN cms_banner.target_window IS '링크 타겟(SELF/BLANK)';
COMMENT ON COLUMN cms_banner.sort_order IS '정렬 순서(낮을수록 우선)';
COMMENT ON COLUMN cms_banner.locale IS '노출 언어(ko/en). NULL이면 모든 언어';
COMMENT ON COLUMN cms_banner.targeting IS '개인화 노출 규칙 JSONB(방문자 유형·기기·시간대·요일). 클라이언트 판정';
COMMENT ON COLUMN cms_banner.ab_group IS 'A/B 테스트 그룹 코드. 같은 슬롯+그룹 중 하나만 노출';
COMMENT ON COLUMN cms_banner.ab_variant IS 'A/B 변형 이름(A/B 등)';
COMMENT ON COLUMN cms_banner.ab_weight IS 'A/B 그룹 내 노출 비율 가중치(0~100)';
COMMENT ON COLUMN cms_banner.ab_winner_at IS 'A/B 승자 자동 적용 시각(그룹 공통). 있으면 자동 재판정 안 함';
CREATE TABLE cms_banner_event (
    id BIGSERIAL PRIMARY KEY,
    banner_id BIGINT NOT NULL REFERENCES cms_banner(id) ON DELETE CASCADE,
    event_type VARCHAR(20) NOT NULL,
    ab_group VARCHAR(80),
    ab_variant VARCHAR(20),
    locale VARCHAR(10),
    device VARCHAR(20),
    visitor_key VARCHAR(64),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_banner_event_type CHECK (event_type IN ('IMPRESSION', 'CLICK')),
    CONSTRAINT chk_banner_event_device CHECK (device IS NULL OR device IN ('MOBILE', 'TABLET', 'DESKTOP'))
);
COMMENT ON TABLE cms_banner_event IS '배너 노출·클릭 기록(A/B 테스트 성과 집계용). visitor_key는 클라이언트 익명 식별자';
COMMENT ON COLUMN cms_banner_event.event_type IS 'IMPRESSION(노출) / CLICK(클릭)';
COMMENT ON COLUMN cms_banner_event.visitor_key IS '브라우저 익명 방문자 키(개인정보 아님)';
CREATE INDEX idx_banner_event_banner ON cms_banner_event(banner_id, event_type, created_at DESC);
CREATE INDEX idx_banner_event_ab ON cms_banner_event(ab_group, ab_variant, event_type);
COMMENT ON INDEX idx_banner_event_banner IS '배너별 노출·클릭 집계 최적화';
COMMENT ON INDEX idx_banner_event_ab IS 'A/B 그룹·변형별 성과 집계 최적화';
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
-- 기본 템플릿·기본 페이지는 파일 하단 시드로 등록한다(계정 참조 없음).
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

-- ---------------------------------------------------------------------------
-- GEO 핵심 테이블(점수 이력·AI 인용 추적·AI 글쓰기 생성 이력)
-- ---------------------------------------------------------------------------
-- ---------------------------------------------------------------------------
-- 1. GEO 점수 평가 이력
-- ---------------------------------------------------------------------------
CREATE TABLE cms_geo_score_history (
    id BIGSERIAL PRIMARY KEY,
    content_id BIGINT NOT NULL REFERENCES cms_content(id) ON DELETE CASCADE,
    total_score INT NOT NULL,
    max_score INT NOT NULL,
    grade VARCHAR(2) NOT NULL,
    items JSONB NOT NULL DEFAULT '{}',
    evaluated_by VARCHAR(50) REFERENCES cms_user(userid) ON UPDATE CASCADE,
    evaluated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT ck_geo_score_history_range CHECK (
        total_score >= 0 AND max_score > 0 AND total_score <= max_score
    )
);
COMMENT ON TABLE cms_geo_score_history IS 'GEO 점수 평가 이력. POST /api/admin/geo/contents/{id}/score/evaluate 시 적재';
COMMENT ON COLUMN cms_geo_score_history.items IS '항목별 채점 결과. {"items":[{key,label,score,maxScore,evidence,guidance}]} 객체 형태';
COMMENT ON COLUMN cms_geo_score_history.grade IS '등급 A/B/C/D/F (85/70/55/40 기준)';
CREATE INDEX idx_geo_score_history_content
    ON cms_geo_score_history(content_id, evaluated_at DESC, id DESC);
CREATE INDEX idx_geo_score_history_evaluated
    ON cms_geo_score_history(evaluated_at DESC, id DESC);

-- ---------------------------------------------------------------------------
-- 2. AI 인용 추적: 질의 세트 + 인용 기록
-- ---------------------------------------------------------------------------
CREATE TABLE cms_geo_citation_query (
    id BIGSERIAL PRIMARY KEY,
    engine VARCHAR(20) NOT NULL,
    query_text TEXT NOT NULL,
    content_id BIGINT REFERENCES cms_content(id) ON DELETE SET NULL,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    created_by VARCHAR(50) REFERENCES cms_user(userid) ON UPDATE CASCADE,
    updated_by VARCHAR(50) REFERENCES cms_user(userid) ON UPDATE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT ck_geo_citation_query_engine CHECK (
        engine IN ('CHATGPT', 'PERPLEXITY', 'GEMINI', 'CLAUDE', 'OTHER')
    )
);
COMMENT ON TABLE cms_geo_citation_query IS 'AI 인용 추적 질의 세트. worker 주기 잡이 active 질의를 순회한다';
COMMENT ON COLUMN cms_geo_citation_query.engine IS 'CHATGPT/PERPLEXITY/GEMINI/CLAUDE/OTHER';
COMMENT ON COLUMN cms_geo_citation_query.content_id IS '인용 여부를 확인할 대상 콘텐츠(선택)';
CREATE INDEX idx_geo_citation_query_active
    ON cms_geo_citation_query(active, engine);
CREATE INDEX idx_geo_citation_query_content
    ON cms_geo_citation_query(content_id);

CREATE TABLE cms_geo_citation_record (
    id BIGSERIAL PRIMARY KEY,
    query_id BIGINT REFERENCES cms_geo_citation_query(id) ON DELETE SET NULL,
    engine VARCHAR(20) NOT NULL,
    query_text TEXT NOT NULL,
    content_id BIGINT REFERENCES cms_content(id) ON DELETE SET NULL,
    cited BOOLEAN NOT NULL,
    cited_url TEXT,
    checked_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    note TEXT,
    source VARCHAR(20) NOT NULL DEFAULT 'MANUAL',
    created_by VARCHAR(50) REFERENCES cms_user(userid) ON UPDATE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT ck_geo_citation_record_engine CHECK (
        engine IN ('CHATGPT', 'PERPLEXITY', 'GEMINI', 'CLAUDE', 'OTHER')
    ),
    CONSTRAINT ck_geo_citation_record_source CHECK (
        source IN ('MANUAL', 'CSV_IMPORT', 'PROVIDER')
    )
);
COMMENT ON TABLE cms_geo_citation_record IS 'AI 엔진 인용 확인 기록. 수동 입력/CSV 가져오기/제공자 연동 결과만 적재(가짜 데이터 금지)';
COMMENT ON COLUMN cms_geo_citation_record.source IS 'MANUAL(화면 입력)/CSV_IMPORT(CSV 가져오기)/PROVIDER(엔진 API 연동)';
COMMENT ON COLUMN cms_geo_citation_record.checked_at IS '인용 확인 시각';
CREATE INDEX idx_geo_citation_record_checked
    ON cms_geo_citation_record(checked_at DESC, id DESC);
CREATE INDEX idx_geo_citation_record_engine_checked
    ON cms_geo_citation_record(engine, checked_at DESC);
CREATE INDEX idx_geo_citation_record_content
    ON cms_geo_citation_record(content_id, checked_at DESC);

-- ---------------------------------------------------------------------------
-- 3. AI 글쓰기 보조 생성 이력 (승인 전 콘텐츠 반영 금지, 비용 한도 집계 원천)
-- ---------------------------------------------------------------------------
CREATE TABLE cms_geo_ai_generation (
    id BIGSERIAL PRIMARY KEY,
    content_id BIGINT REFERENCES cms_content(id) ON DELETE SET NULL,
    task VARCHAR(20) NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'PENDING_APPROVAL',
    prompt TEXT,
    source_text TEXT,
    output TEXT,
    provider VARCHAR(50),
    model VARCHAR(100),
    tokens_used INT NOT NULL DEFAULT 0,
    requested_by VARCHAR(50) REFERENCES cms_user(userid) ON UPDATE CASCADE,
    approved_by VARCHAR(50) REFERENCES cms_user(userid) ON UPDATE CASCADE,
    approved_at TIMESTAMPTZ,
    applied_to VARCHAR(30),
    applied_field VARCHAR(100),
    error_code VARCHAR(50),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT ck_geo_ai_generation_task CHECK (
        task IN ('DRAFT', 'SUMMARY', 'TITLE', 'FAQ')
    ),
    CONSTRAINT ck_geo_ai_generation_status CHECK (
        status IN ('PENDING_APPROVAL', 'APPROVED', 'REJECTED', 'FAILED')
    ),
    CONSTRAINT ck_geo_ai_generation_tokens CHECK (tokens_used >= 0)
);
COMMENT ON TABLE cms_geo_ai_generation IS 'AI 글쓰기 생성 이력. PENDING_APPROVAL 승인 전에는 콘텐츠에 반영하지 않는다';
COMMENT ON COLUMN cms_geo_ai_generation.applied_to IS '승인 반영 위치(REVISION/MASTER/NONE)';
COMMENT ON COLUMN cms_geo_ai_generation.applied_field IS '승인 반영 메타데이터 경로(예: page.geo.aiSummary)';
COMMENT ON COLUMN cms_geo_ai_generation.tokens_used IS '제공자 usage.total_tokens(미제공 시 추정값). 월 한도 집계 기준';
CREATE INDEX idx_geo_ai_generation_content
    ON cms_geo_ai_generation(content_id, created_at DESC, id DESC);
CREATE INDEX idx_geo_ai_generation_created
    ON cms_geo_ai_generation(created_at DESC, id DESC);
CREATE INDEX idx_geo_ai_generation_status
    ON cms_geo_ai_generation(status, created_at DESC);

-- 그룹(테넌트) 추가 권한
CREATE TABLE cms_group_permission (
    group_id BIGINT NOT NULL REFERENCES cms_common_code_item(id) ON DELETE CASCADE,
    resource_code VARCHAR(64) NOT NULL,
    action VARCHAR(32) NOT NULL
        CHECK (action IN ('READ', 'CREATE', 'UPDATE', 'DELETE', 'EXPORT_EXCEL')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (group_id, resource_code, action)
);
COMMENT ON TABLE cms_group_permission IS '그룹(테넌트) 추가 권한. 소속 사용자는 역할 권한에 더해 이 권한을 갖는다(그룹 enabled일 때만)';
COMMENT ON COLUMN cms_group_permission.group_id IS '그룹(테넌트) ID — cms_common_code_item.id WHERE group_key=TENANT_GROUP';
COMMENT ON COLUMN cms_group_permission.resource_code IS '인가 리소스 코드(cms_role_permission과 동일 코드 체계)';
COMMENT ON COLUMN cms_group_permission.action IS '인가 액션(READ/CREATE/UPDATE/DELETE/EXPORT_EXCEL)';
CREATE INDEX idx_cms_group_permission_resource ON cms_group_permission(resource_code, action);
COMMENT ON INDEX idx_cms_group_permission_resource IS '리소스·액션 기준 그룹 권한 조회 최적화';

-- Quartz JDBC JobStore (org.quartz.jobStore.tablePrefix=CMS_QRTZ_, cms-worker yml과 동일)
CREATE TABLE CMS_QRTZ_JOB_DETAILS (
    SCHED_NAME VARCHAR(120) NOT NULL,
    JOB_NAME VARCHAR(200) NOT NULL,
    JOB_GROUP VARCHAR(200) NOT NULL,
    DESCRIPTION VARCHAR(250) NULL,
    JOB_CLASS_NAME VARCHAR(250) NOT NULL,
    IS_DURABLE BOOLEAN NOT NULL,
    IS_NONCONCURRENT BOOLEAN NOT NULL,
    IS_UPDATE_DATA BOOLEAN NOT NULL,
    REQUESTS_RECOVERY BOOLEAN NOT NULL,
    JOB_DATA BYTEA NULL,
    PRIMARY KEY (SCHED_NAME, JOB_NAME, JOB_GROUP)
);
CREATE TABLE CMS_QRTZ_TRIGGERS (
    SCHED_NAME VARCHAR(120) NOT NULL,
    TRIGGER_NAME VARCHAR(200) NOT NULL,
    TRIGGER_GROUP VARCHAR(200) NOT NULL,
    JOB_NAME VARCHAR(200) NOT NULL,
    JOB_GROUP VARCHAR(200) NOT NULL,
    DESCRIPTION VARCHAR(250) NULL,
    NEXT_FIRE_TIME BIGINT NULL,
    PREV_FIRE_TIME BIGINT NULL,
    PRIORITY INTEGER NULL,
    TRIGGER_STATE VARCHAR(16) NOT NULL,
    TRIGGER_TYPE VARCHAR(8) NOT NULL,
    START_TIME BIGINT NOT NULL,
    END_TIME BIGINT NULL,
    CALENDAR_NAME VARCHAR(200) NULL,
    MISFIRE_INSTR SMALLINT NULL,
    JOB_DATA BYTEA NULL,
    PRIMARY KEY (SCHED_NAME, TRIGGER_NAME, TRIGGER_GROUP),
    FOREIGN KEY (SCHED_NAME, JOB_NAME, JOB_GROUP) REFERENCES CMS_QRTZ_JOB_DETAILS (SCHED_NAME, JOB_NAME, JOB_GROUP)
);
CREATE TABLE CMS_QRTZ_SIMPLE_TRIGGERS (
    SCHED_NAME VARCHAR(120) NOT NULL,
    TRIGGER_NAME VARCHAR(200) NOT NULL,
    TRIGGER_GROUP VARCHAR(200) NOT NULL,
    REPEAT_COUNT BIGINT NOT NULL,
    REPEAT_INTERVAL BIGINT NOT NULL,
    TIMES_TRIGGERED BIGINT NOT NULL,
    PRIMARY KEY (SCHED_NAME, TRIGGER_NAME, TRIGGER_GROUP),
    FOREIGN KEY (SCHED_NAME, TRIGGER_NAME, TRIGGER_GROUP) REFERENCES CMS_QRTZ_TRIGGERS (SCHED_NAME, TRIGGER_NAME, TRIGGER_GROUP)
);
CREATE TABLE CMS_QRTZ_CRON_TRIGGERS (
    SCHED_NAME VARCHAR(120) NOT NULL,
    TRIGGER_NAME VARCHAR(200) NOT NULL,
    TRIGGER_GROUP VARCHAR(200) NOT NULL,
    CRON_EXPRESSION VARCHAR(120) NOT NULL,
    TIME_ZONE_ID VARCHAR(80),
    PRIMARY KEY (SCHED_NAME, TRIGGER_NAME, TRIGGER_GROUP),
    FOREIGN KEY (SCHED_NAME, TRIGGER_NAME, TRIGGER_GROUP) REFERENCES CMS_QRTZ_TRIGGERS (SCHED_NAME, TRIGGER_NAME, TRIGGER_GROUP)
);
CREATE TABLE CMS_QRTZ_SIMPROP_TRIGGERS (
    SCHED_NAME VARCHAR(120) NOT NULL,
    TRIGGER_NAME VARCHAR(200) NOT NULL,
    TRIGGER_GROUP VARCHAR(200) NOT NULL,
    STR_PROP_1 VARCHAR(512) NULL,
    STR_PROP_2 VARCHAR(512) NULL,
    STR_PROP_3 VARCHAR(512) NULL,
    INT_PROP_1 INT NULL,
    INT_PROP_2 INT NULL,
    LONG_PROP_1 BIGINT NULL,
    LONG_PROP_2 BIGINT NULL,
    DEC_PROP_1 NUMERIC(13, 4) NULL,
    DEC_PROP_2 NUMERIC(13, 4) NULL,
    BOOL_PROP_1 BOOLEAN NULL,
    BOOL_PROP_2 BOOLEAN NULL,
    PRIMARY KEY (SCHED_NAME, TRIGGER_NAME, TRIGGER_GROUP),
    FOREIGN KEY (SCHED_NAME, TRIGGER_NAME, TRIGGER_GROUP) REFERENCES CMS_QRTZ_TRIGGERS (SCHED_NAME, TRIGGER_NAME, TRIGGER_GROUP)
);
CREATE TABLE CMS_QRTZ_BLOB_TRIGGERS (
    SCHED_NAME VARCHAR(120) NOT NULL,
    TRIGGER_NAME VARCHAR(200) NOT NULL,
    TRIGGER_GROUP VARCHAR(200) NOT NULL,
    BLOB_DATA BYTEA NULL,
    PRIMARY KEY (SCHED_NAME, TRIGGER_NAME, TRIGGER_GROUP),
    FOREIGN KEY (SCHED_NAME, TRIGGER_NAME, TRIGGER_GROUP) REFERENCES CMS_QRTZ_TRIGGERS (SCHED_NAME, TRIGGER_NAME, TRIGGER_GROUP)
);
CREATE TABLE CMS_QRTZ_CALENDARS (
    SCHED_NAME VARCHAR(120) NOT NULL,
    CALENDAR_NAME VARCHAR(200) NOT NULL,
    CALENDAR BYTEA NOT NULL,
    PRIMARY KEY (SCHED_NAME, CALENDAR_NAME)
);
CREATE TABLE CMS_QRTZ_PAUSED_TRIGGER_GRPS (
    SCHED_NAME VARCHAR(120) NOT NULL,
    TRIGGER_GROUP VARCHAR(200) NOT NULL,
    PRIMARY KEY (SCHED_NAME, TRIGGER_GROUP)
);
CREATE TABLE CMS_QRTZ_FIRED_TRIGGERS (
    SCHED_NAME VARCHAR(120) NOT NULL,
    ENTRY_ID VARCHAR(95) NOT NULL,
    TRIGGER_NAME VARCHAR(200) NOT NULL,
    TRIGGER_GROUP VARCHAR(200) NOT NULL,
    INSTANCE_NAME VARCHAR(200) NOT NULL,
    FIRED_TIME BIGINT NOT NULL,
    SCHED_TIME BIGINT NOT NULL,
    PRIORITY INTEGER NOT NULL,
    STATE VARCHAR(16) NOT NULL,
    JOB_NAME VARCHAR(200) NULL,
    JOB_GROUP VARCHAR(200) NULL,
    IS_NONCONCURRENT BOOLEAN NULL,
    REQUESTS_RECOVERY BOOLEAN NULL,
    PRIMARY KEY (SCHED_NAME, ENTRY_ID)
);
CREATE TABLE CMS_QRTZ_SCHEDULER_STATE (
    SCHED_NAME VARCHAR(120) NOT NULL,
    INSTANCE_NAME VARCHAR(200) NOT NULL,
    LAST_CHECKIN_TIME BIGINT NOT NULL,
    CHECKIN_INTERVAL BIGINT NOT NULL,
    PRIMARY KEY (SCHED_NAME, INSTANCE_NAME)
);
CREATE TABLE CMS_QRTZ_LOCKS (
    SCHED_NAME VARCHAR(120) NOT NULL,
    LOCK_NAME VARCHAR(40) NOT NULL,
    PRIMARY KEY (SCHED_NAME, LOCK_NAME)
);
CREATE INDEX IDX_CMS_QRTZ_J_REQ_RECOVERY ON CMS_QRTZ_JOB_DETAILS (SCHED_NAME, REQUESTS_RECOVERY);
CREATE INDEX IDX_CMS_QRTZ_J_GRP ON CMS_QRTZ_JOB_DETAILS (SCHED_NAME, JOB_GROUP);
CREATE INDEX IDX_CMS_QRTZ_T_J ON CMS_QRTZ_TRIGGERS (SCHED_NAME, JOB_NAME, JOB_GROUP);
CREATE INDEX IDX_CMS_QRTZ_T_JG ON CMS_QRTZ_TRIGGERS (SCHED_NAME, JOB_GROUP);
CREATE INDEX IDX_CMS_QRTZ_T_C ON CMS_QRTZ_TRIGGERS (SCHED_NAME, CALENDAR_NAME);
CREATE INDEX IDX_CMS_QRTZ_T_G ON CMS_QRTZ_TRIGGERS (SCHED_NAME, TRIGGER_GROUP);
CREATE INDEX IDX_CMS_QRTZ_T_STATE ON CMS_QRTZ_TRIGGERS (SCHED_NAME, TRIGGER_STATE);
CREATE INDEX IDX_CMS_QRTZ_T_N_STATE ON CMS_QRTZ_TRIGGERS (SCHED_NAME, TRIGGER_NAME, TRIGGER_GROUP, TRIGGER_STATE);
CREATE INDEX IDX_CMS_QRTZ_T_N_G_STATE ON CMS_QRTZ_TRIGGERS (SCHED_NAME, TRIGGER_GROUP, TRIGGER_STATE);
CREATE INDEX IDX_CMS_QRTZ_T_NEXT_FIRE_TIME ON CMS_QRTZ_TRIGGERS (SCHED_NAME, NEXT_FIRE_TIME);
CREATE INDEX IDX_CMS_QRTZ_T_NFT_ST ON CMS_QRTZ_TRIGGERS (SCHED_NAME, TRIGGER_STATE, NEXT_FIRE_TIME);
CREATE INDEX IDX_CMS_QRTZ_T_NFT_MISFIRE ON CMS_QRTZ_TRIGGERS (SCHED_NAME, MISFIRE_INSTR, NEXT_FIRE_TIME);
CREATE INDEX IDX_CMS_QRTZ_T_NFT_ST_MISFIRE ON CMS_QRTZ_TRIGGERS (SCHED_NAME, MISFIRE_INSTR, NEXT_FIRE_TIME, TRIGGER_STATE);
CREATE INDEX IDX_CMS_QRTZ_T_NFT_ST_MISFIRE_GRP ON CMS_QRTZ_TRIGGERS (SCHED_NAME, MISFIRE_INSTR, NEXT_FIRE_TIME, TRIGGER_GROUP, TRIGGER_STATE);
CREATE INDEX IDX_CMS_QRTZ_FT_TRIG_INST_NAME ON CMS_QRTZ_FIRED_TRIGGERS (SCHED_NAME, INSTANCE_NAME);
CREATE INDEX IDX_CMS_QRTZ_FT_INST_JOB_REQ_RCVRY ON CMS_QRTZ_FIRED_TRIGGERS (SCHED_NAME, INSTANCE_NAME, REQUESTS_RECOVERY);
CREATE INDEX IDX_CMS_QRTZ_FT_J_G ON CMS_QRTZ_FIRED_TRIGGERS (SCHED_NAME, JOB_NAME, JOB_GROUP);
CREATE INDEX IDX_CMS_QRTZ_FT_JG ON CMS_QRTZ_FIRED_TRIGGERS (SCHED_NAME, JOB_GROUP);
CREATE INDEX IDX_CMS_QRTZ_FT_T_G ON CMS_QRTZ_FIRED_TRIGGERS (SCHED_NAME, TRIGGER_NAME, TRIGGER_GROUP);
CREATE INDEX IDX_CMS_QRTZ_FT_TG ON CMS_QRTZ_FIRED_TRIGGERS (SCHED_NAME, TRIGGER_GROUP);

-- ---------------------------------------------------------------------------
-- 기본 템플릿·기본 페이지 시드 (최초 등록 기준)
-- 템플릿 5종(ACTIVE)과 공개 메뉴별 기본 페이지 10건을
-- PUBLISHED + MERGED 리비전으로 등록한다. 블록 17종(핵심 5 + 심플 12)을
-- 기본 콘텐츠 전반에 실사용하고, 이미지·동영상·다운로드 파일은 공개 앱
-- DAM 자산으로 등록되는 자체 제작 에셋만 참조한다(외부 핫링크 금지).
-- 작성자·태그 등 관리 설정 연계 기준 데이터도 함께 등록한다.
-- ---------------------------------------------------------------------------

-- 기본 템플릿 5종 (ACTIVE). 이미지 블록은 자산 선택이 필요해 템플릿에 넣지 않는다.
INSERT INTO cms_content_type (code, name, description, status) VALUES ('tpl-article', '기본 글', '소식·칼럼 등 일반적인 글 콘텐츠의 기본 서식입니다. 도입 문단, 소제목 본문, 인용, 마무리와 다음 행동 안내 순서로 구성했습니다.', 'ACTIVE');
INSERT INTO cms_content_type_block (content_type_id, sort_order, block_type, block_data) SELECT id, 1, 'HEADING', '{"text": "글의 핵심을 한 줄로 정리하는 소제목", "level": 2, "align": "left", "variant": "accent"}'::jsonb FROM cms_content_type WHERE code = 'tpl-article';
INSERT INTO cms_content_type_block (content_type_id, sort_order, block_type, block_data) SELECT id, 2, 'RICH_TEXT', '{"html": "<p>여기에 글의 도입 문단을 작성하세요. 독자가 첫 문단에서 이 글의 주제와 얻을 수 있는 정보를 바로 파악할 수 있도록, 결론을 먼저 제시하고 배경을 이어서 설명하는 구성을 권장합니다.</p><p>두 번째 문단에서는 주제를 뒷받침하는 근거나 사례를 소개하세요. 수치나 구체적인 예시를 함께 적으면 검색 엔진과 AI 인용 모두에서 신뢰도가 높아집니다.</p>"}'::jsonb FROM cms_content_type WHERE code = 'tpl-article';
INSERT INTO cms_content_type_block (content_type_id, sort_order, block_type, block_data) SELECT id, 3, 'HEADING', '{"text": "본론 소제목", "level": 2, "align": "left", "variant": "default"}'::jsonb FROM cms_content_type WHERE code = 'tpl-article';
INSERT INTO cms_content_type_block (content_type_id, sort_order, block_type, block_data) SELECT id, 4, 'RICH_TEXT', '{"html": "<p>본론에서는 하나의 소제목 아래 하나의 주제만 다루세요. 문단은 세 문장 안팎으로 짧게 나누고, 중요한 용어는 처음 등장할 때 풀어서 설명하면 처음 방문한 독자도 쉽게 따라올 수 있습니다.</p>"}'::jsonb FROM cms_content_type WHERE code = 'tpl-article';
INSERT INTO cms_content_type_block (content_type_id, sort_order, block_type, block_data) SELECT id, 5, 'LIST', '{"style": "check", "items": "핵심 근거를 항목으로 정리하세요\n비교가 필요하면 표 블록을 더하세요\n절차가 있으면 번호 목록을 쓰세요"}'::jsonb FROM cms_content_type WHERE code = 'tpl-article';
INSERT INTO cms_content_type_block (content_type_id, sort_order, block_type, block_data) SELECT id, 6, 'QUOTE', '{"quote": "인상적인 한 문장을 인용 블록으로 강조하세요.", "cite": "출처를 함께 적으면 인용 신뢰도가 높아집니다", "align": "left", "variant": "emphasis"}'::jsonb FROM cms_content_type WHERE code = 'tpl-article';
INSERT INTO cms_content_type_block (content_type_id, sort_order, block_type, block_data) SELECT id, 7, 'HEADING', '{"text": "마무리와 다음 행동", "level": 2, "align": "left", "variant": "default"}'::jsonb FROM cms_content_type WHERE code = 'tpl-article';
INSERT INTO cms_content_type_block (content_type_id, sort_order, block_type, block_data) SELECT id, 8, 'RICH_TEXT', '{"html": "<p>마지막 문단에서는 글의 핵심을 다시 요약하고, 독자가 다음에 무엇을 하면 좋을지 안내하세요. 관련 가이드나 공지사항으로 이어지는 링크를 함께 두면 사이트 안에서 자연스럽게 이동할 수 있습니다.</p>"}'::jsonb FROM cms_content_type WHERE code = 'tpl-article';
INSERT INTO cms_content_type_block (content_type_id, sort_order, block_type, block_data) SELECT id, 9, 'CTA', '{"title": "관련 가이드 보기", "text": "이 글과 이어지는 사용 방법을 가이드에서 확인하세요.", "label": "가이드 보기", "href": "/menu3"}'::jsonb FROM cms_content_type WHERE code = 'tpl-article';

INSERT INTO cms_content_type (code, name, description, status) VALUES ('tpl-page', '일반 페이지', '소개·안내처럼 오래 유지되는 고정 페이지의 기본 서식입니다. 두 단 레이아웃으로 핵심 가치를 나란히 보여 줍니다.', 'ACTIVE');
INSERT INTO cms_content_type_block (content_type_id, sort_order, block_type, block_data) SELECT id, 1, 'RICH_TEXT', '{"html": "<p>이 페이지는 방문자가 가장 먼저 확인하는 안내 페이지입니다. 조직이나 서비스가 무엇을 하는 곳인지, 누구를 위한 곳인지를 첫 문단에서 분명하게 소개하세요.</p>"}'::jsonb FROM cms_content_type WHERE code = 'tpl-page';
INSERT INTO cms_content_type_block (content_type_id, sort_order, block_type, block_data) SELECT id, 2, 'LAYOUT_ROW', '{"ratio": "1:1", "gap": "md", "columns": {"left": [{"id": "b-seed0011", "type": "HEADING", "data": {"text": "우리가 하는 일", "level": 3, "align": "left", "variant": "accent"}}, {"id": "b-seed0012", "type": "RICH_TEXT", "data": {"html": "<p>핵심 업무와 제공 가치를 짧고 분명하게 적으세요. 나열보다 하나의 문장으로 정리하면 기억에 오래 남습니다.</p>"}}], "right": [{"id": "b-seed0013", "type": "HEADING", "data": {"text": "이용 안내", "level": 3, "align": "left", "variant": "accent"}}, {"id": "b-seed0014", "type": "LIST", "data": {"style": "check", "items": "이용 방법을 순서대로 안내하세요\n운영 시간과 문의 경로를 적으세요\n자주 묻는 질문으로 연결하세요"}}]}, "children": [{"id": "b-seed0011", "type": "HEADING", "data": {"text": "우리가 하는 일", "level": 3, "align": "left", "variant": "accent"}}, {"id": "b-seed0013", "type": "HEADING", "data": {"text": "이용 안내", "level": 3, "align": "left", "variant": "accent"}}, {"id": "b-seed0012", "type": "RICH_TEXT", "data": {"html": "<p>핵심 업무와 제공 가치를 짧고 분명하게 적으세요. 나열보다 하나의 문장으로 정리하면 기억에 오래 남습니다.</p>"}}, {"id": "b-seed0014", "type": "LIST", "data": {"style": "check", "items": "이용 방법을 순서대로 안내하세요\n운영 시간과 문의 경로를 적으세요\n자주 묻는 질문으로 연결하세요"}}]}'::jsonb FROM cms_content_type WHERE code = 'tpl-page';
INSERT INTO cms_content_type_block (content_type_id, sort_order, block_type, block_data) SELECT id, 3, 'HEADING', '{"text": "자세한 안내", "level": 2, "align": "left", "variant": "default"}'::jsonb FROM cms_content_type WHERE code = 'tpl-page';
INSERT INTO cms_content_type_block (content_type_id, sort_order, block_type, block_data) SELECT id, 4, 'RICH_TEXT', '{"html": "<p>세부 정책이나 절차는 소제목을 나누어 설명하세요. 변경이 잦은 내용은 공지사항으로 분리하고, 이 페이지에는 오래 유지되는 기준만 남기는 것이 좋습니다.</p>"}'::jsonb FROM cms_content_type WHERE code = 'tpl-page';
INSERT INTO cms_content_type_block (content_type_id, sort_order, block_type, block_data) SELECT id, 5, 'BANNER', '{"title": "안내", "text": "중요한 변경 사항은 공지사항에서 먼저 알립니다.", "label": "공지사항 보기", "href": "/menu2", "tone": "info"}'::jsonb FROM cms_content_type WHERE code = 'tpl-page';

INSERT INTO cms_content_type (code, name, description, status) VALUES ('tpl-notice', '공지', '공지사항 게시판의 기본 서식입니다. 적용 대상과 일정을 먼저 알리고, 변경 전후를 비교할 수 있게 구성했습니다.', 'ACTIVE');
INSERT INTO cms_content_type_block (content_type_id, sort_order, block_type, block_data) SELECT id, 1, 'BANNER', '{"title": "공지 핵심 요약", "text": "무엇이, 언제부터, 누구에게 적용되는지를 이 배너에 한 줄로 적으세요.", "label": "", "href": "", "tone": "notice"}'::jsonb FROM cms_content_type WHERE code = 'tpl-notice';
INSERT INTO cms_content_type_block (content_type_id, sort_order, block_type, block_data) SELECT id, 2, 'HEADING', '{"text": "공지 핵심 요약", "level": 2, "align": "left", "variant": "accent"}'::jsonb FROM cms_content_type WHERE code = 'tpl-notice';
INSERT INTO cms_content_type_block (content_type_id, sort_order, block_type, block_data) SELECT id, 3, 'RICH_TEXT', '{"html": "<p>무엇이, 언제부터, 누구에게 적용되는지를 첫 문단에 모두 적으세요. 예시: 2027년 1월 1일부터 콘텐츠 발행 절차가 변경되며, 모든 작성자에게 적용됩니다.</p>"}'::jsonb FROM cms_content_type WHERE code = 'tpl-notice';
INSERT INTO cms_content_type_block (content_type_id, sort_order, block_type, block_data) SELECT id, 4, 'HEADING', '{"text": "변경 내용", "level": 2, "align": "left", "variant": "default"}'::jsonb FROM cms_content_type WHERE code = 'tpl-notice';
INSERT INTO cms_content_type_block (content_type_id, sort_order, block_type, block_data) SELECT id, 5, 'TABLE', '{"title": "변경 전후 비교", "rows": "구분 | 변경 전 | 변경 후\n적용 대상 | 기존 대상을 적으세요 | 새 대상을 적으세요\n절차 | 기존 절차를 적으세요 | 새 절차를 적으세요\n영향 범위 | 없음 | 영향이 없으면 ''기존과 동일합니다''라고 명시하세요"}'::jsonb FROM cms_content_type WHERE code = 'tpl-notice';
INSERT INTO cms_content_type_block (content_type_id, sort_order, block_type, block_data) SELECT id, 6, 'HEADING', '{"text": "문의 안내", "level": 2, "align": "left", "variant": "default"}'::jsonb FROM cms_content_type WHERE code = 'tpl-notice';
INSERT INTO cms_content_type_block (content_type_id, sort_order, block_type, block_data) SELECT id, 7, 'RICH_TEXT', '{"html": "<p>궁금한 점은 FAQ를 먼저 확인하시고, 해결되지 않으면 운영 담당자에게 문의해 주세요. 문의 시 관련 페이지 주소와 발생 시각을 함께 알려 주시면 빠르게 확인할 수 있습니다.</p>"}'::jsonb FROM cms_content_type WHERE code = 'tpl-notice';

INSERT INTO cms_content_type (code, name, description, status) VALUES ('tpl-faq', 'FAQ', '자주 묻는 질문 페이지의 기본 서식입니다. 질문을 소제목으로, 답변을 본문으로 작성하면 구조화 데이터와 함께 노출됩니다.', 'ACTIVE');
INSERT INTO cms_content_type_block (content_type_id, sort_order, block_type, block_data) SELECT id, 1, 'RICH_TEXT', '{"html": "<p>자주 묻는 질문을 모아 두었습니다. 질문을 소제목으로 작성하고 바로 아래에 답변을 적으면, 검색 결과와 AI 답변에서 질문·답변 쌍으로 인용될 수 있습니다.</p>"}'::jsonb FROM cms_content_type WHERE code = 'tpl-faq';
INSERT INTO cms_content_type_block (content_type_id, sort_order, block_type, block_data) SELECT id, 2, 'HEADING', '{"text": "질문: 첫 번째로 자주 묻는 질문을 적으세요", "level": 3, "align": "left", "variant": "accent"}'::jsonb FROM cms_content_type WHERE code = 'tpl-faq';
INSERT INTO cms_content_type_block (content_type_id, sort_order, block_type, block_data) SELECT id, 3, 'RICH_TEXT', '{"html": "<p>답변은 결론을 먼저 제시하고, 이어서 이유와 예외를 설명하세요. 관련 가이드가 있다면 함께 안내하면 독자가 스스로 해결할 수 있습니다.</p>"}'::jsonb FROM cms_content_type WHERE code = 'tpl-faq';
INSERT INTO cms_content_type_block (content_type_id, sort_order, block_type, block_data) SELECT id, 4, 'HEADING', '{"text": "질문: 두 번째로 자주 묻는 질문을 적으세요", "level": 3, "align": "left", "variant": "accent"}'::jsonb FROM cms_content_type WHERE code = 'tpl-faq';
INSERT INTO cms_content_type_block (content_type_id, sort_order, block_type, block_data) SELECT id, 5, 'RICH_TEXT', '{"html": "<p>답변에는 실제 절차를 단계별로 적으세요. 메뉴 이름과 버튼 이름을 화면에 보이는 그대로 쓰면 따라 하기 쉽습니다.</p>"}'::jsonb FROM cms_content_type WHERE code = 'tpl-faq';
INSERT INTO cms_content_type_block (content_type_id, sort_order, block_type, block_data) SELECT id, 6, 'HEADING', '{"text": "질문: 세 번째로 자주 묻는 질문을 적으세요", "level": 3, "align": "left", "variant": "accent"}'::jsonb FROM cms_content_type WHERE code = 'tpl-faq';
INSERT INTO cms_content_type_block (content_type_id, sort_order, block_type, block_data) SELECT id, 7, 'RICH_TEXT', '{"html": "<p>해결되지 않을 때의 문의 경로를 마지막에 안내하세요. 페이지 속성(GEO)의 FAQ 항목에도 같은 질문·답변을 등록하면 구조화 데이터가 완성됩니다.</p>"}'::jsonb FROM cms_content_type WHERE code = 'tpl-faq';

INSERT INTO cms_content_type (code, name, description, status) VALUES ('tpl-guide', '가이드', '단계별 사용법 가이드의 기본 서식입니다. 준비물, 단계, 주의 사항 순서로 따라 하기 쉽게 구성했습니다.', 'ACTIVE');
INSERT INTO cms_content_type_block (content_type_id, sort_order, block_type, block_data) SELECT id, 1, 'BANNER', '{"title": "시작하기 전에", "text": "필요한 권한과 예상 소요 시간을 이 배너에 먼저 알리세요. 예시: 편집자 이상 권한이 필요하며, 전체 과정은 약 5분이 걸립니다.", "label": "", "href": "", "tone": "info"}'::jsonb FROM cms_content_type WHERE code = 'tpl-guide';
INSERT INTO cms_content_type_block (content_type_id, sort_order, block_type, block_data) SELECT id, 2, 'HEADING', '{"text": "1단계: 첫 번째 작업", "level": 2, "align": "left", "variant": "accent"}'::jsonb FROM cms_content_type WHERE code = 'tpl-guide';
INSERT INTO cms_content_type_block (content_type_id, sort_order, block_type, block_data) SELECT id, 3, 'RICH_TEXT', '{"html": "<p>화면에 보이는 메뉴 이름과 버튼 이름을 그대로 적어 단계별로 안내하세요. 한 단계에는 하나의 행동만 담는 것이 좋습니다.</p>"}'::jsonb FROM cms_content_type WHERE code = 'tpl-guide';
INSERT INTO cms_content_type_block (content_type_id, sort_order, block_type, block_data) SELECT id, 4, 'HEADING', '{"text": "2단계: 두 번째 작업", "level": 2, "align": "left", "variant": "accent"}'::jsonb FROM cms_content_type WHERE code = 'tpl-guide';
INSERT INTO cms_content_type_block (content_type_id, sort_order, block_type, block_data) SELECT id, 5, 'RICH_TEXT', '{"html": "<p>각 단계가 끝날 때마다 기대 결과를 적어 주세요. 예시: 저장이 완료되면 목록 상단에 새 항목이 표시됩니다.</p>"}'::jsonb FROM cms_content_type WHERE code = 'tpl-guide';
INSERT INTO cms_content_type_block (content_type_id, sort_order, block_type, block_data) SELECT id, 6, 'LIST', '{"style": "check", "items": "준비물이 갖춰졌는지 확인하세요\n단계별 기대 결과와 실제 화면을 비교하세요"}'::jsonb FROM cms_content_type WHERE code = 'tpl-guide';
INSERT INTO cms_content_type_block (content_type_id, sort_order, block_type, block_data) SELECT id, 7, 'HEADING', '{"text": "주의 사항과 문제 해결", "level": 2, "align": "left", "variant": "default"}'::jsonb FROM cms_content_type WHERE code = 'tpl-guide';
INSERT INTO cms_content_type_block (content_type_id, sort_order, block_type, block_data) SELECT id, 8, 'ACCORDION', '{"items": "자주 발생하는 오류는 어떻게 해결하나요? | 오류 메시지를 그대로 검색할 수 있도록 원문과 해결 방법을 함께 적어 두세요.\n권한이 없으면 어떻게 하나요? | 관리자에게 메뉴 권한 부여를 요청하는 경로를 안내하세요."}'::jsonb FROM cms_content_type WHERE code = 'tpl-guide';

-- ---------------------------------------------------------------------------
-- 관리 설정 연계 기준 데이터 (작성자·태그·게시물 그룹·텍사너미·배너·팝업)
-- 기본 페이지의 metadata.page.meta.author/tags, source.name과 같은 값을 써서
-- 공개 상세의 출처·태그 칩과 관리자 기준 데이터가 서로 일치하게 한다.
-- ---------------------------------------------------------------------------
-- DAM 자산 분류: 기본 콘텐츠 시드 자산(SeedAssetInitializer가 기동 시 등록)의 분류.
-- 자산 행 자체는 uploaded_by FK(cms_user) 때문에 SQL로 심을 수 없어 기동 로더가
-- 최초 관리자 생성 뒤 등록한다. 분류는 created_by가 nullable이라 여기서 심는다.
INSERT INTO cms_asset_category (code, name, description, sort_order, active) VALUES
    ('SEED_IMAGE', '기본 이미지', '기본 콘텐츠에 쓰이는 자체 제작 이미지 자산', 1, TRUE),
    ('SEED_MEDIA', '기본 동영상', '기본 콘텐츠에 쓰이는 자체 제작 동영상 자산', 2, TRUE),
    ('SEED_DOCUMENT', '기본 문서', '자료실 서식·운영 문서 자산', 3, TRUE);

-- 작성자 프로필: 저작자는 sunset으로 통일한다. 기본 페이지 metadata의
-- meta.author·geo.authorName·source.name과 같은 값을 써서 공개 상세의
-- 출처 표기와 JSON-LD author가 서로 일치하게 한다. 프로필 이미지는 DAM 자산이다.
INSERT INTO cms_author_profile (display_name, organization, position_name, bio, profile_image_url, active) VALUES ('sunset', 'SUNSET CMS', '콘텐츠 저작', 'SUNSET CMS 기본 콘텐츠의 저작자입니다. 소개·공지·가이드·FAQ·자료실 기본 페이지를 작성하고 발행 기준을 관리합니다.', '/assets/1fe2f2895f8f8523ee4d35ada57a3b1a/author-sunset.svg', TRUE);

-- 태그 기준 데이터: 기본 페이지 태그 전체와 운영 용어 (정규화 키워드는 소문자·공백 정리)
INSERT INTO cms_tag (keyword, display_label, normalized_keyword, active, excluded) VALUES
    ('SUNSET CMS', 'SUNSET CMS', 'sunset cms', TRUE, FALSE),
    ('소개', '소개', '소개', TRUE, FALSE),
    ('GEO', 'GEO', 'geo', TRUE, FALSE),
    ('콘텐츠 관리', '콘텐츠 관리', '콘텐츠 관리', TRUE, FALSE),
    ('공지', '공지', '공지', TRUE, FALSE),
    ('오픈 안내', '오픈 안내', '오픈 안내', TRUE, FALSE),
    ('중요', '중요', '중요', TRUE, FALSE),
    ('운영 기준', '운영 기준', '운영 기준', TRUE, FALSE),
    ('작성 기준', '작성 기준', '작성 기준', TRUE, FALSE),
    ('가이드', '가이드', '가이드', TRUE, FALSE),
    ('시작하기', '시작하기', '시작하기', TRUE, FALSE),
    ('발행', '발행', '발행', TRUE, FALSE),
    ('템플릿', '템플릿', '템플릿', TRUE, FALSE),
    ('블록 컴포넌트', '블록 컴포넌트', '블록 컴포넌트', TRUE, FALSE),
    ('콘텐츠 작성', '콘텐츠 작성', '콘텐츠 작성', TRUE, FALSE),
    ('메뉴 가이드', '메뉴 가이드', '메뉴 가이드', TRUE, FALSE),
    ('운영', '운영', '운영', TRUE, FALSE),
    ('FAQ', 'FAQ', 'faq', TRUE, FALSE),
    ('자주 묻는 질문', '자주 묻는 질문', '자주 묻는 질문', TRUE, FALSE),
    ('이용 안내', '이용 안내', '이용 안내', TRUE, FALSE),
    ('자료실', '자료실', '자료실', TRUE, FALSE),
    ('서식', '서식', '서식', TRUE, FALSE),
    ('운영 문서', '운영 문서', '운영 문서', TRUE, FALSE),
    ('디자인', '디자인', '디자인', TRUE, FALSE),
    ('브랜드 자산', '브랜드 자산', '브랜드 자산', TRUE, FALSE),
    ('결재', '결재', '결재', TRUE, FALSE),
    ('자산 관리', '자산 관리', '자산 관리', TRUE, FALSE),
    ('권한', '권한', '권한', TRUE, FALSE),
    ('통계', '통계', '통계', TRUE, FALSE),
    ('SEO', 'SEO', 'seo', TRUE, FALSE);

-- 게시물 그룹: 공개 메뉴(소개·공지사항·가이드·FAQ·자료실)와 같은 구성
INSERT INTO cms_post_group (group_code, group_name, description, sort_order, active) VALUES
    ('INTRO', '소개', '서비스 소개 게시물 그룹', 1, TRUE),
    ('NOTICE', '공지사항', '공지 게시물 그룹', 2, TRUE),
    ('GUIDE', '가이드', '사용 가이드 게시물 그룹', 3, TRUE),
    ('FAQ', 'FAQ', '자주 묻는 질문 게시물 그룹', 4, TRUE),
    ('RESOURCE', '자료실', '서식·운영 문서 게시물 그룹', 5, TRUE);

-- 콘텐츠 분류(텍사너미): 주제 그룹 아래 메뉴 노드와 하위 주제 노드.
-- closure는 자기 자신(depth 0)과 부모-자식(depth 1) 행을 함께 등록한다.
INSERT INTO cms_taxonomy_group (code, name, description, enabled, sort_order) VALUES ('TOPIC', '주제', '기본 콘텐츠 주제 분류', TRUE, 1);
INSERT INTO cms_taxonomy_node (group_id, code, name, parent_id, sort_order, enabled) SELECT id, 'INTRO', '소개', NULL, 1, TRUE FROM cms_taxonomy_group WHERE code = 'TOPIC';
INSERT INTO cms_taxonomy_node (group_id, code, name, parent_id, sort_order, enabled) SELECT id, 'NOTICE', '공지사항', NULL, 2, TRUE FROM cms_taxonomy_group WHERE code = 'TOPIC';
INSERT INTO cms_taxonomy_node (group_id, code, name, parent_id, sort_order, enabled) SELECT id, 'GUIDE', '가이드', NULL, 3, TRUE FROM cms_taxonomy_group WHERE code = 'TOPIC';
INSERT INTO cms_taxonomy_node (group_id, code, name, parent_id, sort_order, enabled) SELECT id, 'FAQ', 'FAQ', NULL, 4, TRUE FROM cms_taxonomy_group WHERE code = 'TOPIC';
INSERT INTO cms_taxonomy_node (group_id, code, name, parent_id, sort_order, enabled) SELECT id, 'RESOURCE', '자료실', NULL, 5, TRUE FROM cms_taxonomy_group WHERE code = 'TOPIC';
INSERT INTO cms_taxonomy_node (group_id, code, name, parent_id, sort_order, enabled) SELECT g.id, 'GETTING_STARTED', '시작하기', p.id, 1, TRUE FROM cms_taxonomy_group g JOIN cms_taxonomy_node p ON p.group_id = g.id AND p.code = 'GUIDE' WHERE g.code = 'TOPIC';
INSERT INTO cms_taxonomy_node (group_id, code, name, parent_id, sort_order, enabled) SELECT g.id, 'BLOCKS', '블록 컴포넌트', p.id, 2, TRUE FROM cms_taxonomy_group g JOIN cms_taxonomy_node p ON p.group_id = g.id AND p.code = 'GUIDE' WHERE g.code = 'TOPIC';
INSERT INTO cms_taxonomy_node (group_id, code, name, parent_id, sort_order, enabled) SELECT g.id, 'GEO', 'SEO·GEO', p.id, 3, TRUE FROM cms_taxonomy_group g JOIN cms_taxonomy_node p ON p.group_id = g.id AND p.code = 'GUIDE' WHERE g.code = 'TOPIC';
INSERT INTO cms_taxonomy_node (group_id, code, name, parent_id, sort_order, enabled) SELECT g.id, 'OPERATIONS', '운영 기준', p.id, 1, TRUE FROM cms_taxonomy_group g JOIN cms_taxonomy_node p ON p.group_id = g.id AND p.code = 'NOTICE' WHERE g.code = 'TOPIC';
INSERT INTO cms_taxonomy_node (group_id, code, name, parent_id, sort_order, enabled) SELECT g.id, 'BRAND', '브랜드 자산', p.id, 1, TRUE FROM cms_taxonomy_group g JOIN cms_taxonomy_node p ON p.group_id = g.id AND p.code = 'RESOURCE' WHERE g.code = 'TOPIC';
INSERT INTO cms_taxonomy_closure (group_id, ancestor_id, descendant_id, depth) SELECT group_id, id, id, 0 FROM cms_taxonomy_node WHERE group_id = (SELECT id FROM cms_taxonomy_group WHERE code = 'TOPIC');
INSERT INTO cms_taxonomy_closure (group_id, ancestor_id, descendant_id, depth) SELECT group_id, parent_id, id, 1 FROM cms_taxonomy_node WHERE parent_id IS NOT NULL AND group_id = (SELECT id FROM cms_taxonomy_group WHERE code = 'TOPIC');

-- 배너: 홈 상단(HOME_TOP) 활성 샘플과 공통 상단(COMMON_TOP) 비활성 샘플.
-- 이미지는 DAM 자산 경로(/assets/{storageUuid}/{파일명})를 참조한다(외부 핫링크 금지).
INSERT INTO cms_banner (title, placement_code, image_url, body_html, link_url, target_window, sort_order, locale, active) VALUES ('SUNSET CMS 환영 배너', 'HOME_TOP', '/assets/86154940452ca12bf1d66e92ee716f13/banner-home.svg', '<p>처음 시작하기 가이드에서 로그인부터 첫 발행까지 확인하세요.</p>', '/menu3/getting-started', 'SELF', 1, 'ko', TRUE);
-- 영어 홈 배너: 언어 전환(EN) 시 한국어 배너 대신 노출된다.
INSERT INTO cms_banner (title, placement_code, image_url, body_html, link_url, target_window, sort_order, locale, active) VALUES ('Welcome to SUNSET CMS', 'HOME_TOP', '/assets/86154940452ca12bf1d66e92ee716f13/banner-home.svg', '<p>Start with the getting-started guide, from sign-in to your first publish.</p>', '/menu3/getting-started', 'SELF', 1, 'en', TRUE);
-- 개인화·A/B 샘플(비활성): 관리자 배너 관리에서 활성화해 표시 모습을 확인한 뒤 사용한다.
INSERT INTO cms_banner (title, placement_code, body_html, link_url, target_window, sort_order, targeting, active) VALUES ('신규 방문자 환영 띠배너 샘플', 'TOP_BAR', '<p>처음 오셨나요? 5분 가이드로 시작하세요.</p>', '/menu3/getting-started', 'SELF', 1, '{"visitor": "NEW"}'::jsonb, FALSE);
INSERT INTO cms_banner (title, placement_code, body_html, link_url, target_window, sort_order, ab_group, ab_variant, ab_weight, active) VALUES ('히어로 A안 샘플', 'HOME_HERO', '<p>작성부터 발행까지, 하나의 흐름으로 관리하세요.</p>', '/menu1/about-sunset-cms', 'SELF', 1, 'home-hero-sample', 'A', 50, FALSE);
INSERT INTO cms_banner (title, placement_code, body_html, link_url, target_window, sort_order, ab_group, ab_variant, ab_weight, active) VALUES ('히어로 B안 샘플', 'HOME_HERO', '<p>검색과 AI 인용까지 준비된 CMS를 만나 보세요.</p>', '/menu1/about-sunset-cms', 'SELF', 2, 'home-hero-sample', 'B', 50, FALSE);
INSERT INTO cms_banner (title, placement_code, image_url, body_html, link_url, target_window, sort_order, active) VALUES ('공통 상단 배너 샘플', 'COMMON_TOP', '/assets/86154940452ca12bf1d66e92ee716f13/banner-home.svg', '<p>활성화하면 모든 공개 페이지 상단에 표시되는 샘플 배너입니다.</p>', '/menu2', 'SELF', 1, FALSE);
INSERT INTO cms_banner (title, placement_code, image_url, body_html, link_url, target_window, sort_order, active) VALUES ('공통 하단 배너 샘플', 'COMMON_BOTTOM', '/assets/86154940452ca12bf1d66e92ee716f13/banner-home.svg', '<p>활성화하면 모든 공개 페이지 하단에 표시되는 샘플 배너입니다.</p>', '/menu3', 'SELF', 1, FALSE);
-- 팝업: 비활성 샘플. 관리자에서 활성화해 표시 모습을 확인한 뒤 사용한다.
INSERT INTO cms_popup (title, channel, target_path, content_type, body_html, image_url, link_url, open_in_new_window, hide_for_day, dismiss_policy, priority, active) VALUES ('SUNSET CMS 오픈 안내 팝업 샘플', 'ALL', '/', 'HTML', '<p>SUNSET CMS 공개 사이트가 오픈했습니다. 가이드에서 첫 발행을 경험해 보세요.</p>', '/assets/62dbc494a600cec20354006eda8a10a0/og-sunset.svg', '/menu3/getting-started', FALSE, TRUE, 'ONE_DAY', 1, FALSE);

-- ---------------------------------------------------------------------------
-- 기본 페이지: 기존 8건(소개 1·공지 2·가이드 2·FAQ 1·자료실 2)에
-- 가이드 2건(블록 컴포넌트·관리자 메뉴 26개 전체를 설명하는 메뉴별 사용 가이드)을 더한 10건을
-- PUBLISHED + MERGED 리비전으로 등록한다.
-- metadata에는 blocks와 page.{meta,seo,social,geo,source,discovery}를 채워
-- 공개 상세의 JSON-LD와 GEO 평가가 바로 동작하게 한다.
-- 이미지·동영상·다운로드 파일은 DAM 자산으로 등록되는 자체 제작 에셋만
-- 참조한다(외부 핫링크 금지). IMAGE 블록은 webStorageUuid/webPublishResource로,
-- 갤러리·동영상·파일 블록과 OG 이미지는 /assets/{storageUuid}/{파일명} 경로로
-- 가리키며, 자산 행과 파일 실체는 SeedAssetInitializer가 기동 시 등록·업로드하고
-- webAssetId를 실제 자산 ID로 채운다.
-- ---------------------------------------------------------------------------
-- [소개] SUNSET CMS 소개 (/menu1/about-sunset-cms)
WITH node AS (SELECT id FROM cms_site_node WHERE path = 'menu1'),
     tpl AS (SELECT id FROM cms_content_type WHERE code = 'tpl-page'),
     content AS (
         INSERT INTO cms_content (title, slug, metadata, service_status, version, published_at, site_node_id, content_type_id)
         SELECT 'SUNSET CMS 소개', 'about-sunset-cms', '{"schemaVersion": 1, "page": {"meta": {"slug": "about-sunset-cms", "language": "ko-KR", "region": "KR", "contentType": "PAGE", "category": "소개", "tags": ["SUNSET CMS", "소개", "GEO", "콘텐츠 관리"], "status": "PUBLISHED", "author": "sunset", "readingTimeMinutes": 4, "wordCount": 979}, "seo": {"title": "SUNSET CMS 소개 — 작성부터 발행·GEO까지", "description": "SUNSET CMS는 템플릿 작성, 결재 승인, 공개 발행, SEO·GEO 최적화를 하나의 흐름으로 관리하는 콘텐츠 관리 시스템입니다. 주요 기능과 이용 순서를 안내합니다.", "keywords": ["SUNSET CMS", "소개", "GEO", "콘텐츠 관리"], "robots": "index,follow", "canonicalUrl": "", "focusKeyword": "SUNSET CMS", "secondaryKeywords": ["소개", "GEO"], "ogImage": "/assets/62dbc494a600cec20354006eda8a10a0/og-sunset.svg", "ogTitle": "SUNSET CMS 소개 — 작성부터 발행·GEO까지", "ogDescription": "SUNSET CMS는 템플릿 작성, 결재 승인, 공개 발행, SEO·GEO 최적화를 하나의 흐름으로 관리하는 콘텐츠 관리 시스템입니다. 주요 기능과 이용 순서를 안내합니다."}, "social": {"openGraph": {"og:title": "SUNSET CMS 소개 — 작성부터 발행·GEO까지", "og:description": "SUNSET CMS는 템플릿 작성, 결재 승인, 공개 발행, SEO·GEO 최적화를 하나의 흐름으로 관리하는 콘텐츠 관리 시스템입니다. 주요 기능과 이용 순서를 안내합니다.", "og:type": "article", "og:url": "", "og:image": "/assets/62dbc494a600cec20354006eda8a10a0/og-sunset.svg", "og:image:width": 1200, "og:image:height": 630, "og:site_name": "SUNSET CMS", "og:locale": "ko_KR"}, "twitter": {"twitter:card": "summary_large_image", "twitter:title": "SUNSET CMS 소개 — 작성부터 발행·GEO까지", "twitter:description": "SUNSET CMS는 템플릿 작성, 결재 승인, 공개 발행, SEO·GEO 최적화를 하나의 흐름으로 관리하는 콘텐츠 관리 시스템입니다. 주요 기능과 이용 순서를 안내합니다.", "twitter:image": "/assets/62dbc494a600cec20354006eda8a10a0/og-sunset.svg", "twitter:site": "", "twitter:creator": ""}}, "geo": {"authorName": "sunset", "aiSummary": "SUNSET CMS는 콘텐츠 템플릿 작성, 결재 승인, 공개 발행, SEO·GEO 최적화를 하나의 흐름으로 관리하는 콘텐츠 관리 시스템입니다. 소개·공지사항·가이드·FAQ·자료실 메뉴로 구성되며, 발행 시 JSON-LD 구조화 데이터가 자동 생성되어 검색 엔진과 AI 서비스의 인용에 유리합니다.", "faqSchema": [{"question": "SUNSET CMS는 어떤 시스템인가요?", "answer": "콘텐츠 작성, 결재, 발행, 검색·AI 노출 최적화를 하나의 흐름으로 관리하는 콘텐츠 관리 시스템입니다."}, {"question": "처음 이용하려면 무엇을 먼저 봐야 하나요?", "answer": "가이드 메뉴의 ''처음 시작하기'' 문서에서 로그인부터 첫 발행까지의 과정을 확인할 수 있습니다."}, {"question": "공개 메뉴는 어떻게 구성되나요?", "answer": "소개, 공지사항, 가이드, FAQ, 자료실 메뉴 아래에 콘텐츠를 배치하면 목록과 상세 페이지가 자동으로 구성됩니다."}], "llm": {"aiKeyPoints": ["템플릿·블록 기반 작성과 리비전 관리", "결재 라인을 통한 승인 후 발행", "SEO·GEO 메타와 JSON-LD 자동 생성", "역할 기반 권한으로 업무 범위 분리"], "aiTopics": ["CMS 소개", "콘텐츠 관리", "GEO 최적화"], "aiEntities": ["SUNSET CMS"], "searchIntent": "SUNSET CMS가 무엇인지 파악", "audience": "처음 방문한 이용자와 운영 담당자", "expertiseLevel": "입문", "contentFreshness": "최신"}}, "source": {"name": "sunset", "url": "https://github.com/devsunset/sunset-cms"}, "i18n": {"alternate": []}, "discovery": {"seriesId": "", "relatedSlugs": ["getting-started", "faq"], "recommendedSlugs": ["getting-started", "faq"], "navigation": {"prevSlug": "", "nextSlug": ""}}, "structuredData": {"@context": "https://schema.org", "@graph": []}}, "entities": ["SUNSET CMS"], "contentAnalysis": {"mainTopic": "CMS 소개", "subTopics": ["콘텐츠 관리", "GEO 최적화"], "semanticKeywords": ["SUNSET CMS", "소개", "GEO"], "difficultyLevel": "입문", "sentiment": "중립", "contentScore": 0}, "analytics": {"source": "", "period": "", "searchClicks": 0, "searchImpressions": 0, "averagePosition": null, "ctr": null}, "blocks": [{"id": "b-seed0041", "type": "BANNER", "data": {"title": "처음 오셨나요?", "text": "가이드 메뉴의 ''처음 시작하기''에서 로그인부터 첫 발행까지 5분 안에 따라 할 수 있습니다.", "label": "처음 시작하기 보기", "href": "/menu3/getting-started", "tone": "notice"}}, {"id": "b-seed0042", "type": "IMAGE", "data": {"alt": "노을 지는 하늘 아래 SUNSET CMS 제목이 있는 대표 일러스트", "webAlt": "노을 지는 하늘 아래 SUNSET CMS 제목이 있는 대표 일러스트", "mobileAlt": "노을 지는 하늘 아래 SUNSET CMS 제목이 있는 대표 일러스트", "caption": "SUNSET CMS — 작성부터 발행·GEO까지, 하나의 흐름으로 관리합니다.", "webCaption": "SUNSET CMS — 작성부터 발행·GEO까지, 하나의 흐름으로 관리합니다.", "mobileCaption": "SUNSET CMS — 작성부터 발행·GEO까지, 하나의 흐름으로 관리합니다.", "webSrc": "", "mobileSrc": "", "webAssetId": null, "mobileAssetId": null, "webStorageUuid": "938abf79297fd975ae8bc0d0c576b58e", "mobileStorageUuid": "c1d6a47308443d11bc8dc1bd4503404c", "webPublishResource": "hero-sunset.svg", "mobilePublishResource": "hero-sunset-mobile.svg"}}, {"id": "b-seed0043", "type": "RICH_TEXT", "data": {"html": "<p><strong>SUNSET CMS</strong>는 콘텐츠를 만들고, 검토받고, 발행하고, 검색과 AI 답변에 인용되기까지의 전 과정을 하나의 흐름으로 관리하는 콘텐츠 관리 시스템입니다.</p><p>작성자는 템플릿 서식에 맞춰 블록을 조립하듯 글을 쓰고, 검수자는 결재 라인에서 승인하며, 발행된 콘텐츠는 소개·공지사항·가이드·FAQ·자료실 메뉴 구조 그대로 독자에게 전달됩니다.</p><p>검색 환경이 링크 클릭에서 AI의 요약·인용 답변으로 옮겨 가면서, 콘텐츠는 사람뿐 아니라 AI가 읽고 인용할 수 있는 구조를 갖춰야 합니다.</p><p>SUNSET CMS는 발행 시점에 SEO 메타와 GEO(AI 요약·FAQ·핵심 포인트), JSON-LD 구조화 데이터를 함께 등록해 검색 엔진과 AI 서비스 모두에 잘 읽히는 페이지를 만듭니다.</p>"}}, {"id": "b-seed0048", "type": "LAYOUT_ROW", "data": {"ratio": "1:1", "gap": "md", "columns": {"left": [{"id": "b-seed0044", "type": "HEADING", "data": {"text": "우리가 하는 일", "level": 3, "align": "left", "variant": "accent"}}, {"id": "b-seed0045", "type": "RICH_TEXT", "data": {"html": "<p>템플릿·블록 기반 작성, 다단계 결재, 예약 발행, 자산 관리, 통계까지 콘텐츠 운영에 필요한 도구를 한곳에 모았습니다. 운영자는 흩어진 문서와 게시판을 오가지 않고 한 화면 흐름 안에서 일을 끝낼 수 있습니다.</p>"}}], "right": [{"id": "b-seed0046", "type": "HEADING", "data": {"text": "이렇게 이용하세요", "level": 3, "align": "left", "variant": "accent"}}, {"id": "b-seed0047", "type": "LIST", "data": {"style": "check", "items": "소개에서 전체 그림을 파악합니다\n가이드에서 메뉴별 사용법을 확인합니다\nFAQ에서 자주 묻는 질문을 먼저 해결합니다\n자료실에서 서식과 운영 문서를 내려받습니다"}}]}, "children": [{"id": "b-seed0044", "type": "HEADING", "data": {"text": "우리가 하는 일", "level": 3, "align": "left", "variant": "accent"}}, {"id": "b-seed0046", "type": "HEADING", "data": {"text": "이렇게 이용하세요", "level": 3, "align": "left", "variant": "accent"}}, {"id": "b-seed0045", "type": "RICH_TEXT", "data": {"html": "<p>템플릿·블록 기반 작성, 다단계 결재, 예약 발행, 자산 관리, 통계까지 콘텐츠 운영에 필요한 도구를 한곳에 모았습니다. 운영자는 흩어진 문서와 게시판을 오가지 않고 한 화면 흐름 안에서 일을 끝낼 수 있습니다.</p>"}}, {"id": "b-seed0047", "type": "LIST", "data": {"style": "check", "items": "소개에서 전체 그림을 파악합니다\n가이드에서 메뉴별 사용법을 확인합니다\nFAQ에서 자주 묻는 질문을 먼저 해결합니다\n자료실에서 서식과 운영 문서를 내려받습니다"}}]}}, {"id": "b-seed0049", "type": "HEADING", "data": {"text": "핵심 기능 한눈에 보기", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-seed0050", "type": "TABLE", "data": {"title": "영역별 주요 기능", "rows": "영역 | 제공 기능 | 기대 효과\n작성 | 기본 템플릿 5종, 블록 컴포넌트 17종, 리비전 관리 | 서식이 통일된 글을 빠르게 작성\n결재·발행 | 결재 라인, 단계별 승인, 즉시·예약 발행 | 검토를 거친 콘텐츠만 안전하게 공개\nSEO·GEO | 메타·소셜 태그, AI 요약·FAQ, JSON-LD 자동 생성, GEO 점수 | 검색 노출과 AI 인용 가능성 향상\n자산 | 이미지·파일 분류, 버전 관리, WebP 변환 | 자산을 재사용하고 이력을 추적\n권한 | 역할 5단계, 메뉴별 권한 부여, 그룹 관리 | 업무 범위만큼만 접근 허용\n운영 | 배너·팝업, 태그·작성자 기준 데이터, 통계, 감사 로그 | 운영 기준을 데이터로 관리"}}, {"id": "b-seed0051", "type": "HEADING", "data": {"text": "화면으로 보는 SUNSET CMS", "level": 2, "align": "left", "variant": "default"}}, {"id": "b-seed0052", "type": "GALLERY", "data": {"title": "주요 기능 일러스트", "items": "/assets/1ff122c61acadb06fa93c7278bf21927/gallery-editor.svg | 블록 편집 일러스트 — 조립하듯 쌓는 본문 구성\n/assets/9c6e09d820a7c664d92e1b8cc8cca731/gallery-approval.svg | 결재 승인 일러스트 — 단계별 검토 후 발행\n/assets/e6799d9d5efd07fdd98d97ae2d592366/gallery-geo.svg | SEO·GEO 일러스트 — 검색과 AI 인용 최적화\n/assets/d34189ea85098bd6679d04bda087beca/gallery-assets.svg | 자산 관리 일러스트 — 이미지와 파일 분류·재사용\n/assets/dc2dd5496f15ef91c7694f893d90b343/gallery-permissions.svg | 권한 관리 일러스트 — 역할별 업무 범위\n/assets/d2639fdc46e9e2dbbeec5ae6322ae73c/gallery-publish.svg | 공개 발행 일러스트 — 메뉴 구조 그대로 전달"}}, {"id": "b-seed0053", "type": "HEADING", "data": {"text": "콘텐츠가 독자에게 닿기까지", "level": 2, "align": "left", "variant": "default"}}, {"id": "b-seed0054", "type": "IMAGE", "data": {"alt": "작성, 검수·결재, 발행, GEO·통계로 이어지는 4단계 운영 흐름도", "webAlt": "작성, 검수·결재, 발행, GEO·통계로 이어지는 4단계 운영 흐름도", "mobileAlt": "작성, 검수·결재, 발행, GEO·통계로 이어지는 4단계 운영 흐름도", "caption": "작성 → 검수·결재 → 발행 → GEO·통계. 모든 단계가 리비전과 이력으로 남습니다.", "webCaption": "작성 → 검수·결재 → 발행 → GEO·통계. 모든 단계가 리비전과 이력으로 남습니다.", "mobileCaption": "작성 → 검수·결재 → 발행 → GEO·통계. 모든 단계가 리비전과 이력으로 남습니다.", "webSrc": "", "mobileSrc": "", "webAssetId": null, "mobileAssetId": null, "webStorageUuid": "c6ab44ba3fde88586f745151d96514e8", "mobileStorageUuid": "c6ab44ba3fde88586f745151d96514e8", "webPublishResource": "workflow.svg", "mobilePublishResource": "workflow.svg"}}, {"id": "b-seed0055", "type": "RICH_TEXT", "data": {"html": "<p>작성 중인 글은 리비전으로 저장되어 언제든 이전 상태와 비교할 수 있고, 결재를 통과한 리비전만 공개 페이지에 반영됩니다. 발행 후에는 조회 통계와 GEO 점수, AI 인용 기록을 확인하며 콘텐츠를 계속 다듬을 수 있습니다.</p>"}}, {"id": "b-seed0056", "type": "VIDEO", "data": {"title": "SUNSET CMS 소개 영상", "url": "/assets/678eb473feeec9a23b3404ef78c0c812/sunset-intro.mp4", "caption": "6초 소개 영상입니다. 저장소 안에 포함된 자체 제작 파일이라 외부 연결 없이 재생됩니다."}}, {"id": "b-seed0057", "type": "QUOTE", "data": {"quote": "좋은 콘텐츠 운영은 좋은 글에서 끝나지 않습니다. 검토를 거쳐 발행되고, 검색과 AI에 인용되고, 통계로 확인되는 순환이 완성될 때 비로소 자산이 됩니다.", "cite": "sunset", "align": "left", "variant": "emphasis"}}, {"id": "b-seed0058", "type": "HEADING", "data": {"text": "역할마다 다른 사용 경험", "level": 2, "align": "left", "variant": "default"}}, {"id": "b-seed0059", "type": "TABS", "data": {"items": "작성자 | 템플릿을 골라 블록으로 글을 쓰고, 태그와 대표 이미지를 등록한 뒤 결재를 요청합니다. 저장할 때마다 리비전이 남아 실수해도 되돌릴 수 있습니다.\n검수자·편집자 | 결재 대기 목록에서 변경 내용을 비교하고 승인하거나 반려합니다. 승인된 콘텐츠만 발행 단계로 넘어갑니다.\n관리자 | 메뉴별 권한, 결재 라인, 배너·팝업, 태그·작성자 기준 데이터를 관리하고 통계와 감사 로그로 운영 상태를 확인합니다."}}, {"id": "b-seed0060", "type": "DIVIDER", "data": {"label": "다음 단계"}}, {"id": "b-seed0061", "type": "CTA", "data": {"title": "지금 바로 시작해 보세요", "text": "로그인부터 첫 발행까지의 과정을 단계별로 안내합니다. 기본 템플릿과 샘플 콘텐츠가 이미 준비되어 있습니다.", "label": "처음 시작하기 가이드", "href": "/menu3/getting-started"}}]}'::jsonb, 'PUBLISHED', 1, NOW(), node.id, tpl.id FROM node, tpl
         RETURNING id
     ),
     revision AS (
         INSERT INTO cms_content_revision (content_id, title, slug, metadata, content_type_id, workflow_status, version)
         SELECT content.id, 'SUNSET CMS 소개', 'about-sunset-cms', '{"schemaVersion": 1, "page": {"meta": {"slug": "about-sunset-cms", "language": "ko-KR", "region": "KR", "contentType": "PAGE", "category": "소개", "tags": ["SUNSET CMS", "소개", "GEO", "콘텐츠 관리"], "status": "PUBLISHED", "author": "sunset", "readingTimeMinutes": 4, "wordCount": 979}, "seo": {"title": "SUNSET CMS 소개 — 작성부터 발행·GEO까지", "description": "SUNSET CMS는 템플릿 작성, 결재 승인, 공개 발행, SEO·GEO 최적화를 하나의 흐름으로 관리하는 콘텐츠 관리 시스템입니다. 주요 기능과 이용 순서를 안내합니다.", "keywords": ["SUNSET CMS", "소개", "GEO", "콘텐츠 관리"], "robots": "index,follow", "canonicalUrl": "", "focusKeyword": "SUNSET CMS", "secondaryKeywords": ["소개", "GEO"], "ogImage": "/assets/62dbc494a600cec20354006eda8a10a0/og-sunset.svg", "ogTitle": "SUNSET CMS 소개 — 작성부터 발행·GEO까지", "ogDescription": "SUNSET CMS는 템플릿 작성, 결재 승인, 공개 발행, SEO·GEO 최적화를 하나의 흐름으로 관리하는 콘텐츠 관리 시스템입니다. 주요 기능과 이용 순서를 안내합니다."}, "social": {"openGraph": {"og:title": "SUNSET CMS 소개 — 작성부터 발행·GEO까지", "og:description": "SUNSET CMS는 템플릿 작성, 결재 승인, 공개 발행, SEO·GEO 최적화를 하나의 흐름으로 관리하는 콘텐츠 관리 시스템입니다. 주요 기능과 이용 순서를 안내합니다.", "og:type": "article", "og:url": "", "og:image": "/assets/62dbc494a600cec20354006eda8a10a0/og-sunset.svg", "og:image:width": 1200, "og:image:height": 630, "og:site_name": "SUNSET CMS", "og:locale": "ko_KR"}, "twitter": {"twitter:card": "summary_large_image", "twitter:title": "SUNSET CMS 소개 — 작성부터 발행·GEO까지", "twitter:description": "SUNSET CMS는 템플릿 작성, 결재 승인, 공개 발행, SEO·GEO 최적화를 하나의 흐름으로 관리하는 콘텐츠 관리 시스템입니다. 주요 기능과 이용 순서를 안내합니다.", "twitter:image": "/assets/62dbc494a600cec20354006eda8a10a0/og-sunset.svg", "twitter:site": "", "twitter:creator": ""}}, "geo": {"authorName": "sunset", "aiSummary": "SUNSET CMS는 콘텐츠 템플릿 작성, 결재 승인, 공개 발행, SEO·GEO 최적화를 하나의 흐름으로 관리하는 콘텐츠 관리 시스템입니다. 소개·공지사항·가이드·FAQ·자료실 메뉴로 구성되며, 발행 시 JSON-LD 구조화 데이터가 자동 생성되어 검색 엔진과 AI 서비스의 인용에 유리합니다.", "faqSchema": [{"question": "SUNSET CMS는 어떤 시스템인가요?", "answer": "콘텐츠 작성, 결재, 발행, 검색·AI 노출 최적화를 하나의 흐름으로 관리하는 콘텐츠 관리 시스템입니다."}, {"question": "처음 이용하려면 무엇을 먼저 봐야 하나요?", "answer": "가이드 메뉴의 ''처음 시작하기'' 문서에서 로그인부터 첫 발행까지의 과정을 확인할 수 있습니다."}, {"question": "공개 메뉴는 어떻게 구성되나요?", "answer": "소개, 공지사항, 가이드, FAQ, 자료실 메뉴 아래에 콘텐츠를 배치하면 목록과 상세 페이지가 자동으로 구성됩니다."}], "llm": {"aiKeyPoints": ["템플릿·블록 기반 작성과 리비전 관리", "결재 라인을 통한 승인 후 발행", "SEO·GEO 메타와 JSON-LD 자동 생성", "역할 기반 권한으로 업무 범위 분리"], "aiTopics": ["CMS 소개", "콘텐츠 관리", "GEO 최적화"], "aiEntities": ["SUNSET CMS"], "searchIntent": "SUNSET CMS가 무엇인지 파악", "audience": "처음 방문한 이용자와 운영 담당자", "expertiseLevel": "입문", "contentFreshness": "최신"}}, "source": {"name": "sunset", "url": "https://github.com/devsunset/sunset-cms"}, "i18n": {"alternate": []}, "discovery": {"seriesId": "", "relatedSlugs": ["getting-started", "faq"], "recommendedSlugs": ["getting-started", "faq"], "navigation": {"prevSlug": "", "nextSlug": ""}}, "structuredData": {"@context": "https://schema.org", "@graph": []}}, "entities": ["SUNSET CMS"], "contentAnalysis": {"mainTopic": "CMS 소개", "subTopics": ["콘텐츠 관리", "GEO 최적화"], "semanticKeywords": ["SUNSET CMS", "소개", "GEO"], "difficultyLevel": "입문", "sentiment": "중립", "contentScore": 0}, "analytics": {"source": "", "period": "", "searchClicks": 0, "searchImpressions": 0, "averagePosition": null, "ctr": null}, "blocks": [{"id": "b-seed0041", "type": "BANNER", "data": {"title": "처음 오셨나요?", "text": "가이드 메뉴의 ''처음 시작하기''에서 로그인부터 첫 발행까지 5분 안에 따라 할 수 있습니다.", "label": "처음 시작하기 보기", "href": "/menu3/getting-started", "tone": "notice"}}, {"id": "b-seed0042", "type": "IMAGE", "data": {"alt": "노을 지는 하늘 아래 SUNSET CMS 제목이 있는 대표 일러스트", "webAlt": "노을 지는 하늘 아래 SUNSET CMS 제목이 있는 대표 일러스트", "mobileAlt": "노을 지는 하늘 아래 SUNSET CMS 제목이 있는 대표 일러스트", "caption": "SUNSET CMS — 작성부터 발행·GEO까지, 하나의 흐름으로 관리합니다.", "webCaption": "SUNSET CMS — 작성부터 발행·GEO까지, 하나의 흐름으로 관리합니다.", "mobileCaption": "SUNSET CMS — 작성부터 발행·GEO까지, 하나의 흐름으로 관리합니다.", "webSrc": "", "mobileSrc": "", "webAssetId": null, "mobileAssetId": null, "webStorageUuid": "938abf79297fd975ae8bc0d0c576b58e", "mobileStorageUuid": "c1d6a47308443d11bc8dc1bd4503404c", "webPublishResource": "hero-sunset.svg", "mobilePublishResource": "hero-sunset-mobile.svg"}}, {"id": "b-seed0043", "type": "RICH_TEXT", "data": {"html": "<p><strong>SUNSET CMS</strong>는 콘텐츠를 만들고, 검토받고, 발행하고, 검색과 AI 답변에 인용되기까지의 전 과정을 하나의 흐름으로 관리하는 콘텐츠 관리 시스템입니다.</p><p>작성자는 템플릿 서식에 맞춰 블록을 조립하듯 글을 쓰고, 검수자는 결재 라인에서 승인하며, 발행된 콘텐츠는 소개·공지사항·가이드·FAQ·자료실 메뉴 구조 그대로 독자에게 전달됩니다.</p><p>검색 환경이 링크 클릭에서 AI의 요약·인용 답변으로 옮겨 가면서, 콘텐츠는 사람뿐 아니라 AI가 읽고 인용할 수 있는 구조를 갖춰야 합니다.</p><p>SUNSET CMS는 발행 시점에 SEO 메타와 GEO(AI 요약·FAQ·핵심 포인트), JSON-LD 구조화 데이터를 함께 등록해 검색 엔진과 AI 서비스 모두에 잘 읽히는 페이지를 만듭니다.</p>"}}, {"id": "b-seed0048", "type": "LAYOUT_ROW", "data": {"ratio": "1:1", "gap": "md", "columns": {"left": [{"id": "b-seed0044", "type": "HEADING", "data": {"text": "우리가 하는 일", "level": 3, "align": "left", "variant": "accent"}}, {"id": "b-seed0045", "type": "RICH_TEXT", "data": {"html": "<p>템플릿·블록 기반 작성, 다단계 결재, 예약 발행, 자산 관리, 통계까지 콘텐츠 운영에 필요한 도구를 한곳에 모았습니다. 운영자는 흩어진 문서와 게시판을 오가지 않고 한 화면 흐름 안에서 일을 끝낼 수 있습니다.</p>"}}], "right": [{"id": "b-seed0046", "type": "HEADING", "data": {"text": "이렇게 이용하세요", "level": 3, "align": "left", "variant": "accent"}}, {"id": "b-seed0047", "type": "LIST", "data": {"style": "check", "items": "소개에서 전체 그림을 파악합니다\n가이드에서 메뉴별 사용법을 확인합니다\nFAQ에서 자주 묻는 질문을 먼저 해결합니다\n자료실에서 서식과 운영 문서를 내려받습니다"}}]}, "children": [{"id": "b-seed0044", "type": "HEADING", "data": {"text": "우리가 하는 일", "level": 3, "align": "left", "variant": "accent"}}, {"id": "b-seed0046", "type": "HEADING", "data": {"text": "이렇게 이용하세요", "level": 3, "align": "left", "variant": "accent"}}, {"id": "b-seed0045", "type": "RICH_TEXT", "data": {"html": "<p>템플릿·블록 기반 작성, 다단계 결재, 예약 발행, 자산 관리, 통계까지 콘텐츠 운영에 필요한 도구를 한곳에 모았습니다. 운영자는 흩어진 문서와 게시판을 오가지 않고 한 화면 흐름 안에서 일을 끝낼 수 있습니다.</p>"}}, {"id": "b-seed0047", "type": "LIST", "data": {"style": "check", "items": "소개에서 전체 그림을 파악합니다\n가이드에서 메뉴별 사용법을 확인합니다\nFAQ에서 자주 묻는 질문을 먼저 해결합니다\n자료실에서 서식과 운영 문서를 내려받습니다"}}]}}, {"id": "b-seed0049", "type": "HEADING", "data": {"text": "핵심 기능 한눈에 보기", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-seed0050", "type": "TABLE", "data": {"title": "영역별 주요 기능", "rows": "영역 | 제공 기능 | 기대 효과\n작성 | 기본 템플릿 5종, 블록 컴포넌트 17종, 리비전 관리 | 서식이 통일된 글을 빠르게 작성\n결재·발행 | 결재 라인, 단계별 승인, 즉시·예약 발행 | 검토를 거친 콘텐츠만 안전하게 공개\nSEO·GEO | 메타·소셜 태그, AI 요약·FAQ, JSON-LD 자동 생성, GEO 점수 | 검색 노출과 AI 인용 가능성 향상\n자산 | 이미지·파일 분류, 버전 관리, WebP 변환 | 자산을 재사용하고 이력을 추적\n권한 | 역할 5단계, 메뉴별 권한 부여, 그룹 관리 | 업무 범위만큼만 접근 허용\n운영 | 배너·팝업, 태그·작성자 기준 데이터, 통계, 감사 로그 | 운영 기준을 데이터로 관리"}}, {"id": "b-seed0051", "type": "HEADING", "data": {"text": "화면으로 보는 SUNSET CMS", "level": 2, "align": "left", "variant": "default"}}, {"id": "b-seed0052", "type": "GALLERY", "data": {"title": "주요 기능 일러스트", "items": "/assets/1ff122c61acadb06fa93c7278bf21927/gallery-editor.svg | 블록 편집 일러스트 — 조립하듯 쌓는 본문 구성\n/assets/9c6e09d820a7c664d92e1b8cc8cca731/gallery-approval.svg | 결재 승인 일러스트 — 단계별 검토 후 발행\n/assets/e6799d9d5efd07fdd98d97ae2d592366/gallery-geo.svg | SEO·GEO 일러스트 — 검색과 AI 인용 최적화\n/assets/d34189ea85098bd6679d04bda087beca/gallery-assets.svg | 자산 관리 일러스트 — 이미지와 파일 분류·재사용\n/assets/dc2dd5496f15ef91c7694f893d90b343/gallery-permissions.svg | 권한 관리 일러스트 — 역할별 업무 범위\n/assets/d2639fdc46e9e2dbbeec5ae6322ae73c/gallery-publish.svg | 공개 발행 일러스트 — 메뉴 구조 그대로 전달"}}, {"id": "b-seed0053", "type": "HEADING", "data": {"text": "콘텐츠가 독자에게 닿기까지", "level": 2, "align": "left", "variant": "default"}}, {"id": "b-seed0054", "type": "IMAGE", "data": {"alt": "작성, 검수·결재, 발행, GEO·통계로 이어지는 4단계 운영 흐름도", "webAlt": "작성, 검수·결재, 발행, GEO·통계로 이어지는 4단계 운영 흐름도", "mobileAlt": "작성, 검수·결재, 발행, GEO·통계로 이어지는 4단계 운영 흐름도", "caption": "작성 → 검수·결재 → 발행 → GEO·통계. 모든 단계가 리비전과 이력으로 남습니다.", "webCaption": "작성 → 검수·결재 → 발행 → GEO·통계. 모든 단계가 리비전과 이력으로 남습니다.", "mobileCaption": "작성 → 검수·결재 → 발행 → GEO·통계. 모든 단계가 리비전과 이력으로 남습니다.", "webSrc": "", "mobileSrc": "", "webAssetId": null, "mobileAssetId": null, "webStorageUuid": "c6ab44ba3fde88586f745151d96514e8", "mobileStorageUuid": "c6ab44ba3fde88586f745151d96514e8", "webPublishResource": "workflow.svg", "mobilePublishResource": "workflow.svg"}}, {"id": "b-seed0055", "type": "RICH_TEXT", "data": {"html": "<p>작성 중인 글은 리비전으로 저장되어 언제든 이전 상태와 비교할 수 있고, 결재를 통과한 리비전만 공개 페이지에 반영됩니다. 발행 후에는 조회 통계와 GEO 점수, AI 인용 기록을 확인하며 콘텐츠를 계속 다듬을 수 있습니다.</p>"}}, {"id": "b-seed0056", "type": "VIDEO", "data": {"title": "SUNSET CMS 소개 영상", "url": "/assets/678eb473feeec9a23b3404ef78c0c812/sunset-intro.mp4", "caption": "6초 소개 영상입니다. 저장소 안에 포함된 자체 제작 파일이라 외부 연결 없이 재생됩니다."}}, {"id": "b-seed0057", "type": "QUOTE", "data": {"quote": "좋은 콘텐츠 운영은 좋은 글에서 끝나지 않습니다. 검토를 거쳐 발행되고, 검색과 AI에 인용되고, 통계로 확인되는 순환이 완성될 때 비로소 자산이 됩니다.", "cite": "sunset", "align": "left", "variant": "emphasis"}}, {"id": "b-seed0058", "type": "HEADING", "data": {"text": "역할마다 다른 사용 경험", "level": 2, "align": "left", "variant": "default"}}, {"id": "b-seed0059", "type": "TABS", "data": {"items": "작성자 | 템플릿을 골라 블록으로 글을 쓰고, 태그와 대표 이미지를 등록한 뒤 결재를 요청합니다. 저장할 때마다 리비전이 남아 실수해도 되돌릴 수 있습니다.\n검수자·편집자 | 결재 대기 목록에서 변경 내용을 비교하고 승인하거나 반려합니다. 승인된 콘텐츠만 발행 단계로 넘어갑니다.\n관리자 | 메뉴별 권한, 결재 라인, 배너·팝업, 태그·작성자 기준 데이터를 관리하고 통계와 감사 로그로 운영 상태를 확인합니다."}}, {"id": "b-seed0060", "type": "DIVIDER", "data": {"label": "다음 단계"}}, {"id": "b-seed0061", "type": "CTA", "data": {"title": "지금 바로 시작해 보세요", "text": "로그인부터 첫 발행까지의 과정을 단계별로 안내합니다. 기본 템플릿과 샘플 콘텐츠가 이미 준비되어 있습니다.", "label": "처음 시작하기 가이드", "href": "/menu3/getting-started"}}]}'::jsonb, tpl.id, 'MERGED', 1 FROM content, tpl
         RETURNING id, content_id
     )
SELECT revision.id FROM revision;

-- [공지사항] SUNSET CMS 공개 사이트 오픈 안내 (/menu2/service-opening)
WITH node AS (SELECT id FROM cms_site_node WHERE path = 'menu2'),
     tpl AS (SELECT id FROM cms_content_type WHERE code = 'tpl-notice'),
     content AS (
         INSERT INTO cms_content (title, slug, metadata, service_status, version, published_at, site_node_id, content_type_id)
         SELECT 'SUNSET CMS 공개 사이트 오픈 안내', 'service-opening', '{"schemaVersion": 1, "page": {"meta": {"slug": "service-opening", "language": "ko-KR", "region": "KR", "contentType": "NOTICE", "category": "공지사항", "tags": ["공지", "오픈 안내", "중요"], "status": "PUBLISHED", "author": "sunset", "readingTimeMinutes": 2, "wordCount": 429}, "seo": {"title": "SUNSET CMS 공개 사이트 오픈 안내", "description": "SUNSET CMS 공개 사이트가 오픈했습니다. 소개·공지사항·가이드·FAQ·자료실 메뉴 구성과 기본 콘텐츠 이용 방법을 안내합니다.", "keywords": ["공지", "오픈 안내", "중요"], "robots": "index,follow", "canonicalUrl": "", "focusKeyword": "공지", "secondaryKeywords": ["오픈 안내", "중요"], "ogImage": "/assets/62dbc494a600cec20354006eda8a10a0/og-sunset.svg", "ogTitle": "SUNSET CMS 공개 사이트 오픈 안내", "ogDescription": "SUNSET CMS 공개 사이트가 오픈했습니다. 소개·공지사항·가이드·FAQ·자료실 메뉴 구성과 기본 콘텐츠 이용 방법을 안내합니다."}, "social": {"openGraph": {"og:title": "SUNSET CMS 공개 사이트 오픈 안내", "og:description": "SUNSET CMS 공개 사이트가 오픈했습니다. 소개·공지사항·가이드·FAQ·자료실 메뉴 구성과 기본 콘텐츠 이용 방법을 안내합니다.", "og:type": "article", "og:url": "", "og:image": "/assets/62dbc494a600cec20354006eda8a10a0/og-sunset.svg", "og:image:width": 1200, "og:image:height": 630, "og:site_name": "SUNSET CMS", "og:locale": "ko_KR"}, "twitter": {"twitter:card": "summary_large_image", "twitter:title": "SUNSET CMS 공개 사이트 오픈 안내", "twitter:description": "SUNSET CMS 공개 사이트가 오픈했습니다. 소개·공지사항·가이드·FAQ·자료실 메뉴 구성과 기본 콘텐츠 이용 방법을 안내합니다.", "twitter:image": "/assets/62dbc494a600cec20354006eda8a10a0/og-sunset.svg", "twitter:site": "", "twitter:creator": ""}}, "geo": {"authorName": "sunset", "aiSummary": "SUNSET CMS 공개 사이트가 오픈했습니다. 소개, 공지사항, 가이드, FAQ, 자료실 다섯 메뉴와 기본 템플릿 5종, 기본 페이지가 함께 제공되어 설치 직후 바로 운영을 시작할 수 있습니다.", "faqSchema": [{"question": "공개 사이트 메뉴는 어떻게 구성되나요?", "answer": "소개, 공지사항, 가이드, FAQ, 자료실 다섯 메뉴로 구성되며 각 메뉴에 기본 페이지가 발행되어 있습니다."}, {"question": "기본 콘텐츠는 수정할 수 있나요?", "answer": "네. 관리자에서 기본 페이지를 열어 조직의 내용으로 교체하거나 새 콘텐츠로 대체할 수 있습니다."}, {"question": "공지 내용은 어디에서 다시 확인할 수 있나요?", "answer": "공지사항 메뉴에서 서비스 오픈과 운영 정책·변경 사항을 날짜순으로 다시 확인할 수 있습니다."}], "llm": {"aiKeyPoints": ["공개 메뉴 5종 오픈", "기본 템플릿 5종과 기본 페이지 제공", "설치 직후 바로 운영 가능"], "aiTopics": ["오픈 안내", "메뉴 구성"], "aiEntities": ["SUNSET CMS"], "searchIntent": "공개 사이트 오픈 사실과 메뉴 구성 확인", "audience": "처음 방문한 이용자", "expertiseLevel": "입문", "contentFreshness": "최신"}}, "source": {"name": "sunset", "url": "https://github.com/devsunset/sunset-cms"}, "i18n": {"alternate": []}, "discovery": {"seriesId": "", "relatedSlugs": ["about-sunset-cms", "getting-started"], "recommendedSlugs": ["about-sunset-cms", "getting-started"], "navigation": {"prevSlug": "", "nextSlug": ""}}, "structuredData": {"@context": "https://schema.org", "@graph": []}}, "entities": ["SUNSET CMS"], "contentAnalysis": {"mainTopic": "오픈 안내", "subTopics": ["메뉴 구성"], "semanticKeywords": ["공지", "오픈 안내", "중요"], "difficultyLevel": "입문", "sentiment": "중립", "contentScore": 0}, "analytics": {"source": "", "period": "", "searchClicks": 0, "searchImpressions": 0, "averagePosition": null, "ctr": null}, "blocks": [{"id": "b-seed0062", "type": "BANNER", "data": {"title": "공개 사이트 오픈", "text": "SUNSET CMS 공개 사이트가 문을 열었습니다. 아래 메뉴 안내를 확인하고 가이드를 따라 첫 발행을 해 보세요.", "label": "가이드 보기", "href": "/menu3", "tone": "notice"}}, {"id": "b-seed0063", "type": "IMAGE", "data": {"alt": "발행 콘텐츠 수와 GEO 점수, 주간 추이 차트가 있는 관리자 대시보드 일러스트", "webAlt": "발행 콘텐츠 수와 GEO 점수, 주간 추이 차트가 있는 관리자 대시보드 일러스트", "mobileAlt": "발행 콘텐츠 수와 GEO 점수, 주간 추이 차트가 있는 관리자 대시보드 일러스트", "caption": "관리자 대시보드에서 발행 현황, 결재 대기, GEO 점수를 한눈에 확인합니다.", "webCaption": "관리자 대시보드에서 발행 현황, 결재 대기, GEO 점수를 한눈에 확인합니다.", "mobileCaption": "관리자 대시보드에서 발행 현황, 결재 대기, GEO 점수를 한눈에 확인합니다.", "webSrc": "", "mobileSrc": "", "webAssetId": null, "mobileAssetId": null, "webStorageUuid": "fa54177b123042f53e861297bdb181fb", "mobileStorageUuid": "fa54177b123042f53e861297bdb181fb", "webPublishResource": "dashboard.svg", "mobilePublishResource": "dashboard.svg"}}, {"id": "b-seed0064", "type": "RICH_TEXT", "data": {"html": "<p>안녕하세요, sunset입니다. <strong>SUNSET CMS 공개 사이트</strong>가 오픈했습니다. 이번 오픈으로 소개·공지사항·가이드·FAQ·자료실 다섯 메뉴와, 각 메뉴를 바로 채울 수 있는 기본 페이지가 함께 제공됩니다.</p><p>초기화 설치를 마치면 별도 작업 없이 이 공지를 포함한 기본 콘텐츠가 발행 상태로 등록됩니다. 운영을 시작할 때는 기본 페이지를 조직의 실제 내용으로 교체하고, 필요 없는 샘플은 비공개로 전환하시면 됩니다.</p>"}}, {"id": "b-seed0065", "type": "HEADING", "data": {"text": "오픈 구성", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-seed0066", "type": "LIST", "data": {"style": "check", "items": "공개 메뉴 5종: 소개 · 공지사항 · 가이드 · FAQ · 자료실\n기본 템플릿 5종: 기본 글 · 일반 페이지 · 공지 · FAQ · 가이드\n블록 컴포넌트 17종을 모두 사용한 샘플 콘텐츠\n작성자 프로필·태그·게시물 그룹 등 기준 데이터 샘플\n홈 상단 배너와 자료실 다운로드 서식 샘플"}}, {"id": "b-seed0067", "type": "HEADING", "data": {"text": "메뉴 안내", "level": 2, "align": "left", "variant": "default"}}, {"id": "b-seed0068", "type": "TABLE", "data": {"title": "공개 메뉴 구성", "rows": "메뉴 | 담는 내용 | 대표 기본 페이지\n소개 | 서비스 소개와 핵심 기능 | SUNSET CMS 소개\n공지사항 | 오픈·변경·운영 기준 공지 | 공개 사이트 오픈 안내\n가이드 | 메뉴별·단계별 사용 방법 | 처음 시작하기\nFAQ | 자주 묻는 질문과 답변 | 자주 묻는 질문\n자료실 | 서식·운영 문서·브랜드 자산 | 자료실 이용 안내"}}, {"id": "b-seed0069", "type": "DIVIDER", "data": {"label": "이용 안내"}}, {"id": "b-seed0070", "type": "HEADING", "data": {"text": "처음 이용하시는 분께", "level": 2, "align": "left", "variant": "default"}}, {"id": "b-seed0071", "type": "RICH_TEXT", "data": {"html": "<p>먼저 소개 페이지에서 전체 그림을 보고, 가이드의 ''처음 시작하기''를 따라 로그인부터 첫 발행까지 한 번 경험해 보세요. 블록 컴포넌트 사용 가이드에서는 제목·본문·이미지부터 갤러리·동영상·표·아코디언까지 모든 블록의 실제 표시 모습을 확인할 수 있습니다.</p>"}}, {"id": "b-seed0072", "type": "CTA", "data": {"title": "가이드에서 시작하세요", "text": "로그인, 템플릿 선택, 블록 작성, 결재 요청, 발행까지 순서대로 안내합니다.", "label": "처음 시작하기", "href": "/menu3/getting-started"}}]}'::jsonb, 'PUBLISHED', 1, NOW(), node.id, tpl.id FROM node, tpl
         RETURNING id
     ),
     revision AS (
         INSERT INTO cms_content_revision (content_id, title, slug, metadata, content_type_id, workflow_status, version)
         SELECT content.id, 'SUNSET CMS 공개 사이트 오픈 안내', 'service-opening', '{"schemaVersion": 1, "page": {"meta": {"slug": "service-opening", "language": "ko-KR", "region": "KR", "contentType": "NOTICE", "category": "공지사항", "tags": ["공지", "오픈 안내", "중요"], "status": "PUBLISHED", "author": "sunset", "readingTimeMinutes": 2, "wordCount": 429}, "seo": {"title": "SUNSET CMS 공개 사이트 오픈 안내", "description": "SUNSET CMS 공개 사이트가 오픈했습니다. 소개·공지사항·가이드·FAQ·자료실 메뉴 구성과 기본 콘텐츠 이용 방법을 안내합니다.", "keywords": ["공지", "오픈 안내", "중요"], "robots": "index,follow", "canonicalUrl": "", "focusKeyword": "공지", "secondaryKeywords": ["오픈 안내", "중요"], "ogImage": "/assets/62dbc494a600cec20354006eda8a10a0/og-sunset.svg", "ogTitle": "SUNSET CMS 공개 사이트 오픈 안내", "ogDescription": "SUNSET CMS 공개 사이트가 오픈했습니다. 소개·공지사항·가이드·FAQ·자료실 메뉴 구성과 기본 콘텐츠 이용 방법을 안내합니다."}, "social": {"openGraph": {"og:title": "SUNSET CMS 공개 사이트 오픈 안내", "og:description": "SUNSET CMS 공개 사이트가 오픈했습니다. 소개·공지사항·가이드·FAQ·자료실 메뉴 구성과 기본 콘텐츠 이용 방법을 안내합니다.", "og:type": "article", "og:url": "", "og:image": "/assets/62dbc494a600cec20354006eda8a10a0/og-sunset.svg", "og:image:width": 1200, "og:image:height": 630, "og:site_name": "SUNSET CMS", "og:locale": "ko_KR"}, "twitter": {"twitter:card": "summary_large_image", "twitter:title": "SUNSET CMS 공개 사이트 오픈 안내", "twitter:description": "SUNSET CMS 공개 사이트가 오픈했습니다. 소개·공지사항·가이드·FAQ·자료실 메뉴 구성과 기본 콘텐츠 이용 방법을 안내합니다.", "twitter:image": "/assets/62dbc494a600cec20354006eda8a10a0/og-sunset.svg", "twitter:site": "", "twitter:creator": ""}}, "geo": {"authorName": "sunset", "aiSummary": "SUNSET CMS 공개 사이트가 오픈했습니다. 소개, 공지사항, 가이드, FAQ, 자료실 다섯 메뉴와 기본 템플릿 5종, 기본 페이지가 함께 제공되어 설치 직후 바로 운영을 시작할 수 있습니다.", "faqSchema": [{"question": "공개 사이트 메뉴는 어떻게 구성되나요?", "answer": "소개, 공지사항, 가이드, FAQ, 자료실 다섯 메뉴로 구성되며 각 메뉴에 기본 페이지가 발행되어 있습니다."}, {"question": "기본 콘텐츠는 수정할 수 있나요?", "answer": "네. 관리자에서 기본 페이지를 열어 조직의 내용으로 교체하거나 새 콘텐츠로 대체할 수 있습니다."}, {"question": "공지 내용은 어디에서 다시 확인할 수 있나요?", "answer": "공지사항 메뉴에서 서비스 오픈과 운영 정책·변경 사항을 날짜순으로 다시 확인할 수 있습니다."}], "llm": {"aiKeyPoints": ["공개 메뉴 5종 오픈", "기본 템플릿 5종과 기본 페이지 제공", "설치 직후 바로 운영 가능"], "aiTopics": ["오픈 안내", "메뉴 구성"], "aiEntities": ["SUNSET CMS"], "searchIntent": "공개 사이트 오픈 사실과 메뉴 구성 확인", "audience": "처음 방문한 이용자", "expertiseLevel": "입문", "contentFreshness": "최신"}}, "source": {"name": "sunset", "url": "https://github.com/devsunset/sunset-cms"}, "i18n": {"alternate": []}, "discovery": {"seriesId": "", "relatedSlugs": ["about-sunset-cms", "getting-started"], "recommendedSlugs": ["about-sunset-cms", "getting-started"], "navigation": {"prevSlug": "", "nextSlug": ""}}, "structuredData": {"@context": "https://schema.org", "@graph": []}}, "entities": ["SUNSET CMS"], "contentAnalysis": {"mainTopic": "오픈 안내", "subTopics": ["메뉴 구성"], "semanticKeywords": ["공지", "오픈 안내", "중요"], "difficultyLevel": "입문", "sentiment": "중립", "contentScore": 0}, "analytics": {"source": "", "period": "", "searchClicks": 0, "searchImpressions": 0, "averagePosition": null, "ctr": null}, "blocks": [{"id": "b-seed0062", "type": "BANNER", "data": {"title": "공개 사이트 오픈", "text": "SUNSET CMS 공개 사이트가 문을 열었습니다. 아래 메뉴 안내를 확인하고 가이드를 따라 첫 발행을 해 보세요.", "label": "가이드 보기", "href": "/menu3", "tone": "notice"}}, {"id": "b-seed0063", "type": "IMAGE", "data": {"alt": "발행 콘텐츠 수와 GEO 점수, 주간 추이 차트가 있는 관리자 대시보드 일러스트", "webAlt": "발행 콘텐츠 수와 GEO 점수, 주간 추이 차트가 있는 관리자 대시보드 일러스트", "mobileAlt": "발행 콘텐츠 수와 GEO 점수, 주간 추이 차트가 있는 관리자 대시보드 일러스트", "caption": "관리자 대시보드에서 발행 현황, 결재 대기, GEO 점수를 한눈에 확인합니다.", "webCaption": "관리자 대시보드에서 발행 현황, 결재 대기, GEO 점수를 한눈에 확인합니다.", "mobileCaption": "관리자 대시보드에서 발행 현황, 결재 대기, GEO 점수를 한눈에 확인합니다.", "webSrc": "", "mobileSrc": "", "webAssetId": null, "mobileAssetId": null, "webStorageUuid": "fa54177b123042f53e861297bdb181fb", "mobileStorageUuid": "fa54177b123042f53e861297bdb181fb", "webPublishResource": "dashboard.svg", "mobilePublishResource": "dashboard.svg"}}, {"id": "b-seed0064", "type": "RICH_TEXT", "data": {"html": "<p>안녕하세요, sunset입니다. <strong>SUNSET CMS 공개 사이트</strong>가 오픈했습니다. 이번 오픈으로 소개·공지사항·가이드·FAQ·자료실 다섯 메뉴와, 각 메뉴를 바로 채울 수 있는 기본 페이지가 함께 제공됩니다.</p><p>초기화 설치를 마치면 별도 작업 없이 이 공지를 포함한 기본 콘텐츠가 발행 상태로 등록됩니다. 운영을 시작할 때는 기본 페이지를 조직의 실제 내용으로 교체하고, 필요 없는 샘플은 비공개로 전환하시면 됩니다.</p>"}}, {"id": "b-seed0065", "type": "HEADING", "data": {"text": "오픈 구성", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-seed0066", "type": "LIST", "data": {"style": "check", "items": "공개 메뉴 5종: 소개 · 공지사항 · 가이드 · FAQ · 자료실\n기본 템플릿 5종: 기본 글 · 일반 페이지 · 공지 · FAQ · 가이드\n블록 컴포넌트 17종을 모두 사용한 샘플 콘텐츠\n작성자 프로필·태그·게시물 그룹 등 기준 데이터 샘플\n홈 상단 배너와 자료실 다운로드 서식 샘플"}}, {"id": "b-seed0067", "type": "HEADING", "data": {"text": "메뉴 안내", "level": 2, "align": "left", "variant": "default"}}, {"id": "b-seed0068", "type": "TABLE", "data": {"title": "공개 메뉴 구성", "rows": "메뉴 | 담는 내용 | 대표 기본 페이지\n소개 | 서비스 소개와 핵심 기능 | SUNSET CMS 소개\n공지사항 | 오픈·변경·운영 기준 공지 | 공개 사이트 오픈 안내\n가이드 | 메뉴별·단계별 사용 방법 | 처음 시작하기\nFAQ | 자주 묻는 질문과 답변 | 자주 묻는 질문\n자료실 | 서식·운영 문서·브랜드 자산 | 자료실 이용 안내"}}, {"id": "b-seed0069", "type": "DIVIDER", "data": {"label": "이용 안내"}}, {"id": "b-seed0070", "type": "HEADING", "data": {"text": "처음 이용하시는 분께", "level": 2, "align": "left", "variant": "default"}}, {"id": "b-seed0071", "type": "RICH_TEXT", "data": {"html": "<p>먼저 소개 페이지에서 전체 그림을 보고, 가이드의 ''처음 시작하기''를 따라 로그인부터 첫 발행까지 한 번 경험해 보세요. 블록 컴포넌트 사용 가이드에서는 제목·본문·이미지부터 갤러리·동영상·표·아코디언까지 모든 블록의 실제 표시 모습을 확인할 수 있습니다.</p>"}}, {"id": "b-seed0072", "type": "CTA", "data": {"title": "가이드에서 시작하세요", "text": "로그인, 템플릿 선택, 블록 작성, 결재 요청, 발행까지 순서대로 안내합니다.", "label": "처음 시작하기", "href": "/menu3/getting-started"}}]}'::jsonb, tpl.id, 'MERGED', 1 FROM content, tpl
         RETURNING id, content_id
     )
SELECT revision.id FROM revision;

-- [공지사항] 콘텐츠 작성·발행 운영 기준 안내 (/menu2/content-guidelines)
WITH node AS (SELECT id FROM cms_site_node WHERE path = 'menu2'),
     tpl AS (SELECT id FROM cms_content_type WHERE code = 'tpl-notice'),
     content AS (
         INSERT INTO cms_content (title, slug, metadata, service_status, version, published_at, site_node_id, content_type_id)
         SELECT '콘텐츠 작성·발행 운영 기준 안내', 'content-guidelines', '{"schemaVersion": 1, "page": {"meta": {"slug": "content-guidelines", "language": "ko-KR", "region": "KR", "contentType": "NOTICE", "category": "공지사항", "tags": ["공지", "운영 기준", "작성 기준"], "status": "PUBLISHED", "author": "sunset", "readingTimeMinutes": 2, "wordCount": 398}, "seo": {"title": "콘텐츠 작성·발행 운영 기준 안내", "description": "SUNSET CMS 콘텐츠 작성과 발행의 운영 기준을 안내합니다. 제목·리드 문단·태그·이미지·SEO·GEO 등록 기준과 결재 절차를 확인하세요.", "keywords": ["공지", "운영 기준", "작성 기준"], "robots": "index,follow", "canonicalUrl": "", "focusKeyword": "공지", "secondaryKeywords": ["운영 기준", "작성 기준"], "ogImage": "/assets/62dbc494a600cec20354006eda8a10a0/og-sunset.svg", "ogTitle": "콘텐츠 작성·발행 운영 기준 안내", "ogDescription": "SUNSET CMS 콘텐츠 작성과 발행의 운영 기준을 안내합니다. 제목·리드 문단·태그·이미지·SEO·GEO 등록 기준과 결재 절차를 확인하세요."}, "social": {"openGraph": {"og:title": "콘텐츠 작성·발행 운영 기준 안내", "og:description": "SUNSET CMS 콘텐츠 작성과 발행의 운영 기준을 안내합니다. 제목·리드 문단·태그·이미지·SEO·GEO 등록 기준과 결재 절차를 확인하세요.", "og:type": "article", "og:url": "", "og:image": "/assets/62dbc494a600cec20354006eda8a10a0/og-sunset.svg", "og:image:width": 1200, "og:image:height": 630, "og:site_name": "SUNSET CMS", "og:locale": "ko_KR"}, "twitter": {"twitter:card": "summary_large_image", "twitter:title": "콘텐츠 작성·발행 운영 기준 안내", "twitter:description": "SUNSET CMS 콘텐츠 작성과 발행의 운영 기준을 안내합니다. 제목·리드 문단·태그·이미지·SEO·GEO 등록 기준과 결재 절차를 확인하세요.", "twitter:image": "/assets/62dbc494a600cec20354006eda8a10a0/og-sunset.svg", "twitter:site": "", "twitter:creator": ""}}, "geo": {"authorName": "sunset", "aiSummary": "SUNSET CMS의 콘텐츠 운영 기준은 결론 먼저 쓰기, 태그 기준 데이터 사용, 이미지 대체 텍스트 등록, SEO·GEO 항목 채우기, 결재 승인 후 발행 다섯 가지입니다. 이 기준을 지키면 검색 노출과 AI 인용, 운영 일관성이 함께 좋아집니다.", "faqSchema": [{"question": "발행은 누가 승인하나요?", "answer": "결재 라인에 지정된 검수자·편집자가 승인해야 발행할 수 있습니다."}, {"question": "태그는 자유롭게 만들 수 있나요?", "answer": "태그 기준 데이터에 등록된 용어를 사용하는 것이 원칙입니다. 새 용어가 필요하면 관리자에게 등록을 요청하세요."}, {"question": "작성 기준을 어긴 콘텐츠는 어떻게 되나요?", "answer": "검수 단계에서 반려 사유와 함께 작성자에게 돌아가며, 기준에 맞게 수정한 뒤 다시 결재를 요청할 수 있습니다."}], "llm": {"aiKeyPoints": ["결론 먼저, 근거는 뒤에", "태그는 기준 데이터 용어 사용", "이미지 대체 텍스트 필수", "결재 승인 후 발행"], "aiTopics": ["운영 기준", "작성 기준", "발행 절차"], "aiEntities": ["SUNSET CMS"], "searchIntent": "콘텐츠 작성·발행 기준 확인", "audience": "작성자와 검수자", "expertiseLevel": "입문", "contentFreshness": "최신"}}, "source": {"name": "sunset", "url": "https://github.com/devsunset/sunset-cms"}, "i18n": {"alternate": []}, "discovery": {"seriesId": "", "relatedSlugs": ["writing-with-templates", "faq"], "recommendedSlugs": ["writing-with-templates", "faq"], "navigation": {"prevSlug": "", "nextSlug": ""}}, "structuredData": {"@context": "https://schema.org", "@graph": []}}, "entities": ["SUNSET CMS"], "contentAnalysis": {"mainTopic": "운영 기준", "subTopics": ["작성 기준", "발행 절차"], "semanticKeywords": ["공지", "운영 기준", "작성 기준"], "difficultyLevel": "입문", "sentiment": "중립", "contentScore": 0}, "analytics": {"source": "", "period": "", "searchClicks": 0, "searchImpressions": 0, "averagePosition": null, "ctr": null}, "blocks": [{"id": "b-seed0073", "type": "RICH_TEXT", "data": {"html": "<p>콘텐츠 품질은 개인의 감각이 아니라 <strong>공통 기준</strong>에서 나옵니다. 이 공지는 SUNSET CMS에서 글을 쓰고 발행할 때 모든 작성자와 검수자가 함께 지키는 운영 기준입니다.</p><p>기준을 지키면 독자는 일관된 경험을 얻고, 검색 엔진과 AI는 콘텐츠를 정확히 이해해 인용할 수 있습니다.</p>"}}, {"id": "b-seed0074", "type": "HEADING", "data": {"text": "작성 기준", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-seed0075", "type": "LIST", "data": {"style": "number", "items": "제목은 핵심 결론이 드러나는 한 줄로 씁니다\n첫 문단(리드)에서 주제와 독자가 얻을 정보를 먼저 제시합니다\n소제목 하나에는 하나의 주제만 담고, 문단은 짧게 나눕니다\n메뉴 이름과 버튼 이름은 화면에 보이는 그대로 씁니다\n날짜·수치·적용 대상은 구체적으로 적고 변경 전후를 함께 보여 줍니다"}}, {"id": "b-seed0076", "type": "HEADING", "data": {"text": "등록 기준", "level": 2, "align": "left", "variant": "default"}}, {"id": "b-seed0077", "type": "TABLE", "data": {"title": "발행 전 등록 항목", "rows": "항목 | 기준 | 표시 위치\n태그 | 태그 기준 데이터에 등록된 용어만 사용, 최대 6개 | 상세 상단 태그 칩\n작성자 | 작성자 프로필에 등록된 표시 이름 사용 | 출처 표기와 구조화 데이터\n대표 이미지 | 대체 텍스트와 캡션을 함께 등록 | 본문 이미지와 소셜 공유\nSEO 설명 | 검색 결과에 보일 1~2문장 | 리드 문단과 검색 결과\nGEO 항목 | AI 요약·FAQ·핵심 포인트 등록 | JSON-LD 구조화 데이터"}}, {"id": "b-seed0078", "type": "HEADING", "data": {"text": "발행 절차", "level": 2, "align": "left", "variant": "default"}}, {"id": "b-seed0079", "type": "RICH_TEXT", "data": {"html": "<p>작성 중인 콘텐츠는 리비전으로 저장되고, 결재 요청을 보내면 결재 라인의 단계별 승인자가 차례로 검토합니다.</p><p>모든 단계를 통과한 리비전만 공개 페이지에 반영되며, 예약 발행을 설정하면 지정한 시각에 자동으로 공개됩니다. 반려된 콘텐츠는 사유와 함께 작성자에게 돌아갑니다.</p>"}}, {"id": "b-seed0080", "type": "ACCORDION", "data": {"items": "급한 공지는 결재를 건너뛸 수 있나요? | 긴급 공지라도 최소 1단계 승인은 거치는 것이 원칙입니다. 결재 라인을 짧게 설정한 긴급용 라인을 미리 준비해 두세요.\n이미지를 외부 주소로 연결해도 되나요? | 외부 핫링크는 원본이 사라지면 깨진 이미지가 되므로 사용하지 않습니다. 자산 관리에 등록하거나 공개 앱 정적 경로에 넣어 참조하세요.\n이미 발행한 글을 고치면 어떻게 되나요? | 새 리비전이 만들어지고 다시 결재를 거칩니다. 승인 전까지 공개 페이지에는 기존 내용이 유지됩니다."}}, {"id": "b-seed0081", "type": "QUOTE", "data": {"quote": "기준은 속도를 늦추는 장치가 아니라, 누구나 같은 품질로 빠르게 발행하게 해 주는 약속입니다.", "cite": "sunset", "align": "left", "variant": "emphasis"}}, {"id": "b-seed0082", "type": "BANNER", "data": {"title": "기준 변경 안내", "text": "운영 기준이 바뀌면 이 공지를 갱신하고 변경 전후를 함께 알립니다. 기준과 다른 콘텐츠를 발견하면 운영팀에 알려 주세요.", "label": "자주 묻는 질문 보기", "href": "/menu4/faq", "tone": "warning"}}]}'::jsonb, 'PUBLISHED', 1, NOW(), node.id, tpl.id FROM node, tpl
         RETURNING id
     ),
     revision AS (
         INSERT INTO cms_content_revision (content_id, title, slug, metadata, content_type_id, workflow_status, version)
         SELECT content.id, '콘텐츠 작성·발행 운영 기준 안내', 'content-guidelines', '{"schemaVersion": 1, "page": {"meta": {"slug": "content-guidelines", "language": "ko-KR", "region": "KR", "contentType": "NOTICE", "category": "공지사항", "tags": ["공지", "운영 기준", "작성 기준"], "status": "PUBLISHED", "author": "sunset", "readingTimeMinutes": 2, "wordCount": 398}, "seo": {"title": "콘텐츠 작성·발행 운영 기준 안내", "description": "SUNSET CMS 콘텐츠 작성과 발행의 운영 기준을 안내합니다. 제목·리드 문단·태그·이미지·SEO·GEO 등록 기준과 결재 절차를 확인하세요.", "keywords": ["공지", "운영 기준", "작성 기준"], "robots": "index,follow", "canonicalUrl": "", "focusKeyword": "공지", "secondaryKeywords": ["운영 기준", "작성 기준"], "ogImage": "/assets/62dbc494a600cec20354006eda8a10a0/og-sunset.svg", "ogTitle": "콘텐츠 작성·발행 운영 기준 안내", "ogDescription": "SUNSET CMS 콘텐츠 작성과 발행의 운영 기준을 안내합니다. 제목·리드 문단·태그·이미지·SEO·GEO 등록 기준과 결재 절차를 확인하세요."}, "social": {"openGraph": {"og:title": "콘텐츠 작성·발행 운영 기준 안내", "og:description": "SUNSET CMS 콘텐츠 작성과 발행의 운영 기준을 안내합니다. 제목·리드 문단·태그·이미지·SEO·GEO 등록 기준과 결재 절차를 확인하세요.", "og:type": "article", "og:url": "", "og:image": "/assets/62dbc494a600cec20354006eda8a10a0/og-sunset.svg", "og:image:width": 1200, "og:image:height": 630, "og:site_name": "SUNSET CMS", "og:locale": "ko_KR"}, "twitter": {"twitter:card": "summary_large_image", "twitter:title": "콘텐츠 작성·발행 운영 기준 안내", "twitter:description": "SUNSET CMS 콘텐츠 작성과 발행의 운영 기준을 안내합니다. 제목·리드 문단·태그·이미지·SEO·GEO 등록 기준과 결재 절차를 확인하세요.", "twitter:image": "/assets/62dbc494a600cec20354006eda8a10a0/og-sunset.svg", "twitter:site": "", "twitter:creator": ""}}, "geo": {"authorName": "sunset", "aiSummary": "SUNSET CMS의 콘텐츠 운영 기준은 결론 먼저 쓰기, 태그 기준 데이터 사용, 이미지 대체 텍스트 등록, SEO·GEO 항목 채우기, 결재 승인 후 발행 다섯 가지입니다. 이 기준을 지키면 검색 노출과 AI 인용, 운영 일관성이 함께 좋아집니다.", "faqSchema": [{"question": "발행은 누가 승인하나요?", "answer": "결재 라인에 지정된 검수자·편집자가 승인해야 발행할 수 있습니다."}, {"question": "태그는 자유롭게 만들 수 있나요?", "answer": "태그 기준 데이터에 등록된 용어를 사용하는 것이 원칙입니다. 새 용어가 필요하면 관리자에게 등록을 요청하세요."}, {"question": "작성 기준을 어긴 콘텐츠는 어떻게 되나요?", "answer": "검수 단계에서 반려 사유와 함께 작성자에게 돌아가며, 기준에 맞게 수정한 뒤 다시 결재를 요청할 수 있습니다."}], "llm": {"aiKeyPoints": ["결론 먼저, 근거는 뒤에", "태그는 기준 데이터 용어 사용", "이미지 대체 텍스트 필수", "결재 승인 후 발행"], "aiTopics": ["운영 기준", "작성 기준", "발행 절차"], "aiEntities": ["SUNSET CMS"], "searchIntent": "콘텐츠 작성·발행 기준 확인", "audience": "작성자와 검수자", "expertiseLevel": "입문", "contentFreshness": "최신"}}, "source": {"name": "sunset", "url": "https://github.com/devsunset/sunset-cms"}, "i18n": {"alternate": []}, "discovery": {"seriesId": "", "relatedSlugs": ["writing-with-templates", "faq"], "recommendedSlugs": ["writing-with-templates", "faq"], "navigation": {"prevSlug": "", "nextSlug": ""}}, "structuredData": {"@context": "https://schema.org", "@graph": []}}, "entities": ["SUNSET CMS"], "contentAnalysis": {"mainTopic": "운영 기준", "subTopics": ["작성 기준", "발행 절차"], "semanticKeywords": ["공지", "운영 기준", "작성 기준"], "difficultyLevel": "입문", "sentiment": "중립", "contentScore": 0}, "analytics": {"source": "", "period": "", "searchClicks": 0, "searchImpressions": 0, "averagePosition": null, "ctr": null}, "blocks": [{"id": "b-seed0073", "type": "RICH_TEXT", "data": {"html": "<p>콘텐츠 품질은 개인의 감각이 아니라 <strong>공통 기준</strong>에서 나옵니다. 이 공지는 SUNSET CMS에서 글을 쓰고 발행할 때 모든 작성자와 검수자가 함께 지키는 운영 기준입니다.</p><p>기준을 지키면 독자는 일관된 경험을 얻고, 검색 엔진과 AI는 콘텐츠를 정확히 이해해 인용할 수 있습니다.</p>"}}, {"id": "b-seed0074", "type": "HEADING", "data": {"text": "작성 기준", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-seed0075", "type": "LIST", "data": {"style": "number", "items": "제목은 핵심 결론이 드러나는 한 줄로 씁니다\n첫 문단(리드)에서 주제와 독자가 얻을 정보를 먼저 제시합니다\n소제목 하나에는 하나의 주제만 담고, 문단은 짧게 나눕니다\n메뉴 이름과 버튼 이름은 화면에 보이는 그대로 씁니다\n날짜·수치·적용 대상은 구체적으로 적고 변경 전후를 함께 보여 줍니다"}}, {"id": "b-seed0076", "type": "HEADING", "data": {"text": "등록 기준", "level": 2, "align": "left", "variant": "default"}}, {"id": "b-seed0077", "type": "TABLE", "data": {"title": "발행 전 등록 항목", "rows": "항목 | 기준 | 표시 위치\n태그 | 태그 기준 데이터에 등록된 용어만 사용, 최대 6개 | 상세 상단 태그 칩\n작성자 | 작성자 프로필에 등록된 표시 이름 사용 | 출처 표기와 구조화 데이터\n대표 이미지 | 대체 텍스트와 캡션을 함께 등록 | 본문 이미지와 소셜 공유\nSEO 설명 | 검색 결과에 보일 1~2문장 | 리드 문단과 검색 결과\nGEO 항목 | AI 요약·FAQ·핵심 포인트 등록 | JSON-LD 구조화 데이터"}}, {"id": "b-seed0078", "type": "HEADING", "data": {"text": "발행 절차", "level": 2, "align": "left", "variant": "default"}}, {"id": "b-seed0079", "type": "RICH_TEXT", "data": {"html": "<p>작성 중인 콘텐츠는 리비전으로 저장되고, 결재 요청을 보내면 결재 라인의 단계별 승인자가 차례로 검토합니다.</p><p>모든 단계를 통과한 리비전만 공개 페이지에 반영되며, 예약 발행을 설정하면 지정한 시각에 자동으로 공개됩니다. 반려된 콘텐츠는 사유와 함께 작성자에게 돌아갑니다.</p>"}}, {"id": "b-seed0080", "type": "ACCORDION", "data": {"items": "급한 공지는 결재를 건너뛸 수 있나요? | 긴급 공지라도 최소 1단계 승인은 거치는 것이 원칙입니다. 결재 라인을 짧게 설정한 긴급용 라인을 미리 준비해 두세요.\n이미지를 외부 주소로 연결해도 되나요? | 외부 핫링크는 원본이 사라지면 깨진 이미지가 되므로 사용하지 않습니다. 자산 관리에 등록하거나 공개 앱 정적 경로에 넣어 참조하세요.\n이미 발행한 글을 고치면 어떻게 되나요? | 새 리비전이 만들어지고 다시 결재를 거칩니다. 승인 전까지 공개 페이지에는 기존 내용이 유지됩니다."}}, {"id": "b-seed0081", "type": "QUOTE", "data": {"quote": "기준은 속도를 늦추는 장치가 아니라, 누구나 같은 품질로 빠르게 발행하게 해 주는 약속입니다.", "cite": "sunset", "align": "left", "variant": "emphasis"}}, {"id": "b-seed0082", "type": "BANNER", "data": {"title": "기준 변경 안내", "text": "운영 기준이 바뀌면 이 공지를 갱신하고 변경 전후를 함께 알립니다. 기준과 다른 콘텐츠를 발견하면 운영팀에 알려 주세요.", "label": "자주 묻는 질문 보기", "href": "/menu4/faq", "tone": "warning"}}]}'::jsonb, tpl.id, 'MERGED', 1 FROM content, tpl
         RETURNING id, content_id
     )
SELECT revision.id FROM revision;

-- [가이드] 처음 시작하기 — 로그인부터 첫 발행까지 (/menu3/getting-started)
WITH node AS (SELECT id FROM cms_site_node WHERE path = 'menu3'),
     tpl AS (SELECT id FROM cms_content_type WHERE code = 'tpl-guide'),
     content AS (
         INSERT INTO cms_content (title, slug, metadata, service_status, version, published_at, site_node_id, content_type_id)
         SELECT '처음 시작하기 — 로그인부터 첫 발행까지', 'getting-started', '{"schemaVersion": 1, "page": {"meta": {"slug": "getting-started", "language": "ko-KR", "region": "KR", "contentType": "GUIDE", "category": "가이드", "tags": ["가이드", "시작하기", "발행"], "status": "PUBLISHED", "author": "sunset", "readingTimeMinutes": 3, "wordCount": 654}, "seo": {"title": "처음 시작하기 — 로그인부터 첫 발행까지", "description": "SUNSET CMS를 처음 사용하는 분을 위한 단계별 가이드입니다. 로그인, 템플릿 선택, 블록 작성, 결재 요청, 발행 확인까지 순서대로 안내합니다.", "keywords": ["가이드", "시작하기", "발행"], "robots": "index,follow", "canonicalUrl": "", "focusKeyword": "가이드", "secondaryKeywords": ["시작하기", "발행"], "ogImage": "/assets/62dbc494a600cec20354006eda8a10a0/og-sunset.svg", "ogTitle": "처음 시작하기 — 로그인부터 첫 발행까지", "ogDescription": "SUNSET CMS를 처음 사용하는 분을 위한 단계별 가이드입니다. 로그인, 템플릿 선택, 블록 작성, 결재 요청, 발행 확인까지 순서대로 안내합니다."}, "social": {"openGraph": {"og:title": "처음 시작하기 — 로그인부터 첫 발행까지", "og:description": "SUNSET CMS를 처음 사용하는 분을 위한 단계별 가이드입니다. 로그인, 템플릿 선택, 블록 작성, 결재 요청, 발행 확인까지 순서대로 안내합니다.", "og:type": "article", "og:url": "", "og:image": "/assets/62dbc494a600cec20354006eda8a10a0/og-sunset.svg", "og:image:width": 1200, "og:image:height": 630, "og:site_name": "SUNSET CMS", "og:locale": "ko_KR"}, "twitter": {"twitter:card": "summary_large_image", "twitter:title": "처음 시작하기 — 로그인부터 첫 발행까지", "twitter:description": "SUNSET CMS를 처음 사용하는 분을 위한 단계별 가이드입니다. 로그인, 템플릿 선택, 블록 작성, 결재 요청, 발행 확인까지 순서대로 안내합니다.", "twitter:image": "/assets/62dbc494a600cec20354006eda8a10a0/og-sunset.svg", "twitter:site": "", "twitter:creator": ""}}, "geo": {"authorName": "sunset", "aiSummary": "SUNSET CMS 첫 발행은 관리자 로그인, 기본 템플릿 선택, 블록으로 본문 작성, 태그·SEO·GEO 등록, 결재 요청과 승인, 공개 페이지 확인의 순서로 진행됩니다. 전체 과정은 약 5분이 걸립니다.", "faqSchema": [{"question": "첫 발행까지 얼마나 걸리나요?", "answer": "기본 템플릿과 샘플 콘텐츠가 준비되어 있어 약 5분이면 첫 발행을 경험할 수 있습니다."}, {"question": "발행 권한이 없으면 어떻게 하나요?", "answer": "작성자는 결재 요청까지 할 수 있고, 승인과 발행은 결재 라인에 지정된 검수자·편집자가 담당합니다."}, {"question": "첫 발행까지 얼마나 걸리나요?", "answer": "템플릿을 골라 제목과 본문을 채우는 기본 발행은 몇 분이면 충분하며, 결재 승인이 끝나면 바로 공개됩니다."}], "llm": {"aiKeyPoints": ["템플릿 선택으로 서식 통일", "블록 조립으로 본문 작성", "결재 승인 후 발행", "공개 페이지에서 결과 확인"], "aiTopics": ["시작하기", "첫 발행", "사용 가이드"], "aiEntities": ["SUNSET CMS"], "searchIntent": "SUNSET CMS 첫 사용 절차 파악", "audience": "처음 사용하는 작성자와 운영자", "expertiseLevel": "입문", "contentFreshness": "최신"}}, "source": {"name": "sunset", "url": "https://github.com/devsunset/sunset-cms"}, "i18n": {"alternate": []}, "discovery": {"seriesId": "", "relatedSlugs": ["writing-with-templates", "block-components-guide"], "recommendedSlugs": ["writing-with-templates", "block-components-guide"], "navigation": {"prevSlug": "", "nextSlug": ""}}, "structuredData": {"@context": "https://schema.org", "@graph": []}}, "entities": ["SUNSET CMS"], "contentAnalysis": {"mainTopic": "시작하기", "subTopics": ["첫 발행", "사용 가이드"], "semanticKeywords": ["가이드", "시작하기", "발행"], "difficultyLevel": "입문", "sentiment": "중립", "contentScore": 0}, "analytics": {"source": "", "period": "", "searchClicks": 0, "searchImpressions": 0, "averagePosition": null, "ctr": null}, "blocks": [{"id": "b-seed0083", "type": "BANNER", "data": {"title": "시작하기 전에", "text": "편집자 이상 권한 또는 작성자 권한이 필요합니다. 전체 과정은 약 5분이 걸리며, 기본 템플릿과 샘플 콘텐츠가 이미 등록되어 있습니다.", "label": "", "href": "", "tone": "info"}}, {"id": "b-seed0084", "type": "IMAGE", "data": {"alt": "발행 현황과 결재 대기를 보여 주는 관리자 대시보드 일러스트", "webAlt": "발행 현황과 결재 대기를 보여 주는 관리자 대시보드 일러스트", "mobileAlt": "발행 현황과 결재 대기를 보여 주는 관리자 대시보드 일러스트", "caption": "로그인하면 대시보드에서 콘텐츠 현황과 처리 대기 건수를 먼저 확인합니다.", "webCaption": "로그인하면 대시보드에서 콘텐츠 현황과 처리 대기 건수를 먼저 확인합니다.", "mobileCaption": "로그인하면 대시보드에서 콘텐츠 현황과 처리 대기 건수를 먼저 확인합니다.", "webSrc": "", "mobileSrc": "", "webAssetId": null, "mobileAssetId": null, "webStorageUuid": "fa54177b123042f53e861297bdb181fb", "mobileStorageUuid": "fa54177b123042f53e861297bdb181fb", "webPublishResource": "dashboard.svg", "mobilePublishResource": "dashboard.svg"}}, {"id": "b-seed0085", "type": "HEADING", "data": {"text": "1단계: 관리자에 로그인하기", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-seed0086", "type": "RICH_TEXT", "data": {"html": "<p>관리자 주소로 접속해 발급받은 계정으로 로그인합니다. 최초 관리자는 설치 시 환경 변수로 생성되며, 첫 로그인 때 비밀번호 변경이 강제됩니다. 로그인 후 대시보드에서 발행 콘텐츠 수, 결재 대기, GEO 점수를 확인하세요.</p>"}}, {"id": "b-seed0087", "type": "LIST", "data": {"style": "check", "items": "계정과 비밀번호를 준비합니다\n첫 로그인 시 비밀번호를 변경합니다\n대시보드에서 결재 대기와 공지를 확인합니다"}}, {"id": "b-seed0088", "type": "HEADING", "data": {"text": "2단계: 템플릿 골라 새 콘텐츠 만들기", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-seed0089", "type": "RICH_TEXT", "data": {"html": "<p>콘텐츠 메뉴에서 새 콘텐츠를 만들고 목적에 맞는 기본 템플릿을 고릅니다.</p><p>소식·칼럼은 <strong>기본 글</strong>, 오래 유지되는 안내 페이지는 <strong>일반 페이지</strong>, 공지는 <strong>공지</strong>, 질문·답변은 <strong>FAQ</strong>, 단계별 설명은 <strong>가이드</strong> 템플릿이 어울립니다. 템플릿을 고르면 제목·본문·인용 같은 블록이 미리 배치된 상태로 시작합니다.</p>"}}, {"id": "b-seed0090", "type": "HEADING", "data": {"text": "3단계: 블록으로 본문 작성하기", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-seed0091", "type": "RICH_TEXT", "data": {"html": "<p>제목, 본문, 이미지, 표, 목록, 카드 등 블록 컴포넌트를 쌓아 본문을 구성합니다. 각 블록의 실제 표시 모습은 ''블록 컴포넌트 사용 가이드''에서 미리 확인할 수 있습니다. 저장할 때마다 리비전이 남아 이전 상태와 비교하거나 되돌릴 수 있습니다.</p>"}}, {"id": "b-seed0092", "type": "IMAGE", "data": {"alt": "제목·본문·이미지·갤러리·동영상·표 등 블록 타일이 모인 팔레트 일러스트", "webAlt": "제목·본문·이미지·갤러리·동영상·표 등 블록 타일이 모인 팔레트 일러스트", "mobileAlt": "제목·본문·이미지·갤러리·동영상·표 등 블록 타일이 모인 팔레트 일러스트", "caption": "블록 팔레트에서 필요한 구성 요소를 골라 본문에 쌓습니다.", "webCaption": "블록 팔레트에서 필요한 구성 요소를 골라 본문에 쌓습니다.", "mobileCaption": "블록 팔레트에서 필요한 구성 요소를 골라 본문에 쌓습니다.", "webSrc": "", "mobileSrc": "", "webAssetId": null, "mobileAssetId": null, "webStorageUuid": "7cd79771e51b1b31fabae70b67099aef", "mobileStorageUuid": "7cd79771e51b1b31fabae70b67099aef", "webPublishResource": "blocks.svg", "mobilePublishResource": "blocks.svg"}}, {"id": "b-seed0093", "type": "HEADING", "data": {"text": "4단계: 태그·SEO·GEO 등록하기", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-seed0094", "type": "RICH_TEXT", "data": {"html": "<p>페이지 속성에서 카테고리와 태그, SEO 제목·설명, GEO 항목(AI 요약·FAQ·핵심 포인트)을 채웁니다.</p><p>태그는 태그 기준 데이터에 등록된 용어를 사용하고, 대표 이미지에는 대체 텍스트를 함께 등록하세요. 이 정보가 검색 결과와 AI 인용, 소셜 공유 카드에 그대로 쓰입니다.</p>"}}, {"id": "b-seed0095", "type": "HEADING", "data": {"text": "5단계: 결재 요청하고 발행하기", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-seed0096", "type": "RICH_TEXT", "data": {"html": "<p>작성을 마치면 결재를 요청합니다. 결재 라인의 승인자가 단계별로 검토하고, 모든 승인이 끝나면 즉시 발행하거나 예약 시각에 맞춰 공개할 수 있습니다. 발행 후에는 공개 사이트 메뉴에서 목록과 상세가 제대로 보이는지, 모바일에서도 깨지지 않는지 확인하세요.</p>"}}, {"id": "b-seed0097", "type": "TABLE", "data": {"title": "역할별 할 수 있는 일", "rows": "역할 | 주요 권한 | 대표 작업\n최고 관리자 | 전 메뉴·전 액션 | 권한 부여, 시스템 설정\n편집자 | 작성·검수·발행 운영 | 결재 승인, 배너·팝업 관리\n검수자 | 조회와 결재 승인 | 변경 내용 검토\n작성자 | 작성·결재 요청 | 템플릿으로 글쓰기\n조회자 | 조회 전용 | 현황 확인"}}, {"id": "b-seed0098", "type": "CODE", "data": {"language": "bash", "code": "# 초기화 설치 (Linux) — 기존 데이터 삭제 확인 후 새로 등록됩니다\n./full-setup.sh\n\n# 설치 없이 단계와 삭제 계획만 확인\n./full-setup.sh --dry-run"}}, {"id": "b-seed0099", "type": "CTA", "data": {"title": "다음은 템플릿 활용법입니다", "text": "기본 템플릿 5종의 차이와 GEO 등록 요령을 이어서 확인하세요.", "label": "기본 템플릿으로 글쓰기", "href": "/menu3/writing-with-templates"}}]}'::jsonb, 'PUBLISHED', 1, NOW(), node.id, tpl.id FROM node, tpl
         RETURNING id
     ),
     revision AS (
         INSERT INTO cms_content_revision (content_id, title, slug, metadata, content_type_id, workflow_status, version)
         SELECT content.id, '처음 시작하기 — 로그인부터 첫 발행까지', 'getting-started', '{"schemaVersion": 1, "page": {"meta": {"slug": "getting-started", "language": "ko-KR", "region": "KR", "contentType": "GUIDE", "category": "가이드", "tags": ["가이드", "시작하기", "발행"], "status": "PUBLISHED", "author": "sunset", "readingTimeMinutes": 3, "wordCount": 654}, "seo": {"title": "처음 시작하기 — 로그인부터 첫 발행까지", "description": "SUNSET CMS를 처음 사용하는 분을 위한 단계별 가이드입니다. 로그인, 템플릿 선택, 블록 작성, 결재 요청, 발행 확인까지 순서대로 안내합니다.", "keywords": ["가이드", "시작하기", "발행"], "robots": "index,follow", "canonicalUrl": "", "focusKeyword": "가이드", "secondaryKeywords": ["시작하기", "발행"], "ogImage": "/assets/62dbc494a600cec20354006eda8a10a0/og-sunset.svg", "ogTitle": "처음 시작하기 — 로그인부터 첫 발행까지", "ogDescription": "SUNSET CMS를 처음 사용하는 분을 위한 단계별 가이드입니다. 로그인, 템플릿 선택, 블록 작성, 결재 요청, 발행 확인까지 순서대로 안내합니다."}, "social": {"openGraph": {"og:title": "처음 시작하기 — 로그인부터 첫 발행까지", "og:description": "SUNSET CMS를 처음 사용하는 분을 위한 단계별 가이드입니다. 로그인, 템플릿 선택, 블록 작성, 결재 요청, 발행 확인까지 순서대로 안내합니다.", "og:type": "article", "og:url": "", "og:image": "/assets/62dbc494a600cec20354006eda8a10a0/og-sunset.svg", "og:image:width": 1200, "og:image:height": 630, "og:site_name": "SUNSET CMS", "og:locale": "ko_KR"}, "twitter": {"twitter:card": "summary_large_image", "twitter:title": "처음 시작하기 — 로그인부터 첫 발행까지", "twitter:description": "SUNSET CMS를 처음 사용하는 분을 위한 단계별 가이드입니다. 로그인, 템플릿 선택, 블록 작성, 결재 요청, 발행 확인까지 순서대로 안내합니다.", "twitter:image": "/assets/62dbc494a600cec20354006eda8a10a0/og-sunset.svg", "twitter:site": "", "twitter:creator": ""}}, "geo": {"authorName": "sunset", "aiSummary": "SUNSET CMS 첫 발행은 관리자 로그인, 기본 템플릿 선택, 블록으로 본문 작성, 태그·SEO·GEO 등록, 결재 요청과 승인, 공개 페이지 확인의 순서로 진행됩니다. 전체 과정은 약 5분이 걸립니다.", "faqSchema": [{"question": "첫 발행까지 얼마나 걸리나요?", "answer": "기본 템플릿과 샘플 콘텐츠가 준비되어 있어 약 5분이면 첫 발행을 경험할 수 있습니다."}, {"question": "발행 권한이 없으면 어떻게 하나요?", "answer": "작성자는 결재 요청까지 할 수 있고, 승인과 발행은 결재 라인에 지정된 검수자·편집자가 담당합니다."}, {"question": "첫 발행까지 얼마나 걸리나요?", "answer": "템플릿을 골라 제목과 본문을 채우는 기본 발행은 몇 분이면 충분하며, 결재 승인이 끝나면 바로 공개됩니다."}], "llm": {"aiKeyPoints": ["템플릿 선택으로 서식 통일", "블록 조립으로 본문 작성", "결재 승인 후 발행", "공개 페이지에서 결과 확인"], "aiTopics": ["시작하기", "첫 발행", "사용 가이드"], "aiEntities": ["SUNSET CMS"], "searchIntent": "SUNSET CMS 첫 사용 절차 파악", "audience": "처음 사용하는 작성자와 운영자", "expertiseLevel": "입문", "contentFreshness": "최신"}}, "source": {"name": "sunset", "url": "https://github.com/devsunset/sunset-cms"}, "i18n": {"alternate": []}, "discovery": {"seriesId": "", "relatedSlugs": ["writing-with-templates", "block-components-guide"], "recommendedSlugs": ["writing-with-templates", "block-components-guide"], "navigation": {"prevSlug": "", "nextSlug": ""}}, "structuredData": {"@context": "https://schema.org", "@graph": []}}, "entities": ["SUNSET CMS"], "contentAnalysis": {"mainTopic": "시작하기", "subTopics": ["첫 발행", "사용 가이드"], "semanticKeywords": ["가이드", "시작하기", "발행"], "difficultyLevel": "입문", "sentiment": "중립", "contentScore": 0}, "analytics": {"source": "", "period": "", "searchClicks": 0, "searchImpressions": 0, "averagePosition": null, "ctr": null}, "blocks": [{"id": "b-seed0083", "type": "BANNER", "data": {"title": "시작하기 전에", "text": "편집자 이상 권한 또는 작성자 권한이 필요합니다. 전체 과정은 약 5분이 걸리며, 기본 템플릿과 샘플 콘텐츠가 이미 등록되어 있습니다.", "label": "", "href": "", "tone": "info"}}, {"id": "b-seed0084", "type": "IMAGE", "data": {"alt": "발행 현황과 결재 대기를 보여 주는 관리자 대시보드 일러스트", "webAlt": "발행 현황과 결재 대기를 보여 주는 관리자 대시보드 일러스트", "mobileAlt": "발행 현황과 결재 대기를 보여 주는 관리자 대시보드 일러스트", "caption": "로그인하면 대시보드에서 콘텐츠 현황과 처리 대기 건수를 먼저 확인합니다.", "webCaption": "로그인하면 대시보드에서 콘텐츠 현황과 처리 대기 건수를 먼저 확인합니다.", "mobileCaption": "로그인하면 대시보드에서 콘텐츠 현황과 처리 대기 건수를 먼저 확인합니다.", "webSrc": "", "mobileSrc": "", "webAssetId": null, "mobileAssetId": null, "webStorageUuid": "fa54177b123042f53e861297bdb181fb", "mobileStorageUuid": "fa54177b123042f53e861297bdb181fb", "webPublishResource": "dashboard.svg", "mobilePublishResource": "dashboard.svg"}}, {"id": "b-seed0085", "type": "HEADING", "data": {"text": "1단계: 관리자에 로그인하기", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-seed0086", "type": "RICH_TEXT", "data": {"html": "<p>관리자 주소로 접속해 발급받은 계정으로 로그인합니다. 최초 관리자는 설치 시 환경 변수로 생성되며, 첫 로그인 때 비밀번호 변경이 강제됩니다. 로그인 후 대시보드에서 발행 콘텐츠 수, 결재 대기, GEO 점수를 확인하세요.</p>"}}, {"id": "b-seed0087", "type": "LIST", "data": {"style": "check", "items": "계정과 비밀번호를 준비합니다\n첫 로그인 시 비밀번호를 변경합니다\n대시보드에서 결재 대기와 공지를 확인합니다"}}, {"id": "b-seed0088", "type": "HEADING", "data": {"text": "2단계: 템플릿 골라 새 콘텐츠 만들기", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-seed0089", "type": "RICH_TEXT", "data": {"html": "<p>콘텐츠 메뉴에서 새 콘텐츠를 만들고 목적에 맞는 기본 템플릿을 고릅니다.</p><p>소식·칼럼은 <strong>기본 글</strong>, 오래 유지되는 안내 페이지는 <strong>일반 페이지</strong>, 공지는 <strong>공지</strong>, 질문·답변은 <strong>FAQ</strong>, 단계별 설명은 <strong>가이드</strong> 템플릿이 어울립니다. 템플릿을 고르면 제목·본문·인용 같은 블록이 미리 배치된 상태로 시작합니다.</p>"}}, {"id": "b-seed0090", "type": "HEADING", "data": {"text": "3단계: 블록으로 본문 작성하기", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-seed0091", "type": "RICH_TEXT", "data": {"html": "<p>제목, 본문, 이미지, 표, 목록, 카드 등 블록 컴포넌트를 쌓아 본문을 구성합니다. 각 블록의 실제 표시 모습은 ''블록 컴포넌트 사용 가이드''에서 미리 확인할 수 있습니다. 저장할 때마다 리비전이 남아 이전 상태와 비교하거나 되돌릴 수 있습니다.</p>"}}, {"id": "b-seed0092", "type": "IMAGE", "data": {"alt": "제목·본문·이미지·갤러리·동영상·표 등 블록 타일이 모인 팔레트 일러스트", "webAlt": "제목·본문·이미지·갤러리·동영상·표 등 블록 타일이 모인 팔레트 일러스트", "mobileAlt": "제목·본문·이미지·갤러리·동영상·표 등 블록 타일이 모인 팔레트 일러스트", "caption": "블록 팔레트에서 필요한 구성 요소를 골라 본문에 쌓습니다.", "webCaption": "블록 팔레트에서 필요한 구성 요소를 골라 본문에 쌓습니다.", "mobileCaption": "블록 팔레트에서 필요한 구성 요소를 골라 본문에 쌓습니다.", "webSrc": "", "mobileSrc": "", "webAssetId": null, "mobileAssetId": null, "webStorageUuid": "7cd79771e51b1b31fabae70b67099aef", "mobileStorageUuid": "7cd79771e51b1b31fabae70b67099aef", "webPublishResource": "blocks.svg", "mobilePublishResource": "blocks.svg"}}, {"id": "b-seed0093", "type": "HEADING", "data": {"text": "4단계: 태그·SEO·GEO 등록하기", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-seed0094", "type": "RICH_TEXT", "data": {"html": "<p>페이지 속성에서 카테고리와 태그, SEO 제목·설명, GEO 항목(AI 요약·FAQ·핵심 포인트)을 채웁니다.</p><p>태그는 태그 기준 데이터에 등록된 용어를 사용하고, 대표 이미지에는 대체 텍스트를 함께 등록하세요. 이 정보가 검색 결과와 AI 인용, 소셜 공유 카드에 그대로 쓰입니다.</p>"}}, {"id": "b-seed0095", "type": "HEADING", "data": {"text": "5단계: 결재 요청하고 발행하기", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-seed0096", "type": "RICH_TEXT", "data": {"html": "<p>작성을 마치면 결재를 요청합니다. 결재 라인의 승인자가 단계별로 검토하고, 모든 승인이 끝나면 즉시 발행하거나 예약 시각에 맞춰 공개할 수 있습니다. 발행 후에는 공개 사이트 메뉴에서 목록과 상세가 제대로 보이는지, 모바일에서도 깨지지 않는지 확인하세요.</p>"}}, {"id": "b-seed0097", "type": "TABLE", "data": {"title": "역할별 할 수 있는 일", "rows": "역할 | 주요 권한 | 대표 작업\n최고 관리자 | 전 메뉴·전 액션 | 권한 부여, 시스템 설정\n편집자 | 작성·검수·발행 운영 | 결재 승인, 배너·팝업 관리\n검수자 | 조회와 결재 승인 | 변경 내용 검토\n작성자 | 작성·결재 요청 | 템플릿으로 글쓰기\n조회자 | 조회 전용 | 현황 확인"}}, {"id": "b-seed0098", "type": "CODE", "data": {"language": "bash", "code": "# 초기화 설치 (Linux) — 기존 데이터 삭제 확인 후 새로 등록됩니다\n./full-setup.sh\n\n# 설치 없이 단계와 삭제 계획만 확인\n./full-setup.sh --dry-run"}}, {"id": "b-seed0099", "type": "CTA", "data": {"title": "다음은 템플릿 활용법입니다", "text": "기본 템플릿 5종의 차이와 GEO 등록 요령을 이어서 확인하세요.", "label": "기본 템플릿으로 글쓰기", "href": "/menu3/writing-with-templates"}}]}'::jsonb, tpl.id, 'MERGED', 1 FROM content, tpl
         RETURNING id, content_id
     )
SELECT revision.id FROM revision;

-- [가이드] 기본 템플릿으로 글쓰기 — 서식 선택과 GEO 등록 (/menu3/writing-with-templates)
WITH node AS (SELECT id FROM cms_site_node WHERE path = 'menu3'),
     tpl AS (SELECT id FROM cms_content_type WHERE code = 'tpl-guide'),
     content AS (
         INSERT INTO cms_content (title, slug, metadata, service_status, version, published_at, site_node_id, content_type_id)
         SELECT '기본 템플릿으로 글쓰기 — 서식 선택과 GEO 등록', 'writing-with-templates', '{"schemaVersion": 1, "page": {"meta": {"slug": "writing-with-templates", "language": "ko-KR", "region": "KR", "contentType": "GUIDE", "category": "가이드", "tags": ["가이드", "템플릿", "GEO"], "status": "PUBLISHED", "author": "sunset", "readingTimeMinutes": 2, "wordCount": 497}, "seo": {"title": "기본 템플릿으로 글쓰기 — 서식 선택과 GEO 등록", "description": "SUNSET CMS 기본 템플릿 5종의 차이와 선택 기준, SEO·GEO 메타 등록 요령, 발행 전 점검 목록을 안내합니다.", "keywords": ["가이드", "템플릿", "GEO"], "robots": "index,follow", "canonicalUrl": "", "focusKeyword": "가이드", "secondaryKeywords": ["템플릿", "GEO"], "ogImage": "/assets/62dbc494a600cec20354006eda8a10a0/og-sunset.svg", "ogTitle": "기본 템플릿으로 글쓰기 — 서식 선택과 GEO 등록", "ogDescription": "SUNSET CMS 기본 템플릿 5종의 차이와 선택 기준, SEO·GEO 메타 등록 요령, 발행 전 점검 목록을 안내합니다."}, "social": {"openGraph": {"og:title": "기본 템플릿으로 글쓰기 — 서식 선택과 GEO 등록", "og:description": "SUNSET CMS 기본 템플릿 5종의 차이와 선택 기준, SEO·GEO 메타 등록 요령, 발행 전 점검 목록을 안내합니다.", "og:type": "article", "og:url": "", "og:image": "/assets/62dbc494a600cec20354006eda8a10a0/og-sunset.svg", "og:image:width": 1200, "og:image:height": 630, "og:site_name": "SUNSET CMS", "og:locale": "ko_KR"}, "twitter": {"twitter:card": "summary_large_image", "twitter:title": "기본 템플릿으로 글쓰기 — 서식 선택과 GEO 등록", "twitter:description": "SUNSET CMS 기본 템플릿 5종의 차이와 선택 기준, SEO·GEO 메타 등록 요령, 발행 전 점검 목록을 안내합니다.", "twitter:image": "/assets/62dbc494a600cec20354006eda8a10a0/og-sunset.svg", "twitter:site": "", "twitter:creator": ""}}, "geo": {"authorName": "sunset", "aiSummary": "SUNSET CMS 기본 템플릿은 기본 글, 일반 페이지, 공지, FAQ, 가이드 다섯 가지입니다. 목적에 맞는 템플릿을 고르고 SEO 설명과 GEO AI 요약·FAQ를 채우면 검색 결과와 AI 답변에서 인용될 가능성이 높아집니다.", "faqSchema": [{"question": "어떤 템플릿을 골라야 하나요?", "answer": "소식은 기본 글, 고정 안내는 일반 페이지, 공지는 공지, 질문·답변은 FAQ, 단계별 설명은 가이드 템플릿을 고르세요."}, {"question": "GEO 등록은 왜 필요한가요?", "answer": "AI 요약과 FAQ가 JSON-LD 구조화 데이터로 변환되어 AI 검색 서비스가 콘텐츠를 정확히 인용하는 데 쓰입니다."}, {"question": "템플릿을 바꾸면 이미 쓴 글도 바뀌나요?", "answer": "이미 발행된 콘텐츠는 작성 당시 템플릿 구조를 유지하고, 템플릿 변경은 이후 새로 작성하는 콘텐츠부터 적용됩니다."}], "llm": {"aiKeyPoints": ["목적별 템플릿 5종", "SEO 설명은 리드 문단으로 표시", "GEO FAQ는 구조화 데이터로 변환", "발행 전 미리보기 점검"], "aiTopics": ["템플릿", "GEO 등록", "글쓰기"], "aiEntities": ["SUNSET CMS"], "searchIntent": "템플릿 선택과 GEO 등록 방법 파악", "audience": "작성자와 편집자", "expertiseLevel": "입문", "contentFreshness": "최신"}}, "source": {"name": "sunset", "url": "https://github.com/devsunset/sunset-cms"}, "i18n": {"alternate": []}, "discovery": {"seriesId": "", "relatedSlugs": ["getting-started", "block-components-guide"], "recommendedSlugs": ["getting-started", "block-components-guide"], "navigation": {"prevSlug": "", "nextSlug": ""}}, "structuredData": {"@context": "https://schema.org", "@graph": []}}, "entities": ["SUNSET CMS"], "contentAnalysis": {"mainTopic": "템플릿", "subTopics": ["GEO 등록", "글쓰기"], "semanticKeywords": ["가이드", "템플릿", "GEO"], "difficultyLevel": "입문", "sentiment": "중립", "contentScore": 0}, "analytics": {"source": "", "period": "", "searchClicks": 0, "searchImpressions": 0, "averagePosition": null, "ctr": null}, "blocks": [{"id": "b-seed0100", "type": "RICH_TEXT", "data": {"html": "<p>좋은 글은 빈 화면에서 시작되지 않습니다. SUNSET CMS의 <strong>기본 템플릿 5종</strong>은 목적별로 검증된 서식을 미리 배치해 두어, 작성자가 구조 고민 없이 내용에 집중하게 합니다. 이 가이드에서는 템플릿 선택 기준과 검색·AI 노출을 높이는 메타 등록 요령을 안내합니다.</p>"}}, {"id": "b-seed0101", "type": "HEADING", "data": {"text": "1단계: 목적에 맞는 템플릿 고르기", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-seed0102", "type": "TABLE", "data": {"title": "기본 템플릿 5종 비교", "rows": "템플릿 | 어울리는 콘텐츠 | 기본 구성\n기본 글 | 소식·칼럼·사례 | 도입 → 소제목 본문 → 인용 → 마무리\n일반 페이지 | 소개·안내 고정 페이지 | 소개 문단 → 두 단 레이아웃 → 자세한 안내\n공지 | 공지사항 게시판 | 핵심 요약 → 변경 내용 → 문의 안내\nFAQ | 자주 묻는 질문 | 질문 소제목과 답변 쌍, 아코디언 표시\n가이드 | 단계별 사용법 | 준비물 → 단계 → 주의 사항, 단계 목차 자동 생성"}}, {"id": "b-seed0103", "type": "HEADING", "data": {"text": "2단계: 서식에 맞춰 본문 채우기", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-seed0104", "type": "RICH_TEXT", "data": {"html": "<p>템플릿이 배치한 블록의 안내 문구를 실제 내용으로 교체합니다. 제목은 결론이 드러나게, 첫 문단은 주제와 얻을 정보를 먼저 제시하게 쓰세요. 표·목록·카드·아코디언 같은 블록을 더하면 긴 설명도 한눈에 읽히는 구조가 됩니다.</p>"}}, {"id": "b-seed0105", "type": "IMAGE", "data": {"alt": "블록 컴포넌트 타일이 모인 팔레트 일러스트", "webAlt": "블록 컴포넌트 타일이 모인 팔레트 일러스트", "mobileAlt": "블록 컴포넌트 타일이 모인 팔레트 일러스트", "caption": "템플릿 서식에 블록을 더해 콘텐츠 목적에 맞게 확장합니다.", "webCaption": "템플릿 서식에 블록을 더해 콘텐츠 목적에 맞게 확장합니다.", "mobileCaption": "템플릿 서식에 블록을 더해 콘텐츠 목적에 맞게 확장합니다.", "webSrc": "", "mobileSrc": "", "webAssetId": null, "mobileAssetId": null, "webStorageUuid": "7cd79771e51b1b31fabae70b67099aef", "mobileStorageUuid": "7cd79771e51b1b31fabae70b67099aef", "webPublishResource": "blocks.svg", "mobilePublishResource": "blocks.svg"}}, {"id": "b-seed0106", "type": "HEADING", "data": {"text": "3단계: SEO·GEO·소셜 메타 등록하기", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-seed0107", "type": "TABS", "data": {"items": "SEO | 제목과 설명, 키워드를 등록합니다. 설명은 상세 페이지의 리드 문단과 검색 결과에 함께 표시되므로 1~2문장으로 완결되게 쓰세요.\nGEO | AI 요약, FAQ 질문·답변, 핵심 포인트를 등록합니다. 발행 시 JSON-LD 구조화 데이터로 변환되어 AI 서비스가 인용할 근거가 됩니다.\n소셜 | 공유 카드에 보일 제목·설명·대표 이미지를 확인합니다. 대표 이미지는 저장소 안의 자체 제작 에셋이나 자산 관리에 등록한 이미지를 사용합니다."}}, {"id": "b-seed0108", "type": "HEADING", "data": {"text": "4단계: 발행 전 점검하기", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-seed0109", "type": "LIST", "data": {"style": "check", "items": "제목과 리드 문단만 읽어도 주제가 파악됩니다\n태그가 기준 데이터 용어와 일치하고 6개 이내입니다\n이미지 대체 텍스트와 캡션이 등록되어 있습니다\n표와 목록이 모바일에서 깨지지 않습니다\nGEO AI 요약과 FAQ가 본문 내용과 일치합니다\n미리보기에서 링크와 버튼이 올바른 곳으로 연결됩니다"}}, {"id": "b-seed0110", "type": "ACCORDION", "data": {"items": "템플릿을 나중에 바꿀 수 있나요? | 템플릿은 작성 시점의 서식 스냅샷이라, 바꾼다고 기존 본문이 자동 변환되지는 않습니다. 목적이 달라졌다면 새 콘텐츠를 만들어 옮기는 편이 안전합니다.\nGEO 점수는 어떻게 확인하나요? | 콘텐츠 상세의 GEO 평가에서 점수와 개선 항목을 확인할 수 있습니다. AI 요약·FAQ·구조화 데이터가 채워질수록 점수가 오릅니다."}}, {"id": "b-seed0111", "type": "CTA", "data": {"title": "블록을 더 잘 쓰고 싶다면", "text": "17종 블록의 실제 표시 모습과 사용 기준을 한 페이지에서 확인하세요.", "label": "블록 컴포넌트 사용 가이드", "href": "/menu3/block-components-guide"}}]}'::jsonb, 'PUBLISHED', 1, NOW(), node.id, tpl.id FROM node, tpl
         RETURNING id
     ),
     revision AS (
         INSERT INTO cms_content_revision (content_id, title, slug, metadata, content_type_id, workflow_status, version)
         SELECT content.id, '기본 템플릿으로 글쓰기 — 서식 선택과 GEO 등록', 'writing-with-templates', '{"schemaVersion": 1, "page": {"meta": {"slug": "writing-with-templates", "language": "ko-KR", "region": "KR", "contentType": "GUIDE", "category": "가이드", "tags": ["가이드", "템플릿", "GEO"], "status": "PUBLISHED", "author": "sunset", "readingTimeMinutes": 2, "wordCount": 497}, "seo": {"title": "기본 템플릿으로 글쓰기 — 서식 선택과 GEO 등록", "description": "SUNSET CMS 기본 템플릿 5종의 차이와 선택 기준, SEO·GEO 메타 등록 요령, 발행 전 점검 목록을 안내합니다.", "keywords": ["가이드", "템플릿", "GEO"], "robots": "index,follow", "canonicalUrl": "", "focusKeyword": "가이드", "secondaryKeywords": ["템플릿", "GEO"], "ogImage": "/assets/62dbc494a600cec20354006eda8a10a0/og-sunset.svg", "ogTitle": "기본 템플릿으로 글쓰기 — 서식 선택과 GEO 등록", "ogDescription": "SUNSET CMS 기본 템플릿 5종의 차이와 선택 기준, SEO·GEO 메타 등록 요령, 발행 전 점검 목록을 안내합니다."}, "social": {"openGraph": {"og:title": "기본 템플릿으로 글쓰기 — 서식 선택과 GEO 등록", "og:description": "SUNSET CMS 기본 템플릿 5종의 차이와 선택 기준, SEO·GEO 메타 등록 요령, 발행 전 점검 목록을 안내합니다.", "og:type": "article", "og:url": "", "og:image": "/assets/62dbc494a600cec20354006eda8a10a0/og-sunset.svg", "og:image:width": 1200, "og:image:height": 630, "og:site_name": "SUNSET CMS", "og:locale": "ko_KR"}, "twitter": {"twitter:card": "summary_large_image", "twitter:title": "기본 템플릿으로 글쓰기 — 서식 선택과 GEO 등록", "twitter:description": "SUNSET CMS 기본 템플릿 5종의 차이와 선택 기준, SEO·GEO 메타 등록 요령, 발행 전 점검 목록을 안내합니다.", "twitter:image": "/assets/62dbc494a600cec20354006eda8a10a0/og-sunset.svg", "twitter:site": "", "twitter:creator": ""}}, "geo": {"authorName": "sunset", "aiSummary": "SUNSET CMS 기본 템플릿은 기본 글, 일반 페이지, 공지, FAQ, 가이드 다섯 가지입니다. 목적에 맞는 템플릿을 고르고 SEO 설명과 GEO AI 요약·FAQ를 채우면 검색 결과와 AI 답변에서 인용될 가능성이 높아집니다.", "faqSchema": [{"question": "어떤 템플릿을 골라야 하나요?", "answer": "소식은 기본 글, 고정 안내는 일반 페이지, 공지는 공지, 질문·답변은 FAQ, 단계별 설명은 가이드 템플릿을 고르세요."}, {"question": "GEO 등록은 왜 필요한가요?", "answer": "AI 요약과 FAQ가 JSON-LD 구조화 데이터로 변환되어 AI 검색 서비스가 콘텐츠를 정확히 인용하는 데 쓰입니다."}, {"question": "템플릿을 바꾸면 이미 쓴 글도 바뀌나요?", "answer": "이미 발행된 콘텐츠는 작성 당시 템플릿 구조를 유지하고, 템플릿 변경은 이후 새로 작성하는 콘텐츠부터 적용됩니다."}], "llm": {"aiKeyPoints": ["목적별 템플릿 5종", "SEO 설명은 리드 문단으로 표시", "GEO FAQ는 구조화 데이터로 변환", "발행 전 미리보기 점검"], "aiTopics": ["템플릿", "GEO 등록", "글쓰기"], "aiEntities": ["SUNSET CMS"], "searchIntent": "템플릿 선택과 GEO 등록 방법 파악", "audience": "작성자와 편집자", "expertiseLevel": "입문", "contentFreshness": "최신"}}, "source": {"name": "sunset", "url": "https://github.com/devsunset/sunset-cms"}, "i18n": {"alternate": []}, "discovery": {"seriesId": "", "relatedSlugs": ["getting-started", "block-components-guide"], "recommendedSlugs": ["getting-started", "block-components-guide"], "navigation": {"prevSlug": "", "nextSlug": ""}}, "structuredData": {"@context": "https://schema.org", "@graph": []}}, "entities": ["SUNSET CMS"], "contentAnalysis": {"mainTopic": "템플릿", "subTopics": ["GEO 등록", "글쓰기"], "semanticKeywords": ["가이드", "템플릿", "GEO"], "difficultyLevel": "입문", "sentiment": "중립", "contentScore": 0}, "analytics": {"source": "", "period": "", "searchClicks": 0, "searchImpressions": 0, "averagePosition": null, "ctr": null}, "blocks": [{"id": "b-seed0100", "type": "RICH_TEXT", "data": {"html": "<p>좋은 글은 빈 화면에서 시작되지 않습니다. SUNSET CMS의 <strong>기본 템플릿 5종</strong>은 목적별로 검증된 서식을 미리 배치해 두어, 작성자가 구조 고민 없이 내용에 집중하게 합니다. 이 가이드에서는 템플릿 선택 기준과 검색·AI 노출을 높이는 메타 등록 요령을 안내합니다.</p>"}}, {"id": "b-seed0101", "type": "HEADING", "data": {"text": "1단계: 목적에 맞는 템플릿 고르기", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-seed0102", "type": "TABLE", "data": {"title": "기본 템플릿 5종 비교", "rows": "템플릿 | 어울리는 콘텐츠 | 기본 구성\n기본 글 | 소식·칼럼·사례 | 도입 → 소제목 본문 → 인용 → 마무리\n일반 페이지 | 소개·안내 고정 페이지 | 소개 문단 → 두 단 레이아웃 → 자세한 안내\n공지 | 공지사항 게시판 | 핵심 요약 → 변경 내용 → 문의 안내\nFAQ | 자주 묻는 질문 | 질문 소제목과 답변 쌍, 아코디언 표시\n가이드 | 단계별 사용법 | 준비물 → 단계 → 주의 사항, 단계 목차 자동 생성"}}, {"id": "b-seed0103", "type": "HEADING", "data": {"text": "2단계: 서식에 맞춰 본문 채우기", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-seed0104", "type": "RICH_TEXT", "data": {"html": "<p>템플릿이 배치한 블록의 안내 문구를 실제 내용으로 교체합니다. 제목은 결론이 드러나게, 첫 문단은 주제와 얻을 정보를 먼저 제시하게 쓰세요. 표·목록·카드·아코디언 같은 블록을 더하면 긴 설명도 한눈에 읽히는 구조가 됩니다.</p>"}}, {"id": "b-seed0105", "type": "IMAGE", "data": {"alt": "블록 컴포넌트 타일이 모인 팔레트 일러스트", "webAlt": "블록 컴포넌트 타일이 모인 팔레트 일러스트", "mobileAlt": "블록 컴포넌트 타일이 모인 팔레트 일러스트", "caption": "템플릿 서식에 블록을 더해 콘텐츠 목적에 맞게 확장합니다.", "webCaption": "템플릿 서식에 블록을 더해 콘텐츠 목적에 맞게 확장합니다.", "mobileCaption": "템플릿 서식에 블록을 더해 콘텐츠 목적에 맞게 확장합니다.", "webSrc": "", "mobileSrc": "", "webAssetId": null, "mobileAssetId": null, "webStorageUuid": "7cd79771e51b1b31fabae70b67099aef", "mobileStorageUuid": "7cd79771e51b1b31fabae70b67099aef", "webPublishResource": "blocks.svg", "mobilePublishResource": "blocks.svg"}}, {"id": "b-seed0106", "type": "HEADING", "data": {"text": "3단계: SEO·GEO·소셜 메타 등록하기", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-seed0107", "type": "TABS", "data": {"items": "SEO | 제목과 설명, 키워드를 등록합니다. 설명은 상세 페이지의 리드 문단과 검색 결과에 함께 표시되므로 1~2문장으로 완결되게 쓰세요.\nGEO | AI 요약, FAQ 질문·답변, 핵심 포인트를 등록합니다. 발행 시 JSON-LD 구조화 데이터로 변환되어 AI 서비스가 인용할 근거가 됩니다.\n소셜 | 공유 카드에 보일 제목·설명·대표 이미지를 확인합니다. 대표 이미지는 저장소 안의 자체 제작 에셋이나 자산 관리에 등록한 이미지를 사용합니다."}}, {"id": "b-seed0108", "type": "HEADING", "data": {"text": "4단계: 발행 전 점검하기", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-seed0109", "type": "LIST", "data": {"style": "check", "items": "제목과 리드 문단만 읽어도 주제가 파악됩니다\n태그가 기준 데이터 용어와 일치하고 6개 이내입니다\n이미지 대체 텍스트와 캡션이 등록되어 있습니다\n표와 목록이 모바일에서 깨지지 않습니다\nGEO AI 요약과 FAQ가 본문 내용과 일치합니다\n미리보기에서 링크와 버튼이 올바른 곳으로 연결됩니다"}}, {"id": "b-seed0110", "type": "ACCORDION", "data": {"items": "템플릿을 나중에 바꿀 수 있나요? | 템플릿은 작성 시점의 서식 스냅샷이라, 바꾼다고 기존 본문이 자동 변환되지는 않습니다. 목적이 달라졌다면 새 콘텐츠를 만들어 옮기는 편이 안전합니다.\nGEO 점수는 어떻게 확인하나요? | 콘텐츠 상세의 GEO 평가에서 점수와 개선 항목을 확인할 수 있습니다. AI 요약·FAQ·구조화 데이터가 채워질수록 점수가 오릅니다."}}, {"id": "b-seed0111", "type": "CTA", "data": {"title": "블록을 더 잘 쓰고 싶다면", "text": "17종 블록의 실제 표시 모습과 사용 기준을 한 페이지에서 확인하세요.", "label": "블록 컴포넌트 사용 가이드", "href": "/menu3/block-components-guide"}}]}'::jsonb, tpl.id, 'MERGED', 1 FROM content, tpl
         RETURNING id, content_id
     )
SELECT revision.id FROM revision;

-- [가이드] 블록 컴포넌트 사용 가이드 (/menu3/block-components-guide)
WITH node AS (SELECT id FROM cms_site_node WHERE path = 'menu3'),
     tpl AS (SELECT id FROM cms_content_type WHERE code = 'tpl-guide'),
     content AS (
         INSERT INTO cms_content (title, slug, metadata, service_status, version, published_at, site_node_id, content_type_id)
         SELECT '블록 컴포넌트 사용 가이드', 'block-components-guide', '{"schemaVersion": 1, "page": {"meta": {"slug": "block-components-guide", "language": "ko-KR", "region": "KR", "contentType": "ARTICLE", "category": "가이드", "tags": ["블록 컴포넌트", "콘텐츠 작성", "SUNSET CMS"], "status": "PUBLISHED", "author": "sunset", "readingTimeMinutes": 6, "wordCount": 1349}, "seo": {"title": "블록 컴포넌트 사용 가이드 — 17종 블록 실사용 예시", "description": "SUNSET CMS 블록 컴포넌트 17종(제목·본문·이미지·레이아웃·인용·갤러리·동영상·표·목록·CTA·카드·아코디언·탭·구분선·코드·파일 다운로드·배너)의 실제 표시 모습과 사용 기준을 안내합니다.", "keywords": ["블록 컴포넌트", "콘텐츠 작성", "SUNSET CMS"], "robots": "index,follow", "canonicalUrl": "", "focusKeyword": "블록 컴포넌트", "secondaryKeywords": ["콘텐츠 작성", "SUNSET CMS"], "ogImage": "/assets/62dbc494a600cec20354006eda8a10a0/og-sunset.svg", "ogTitle": "블록 컴포넌트 사용 가이드 — 17종 블록 실사용 예시", "ogDescription": "SUNSET CMS 블록 컴포넌트 17종(제목·본문·이미지·레이아웃·인용·갤러리·동영상·표·목록·CTA·카드·아코디언·탭·구분선·코드·파일 다운로드·배너)의 실제 표시 모습과 사용 기준을 안내합니다."}, "social": {"openGraph": {"og:title": "블록 컴포넌트 사용 가이드 — 17종 블록 실사용 예시", "og:description": "SUNSET CMS 블록 컴포넌트 17종(제목·본문·이미지·레이아웃·인용·갤러리·동영상·표·목록·CTA·카드·아코디언·탭·구분선·코드·파일 다운로드·배너)의 실제 표시 모습과 사용 기준을 안내합니다.", "og:type": "article", "og:url": "", "og:image": "/assets/62dbc494a600cec20354006eda8a10a0/og-sunset.svg", "og:image:width": 1200, "og:image:height": 630, "og:site_name": "SUNSET CMS", "og:locale": "ko_KR"}, "twitter": {"twitter:card": "summary_large_image", "twitter:title": "블록 컴포넌트 사용 가이드 — 17종 블록 실사용 예시", "twitter:description": "SUNSET CMS 블록 컴포넌트 17종(제목·본문·이미지·레이아웃·인용·갤러리·동영상·표·목록·CTA·카드·아코디언·탭·구분선·코드·파일 다운로드·배너)의 실제 표시 모습과 사용 기준을 안내합니다.", "twitter:image": "/assets/62dbc494a600cec20354006eda8a10a0/og-sunset.svg", "twitter:site": "", "twitter:creator": ""}}, "geo": {"authorName": "sunset", "aiSummary": "SUNSET CMS는 제목, 본문, 이미지, 레이아웃, 인용의 핵심 블록 5종과 갤러리, 동영상, 표, 목록, CTA, 카드, 아코디언, 탭, 구분선, 코드, 파일 다운로드, 배너의 심플 블록 12종, 모두 17종 블록 컴포넌트를 제공합니다. 이 페이지는 각 블록의 실제 표시 예시를 담고 있습니다.", "faqSchema": [{"question": "블록 컴포넌트는 몇 종인가요?", "answer": "핵심 블록 5종(제목·본문·이미지·레이아웃·인용)과 심플 블록 12종(갤러리·동영상·표·목록·CTA·카드·아코디언·탭·구분선·코드·파일 다운로드·배너), 모두 17종입니다."}, {"question": "이미지는 어디에 올려야 하나요?", "answer": "자산 관리에 등록하거나 공개 앱 정적 경로에 넣어 참조합니다. 외부 핫링크는 깨진 이미지의 원인이 되므로 사용하지 않습니다."}, {"question": "블록 순서를 바꿀 수 있나요?", "answer": "스튜디오 편집 화면에서 블록 순서를 바꾸거나 복제·삭제할 수 있으며, 변경 사항은 리비전으로 남습니다."}], "llm": {"aiKeyPoints": ["핵심 블록 5종 + 심플 블록 12종", "모든 블록의 실제 표시 예시 제공", "이미지는 자체 에셋 참조", "레이아웃으로 두 단 구성 가능"], "aiTopics": ["블록 컴포넌트", "콘텐츠 작성"], "aiEntities": ["SUNSET CMS"], "searchIntent": "블록 종류와 표시 모습 확인", "audience": "작성자와 편집자", "expertiseLevel": "입문", "contentFreshness": "최신"}}, "source": {"name": "sunset", "url": "https://github.com/devsunset/sunset-cms"}, "i18n": {"alternate": []}, "discovery": {"seriesId": "", "relatedSlugs": ["writing-with-templates", "menu-guide"], "recommendedSlugs": ["writing-with-templates", "menu-guide"], "navigation": {"prevSlug": "", "nextSlug": ""}}, "structuredData": {"@context": "https://schema.org", "@graph": []}}, "entities": ["SUNSET CMS"], "contentAnalysis": {"mainTopic": "블록 컴포넌트", "subTopics": ["콘텐츠 작성"], "semanticKeywords": ["블록 컴포넌트", "콘텐츠 작성", "SUNSET CMS"], "difficultyLevel": "입문", "sentiment": "중립", "contentScore": 0}, "analytics": {"source": "", "period": "", "searchClicks": 0, "searchImpressions": 0, "averagePosition": null, "ctr": null}, "blocks": [{"id": "b-seed0112", "type": "BANNER", "data": {"title": "이 페이지 자체가 예시입니다", "text": "아래 모든 블록은 실제 컴포넌트로 렌더링된 모습입니다. 관리자에서 이 페이지를 열어 블록 구성을 그대로 참고하세요.", "label": "", "href": "", "tone": "info"}}, {"id": "b-seed0113", "type": "RICH_TEXT", "data": {"html": "<p>SUNSET CMS의 본문은 <strong>블록 컴포넌트</strong>를 쌓아 만듭니다.</p><p>핵심 블록 5종(제목·본문·이미지·레이아웃·인용)과 심플 블록 12종(갤러리·동영상·표·목록·CTA·카드·아코디언·탭·구분선·코드·파일 다운로드·배너), 모두 <strong>17종</strong>을 제공합니다. 이 가이드에서는 각 블록의 실제 표시 모습과 언제 쓰면 좋은지를 차례로 보여 드립니다.</p>"}}, {"id": "b-seed0114", "type": "HEADING", "data": {"text": "제목 블록 (HEADING)", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-seed0115", "type": "RICH_TEXT", "data": {"html": "<p>소제목으로 글의 구조를 나눕니다. 2단계 제목은 큰 주제, 3단계 제목은 하위 주제에 쓰고, 강조 variant는 핵심 소제목에만 아껴 쓰세요. 가이드 템플릿에서 ''1단계:''처럼 시작하는 제목은 단계 목차로 자동 수집됩니다.</p>"}}, {"id": "b-seed0116", "type": "HEADING", "data": {"text": "본문 블록 (RICH_TEXT)", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-seed0117", "type": "RICH_TEXT", "data": {"html": "<p>문단, 굵은 글씨, 링크 같은 기본 서식을 담은 본문입니다. 한 문단에는 하나의 생각만 담고 세 문장 안팎으로 나누면 모바일에서도 읽기 쉽습니다. 결론을 먼저 제시하고 근거를 뒤에 잇는 구성을 권장합니다.</p>"}}, {"id": "b-seed0118", "type": "HEADING", "data": {"text": "이미지 블록 (IMAGE)", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-seed0119", "type": "IMAGE", "data": {"alt": "노을 지는 하늘 아래 SUNSET CMS 제목이 있는 대표 일러스트", "webAlt": "노을 지는 하늘 아래 SUNSET CMS 제목이 있는 대표 일러스트", "mobileAlt": "노을 지는 하늘 아래 SUNSET CMS 제목이 있는 대표 일러스트", "caption": "이미지 블록 예시 — 웹과 모바일에 서로 다른 이미지를 지정할 수 있고, 대체 텍스트와 캡션이 함께 표시됩니다.", "webCaption": "이미지 블록 예시 — 웹과 모바일에 서로 다른 이미지를 지정할 수 있고, 대체 텍스트와 캡션이 함께 표시됩니다.", "mobileCaption": "이미지 블록 예시 — 웹과 모바일에 서로 다른 이미지를 지정할 수 있고, 대체 텍스트와 캡션이 함께 표시됩니다.", "webSrc": "", "mobileSrc": "", "webAssetId": null, "mobileAssetId": null, "webStorageUuid": "938abf79297fd975ae8bc0d0c576b58e", "mobileStorageUuid": "c1d6a47308443d11bc8dc1bd4503404c", "webPublishResource": "hero-sunset.svg", "mobilePublishResource": "hero-sunset-mobile.svg"}}, {"id": "b-seed0120", "type": "RICH_TEXT", "data": {"html": "<p>이미지는 자산 관리에 등록한 자산이나 공개 앱 정적 경로의 자체 에셋을 참조합니다. 외부 핫링크는 원본이 사라지면 깨진 이미지가 되므로 사용하지 않습니다. 대체 텍스트는 이미지를 보지 못하는 독자와 검색 엔진 모두를 위한 설명이니 반드시 채우세요.</p>"}}, {"id": "b-seed0121", "type": "HEADING", "data": {"text": "레이아웃 블록 (LAYOUT_ROW)", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-seed0126", "type": "LAYOUT_ROW", "data": {"ratio": "1:1", "gap": "md", "columns": {"left": [{"id": "b-seed0122", "type": "HEADING", "data": {"text": "왼쪽 열", "level": 3, "align": "left", "variant": "accent"}}, {"id": "b-seed0123", "type": "RICH_TEXT", "data": {"html": "<p>두 단 레이아웃의 왼쪽입니다. 핵심 가치와 설명을 나란히 비교할 때 어울립니다.</p>"}}], "right": [{"id": "b-seed0124", "type": "HEADING", "data": {"text": "오른쪽 열", "level": 3, "align": "left", "variant": "accent"}}, {"id": "b-seed0125", "type": "LIST", "data": {"style": "check", "items": "비율 1:1, 1:2, 2:1 선택\n열마다 블록을 자유롭게 배치\n모바일에서는 한 열로 쌓임"}}]}, "children": [{"id": "b-seed0122", "type": "HEADING", "data": {"text": "왼쪽 열", "level": 3, "align": "left", "variant": "accent"}}, {"id": "b-seed0124", "type": "HEADING", "data": {"text": "오른쪽 열", "level": 3, "align": "left", "variant": "accent"}}, {"id": "b-seed0123", "type": "RICH_TEXT", "data": {"html": "<p>두 단 레이아웃의 왼쪽입니다. 핵심 가치와 설명을 나란히 비교할 때 어울립니다.</p>"}}, {"id": "b-seed0125", "type": "LIST", "data": {"style": "check", "items": "비율 1:1, 1:2, 2:1 선택\n열마다 블록을 자유롭게 배치\n모바일에서는 한 열로 쌓임"}}]}}, {"id": "b-seed0127", "type": "HEADING", "data": {"text": "인용 블록 (QUOTE)", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-seed0128", "type": "QUOTE", "data": {"quote": "블록은 장식이 아니라 구조입니다. 제목이 길을 만들고, 표가 비교를 돕고, 인용이 핵심을 새깁니다.", "cite": "sunset", "align": "left", "variant": "emphasis"}}, {"id": "b-seed0129", "type": "HEADING", "data": {"text": "갤러리 블록 (GALLERY)", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-seed0130", "type": "GALLERY", "data": {"title": "기능 일러스트 갤러리", "items": "/assets/1ff122c61acadb06fa93c7278bf21927/gallery-editor.svg | 블록 편집 일러스트 — 조립하듯 쌓는 본문 구성\n/assets/9c6e09d820a7c664d92e1b8cc8cca731/gallery-approval.svg | 결재 승인 일러스트 — 단계별 검토 후 발행\n/assets/e6799d9d5efd07fdd98d97ae2d592366/gallery-geo.svg | SEO·GEO 일러스트 — 검색과 AI 인용 최적화\n/assets/d34189ea85098bd6679d04bda087beca/gallery-assets.svg | 자산 관리 일러스트 — 이미지와 파일 분류·재사용\n/assets/dc2dd5496f15ef91c7694f893d90b343/gallery-permissions.svg | 권한 관리 일러스트 — 역할별 업무 범위\n/assets/d2639fdc46e9e2dbbeec5ae6322ae73c/gallery-publish.svg | 공개 발행 일러스트 — 메뉴 구조 그대로 전달"}}, {"id": "b-seed0131", "type": "RICH_TEXT", "data": {"html": "<p>여러 이미지를 격자로 보여 줍니다. 행사 사진, 화면 모음, 기능 소개처럼 한 장씩 설명하기보다 전체 분위기를 전달할 때 쓰세요. 각 이미지에는 대체 텍스트를 함께 적습니다.</p>"}}, {"id": "b-seed0132", "type": "HEADING", "data": {"text": "동영상 블록 (VIDEO)", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-seed0133", "type": "VIDEO", "data": {"title": "SUNSET CMS 소개 영상", "url": "/assets/678eb473feeec9a23b3404ef78c0c812/sunset-intro.mp4", "caption": "동영상 블록 예시 — 저장소 안의 MP4 파일을 그대로 재생합니다. YouTube·Vimeo 주소도 넣을 수 있습니다."}}, {"id": "b-seed0134", "type": "HEADING", "data": {"text": "표 블록 (TABLE)", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-seed0135", "type": "TABLE", "data": {"title": "블록 선택 기준", "rows": "전달하려는 것 | 어울리는 블록 | 예시\n항목 비교 | 표 | 템플릿 5종 비교\n순서·점검 | 목록 | 발행 전 점검 목록\n질문과 답변 | 아코디언 | 운영 FAQ\n관점 전환 | 탭 | 작성자·검수자·관리자 관점\n다음 행동 | CTA·카드 | 가이드로 이동 버튼"}}, {"id": "b-seed0136", "type": "HEADING", "data": {"text": "목록 블록 (LIST)", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-seed0137", "type": "LIST", "data": {"style": "check", "items": "글머리 목록: 순서 없는 나열\n번호 목록: 절차와 순위\n체크 목록: 준비물과 점검 항목"}}, {"id": "b-seed0138", "type": "HEADING", "data": {"text": "카드 블록 (CARD)", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-seed0141", "type": "LAYOUT_ROW", "data": {"ratio": "1:1", "gap": "md", "columns": {"left": [{"id": "b-seed0139", "type": "CARD", "data": {"title": "자료실로 이동", "text": "서식과 운영 문서를 내려받을 수 있는 자료실 안내입니다.", "label": "자료실 보기", "href": "/menu5/resource-library"}}], "right": [{"id": "b-seed0140", "type": "CARD", "data": {"title": "FAQ에서 답 찾기", "text": "로그인, 권한, 발행 등 자주 묻는 질문을 모았습니다.", "label": "FAQ 보기", "href": "/menu4/faq"}}]}, "children": [{"id": "b-seed0139", "type": "CARD", "data": {"title": "자료실로 이동", "text": "서식과 운영 문서를 내려받을 수 있는 자료실 안내입니다.", "label": "자료실 보기", "href": "/menu5/resource-library"}}, {"id": "b-seed0140", "type": "CARD", "data": {"title": "FAQ에서 답 찾기", "text": "로그인, 권한, 발행 등 자주 묻는 질문을 모았습니다.", "label": "FAQ 보기", "href": "/menu4/faq"}}]}}, {"id": "b-seed0142", "type": "HEADING", "data": {"text": "아코디언 블록 (ACCORDION)", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-seed0143", "type": "ACCORDION", "data": {"items": "아코디언은 언제 쓰나요? | 질문이 많거나 세부 설명이 길 때 접어 두면 페이지가 짧아집니다. 핵심 답변은 본문에, 예외와 세부 사항은 아코디언에 두세요.\n탭과 무엇이 다른가요? | 아코디언은 위에서 아래로 펼쳐 읽는 구조이고, 탭은 같은 자리에서 관점을 바꾸는 구조입니다."}}, {"id": "b-seed0144", "type": "HEADING", "data": {"text": "탭 블록 (TABS)", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-seed0145", "type": "TABS", "data": {"items": "작성 관점 | 템플릿과 블록으로 빠르게 쓰고, 리비전으로 되돌릴 수 있어 부담 없이 다듬습니다.\n검수 관점 | 변경 비교와 결재 라인으로 승인 근거가 남고, 반려 사유가 작성자에게 전달됩니다.\n운영 관점 | 통계와 GEO 점수, AI 인용 기록으로 발행 후에도 콘텐츠를 개선합니다."}}, {"id": "b-seed0146", "type": "HEADING", "data": {"text": "구분선 블록 (DIVIDER)", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-seed0147", "type": "RICH_TEXT", "data": {"html": "<p>주제가 바뀌는 지점에 구분선을 두면 긴 글의 호흡이 정리됩니다. 가운데 문구를 넣으면 다음 구간을 예고할 수도 있습니다.</p>"}}, {"id": "b-seed0148", "type": "DIVIDER", "data": {"label": "여기서부터 운영 블록"}}, {"id": "b-seed0149", "type": "HEADING", "data": {"text": "코드 블록 (CODE)", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-seed0150", "type": "CODE", "data": {"language": "bash", "code": "# 초기화 설치 후 기본 콘텐츠 확인\n./full-setup.sh\n# 공개 사이트: http://localhost:3000\n# 관리자:      http://localhost:3001"}}, {"id": "b-seed0151", "type": "HEADING", "data": {"text": "파일 다운로드 블록 (FILE_DOWNLOAD)", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-seed0152", "type": "FILE_DOWNLOAD", "data": {"label": "sunset-cms-operations-checklist.md", "href": "/assets/0474d4a6731a26a3d7b390fa3e1079d3/sunset-cms-operations-checklist.md", "description": "운영 체크리스트 서식 — 자료실 샘플 파일입니다."}}, {"id": "b-seed0153", "type": "HEADING", "data": {"text": "배너 블록 (BANNER)과 CTA 블록 (CTA)", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-seed0154", "type": "BANNER", "data": {"title": "배너 블록 예시", "text": "안내·공지·주의 세 가지 종류가 있습니다. 페이지 안에서 독자의 주의를 환기할 때 쓰세요.", "label": "운영 기준 보기", "href": "/menu2/content-guidelines", "tone": "warning"}}, {"id": "b-seed0155", "type": "CTA", "data": {"title": "이제 직접 만들어 보세요", "text": "템플릿을 골라 블록을 쌓는 것만으로 이 페이지와 같은 구성을 만들 수 있습니다.", "label": "처음 시작하기", "href": "/menu3/getting-started"}}]}'::jsonb, 'PUBLISHED', 1, NOW(), node.id, tpl.id FROM node, tpl
         RETURNING id
     ),
     revision AS (
         INSERT INTO cms_content_revision (content_id, title, slug, metadata, content_type_id, workflow_status, version)
         SELECT content.id, '블록 컴포넌트 사용 가이드', 'block-components-guide', '{"schemaVersion": 1, "page": {"meta": {"slug": "block-components-guide", "language": "ko-KR", "region": "KR", "contentType": "ARTICLE", "category": "가이드", "tags": ["블록 컴포넌트", "콘텐츠 작성", "SUNSET CMS"], "status": "PUBLISHED", "author": "sunset", "readingTimeMinutes": 6, "wordCount": 1349}, "seo": {"title": "블록 컴포넌트 사용 가이드 — 17종 블록 실사용 예시", "description": "SUNSET CMS 블록 컴포넌트 17종(제목·본문·이미지·레이아웃·인용·갤러리·동영상·표·목록·CTA·카드·아코디언·탭·구분선·코드·파일 다운로드·배너)의 실제 표시 모습과 사용 기준을 안내합니다.", "keywords": ["블록 컴포넌트", "콘텐츠 작성", "SUNSET CMS"], "robots": "index,follow", "canonicalUrl": "", "focusKeyword": "블록 컴포넌트", "secondaryKeywords": ["콘텐츠 작성", "SUNSET CMS"], "ogImage": "/assets/62dbc494a600cec20354006eda8a10a0/og-sunset.svg", "ogTitle": "블록 컴포넌트 사용 가이드 — 17종 블록 실사용 예시", "ogDescription": "SUNSET CMS 블록 컴포넌트 17종(제목·본문·이미지·레이아웃·인용·갤러리·동영상·표·목록·CTA·카드·아코디언·탭·구분선·코드·파일 다운로드·배너)의 실제 표시 모습과 사용 기준을 안내합니다."}, "social": {"openGraph": {"og:title": "블록 컴포넌트 사용 가이드 — 17종 블록 실사용 예시", "og:description": "SUNSET CMS 블록 컴포넌트 17종(제목·본문·이미지·레이아웃·인용·갤러리·동영상·표·목록·CTA·카드·아코디언·탭·구분선·코드·파일 다운로드·배너)의 실제 표시 모습과 사용 기준을 안내합니다.", "og:type": "article", "og:url": "", "og:image": "/assets/62dbc494a600cec20354006eda8a10a0/og-sunset.svg", "og:image:width": 1200, "og:image:height": 630, "og:site_name": "SUNSET CMS", "og:locale": "ko_KR"}, "twitter": {"twitter:card": "summary_large_image", "twitter:title": "블록 컴포넌트 사용 가이드 — 17종 블록 실사용 예시", "twitter:description": "SUNSET CMS 블록 컴포넌트 17종(제목·본문·이미지·레이아웃·인용·갤러리·동영상·표·목록·CTA·카드·아코디언·탭·구분선·코드·파일 다운로드·배너)의 실제 표시 모습과 사용 기준을 안내합니다.", "twitter:image": "/assets/62dbc494a600cec20354006eda8a10a0/og-sunset.svg", "twitter:site": "", "twitter:creator": ""}}, "geo": {"authorName": "sunset", "aiSummary": "SUNSET CMS는 제목, 본문, 이미지, 레이아웃, 인용의 핵심 블록 5종과 갤러리, 동영상, 표, 목록, CTA, 카드, 아코디언, 탭, 구분선, 코드, 파일 다운로드, 배너의 심플 블록 12종, 모두 17종 블록 컴포넌트를 제공합니다. 이 페이지는 각 블록의 실제 표시 예시를 담고 있습니다.", "faqSchema": [{"question": "블록 컴포넌트는 몇 종인가요?", "answer": "핵심 블록 5종(제목·본문·이미지·레이아웃·인용)과 심플 블록 12종(갤러리·동영상·표·목록·CTA·카드·아코디언·탭·구분선·코드·파일 다운로드·배너), 모두 17종입니다."}, {"question": "이미지는 어디에 올려야 하나요?", "answer": "자산 관리에 등록하거나 공개 앱 정적 경로에 넣어 참조합니다. 외부 핫링크는 깨진 이미지의 원인이 되므로 사용하지 않습니다."}, {"question": "블록 순서를 바꿀 수 있나요?", "answer": "스튜디오 편집 화면에서 블록 순서를 바꾸거나 복제·삭제할 수 있으며, 변경 사항은 리비전으로 남습니다."}], "llm": {"aiKeyPoints": ["핵심 블록 5종 + 심플 블록 12종", "모든 블록의 실제 표시 예시 제공", "이미지는 자체 에셋 참조", "레이아웃으로 두 단 구성 가능"], "aiTopics": ["블록 컴포넌트", "콘텐츠 작성"], "aiEntities": ["SUNSET CMS"], "searchIntent": "블록 종류와 표시 모습 확인", "audience": "작성자와 편집자", "expertiseLevel": "입문", "contentFreshness": "최신"}}, "source": {"name": "sunset", "url": "https://github.com/devsunset/sunset-cms"}, "i18n": {"alternate": []}, "discovery": {"seriesId": "", "relatedSlugs": ["writing-with-templates", "menu-guide"], "recommendedSlugs": ["writing-with-templates", "menu-guide"], "navigation": {"prevSlug": "", "nextSlug": ""}}, "structuredData": {"@context": "https://schema.org", "@graph": []}}, "entities": ["SUNSET CMS"], "contentAnalysis": {"mainTopic": "블록 컴포넌트", "subTopics": ["콘텐츠 작성"], "semanticKeywords": ["블록 컴포넌트", "콘텐츠 작성", "SUNSET CMS"], "difficultyLevel": "입문", "sentiment": "중립", "contentScore": 0}, "analytics": {"source": "", "period": "", "searchClicks": 0, "searchImpressions": 0, "averagePosition": null, "ctr": null}, "blocks": [{"id": "b-seed0112", "type": "BANNER", "data": {"title": "이 페이지 자체가 예시입니다", "text": "아래 모든 블록은 실제 컴포넌트로 렌더링된 모습입니다. 관리자에서 이 페이지를 열어 블록 구성을 그대로 참고하세요.", "label": "", "href": "", "tone": "info"}}, {"id": "b-seed0113", "type": "RICH_TEXT", "data": {"html": "<p>SUNSET CMS의 본문은 <strong>블록 컴포넌트</strong>를 쌓아 만듭니다.</p><p>핵심 블록 5종(제목·본문·이미지·레이아웃·인용)과 심플 블록 12종(갤러리·동영상·표·목록·CTA·카드·아코디언·탭·구분선·코드·파일 다운로드·배너), 모두 <strong>17종</strong>을 제공합니다. 이 가이드에서는 각 블록의 실제 표시 모습과 언제 쓰면 좋은지를 차례로 보여 드립니다.</p>"}}, {"id": "b-seed0114", "type": "HEADING", "data": {"text": "제목 블록 (HEADING)", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-seed0115", "type": "RICH_TEXT", "data": {"html": "<p>소제목으로 글의 구조를 나눕니다. 2단계 제목은 큰 주제, 3단계 제목은 하위 주제에 쓰고, 강조 variant는 핵심 소제목에만 아껴 쓰세요. 가이드 템플릿에서 ''1단계:''처럼 시작하는 제목은 단계 목차로 자동 수집됩니다.</p>"}}, {"id": "b-seed0116", "type": "HEADING", "data": {"text": "본문 블록 (RICH_TEXT)", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-seed0117", "type": "RICH_TEXT", "data": {"html": "<p>문단, 굵은 글씨, 링크 같은 기본 서식을 담은 본문입니다. 한 문단에는 하나의 생각만 담고 세 문장 안팎으로 나누면 모바일에서도 읽기 쉽습니다. 결론을 먼저 제시하고 근거를 뒤에 잇는 구성을 권장합니다.</p>"}}, {"id": "b-seed0118", "type": "HEADING", "data": {"text": "이미지 블록 (IMAGE)", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-seed0119", "type": "IMAGE", "data": {"alt": "노을 지는 하늘 아래 SUNSET CMS 제목이 있는 대표 일러스트", "webAlt": "노을 지는 하늘 아래 SUNSET CMS 제목이 있는 대표 일러스트", "mobileAlt": "노을 지는 하늘 아래 SUNSET CMS 제목이 있는 대표 일러스트", "caption": "이미지 블록 예시 — 웹과 모바일에 서로 다른 이미지를 지정할 수 있고, 대체 텍스트와 캡션이 함께 표시됩니다.", "webCaption": "이미지 블록 예시 — 웹과 모바일에 서로 다른 이미지를 지정할 수 있고, 대체 텍스트와 캡션이 함께 표시됩니다.", "mobileCaption": "이미지 블록 예시 — 웹과 모바일에 서로 다른 이미지를 지정할 수 있고, 대체 텍스트와 캡션이 함께 표시됩니다.", "webSrc": "", "mobileSrc": "", "webAssetId": null, "mobileAssetId": null, "webStorageUuid": "938abf79297fd975ae8bc0d0c576b58e", "mobileStorageUuid": "c1d6a47308443d11bc8dc1bd4503404c", "webPublishResource": "hero-sunset.svg", "mobilePublishResource": "hero-sunset-mobile.svg"}}, {"id": "b-seed0120", "type": "RICH_TEXT", "data": {"html": "<p>이미지는 자산 관리에 등록한 자산이나 공개 앱 정적 경로의 자체 에셋을 참조합니다. 외부 핫링크는 원본이 사라지면 깨진 이미지가 되므로 사용하지 않습니다. 대체 텍스트는 이미지를 보지 못하는 독자와 검색 엔진 모두를 위한 설명이니 반드시 채우세요.</p>"}}, {"id": "b-seed0121", "type": "HEADING", "data": {"text": "레이아웃 블록 (LAYOUT_ROW)", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-seed0126", "type": "LAYOUT_ROW", "data": {"ratio": "1:1", "gap": "md", "columns": {"left": [{"id": "b-seed0122", "type": "HEADING", "data": {"text": "왼쪽 열", "level": 3, "align": "left", "variant": "accent"}}, {"id": "b-seed0123", "type": "RICH_TEXT", "data": {"html": "<p>두 단 레이아웃의 왼쪽입니다. 핵심 가치와 설명을 나란히 비교할 때 어울립니다.</p>"}}], "right": [{"id": "b-seed0124", "type": "HEADING", "data": {"text": "오른쪽 열", "level": 3, "align": "left", "variant": "accent"}}, {"id": "b-seed0125", "type": "LIST", "data": {"style": "check", "items": "비율 1:1, 1:2, 2:1 선택\n열마다 블록을 자유롭게 배치\n모바일에서는 한 열로 쌓임"}}]}, "children": [{"id": "b-seed0122", "type": "HEADING", "data": {"text": "왼쪽 열", "level": 3, "align": "left", "variant": "accent"}}, {"id": "b-seed0124", "type": "HEADING", "data": {"text": "오른쪽 열", "level": 3, "align": "left", "variant": "accent"}}, {"id": "b-seed0123", "type": "RICH_TEXT", "data": {"html": "<p>두 단 레이아웃의 왼쪽입니다. 핵심 가치와 설명을 나란히 비교할 때 어울립니다.</p>"}}, {"id": "b-seed0125", "type": "LIST", "data": {"style": "check", "items": "비율 1:1, 1:2, 2:1 선택\n열마다 블록을 자유롭게 배치\n모바일에서는 한 열로 쌓임"}}]}}, {"id": "b-seed0127", "type": "HEADING", "data": {"text": "인용 블록 (QUOTE)", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-seed0128", "type": "QUOTE", "data": {"quote": "블록은 장식이 아니라 구조입니다. 제목이 길을 만들고, 표가 비교를 돕고, 인용이 핵심을 새깁니다.", "cite": "sunset", "align": "left", "variant": "emphasis"}}, {"id": "b-seed0129", "type": "HEADING", "data": {"text": "갤러리 블록 (GALLERY)", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-seed0130", "type": "GALLERY", "data": {"title": "기능 일러스트 갤러리", "items": "/assets/1ff122c61acadb06fa93c7278bf21927/gallery-editor.svg | 블록 편집 일러스트 — 조립하듯 쌓는 본문 구성\n/assets/9c6e09d820a7c664d92e1b8cc8cca731/gallery-approval.svg | 결재 승인 일러스트 — 단계별 검토 후 발행\n/assets/e6799d9d5efd07fdd98d97ae2d592366/gallery-geo.svg | SEO·GEO 일러스트 — 검색과 AI 인용 최적화\n/assets/d34189ea85098bd6679d04bda087beca/gallery-assets.svg | 자산 관리 일러스트 — 이미지와 파일 분류·재사용\n/assets/dc2dd5496f15ef91c7694f893d90b343/gallery-permissions.svg | 권한 관리 일러스트 — 역할별 업무 범위\n/assets/d2639fdc46e9e2dbbeec5ae6322ae73c/gallery-publish.svg | 공개 발행 일러스트 — 메뉴 구조 그대로 전달"}}, {"id": "b-seed0131", "type": "RICH_TEXT", "data": {"html": "<p>여러 이미지를 격자로 보여 줍니다. 행사 사진, 화면 모음, 기능 소개처럼 한 장씩 설명하기보다 전체 분위기를 전달할 때 쓰세요. 각 이미지에는 대체 텍스트를 함께 적습니다.</p>"}}, {"id": "b-seed0132", "type": "HEADING", "data": {"text": "동영상 블록 (VIDEO)", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-seed0133", "type": "VIDEO", "data": {"title": "SUNSET CMS 소개 영상", "url": "/assets/678eb473feeec9a23b3404ef78c0c812/sunset-intro.mp4", "caption": "동영상 블록 예시 — 저장소 안의 MP4 파일을 그대로 재생합니다. YouTube·Vimeo 주소도 넣을 수 있습니다."}}, {"id": "b-seed0134", "type": "HEADING", "data": {"text": "표 블록 (TABLE)", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-seed0135", "type": "TABLE", "data": {"title": "블록 선택 기준", "rows": "전달하려는 것 | 어울리는 블록 | 예시\n항목 비교 | 표 | 템플릿 5종 비교\n순서·점검 | 목록 | 발행 전 점검 목록\n질문과 답변 | 아코디언 | 운영 FAQ\n관점 전환 | 탭 | 작성자·검수자·관리자 관점\n다음 행동 | CTA·카드 | 가이드로 이동 버튼"}}, {"id": "b-seed0136", "type": "HEADING", "data": {"text": "목록 블록 (LIST)", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-seed0137", "type": "LIST", "data": {"style": "check", "items": "글머리 목록: 순서 없는 나열\n번호 목록: 절차와 순위\n체크 목록: 준비물과 점검 항목"}}, {"id": "b-seed0138", "type": "HEADING", "data": {"text": "카드 블록 (CARD)", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-seed0141", "type": "LAYOUT_ROW", "data": {"ratio": "1:1", "gap": "md", "columns": {"left": [{"id": "b-seed0139", "type": "CARD", "data": {"title": "자료실로 이동", "text": "서식과 운영 문서를 내려받을 수 있는 자료실 안내입니다.", "label": "자료실 보기", "href": "/menu5/resource-library"}}], "right": [{"id": "b-seed0140", "type": "CARD", "data": {"title": "FAQ에서 답 찾기", "text": "로그인, 권한, 발행 등 자주 묻는 질문을 모았습니다.", "label": "FAQ 보기", "href": "/menu4/faq"}}]}, "children": [{"id": "b-seed0139", "type": "CARD", "data": {"title": "자료실로 이동", "text": "서식과 운영 문서를 내려받을 수 있는 자료실 안내입니다.", "label": "자료실 보기", "href": "/menu5/resource-library"}}, {"id": "b-seed0140", "type": "CARD", "data": {"title": "FAQ에서 답 찾기", "text": "로그인, 권한, 발행 등 자주 묻는 질문을 모았습니다.", "label": "FAQ 보기", "href": "/menu4/faq"}}]}}, {"id": "b-seed0142", "type": "HEADING", "data": {"text": "아코디언 블록 (ACCORDION)", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-seed0143", "type": "ACCORDION", "data": {"items": "아코디언은 언제 쓰나요? | 질문이 많거나 세부 설명이 길 때 접어 두면 페이지가 짧아집니다. 핵심 답변은 본문에, 예외와 세부 사항은 아코디언에 두세요.\n탭과 무엇이 다른가요? | 아코디언은 위에서 아래로 펼쳐 읽는 구조이고, 탭은 같은 자리에서 관점을 바꾸는 구조입니다."}}, {"id": "b-seed0144", "type": "HEADING", "data": {"text": "탭 블록 (TABS)", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-seed0145", "type": "TABS", "data": {"items": "작성 관점 | 템플릿과 블록으로 빠르게 쓰고, 리비전으로 되돌릴 수 있어 부담 없이 다듬습니다.\n검수 관점 | 변경 비교와 결재 라인으로 승인 근거가 남고, 반려 사유가 작성자에게 전달됩니다.\n운영 관점 | 통계와 GEO 점수, AI 인용 기록으로 발행 후에도 콘텐츠를 개선합니다."}}, {"id": "b-seed0146", "type": "HEADING", "data": {"text": "구분선 블록 (DIVIDER)", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-seed0147", "type": "RICH_TEXT", "data": {"html": "<p>주제가 바뀌는 지점에 구분선을 두면 긴 글의 호흡이 정리됩니다. 가운데 문구를 넣으면 다음 구간을 예고할 수도 있습니다.</p>"}}, {"id": "b-seed0148", "type": "DIVIDER", "data": {"label": "여기서부터 운영 블록"}}, {"id": "b-seed0149", "type": "HEADING", "data": {"text": "코드 블록 (CODE)", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-seed0150", "type": "CODE", "data": {"language": "bash", "code": "# 초기화 설치 후 기본 콘텐츠 확인\n./full-setup.sh\n# 공개 사이트: http://localhost:3000\n# 관리자:      http://localhost:3001"}}, {"id": "b-seed0151", "type": "HEADING", "data": {"text": "파일 다운로드 블록 (FILE_DOWNLOAD)", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-seed0152", "type": "FILE_DOWNLOAD", "data": {"label": "sunset-cms-operations-checklist.md", "href": "/assets/0474d4a6731a26a3d7b390fa3e1079d3/sunset-cms-operations-checklist.md", "description": "운영 체크리스트 서식 — 자료실 샘플 파일입니다."}}, {"id": "b-seed0153", "type": "HEADING", "data": {"text": "배너 블록 (BANNER)과 CTA 블록 (CTA)", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-seed0154", "type": "BANNER", "data": {"title": "배너 블록 예시", "text": "안내·공지·주의 세 가지 종류가 있습니다. 페이지 안에서 독자의 주의를 환기할 때 쓰세요.", "label": "운영 기준 보기", "href": "/menu2/content-guidelines", "tone": "warning"}}, {"id": "b-seed0155", "type": "CTA", "data": {"title": "이제 직접 만들어 보세요", "text": "템플릿을 골라 블록을 쌓는 것만으로 이 페이지와 같은 구성을 만들 수 있습니다.", "label": "처음 시작하기", "href": "/menu3/getting-started"}}]}'::jsonb, tpl.id, 'MERGED', 1 FROM content, tpl
         RETURNING id, content_id
     )
SELECT revision.id FROM revision;

-- [가이드] 메뉴별 사용 가이드 (/menu3/menu-guide)
WITH node AS (SELECT id FROM cms_site_node WHERE path = 'menu3'),
     tpl AS (SELECT id FROM cms_content_type WHERE code = 'tpl-guide'),
     content AS (
         INSERT INTO cms_content (title, slug, metadata, service_status, version, published_at, site_node_id, content_type_id)
         SELECT '메뉴별 사용 가이드', 'menu-guide', '{"schemaVersion": 1, "page": {"meta": {"slug": "menu-guide", "language": "ko-KR", "region": "KR", "contentType": "ARTICLE", "category": "가이드", "tags": ["메뉴 가이드", "운영", "SUNSET CMS"], "status": "PUBLISHED", "author": "sunset", "readingTimeMinutes": 3, "wordCount": 555}, "seo": {"title": "메뉴별 사용 가이드 — 공개 메뉴와 관리자 메뉴", "description": "SUNSET CMS 공개 메뉴(소개·공지사항·가이드·FAQ·자료실)와 관리자 메뉴(콘텐츠·자산·결재·통계·설정)의 역할과 사용 순서를 안내합니다.", "keywords": ["메뉴 가이드", "운영", "SUNSET CMS"], "robots": "index,follow", "canonicalUrl": "", "focusKeyword": "메뉴 가이드", "secondaryKeywords": ["운영", "SUNSET CMS"], "ogImage": "/assets/62dbc494a600cec20354006eda8a10a0/og-sunset.svg", "ogTitle": "메뉴별 사용 가이드 — 공개 메뉴와 관리자 메뉴", "ogDescription": "SUNSET CMS 공개 메뉴(소개·공지사항·가이드·FAQ·자료실)와 관리자 메뉴(콘텐츠·자산·결재·통계·설정)의 역할과 사용 순서를 안내합니다."}, "social": {"openGraph": {"og:title": "메뉴별 사용 가이드 — 공개 메뉴와 관리자 메뉴", "og:description": "SUNSET CMS 공개 메뉴(소개·공지사항·가이드·FAQ·자료실)와 관리자 메뉴(콘텐츠·자산·결재·통계·설정)의 역할과 사용 순서를 안내합니다.", "og:type": "article", "og:url": "", "og:image": "/assets/62dbc494a600cec20354006eda8a10a0/og-sunset.svg", "og:image:width": 1200, "og:image:height": 630, "og:site_name": "SUNSET CMS", "og:locale": "ko_KR"}, "twitter": {"twitter:card": "summary_large_image", "twitter:title": "메뉴별 사용 가이드 — 공개 메뉴와 관리자 메뉴", "twitter:description": "SUNSET CMS 공개 메뉴(소개·공지사항·가이드·FAQ·자료실)와 관리자 메뉴(콘텐츠·자산·결재·통계·설정)의 역할과 사용 순서를 안내합니다.", "twitter:image": "/assets/62dbc494a600cec20354006eda8a10a0/og-sunset.svg", "twitter:site": "", "twitter:creator": ""}}, "geo": {"authorName": "sunset", "aiSummary": "SUNSET CMS 공개 메뉴는 소개, 공지사항, 가이드, FAQ, 자료실로 구성되고, 관리자 메뉴는 대시보드, 콘텐츠, 자산, 결재, 통계, 사이트 관리, 시스템 관리로 나뉩니다. 역할별 메뉴 권한 부여로 업무 범위만큼만 메뉴가 보입니다.", "faqSchema": [{"question": "메뉴가 보이지 않으면 어떻게 하나요?", "answer": "역할에 메뉴 권한이 부여되지 않은 경우입니다. 관리자에게 권한 부여 메뉴에서 해당 메뉴 접근을 요청하세요."}, {"question": "공개 메뉴 이름은 바꿀 수 있나요?", "answer": "사이트 노드에서 메뉴 이름과 순서를 바꿀 수 있습니다. 경로를 바꾸면 기존 링크가 깨질 수 있으니 공지와 함께 진행하세요."}, {"question": "새 메뉴를 추가하면 목록이 자동으로 생기나요?", "answer": "메뉴를 추가하고 콘텐츠를 배치하면 공개 사이트 목록과 상세 페이지가 메뉴 구조대로 자동으로 구성됩니다."}], "llm": {"aiKeyPoints": ["공개 메뉴 5종", "관리자 메뉴는 업무 흐름 순서", "메뉴별 권한 부여", "사이트 노드로 구조 관리"], "aiTopics": ["메뉴 가이드", "운영"], "aiEntities": ["SUNSET CMS"], "searchIntent": "메뉴 구조와 역할 파악", "audience": "운영 담당자와 관리자", "expertiseLevel": "입문", "contentFreshness": "최신"}}, "source": {"name": "sunset", "url": "https://github.com/devsunset/sunset-cms"}, "i18n": {"alternate": []}, "discovery": {"seriesId": "", "relatedSlugs": ["getting-started", "faq"], "recommendedSlugs": ["getting-started", "faq"], "navigation": {"prevSlug": "", "nextSlug": ""}}, "structuredData": {"@context": "https://schema.org", "@graph": []}}, "entities": ["SUNSET CMS"], "contentAnalysis": {"mainTopic": "메뉴 가이드", "subTopics": ["운영"], "semanticKeywords": ["메뉴 가이드", "운영", "SUNSET CMS"], "difficultyLevel": "입문", "sentiment": "중립", "contentScore": 0}, "analytics": {"source": "", "period": "", "searchClicks": 0, "searchImpressions": 0, "averagePosition": null, "ctr": null}, "blocks": [{"id": "b-seed0156", "type": "RICH_TEXT", "data": {"html": "<p>메뉴는 SUNSET CMS의 지도입니다. <strong>공개 메뉴</strong>는 독자가 보는 길이고, <strong>관리자 메뉴</strong>는 운영자가 일하는 순서입니다. 이 가이드에서는 두 지도를 나란히 놓고 각 메뉴에서 무엇을 하는지 안내합니다.</p>"}}, {"id": "b-seed0157", "type": "HEADING", "data": {"text": "공개 메뉴", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-seed0158", "type": "TABLE", "data": {"title": "공개 메뉴와 대표 콘텐츠", "rows": "메뉴 | 역할 | 운영 요령\n소개 | 서비스와 핵심 기능 소개 | 오래 유지되는 기준만 두고 자주 바뀌는 내용은 공지로 분리\n공지사항 | 오픈·변경·운영 기준 알림 | 적용 대상과 일정을 첫 문단에 명시\n가이드 | 메뉴별·단계별 사용법 | 단계 제목으로 목차가 자동 생성되게 작성\nFAQ | 자주 묻는 질문과 답변 | 질문 소제목과 답변 쌍으로 구조화\n자료실 | 서식·운영 문서·브랜드 자산 | 다운로드 파일과 설명을 함께 제공"}}, {"id": "b-seed0159", "type": "HEADING", "data": {"text": "관리자 메뉴", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-seed0162", "type": "LAYOUT_ROW", "data": {"ratio": "1:1", "gap": "md", "columns": {"left": [{"id": "b-seed0160", "type": "CARD", "data": {"title": "콘텐츠·자산", "text": "템플릿으로 글을 쓰고 이미지·파일 자산을 분류해 재사용합니다. 리비전과 버전 이력이 자동으로 남습니다.", "label": "", "href": ""}}], "right": [{"id": "b-seed0161", "type": "CARD", "data": {"title": "결재·통계", "text": "결재 대기 목록에서 승인·반려하고, 조회 통계와 GEO 점수로 발행 후 성과를 확인합니다.", "label": "", "href": ""}}]}, "children": [{"id": "b-seed0160", "type": "CARD", "data": {"title": "콘텐츠·자산", "text": "템플릿으로 글을 쓰고 이미지·파일 자산을 분류해 재사용합니다. 리비전과 버전 이력이 자동으로 남습니다.", "label": "", "href": ""}}, {"id": "b-seed0161", "type": "CARD", "data": {"title": "결재·통계", "text": "결재 대기 목록에서 승인·반려하고, 조회 통계와 GEO 점수로 발행 후 성과를 확인합니다.", "label": "", "href": ""}}]}}, {"id": "b-seed0165", "type": "LAYOUT_ROW", "data": {"ratio": "1:1", "gap": "md", "columns": {"left": [{"id": "b-seed0163", "type": "CARD", "data": {"title": "사이트 관리", "text": "배너·팝업, 태그, 작성자 프로필, 게시물 그룹 같은 기준 데이터를 관리합니다.", "label": "", "href": ""}}], "right": [{"id": "b-seed0164", "type": "CARD", "data": {"title": "시스템 관리", "text": "사용자·역할·메뉴 권한, 공통 코드, 캐시와 검색 인덱스를 운영합니다.", "label": "", "href": ""}}]}, "children": [{"id": "b-seed0163", "type": "CARD", "data": {"title": "사이트 관리", "text": "배너·팝업, 태그, 작성자 프로필, 게시물 그룹 같은 기준 데이터를 관리합니다.", "label": "", "href": ""}}, {"id": "b-seed0164", "type": "CARD", "data": {"title": "시스템 관리", "text": "사용자·역할·메뉴 권한, 공통 코드, 캐시와 검색 인덱스를 운영합니다.", "label": "", "href": ""}}]}}, {"id": "b-seed0301", "type": "HEADING", "data": {"text": "관리자 메뉴 전체 안내", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-seed0302", "type": "RICH_TEXT", "data": {"html": "<p>관리자 사이드바의 모든 메뉴를 그룹 순서대로 정리했습니다. 메뉴 이름과 경로, 그 메뉴에서 하는 일을 함께 적었으니 처음 로그인한 운영자도 이 표만 보고 원하는 화면을 찾을 수 있습니다.</p><p>권한이 없는 메뉴는 사이드바에 나타나지 않으며, 주소로 직접 접근해도 서버가 거부합니다.</p>"}}, {"id": "b-seed0303", "type": "HEADING", "data": {"text": "홈 메뉴", "level": 3, "align": "left", "variant": "default"}}, {"id": "b-seed0304", "type": "TABLE", "data": {"title": "홈 메뉴 목록", "rows": "메뉴 | 경로 | 하는 일\n대시보드 | /admin | 운영 핵심 지표(콘텐츠·자산·결재·사용자)를 한눈에 확인하고 오늘 처리할 일을 점검합니다."}}, {"id": "b-seed0305", "type": "HEADING", "data": {"text": "통계/데이터 메뉴", "level": 3, "align": "left", "variant": "default"}}, {"id": "b-seed0306", "type": "TABLE", "data": {"title": "통계/데이터 메뉴 목록", "rows": "메뉴 | 경로 | 하는 일\n콘텐츠 현황 통계 | /admin/stats/content | 발행 상태·유형·작성자별 콘텐츠 수와 추이를 조회합니다.\n콘텐츠 이용 통계 | /admin/stats/content-usage | 조회수와 이용 흐름으로 어떤 콘텐츠가 읽히는지 확인합니다.\n자산 활용 현황 | /admin/stats/assets | 자산 등록·활용 현황과 분류별 사용량을 조회합니다."}}, {"id": "b-seed0307", "type": "HEADING", "data": {"text": "콘텐츠 관리 메뉴", "level": 3, "align": "left", "variant": "default"}}, {"id": "b-seed0308", "type": "TABLE", "data": {"title": "콘텐츠 관리 메뉴 목록", "rows": "메뉴 | 경로 | 하는 일\n콘텐츠 작성 | /admin/content/contents | 템플릿과 블록으로 콘텐츠를 작성하고 리비전 이력을 관리합니다.\n콘텐츠 분류 관리 | /admin/content/taxonomy | 주제 분류(텍사너미) 노드를 만들고 콘텐츠 연결 기준을 정합니다.\n콘텐츠 유형 관리 | /admin/content/types | 기본 템플릿 등 콘텐츠 유형과 기본 블록 구성을 관리합니다.\n콘텐츠 발행·취소 관리 | /admin/content/deploy | 발행·발행 취소 신청을 결재하고 공개 상태를 확정합니다.\n결재라인 설정 | /admin/content/approvers | 발행 결재 단계와 결재자를 설정합니다."}}, {"id": "b-seed0309", "type": "HEADING", "data": {"text": "자산 관리 메뉴", "level": 3, "align": "left", "variant": "default"}}, {"id": "b-seed0310", "type": "TABLE", "data": {"title": "자산 관리 메뉴 목록", "rows": "메뉴 | 경로 | 하는 일\n자산 조회 | /admin/assets/list | 이미지·동영상·파일 자산을 분류·태그로 찾고 재사용합니다.\n삭제 관리 | /admin/assets/trash | 삭제된 자산을 복원하거나 영구 삭제합니다.\n자산 분류 관리 | /admin/assets/categories/manage | 자산 분류(카테고리) 트리를 만들고 자산 연결 기준을 정합니다."}}, {"id": "b-seed0311", "type": "HEADING", "data": {"text": "사이트 관리 메뉴", "level": 3, "align": "left", "variant": "default"}}, {"id": "b-seed0312", "type": "TABLE", "data": {"title": "사이트 관리 메뉴 목록", "rows": "메뉴 | 경로 | 하는 일\n게시물 관리 | /admin/site/posts | 공개 게시물과 게시물 그룹을 관리합니다.\n팝업 관리 | /admin/site/popups | 공개 사이트 팝업의 노출 위치·기간·우선순위를 관리합니다.\n배너 관리 | /admin/site/banners | 홈·공통 상단 등 위치별 배너를 관리합니다.\n태그 관리 | /admin/site/tags | 콘텐츠 태그 기준 데이터를 정리합니다.\n작성자 관리 | /admin/site/authors | 작성자 프로필(표시 이름·소속·프로필 이미지)을 관리합니다.\nSEO/GEO 메타 설정 | /admin/site/seo-geo-settings | 검색·AI 인용에 쓰이는 사이트 공통 메타 기준을 설정합니다.\nGEO 관리 | /admin/geo | 콘텐츠별 GEO 점수와 AI 인용 준비 상태를 평가·점검합니다.\nGEO 인용 추적 | /admin/geo?tab=citation | 질의 세트별 AI 인용 기록과 추이를 추적합니다.\nGEO AI 글쓰기 | /admin/geo?tab=ai | AI 글쓰기 보조로 GEO 메타와 본문 초안을 작성합니다.\n캐시 운영 | /admin/site/cache | 공개 콘텐츠 캐시를 무효화하고 캐시 운영 작업을 수행합니다.\n검색 운영 | /admin/site/search-index | 공개 검색 인덱스를 재색인하고 색인 이력을 확인합니다."}}, {"id": "b-seed0313", "type": "HEADING", "data": {"text": "시스템 관리 메뉴", "level": 3, "align": "left", "variant": "default"}}, {"id": "b-seed0314", "type": "TABLE", "data": {"title": "시스템 관리 메뉴 목록", "rows": "메뉴 | 경로 | 하는 일\n사용자 관리 | /admin/system/users | 관리자 계정과 역할, 계정 상태를 관리합니다.\n계정 신청 관리 | /admin/system/requests | 계정 신청을 검토해 승인하거나 반려합니다.\n권한 관리 | /admin/system/rbac/menus | 역할별 메뉴 접근과 실행 권한을 부여합니다.\n공통코드 관리 | /admin/system/code | 테넌트 그룹 등 공통코드 기준 데이터를 관리합니다.\n인박스 템플릿 관리 | /admin/system/templates | 알림(인박스) 메시지 템플릿을 관리합니다.\n그룹(테넌트) 관리 | /admin/system/groups | 테넌트 그룹과 소속 사용자를 관리합니다."}}, {"id": "b-seed0315", "type": "HEADING", "data": {"text": "로그 관리 메뉴", "level": 3, "align": "left", "variant": "default"}}, {"id": "b-seed0316", "type": "TABLE", "data": {"title": "로그 관리 메뉴 목록", "rows": "메뉴 | 경로 | 하는 일\n접근 로그 조회 | /admin/logs/access | 관리자·공개 사이트 접근 기록을 조회합니다.\n작업 로그 조회 | /admin/logs/audit-logs | 등록·수정·삭제 등 작업 이력을 조회합니다.\n다운로드 사유 관리 | /admin/logs/export-download-logs | 엑셀·파일 다운로드 사유와 기록을 관리합니다."}}, {"id": "b-seed0317", "type": "HEADING", "data": {"text": "인박스 메뉴", "level": 3, "align": "left", "variant": "default"}}, {"id": "b-seed0318", "type": "TABLE", "data": {"title": "인박스 메뉴 목록", "rows": "메뉴 | 경로 | 하는 일\n인박스 조회 | /admin/notifications | 결재 요청 등 나에게 도착한 알림을 확인합니다."}}, {"id": "b-seed0166", "type": "HEADING", "data": {"text": "메뉴 권한이 정하는 것", "level": 2, "align": "left", "variant": "default"}}, {"id": "b-seed0167", "type": "RICH_TEXT", "data": {"html": "<p>관리자 메뉴는 역할별 권한 부여에 따라 보이기와 실행 가능 여부가 달라집니다. 작성자에게는 콘텐츠 작성 메뉴만, 검수자에게는 결재 메뉴까지, 관리자에게는 시스템 메뉴까지 여는 식입니다. 권한이 없는 메뉴는 화면에 나타나지 않고, 주소로 직접 접근해도 서버가 거부합니다.</p>"}}, {"id": "b-seed0168", "type": "ACCORDION", "data": {"items": "새 메뉴를 추가할 수 있나요? | 사이트 노드에서 공개 메뉴를 추가하고 콘텐츠를 배치하면 목록과 상세가 자동으로 구성됩니다. 관리자 사이드바 메뉴는 권한 코드와 함께 등록합니다.\n메뉴 순서를 바꾸면 링크가 깨지나요? | 순서 변경은 링크에 영향을 주지 않습니다. 경로(슬러그)를 바꿀 때만 기존 링크가 깨지므로 공지와 함께 진행하세요.\n배너는 어느 메뉴에서 관리하나요? | 사이트 관리의 배너 메뉴에서 HOME_TOP(홈 상단), COMMON_TOP(공통 상단) 슬롯별로 등록합니다."}}, {"id": "b-seed0169", "type": "LIST", "data": {"style": "number", "items": "대시보드에서 오늘 처리할 일을 확인합니다\n콘텐츠 메뉴에서 작성·수정하고 결재를 요청합니다\n결재 메뉴에서 승인과 발행 상태를 확인합니다\n통계 메뉴에서 조회와 GEO 성과를 점검합니다\n사이트·시스템 관리에서 기준 데이터와 권한을 다듬습니다"}}, {"id": "b-seed0170", "type": "CTA", "data": {"title": "메뉴를 익혔다면 첫 발행을 해 보세요", "text": "로그인부터 발행까지의 전체 흐름을 단계별로 안내합니다.", "label": "처음 시작하기", "href": "/menu3/getting-started"}}]}'::jsonb, 'PUBLISHED', 1, NOW(), node.id, tpl.id FROM node, tpl
         RETURNING id
     ),
     revision AS (
         INSERT INTO cms_content_revision (content_id, title, slug, metadata, content_type_id, workflow_status, version)
         SELECT content.id, '메뉴별 사용 가이드', 'menu-guide', '{"schemaVersion": 1, "page": {"meta": {"slug": "menu-guide", "language": "ko-KR", "region": "KR", "contentType": "ARTICLE", "category": "가이드", "tags": ["메뉴 가이드", "운영", "SUNSET CMS"], "status": "PUBLISHED", "author": "sunset", "readingTimeMinutes": 3, "wordCount": 555}, "seo": {"title": "메뉴별 사용 가이드 — 공개 메뉴와 관리자 메뉴", "description": "SUNSET CMS 공개 메뉴(소개·공지사항·가이드·FAQ·자료실)와 관리자 메뉴(콘텐츠·자산·결재·통계·설정)의 역할과 사용 순서를 안내합니다.", "keywords": ["메뉴 가이드", "운영", "SUNSET CMS"], "robots": "index,follow", "canonicalUrl": "", "focusKeyword": "메뉴 가이드", "secondaryKeywords": ["운영", "SUNSET CMS"], "ogImage": "/assets/62dbc494a600cec20354006eda8a10a0/og-sunset.svg", "ogTitle": "메뉴별 사용 가이드 — 공개 메뉴와 관리자 메뉴", "ogDescription": "SUNSET CMS 공개 메뉴(소개·공지사항·가이드·FAQ·자료실)와 관리자 메뉴(콘텐츠·자산·결재·통계·설정)의 역할과 사용 순서를 안내합니다."}, "social": {"openGraph": {"og:title": "메뉴별 사용 가이드 — 공개 메뉴와 관리자 메뉴", "og:description": "SUNSET CMS 공개 메뉴(소개·공지사항·가이드·FAQ·자료실)와 관리자 메뉴(콘텐츠·자산·결재·통계·설정)의 역할과 사용 순서를 안내합니다.", "og:type": "article", "og:url": "", "og:image": "/assets/62dbc494a600cec20354006eda8a10a0/og-sunset.svg", "og:image:width": 1200, "og:image:height": 630, "og:site_name": "SUNSET CMS", "og:locale": "ko_KR"}, "twitter": {"twitter:card": "summary_large_image", "twitter:title": "메뉴별 사용 가이드 — 공개 메뉴와 관리자 메뉴", "twitter:description": "SUNSET CMS 공개 메뉴(소개·공지사항·가이드·FAQ·자료실)와 관리자 메뉴(콘텐츠·자산·결재·통계·설정)의 역할과 사용 순서를 안내합니다.", "twitter:image": "/assets/62dbc494a600cec20354006eda8a10a0/og-sunset.svg", "twitter:site": "", "twitter:creator": ""}}, "geo": {"authorName": "sunset", "aiSummary": "SUNSET CMS 공개 메뉴는 소개, 공지사항, 가이드, FAQ, 자료실로 구성되고, 관리자 메뉴는 대시보드, 콘텐츠, 자산, 결재, 통계, 사이트 관리, 시스템 관리로 나뉩니다. 역할별 메뉴 권한 부여로 업무 범위만큼만 메뉴가 보입니다.", "faqSchema": [{"question": "메뉴가 보이지 않으면 어떻게 하나요?", "answer": "역할에 메뉴 권한이 부여되지 않은 경우입니다. 관리자에게 권한 부여 메뉴에서 해당 메뉴 접근을 요청하세요."}, {"question": "공개 메뉴 이름은 바꿀 수 있나요?", "answer": "사이트 노드에서 메뉴 이름과 순서를 바꿀 수 있습니다. 경로를 바꾸면 기존 링크가 깨질 수 있으니 공지와 함께 진행하세요."}, {"question": "새 메뉴를 추가하면 목록이 자동으로 생기나요?", "answer": "메뉴를 추가하고 콘텐츠를 배치하면 공개 사이트 목록과 상세 페이지가 메뉴 구조대로 자동으로 구성됩니다."}], "llm": {"aiKeyPoints": ["공개 메뉴 5종", "관리자 메뉴는 업무 흐름 순서", "메뉴별 권한 부여", "사이트 노드로 구조 관리"], "aiTopics": ["메뉴 가이드", "운영"], "aiEntities": ["SUNSET CMS"], "searchIntent": "메뉴 구조와 역할 파악", "audience": "운영 담당자와 관리자", "expertiseLevel": "입문", "contentFreshness": "최신"}}, "source": {"name": "sunset", "url": "https://github.com/devsunset/sunset-cms"}, "i18n": {"alternate": []}, "discovery": {"seriesId": "", "relatedSlugs": ["getting-started", "faq"], "recommendedSlugs": ["getting-started", "faq"], "navigation": {"prevSlug": "", "nextSlug": ""}}, "structuredData": {"@context": "https://schema.org", "@graph": []}}, "entities": ["SUNSET CMS"], "contentAnalysis": {"mainTopic": "메뉴 가이드", "subTopics": ["운영"], "semanticKeywords": ["메뉴 가이드", "운영", "SUNSET CMS"], "difficultyLevel": "입문", "sentiment": "중립", "contentScore": 0}, "analytics": {"source": "", "period": "", "searchClicks": 0, "searchImpressions": 0, "averagePosition": null, "ctr": null}, "blocks": [{"id": "b-seed0156", "type": "RICH_TEXT", "data": {"html": "<p>메뉴는 SUNSET CMS의 지도입니다. <strong>공개 메뉴</strong>는 독자가 보는 길이고, <strong>관리자 메뉴</strong>는 운영자가 일하는 순서입니다. 이 가이드에서는 두 지도를 나란히 놓고 각 메뉴에서 무엇을 하는지 안내합니다.</p>"}}, {"id": "b-seed0157", "type": "HEADING", "data": {"text": "공개 메뉴", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-seed0158", "type": "TABLE", "data": {"title": "공개 메뉴와 대표 콘텐츠", "rows": "메뉴 | 역할 | 운영 요령\n소개 | 서비스와 핵심 기능 소개 | 오래 유지되는 기준만 두고 자주 바뀌는 내용은 공지로 분리\n공지사항 | 오픈·변경·운영 기준 알림 | 적용 대상과 일정을 첫 문단에 명시\n가이드 | 메뉴별·단계별 사용법 | 단계 제목으로 목차가 자동 생성되게 작성\nFAQ | 자주 묻는 질문과 답변 | 질문 소제목과 답변 쌍으로 구조화\n자료실 | 서식·운영 문서·브랜드 자산 | 다운로드 파일과 설명을 함께 제공"}}, {"id": "b-seed0159", "type": "HEADING", "data": {"text": "관리자 메뉴", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-seed0162", "type": "LAYOUT_ROW", "data": {"ratio": "1:1", "gap": "md", "columns": {"left": [{"id": "b-seed0160", "type": "CARD", "data": {"title": "콘텐츠·자산", "text": "템플릿으로 글을 쓰고 이미지·파일 자산을 분류해 재사용합니다. 리비전과 버전 이력이 자동으로 남습니다.", "label": "", "href": ""}}], "right": [{"id": "b-seed0161", "type": "CARD", "data": {"title": "결재·통계", "text": "결재 대기 목록에서 승인·반려하고, 조회 통계와 GEO 점수로 발행 후 성과를 확인합니다.", "label": "", "href": ""}}]}, "children": [{"id": "b-seed0160", "type": "CARD", "data": {"title": "콘텐츠·자산", "text": "템플릿으로 글을 쓰고 이미지·파일 자산을 분류해 재사용합니다. 리비전과 버전 이력이 자동으로 남습니다.", "label": "", "href": ""}}, {"id": "b-seed0161", "type": "CARD", "data": {"title": "결재·통계", "text": "결재 대기 목록에서 승인·반려하고, 조회 통계와 GEO 점수로 발행 후 성과를 확인합니다.", "label": "", "href": ""}}]}}, {"id": "b-seed0165", "type": "LAYOUT_ROW", "data": {"ratio": "1:1", "gap": "md", "columns": {"left": [{"id": "b-seed0163", "type": "CARD", "data": {"title": "사이트 관리", "text": "배너·팝업, 태그, 작성자 프로필, 게시물 그룹 같은 기준 데이터를 관리합니다.", "label": "", "href": ""}}], "right": [{"id": "b-seed0164", "type": "CARD", "data": {"title": "시스템 관리", "text": "사용자·역할·메뉴 권한, 공통 코드, 캐시와 검색 인덱스를 운영합니다.", "label": "", "href": ""}}]}, "children": [{"id": "b-seed0163", "type": "CARD", "data": {"title": "사이트 관리", "text": "배너·팝업, 태그, 작성자 프로필, 게시물 그룹 같은 기준 데이터를 관리합니다.", "label": "", "href": ""}}, {"id": "b-seed0164", "type": "CARD", "data": {"title": "시스템 관리", "text": "사용자·역할·메뉴 권한, 공통 코드, 캐시와 검색 인덱스를 운영합니다.", "label": "", "href": ""}}]}}, {"id": "b-seed0301", "type": "HEADING", "data": {"text": "관리자 메뉴 전체 안내", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-seed0302", "type": "RICH_TEXT", "data": {"html": "<p>관리자 사이드바의 모든 메뉴를 그룹 순서대로 정리했습니다. 메뉴 이름과 경로, 그 메뉴에서 하는 일을 함께 적었으니 처음 로그인한 운영자도 이 표만 보고 원하는 화면을 찾을 수 있습니다.</p><p>권한이 없는 메뉴는 사이드바에 나타나지 않으며, 주소로 직접 접근해도 서버가 거부합니다.</p>"}}, {"id": "b-seed0303", "type": "HEADING", "data": {"text": "홈 메뉴", "level": 3, "align": "left", "variant": "default"}}, {"id": "b-seed0304", "type": "TABLE", "data": {"title": "홈 메뉴 목록", "rows": "메뉴 | 경로 | 하는 일\n대시보드 | /admin | 운영 핵심 지표(콘텐츠·자산·결재·사용자)를 한눈에 확인하고 오늘 처리할 일을 점검합니다."}}, {"id": "b-seed0305", "type": "HEADING", "data": {"text": "통계/데이터 메뉴", "level": 3, "align": "left", "variant": "default"}}, {"id": "b-seed0306", "type": "TABLE", "data": {"title": "통계/데이터 메뉴 목록", "rows": "메뉴 | 경로 | 하는 일\n콘텐츠 현황 통계 | /admin/stats/content | 발행 상태·유형·작성자별 콘텐츠 수와 추이를 조회합니다.\n콘텐츠 이용 통계 | /admin/stats/content-usage | 조회수와 이용 흐름으로 어떤 콘텐츠가 읽히는지 확인합니다.\n자산 활용 현황 | /admin/stats/assets | 자산 등록·활용 현황과 분류별 사용량을 조회합니다."}}, {"id": "b-seed0307", "type": "HEADING", "data": {"text": "콘텐츠 관리 메뉴", "level": 3, "align": "left", "variant": "default"}}, {"id": "b-seed0308", "type": "TABLE", "data": {"title": "콘텐츠 관리 메뉴 목록", "rows": "메뉴 | 경로 | 하는 일\n콘텐츠 작성 | /admin/content/contents | 템플릿과 블록으로 콘텐츠를 작성하고 리비전 이력을 관리합니다.\n콘텐츠 분류 관리 | /admin/content/taxonomy | 주제 분류(텍사너미) 노드를 만들고 콘텐츠 연결 기준을 정합니다.\n콘텐츠 유형 관리 | /admin/content/types | 기본 템플릿 등 콘텐츠 유형과 기본 블록 구성을 관리합니다.\n콘텐츠 발행·취소 관리 | /admin/content/deploy | 발행·발행 취소 신청을 결재하고 공개 상태를 확정합니다.\n결재라인 설정 | /admin/content/approvers | 발행 결재 단계와 결재자를 설정합니다."}}, {"id": "b-seed0309", "type": "HEADING", "data": {"text": "자산 관리 메뉴", "level": 3, "align": "left", "variant": "default"}}, {"id": "b-seed0310", "type": "TABLE", "data": {"title": "자산 관리 메뉴 목록", "rows": "메뉴 | 경로 | 하는 일\n자산 조회 | /admin/assets/list | 이미지·동영상·파일 자산을 분류·태그로 찾고 재사용합니다.\n삭제 관리 | /admin/assets/trash | 삭제된 자산을 복원하거나 영구 삭제합니다.\n자산 분류 관리 | /admin/assets/categories/manage | 자산 분류(카테고리) 트리를 만들고 자산 연결 기준을 정합니다."}}, {"id": "b-seed0311", "type": "HEADING", "data": {"text": "사이트 관리 메뉴", "level": 3, "align": "left", "variant": "default"}}, {"id": "b-seed0312", "type": "TABLE", "data": {"title": "사이트 관리 메뉴 목록", "rows": "메뉴 | 경로 | 하는 일\n게시물 관리 | /admin/site/posts | 공개 게시물과 게시물 그룹을 관리합니다.\n팝업 관리 | /admin/site/popups | 공개 사이트 팝업의 노출 위치·기간·우선순위를 관리합니다.\n배너 관리 | /admin/site/banners | 홈·공통 상단 등 위치별 배너를 관리합니다.\n태그 관리 | /admin/site/tags | 콘텐츠 태그 기준 데이터를 정리합니다.\n작성자 관리 | /admin/site/authors | 작성자 프로필(표시 이름·소속·프로필 이미지)을 관리합니다.\nSEO/GEO 메타 설정 | /admin/site/seo-geo-settings | 검색·AI 인용에 쓰이는 사이트 공통 메타 기준을 설정합니다.\nGEO 관리 | /admin/geo | 콘텐츠별 GEO 점수와 AI 인용 준비 상태를 평가·점검합니다.\nGEO 인용 추적 | /admin/geo?tab=citation | 질의 세트별 AI 인용 기록과 추이를 추적합니다.\nGEO AI 글쓰기 | /admin/geo?tab=ai | AI 글쓰기 보조로 GEO 메타와 본문 초안을 작성합니다.\n캐시 운영 | /admin/site/cache | 공개 콘텐츠 캐시를 무효화하고 캐시 운영 작업을 수행합니다.\n검색 운영 | /admin/site/search-index | 공개 검색 인덱스를 재색인하고 색인 이력을 확인합니다."}}, {"id": "b-seed0313", "type": "HEADING", "data": {"text": "시스템 관리 메뉴", "level": 3, "align": "left", "variant": "default"}}, {"id": "b-seed0314", "type": "TABLE", "data": {"title": "시스템 관리 메뉴 목록", "rows": "메뉴 | 경로 | 하는 일\n사용자 관리 | /admin/system/users | 관리자 계정과 역할, 계정 상태를 관리합니다.\n계정 신청 관리 | /admin/system/requests | 계정 신청을 검토해 승인하거나 반려합니다.\n권한 관리 | /admin/system/rbac/menus | 역할별 메뉴 접근과 실행 권한을 부여합니다.\n공통코드 관리 | /admin/system/code | 테넌트 그룹 등 공통코드 기준 데이터를 관리합니다.\n인박스 템플릿 관리 | /admin/system/templates | 알림(인박스) 메시지 템플릿을 관리합니다.\n그룹(테넌트) 관리 | /admin/system/groups | 테넌트 그룹과 소속 사용자를 관리합니다."}}, {"id": "b-seed0315", "type": "HEADING", "data": {"text": "로그 관리 메뉴", "level": 3, "align": "left", "variant": "default"}}, {"id": "b-seed0316", "type": "TABLE", "data": {"title": "로그 관리 메뉴 목록", "rows": "메뉴 | 경로 | 하는 일\n접근 로그 조회 | /admin/logs/access | 관리자·공개 사이트 접근 기록을 조회합니다.\n작업 로그 조회 | /admin/logs/audit-logs | 등록·수정·삭제 등 작업 이력을 조회합니다.\n다운로드 사유 관리 | /admin/logs/export-download-logs | 엑셀·파일 다운로드 사유와 기록을 관리합니다."}}, {"id": "b-seed0317", "type": "HEADING", "data": {"text": "인박스 메뉴", "level": 3, "align": "left", "variant": "default"}}, {"id": "b-seed0318", "type": "TABLE", "data": {"title": "인박스 메뉴 목록", "rows": "메뉴 | 경로 | 하는 일\n인박스 조회 | /admin/notifications | 결재 요청 등 나에게 도착한 알림을 확인합니다."}}, {"id": "b-seed0166", "type": "HEADING", "data": {"text": "메뉴 권한이 정하는 것", "level": 2, "align": "left", "variant": "default"}}, {"id": "b-seed0167", "type": "RICH_TEXT", "data": {"html": "<p>관리자 메뉴는 역할별 권한 부여에 따라 보이기와 실행 가능 여부가 달라집니다. 작성자에게는 콘텐츠 작성 메뉴만, 검수자에게는 결재 메뉴까지, 관리자에게는 시스템 메뉴까지 여는 식입니다. 권한이 없는 메뉴는 화면에 나타나지 않고, 주소로 직접 접근해도 서버가 거부합니다.</p>"}}, {"id": "b-seed0168", "type": "ACCORDION", "data": {"items": "새 메뉴를 추가할 수 있나요? | 사이트 노드에서 공개 메뉴를 추가하고 콘텐츠를 배치하면 목록과 상세가 자동으로 구성됩니다. 관리자 사이드바 메뉴는 권한 코드와 함께 등록합니다.\n메뉴 순서를 바꾸면 링크가 깨지나요? | 순서 변경은 링크에 영향을 주지 않습니다. 경로(슬러그)를 바꿀 때만 기존 링크가 깨지므로 공지와 함께 진행하세요.\n배너는 어느 메뉴에서 관리하나요? | 사이트 관리의 배너 메뉴에서 HOME_TOP(홈 상단), COMMON_TOP(공통 상단) 슬롯별로 등록합니다."}}, {"id": "b-seed0169", "type": "LIST", "data": {"style": "number", "items": "대시보드에서 오늘 처리할 일을 확인합니다\n콘텐츠 메뉴에서 작성·수정하고 결재를 요청합니다\n결재 메뉴에서 승인과 발행 상태를 확인합니다\n통계 메뉴에서 조회와 GEO 성과를 점검합니다\n사이트·시스템 관리에서 기준 데이터와 권한을 다듬습니다"}}, {"id": "b-seed0170", "type": "CTA", "data": {"title": "메뉴를 익혔다면 첫 발행을 해 보세요", "text": "로그인부터 발행까지의 전체 흐름을 단계별로 안내합니다.", "label": "처음 시작하기", "href": "/menu3/getting-started"}}]}'::jsonb, tpl.id, 'MERGED', 1 FROM content, tpl
         RETURNING id, content_id
     )
SELECT revision.id FROM revision;

-- [FAQ] 자주 묻는 질문 (/menu4/faq)
WITH node AS (SELECT id FROM cms_site_node WHERE path = 'menu4'),
     tpl AS (SELECT id FROM cms_content_type WHERE code = 'tpl-faq'),
     content AS (
         INSERT INTO cms_content (title, slug, metadata, service_status, version, published_at, site_node_id, content_type_id)
         SELECT '자주 묻는 질문', 'faq', '{"schemaVersion": 1, "page": {"meta": {"slug": "faq", "language": "ko-KR", "region": "KR", "contentType": "FAQ", "category": "FAQ", "tags": ["FAQ", "자주 묻는 질문", "이용 안내"], "status": "PUBLISHED", "author": "sunset", "readingTimeMinutes": 3, "wordCount": 617}, "seo": {"title": "자주 묻는 질문 — SUNSET CMS 이용 안내", "description": "로그인, 메뉴 권한, 템플릿과 블록, 결재와 발행, 이미지 등록, SEO·GEO, 통계까지 SUNSET CMS 이용 중 자주 묻는 질문과 답변을 모았습니다.", "keywords": ["FAQ", "자주 묻는 질문", "이용 안내"], "robots": "index,follow", "canonicalUrl": "", "focusKeyword": "FAQ", "secondaryKeywords": ["자주 묻는 질문", "이용 안내"], "ogImage": "/assets/62dbc494a600cec20354006eda8a10a0/og-sunset.svg", "ogTitle": "자주 묻는 질문 — SUNSET CMS 이용 안내", "ogDescription": "로그인, 메뉴 권한, 템플릿과 블록, 결재와 발행, 이미지 등록, SEO·GEO, 통계까지 SUNSET CMS 이용 중 자주 묻는 질문과 답변을 모았습니다."}, "social": {"openGraph": {"og:title": "자주 묻는 질문 — SUNSET CMS 이용 안내", "og:description": "로그인, 메뉴 권한, 템플릿과 블록, 결재와 발행, 이미지 등록, SEO·GEO, 통계까지 SUNSET CMS 이용 중 자주 묻는 질문과 답변을 모았습니다.", "og:type": "article", "og:url": "", "og:image": "/assets/62dbc494a600cec20354006eda8a10a0/og-sunset.svg", "og:image:width": 1200, "og:image:height": 630, "og:site_name": "SUNSET CMS", "og:locale": "ko_KR"}, "twitter": {"twitter:card": "summary_large_image", "twitter:title": "자주 묻는 질문 — SUNSET CMS 이용 안내", "twitter:description": "로그인, 메뉴 권한, 템플릿과 블록, 결재와 발행, 이미지 등록, SEO·GEO, 통계까지 SUNSET CMS 이용 중 자주 묻는 질문과 답변을 모았습니다.", "twitter:image": "/assets/62dbc494a600cec20354006eda8a10a0/og-sunset.svg", "twitter:site": "", "twitter:creator": ""}}, "geo": {"authorName": "sunset", "aiSummary": "SUNSET CMS FAQ는 로그인, 메뉴 권한, 템플릿과 블록 작성, 결재와 발행, 이미지 등록, SEO·GEO 메타, 통계 확인 방법을 다룹니다. 해결되지 않으면 가이드 메뉴의 단계별 문서를 확인하세요.", "faqSchema": [{"question": "로그인이 안 되면 어떻게 하나요?", "answer": "계정 잠금 여부를 확인하고, 최초 관리자라면 첫 로그인 비밀번호 변경 절차를 마쳤는지 확인하세요. 계속 실패하면 관리자에게 비밀번호 초기화를 요청합니다."}, {"question": "메뉴가 보이지 않는 이유는 무엇인가요?", "answer": "역할에 해당 메뉴 권한이 부여되지 않았기 때문입니다. 관리자가 권한 부여 메뉴에서 접근을 열어야 합니다."}, {"question": "이미지는 어떻게 등록하나요?", "answer": "자산 관리에 업로드해 분류와 대체 텍스트를 지정한 뒤 이미지 블록에서 선택합니다. 외부 핫링크는 사용하지 않습니다."}], "llm": {"aiKeyPoints": ["로그인과 계정 잠금", "메뉴 권한 부여", "결재 후 발행", "SEO·GEO 등록"], "aiTopics": ["FAQ", "이용 안내"], "aiEntities": ["SUNSET CMS"], "searchIntent": "이용 중 문제 해결", "audience": "모든 이용자", "expertiseLevel": "입문", "contentFreshness": "최신"}}, "source": {"name": "sunset", "url": "https://github.com/devsunset/sunset-cms"}, "i18n": {"alternate": []}, "discovery": {"seriesId": "", "relatedSlugs": ["getting-started", "menu-guide"], "recommendedSlugs": ["getting-started", "menu-guide"], "navigation": {"prevSlug": "", "nextSlug": ""}}, "structuredData": {"@context": "https://schema.org", "@graph": []}}, "entities": ["SUNSET CMS"], "contentAnalysis": {"mainTopic": "FAQ", "subTopics": ["이용 안내"], "semanticKeywords": ["FAQ", "자주 묻는 질문", "이용 안내"], "difficultyLevel": "입문", "sentiment": "중립", "contentScore": 0}, "analytics": {"source": "", "period": "", "searchClicks": 0, "searchImpressions": 0, "averagePosition": null, "ctr": null}, "blocks": [{"id": "b-seed0171", "type": "BANNER", "data": {"title": "답을 찾지 못하셨나요?", "text": "가이드 메뉴의 단계별 문서를 먼저 확인하고, 그래도 해결되지 않으면 운영 담당자에게 페이지 주소와 발생 시각을 함께 알려 주세요.", "label": "가이드 보기", "href": "/menu3", "tone": "info"}}, {"id": "b-seed0172", "type": "RICH_TEXT", "data": {"html": "<p>SUNSET CMS를 이용하면서 자주 묻는 질문을 모았습니다. 질문을 눌러 답변을 펼쳐 보세요. 각 답변에는 관련 가이드로 이어지는 단서가 함께 들어 있습니다.</p>"}}, {"id": "b-seed0173", "type": "ACCORDION", "data": {"items": "빠른 확인: 발행은 누가 승인하나요? | 결재 라인에 지정된 검수자·편집자가 승인해야 발행됩니다. 작성자는 결재 요청까지 담당합니다.\n빠른 확인: 태그는 몇 개까지 붙일 수 있나요? | 상세 화면에는 최대 6개까지 표시됩니다. 태그 기준 데이터에 등록된 용어를 사용하세요."}}, {"id": "b-seed0174", "type": "HEADING", "data": {"text": "질문: 로그인이 안 되면 어떻게 하나요?", "level": 3, "align": "left", "variant": "accent"}}, {"id": "b-seed0175", "type": "RICH_TEXT", "data": {"html": "<p>비밀번호를 여러 번 틀리면 계정이 잠길 수 있습니다. 최초 관리자는 첫 로그인 때 비밀번호 변경을 마쳐야 하며, 변경 전에는 다른 메뉴로 이동할 수 없습니다.</p><p>계속 실패하면 관리자에게 계정 잠금 해제와 비밀번호 초기화를 요청하세요. 초기화 후에도 첫 로그인 비밀번호 변경이 다시 강제됩니다.</p>"}}, {"id": "b-seed0176", "type": "HEADING", "data": {"text": "질문: 메뉴가 보이지 않는 이유는 무엇인가요?", "level": 3, "align": "left", "variant": "accent"}}, {"id": "b-seed0177", "type": "RICH_TEXT", "data": {"html": "<p>관리자 메뉴는 역할별 권한 부여에 따라 표시됩니다. 권한이 없는 메뉴는 사이드바에 나타나지 않고, 주소로 직접 접근해도 서버가 거부합니다.</p><p>업무에 필요한 메뉴가 보이지 않으면 관리자에게 권한 부여를 요청하세요. 통계처럼 조회만 필요한 메뉴는 조회 권한만 여는 것이 안전합니다.</p>"}}, {"id": "b-seed0178", "type": "HEADING", "data": {"text": "질문: 어떤 템플릿으로 글을 써야 하나요?", "level": 3, "align": "left", "variant": "accent"}}, {"id": "b-seed0179", "type": "RICH_TEXT", "data": {"html": "<p>소식·칼럼은 기본 글, 오래 유지되는 안내는 일반 페이지, 공지는 공지, 질문·답변은 FAQ, 단계별 설명은 가이드 템플릿을 고르세요.</p><p>템플릿이 배치한 블록 서식을 채우는 것만으로 일관된 구조의 글이 됩니다. 자세한 선택 기준은 ''기본 템플릿으로 글쓰기'' 가이드를 확인하세요.</p>"}}, {"id": "b-seed0180", "type": "HEADING", "data": {"text": "질문: 블록은 몇 종이고 어떻게 조합하나요?", "level": 3, "align": "left", "variant": "accent"}}, {"id": "b-seed0181", "type": "RICH_TEXT", "data": {"html": "<p>제목·본문·이미지·레이아웃·인용의 핵심 블록 5종과 갤러리·동영상·표·목록·CTA·카드·아코디언·탭·구분선·코드·파일 다운로드·배너의 심플 블록 12종, 모두 17종을 제공합니다.</p><p>''블록 컴포넌트 사용 가이드''에서 각 블록의 실제 표시 모습을 보고 조합을 참고하세요.</p>"}}, {"id": "b-seed0182", "type": "HEADING", "data": {"text": "질문: 발행은 어떤 절차를 거치나요?", "level": 3, "align": "left", "variant": "accent"}}, {"id": "b-seed0183", "type": "RICH_TEXT", "data": {"html": "<p>작성한 콘텐츠는 리비전으로 저장되고, 결재 요청을 보내면 결재 라인의 승인자가 단계별로 검토합니다. 모든 승인이 끝나면 즉시 발행하거나 예약 시각에 공개할 수 있습니다. 반려되면 사유와 함께 작성자에게 돌아가고, 공개 페이지에는 승인된 리비전만 반영됩니다.</p>"}}, {"id": "b-seed0184", "type": "HEADING", "data": {"text": "질문: 이미지는 어떻게 등록하나요?", "level": 3, "align": "left", "variant": "accent"}}, {"id": "b-seed0185", "type": "RICH_TEXT", "data": {"html": "<p>자산 관리에 이미지를 업로드하고 분류와 대체 텍스트를 지정한 뒤, 이미지 블록에서 선택합니다. 웹용과 모바일용 이미지를 따로 지정할 수 있습니다.</p><p>외부 주소 핫링크는 원본이 사라지면 깨진 이미지가 되므로 사용하지 않습니다. 기본 콘텐츠의 이미지는 저장소 안의 자체 제작 에셋을 참조합니다.</p>"}}, {"id": "b-seed0186", "type": "HEADING", "data": {"text": "질문: SEO와 GEO는 무엇이 다른가요?", "level": 3, "align": "left", "variant": "accent"}}, {"id": "b-seed0187", "type": "RICH_TEXT", "data": {"html": "<p>SEO는 검색 결과 노출을 위한 제목·설명·키워드 최적화이고, GEO는 AI 검색 서비스가 콘텐츠를 인용하도록 AI 요약·FAQ·핵심 포인트와 JSON-LD 구조화 데이터를 갖추는 최적화입니다.</p><p>SUNSET CMS는 페이지 속성에서 두 가지를 함께 등록하고 GEO 점수로 수준을 확인할 수 있습니다.</p>"}}, {"id": "b-seed0188", "type": "HEADING", "data": {"text": "질문: 조회 통계와 AI 인용은 어디서 확인하나요?", "level": 3, "align": "left", "variant": "accent"}}, {"id": "b-seed0189", "type": "RICH_TEXT", "data": {"html": "<p>통계 메뉴에서 콘텐츠별 조회수와 기간별 추이를 확인합니다. GEO 메뉴에서는 점수 이력과 AI 인용 기록을 질의 세트 단위로 추적할 수 있습니다. 발행 후에도 이 지표를 보며 제목과 리드 문단, FAQ를 다듬으면 인용 가능성이 높아집니다.</p>"}}]}'::jsonb, 'PUBLISHED', 1, NOW(), node.id, tpl.id FROM node, tpl
         RETURNING id
     ),
     revision AS (
         INSERT INTO cms_content_revision (content_id, title, slug, metadata, content_type_id, workflow_status, version)
         SELECT content.id, '자주 묻는 질문', 'faq', '{"schemaVersion": 1, "page": {"meta": {"slug": "faq", "language": "ko-KR", "region": "KR", "contentType": "FAQ", "category": "FAQ", "tags": ["FAQ", "자주 묻는 질문", "이용 안내"], "status": "PUBLISHED", "author": "sunset", "readingTimeMinutes": 3, "wordCount": 617}, "seo": {"title": "자주 묻는 질문 — SUNSET CMS 이용 안내", "description": "로그인, 메뉴 권한, 템플릿과 블록, 결재와 발행, 이미지 등록, SEO·GEO, 통계까지 SUNSET CMS 이용 중 자주 묻는 질문과 답변을 모았습니다.", "keywords": ["FAQ", "자주 묻는 질문", "이용 안내"], "robots": "index,follow", "canonicalUrl": "", "focusKeyword": "FAQ", "secondaryKeywords": ["자주 묻는 질문", "이용 안내"], "ogImage": "/assets/62dbc494a600cec20354006eda8a10a0/og-sunset.svg", "ogTitle": "자주 묻는 질문 — SUNSET CMS 이용 안내", "ogDescription": "로그인, 메뉴 권한, 템플릿과 블록, 결재와 발행, 이미지 등록, SEO·GEO, 통계까지 SUNSET CMS 이용 중 자주 묻는 질문과 답변을 모았습니다."}, "social": {"openGraph": {"og:title": "자주 묻는 질문 — SUNSET CMS 이용 안내", "og:description": "로그인, 메뉴 권한, 템플릿과 블록, 결재와 발행, 이미지 등록, SEO·GEO, 통계까지 SUNSET CMS 이용 중 자주 묻는 질문과 답변을 모았습니다.", "og:type": "article", "og:url": "", "og:image": "/assets/62dbc494a600cec20354006eda8a10a0/og-sunset.svg", "og:image:width": 1200, "og:image:height": 630, "og:site_name": "SUNSET CMS", "og:locale": "ko_KR"}, "twitter": {"twitter:card": "summary_large_image", "twitter:title": "자주 묻는 질문 — SUNSET CMS 이용 안내", "twitter:description": "로그인, 메뉴 권한, 템플릿과 블록, 결재와 발행, 이미지 등록, SEO·GEO, 통계까지 SUNSET CMS 이용 중 자주 묻는 질문과 답변을 모았습니다.", "twitter:image": "/assets/62dbc494a600cec20354006eda8a10a0/og-sunset.svg", "twitter:site": "", "twitter:creator": ""}}, "geo": {"authorName": "sunset", "aiSummary": "SUNSET CMS FAQ는 로그인, 메뉴 권한, 템플릿과 블록 작성, 결재와 발행, 이미지 등록, SEO·GEO 메타, 통계 확인 방법을 다룹니다. 해결되지 않으면 가이드 메뉴의 단계별 문서를 확인하세요.", "faqSchema": [{"question": "로그인이 안 되면 어떻게 하나요?", "answer": "계정 잠금 여부를 확인하고, 최초 관리자라면 첫 로그인 비밀번호 변경 절차를 마쳤는지 확인하세요. 계속 실패하면 관리자에게 비밀번호 초기화를 요청합니다."}, {"question": "메뉴가 보이지 않는 이유는 무엇인가요?", "answer": "역할에 해당 메뉴 권한이 부여되지 않았기 때문입니다. 관리자가 권한 부여 메뉴에서 접근을 열어야 합니다."}, {"question": "이미지는 어떻게 등록하나요?", "answer": "자산 관리에 업로드해 분류와 대체 텍스트를 지정한 뒤 이미지 블록에서 선택합니다. 외부 핫링크는 사용하지 않습니다."}], "llm": {"aiKeyPoints": ["로그인과 계정 잠금", "메뉴 권한 부여", "결재 후 발행", "SEO·GEO 등록"], "aiTopics": ["FAQ", "이용 안내"], "aiEntities": ["SUNSET CMS"], "searchIntent": "이용 중 문제 해결", "audience": "모든 이용자", "expertiseLevel": "입문", "contentFreshness": "최신"}}, "source": {"name": "sunset", "url": "https://github.com/devsunset/sunset-cms"}, "i18n": {"alternate": []}, "discovery": {"seriesId": "", "relatedSlugs": ["getting-started", "menu-guide"], "recommendedSlugs": ["getting-started", "menu-guide"], "navigation": {"prevSlug": "", "nextSlug": ""}}, "structuredData": {"@context": "https://schema.org", "@graph": []}}, "entities": ["SUNSET CMS"], "contentAnalysis": {"mainTopic": "FAQ", "subTopics": ["이용 안내"], "semanticKeywords": ["FAQ", "자주 묻는 질문", "이용 안내"], "difficultyLevel": "입문", "sentiment": "중립", "contentScore": 0}, "analytics": {"source": "", "period": "", "searchClicks": 0, "searchImpressions": 0, "averagePosition": null, "ctr": null}, "blocks": [{"id": "b-seed0171", "type": "BANNER", "data": {"title": "답을 찾지 못하셨나요?", "text": "가이드 메뉴의 단계별 문서를 먼저 확인하고, 그래도 해결되지 않으면 운영 담당자에게 페이지 주소와 발생 시각을 함께 알려 주세요.", "label": "가이드 보기", "href": "/menu3", "tone": "info"}}, {"id": "b-seed0172", "type": "RICH_TEXT", "data": {"html": "<p>SUNSET CMS를 이용하면서 자주 묻는 질문을 모았습니다. 질문을 눌러 답변을 펼쳐 보세요. 각 답변에는 관련 가이드로 이어지는 단서가 함께 들어 있습니다.</p>"}}, {"id": "b-seed0173", "type": "ACCORDION", "data": {"items": "빠른 확인: 발행은 누가 승인하나요? | 결재 라인에 지정된 검수자·편집자가 승인해야 발행됩니다. 작성자는 결재 요청까지 담당합니다.\n빠른 확인: 태그는 몇 개까지 붙일 수 있나요? | 상세 화면에는 최대 6개까지 표시됩니다. 태그 기준 데이터에 등록된 용어를 사용하세요."}}, {"id": "b-seed0174", "type": "HEADING", "data": {"text": "질문: 로그인이 안 되면 어떻게 하나요?", "level": 3, "align": "left", "variant": "accent"}}, {"id": "b-seed0175", "type": "RICH_TEXT", "data": {"html": "<p>비밀번호를 여러 번 틀리면 계정이 잠길 수 있습니다. 최초 관리자는 첫 로그인 때 비밀번호 변경을 마쳐야 하며, 변경 전에는 다른 메뉴로 이동할 수 없습니다.</p><p>계속 실패하면 관리자에게 계정 잠금 해제와 비밀번호 초기화를 요청하세요. 초기화 후에도 첫 로그인 비밀번호 변경이 다시 강제됩니다.</p>"}}, {"id": "b-seed0176", "type": "HEADING", "data": {"text": "질문: 메뉴가 보이지 않는 이유는 무엇인가요?", "level": 3, "align": "left", "variant": "accent"}}, {"id": "b-seed0177", "type": "RICH_TEXT", "data": {"html": "<p>관리자 메뉴는 역할별 권한 부여에 따라 표시됩니다. 권한이 없는 메뉴는 사이드바에 나타나지 않고, 주소로 직접 접근해도 서버가 거부합니다.</p><p>업무에 필요한 메뉴가 보이지 않으면 관리자에게 권한 부여를 요청하세요. 통계처럼 조회만 필요한 메뉴는 조회 권한만 여는 것이 안전합니다.</p>"}}, {"id": "b-seed0178", "type": "HEADING", "data": {"text": "질문: 어떤 템플릿으로 글을 써야 하나요?", "level": 3, "align": "left", "variant": "accent"}}, {"id": "b-seed0179", "type": "RICH_TEXT", "data": {"html": "<p>소식·칼럼은 기본 글, 오래 유지되는 안내는 일반 페이지, 공지는 공지, 질문·답변은 FAQ, 단계별 설명은 가이드 템플릿을 고르세요.</p><p>템플릿이 배치한 블록 서식을 채우는 것만으로 일관된 구조의 글이 됩니다. 자세한 선택 기준은 ''기본 템플릿으로 글쓰기'' 가이드를 확인하세요.</p>"}}, {"id": "b-seed0180", "type": "HEADING", "data": {"text": "질문: 블록은 몇 종이고 어떻게 조합하나요?", "level": 3, "align": "left", "variant": "accent"}}, {"id": "b-seed0181", "type": "RICH_TEXT", "data": {"html": "<p>제목·본문·이미지·레이아웃·인용의 핵심 블록 5종과 갤러리·동영상·표·목록·CTA·카드·아코디언·탭·구분선·코드·파일 다운로드·배너의 심플 블록 12종, 모두 17종을 제공합니다.</p><p>''블록 컴포넌트 사용 가이드''에서 각 블록의 실제 표시 모습을 보고 조합을 참고하세요.</p>"}}, {"id": "b-seed0182", "type": "HEADING", "data": {"text": "질문: 발행은 어떤 절차를 거치나요?", "level": 3, "align": "left", "variant": "accent"}}, {"id": "b-seed0183", "type": "RICH_TEXT", "data": {"html": "<p>작성한 콘텐츠는 리비전으로 저장되고, 결재 요청을 보내면 결재 라인의 승인자가 단계별로 검토합니다. 모든 승인이 끝나면 즉시 발행하거나 예약 시각에 공개할 수 있습니다. 반려되면 사유와 함께 작성자에게 돌아가고, 공개 페이지에는 승인된 리비전만 반영됩니다.</p>"}}, {"id": "b-seed0184", "type": "HEADING", "data": {"text": "질문: 이미지는 어떻게 등록하나요?", "level": 3, "align": "left", "variant": "accent"}}, {"id": "b-seed0185", "type": "RICH_TEXT", "data": {"html": "<p>자산 관리에 이미지를 업로드하고 분류와 대체 텍스트를 지정한 뒤, 이미지 블록에서 선택합니다. 웹용과 모바일용 이미지를 따로 지정할 수 있습니다.</p><p>외부 주소 핫링크는 원본이 사라지면 깨진 이미지가 되므로 사용하지 않습니다. 기본 콘텐츠의 이미지는 저장소 안의 자체 제작 에셋을 참조합니다.</p>"}}, {"id": "b-seed0186", "type": "HEADING", "data": {"text": "질문: SEO와 GEO는 무엇이 다른가요?", "level": 3, "align": "left", "variant": "accent"}}, {"id": "b-seed0187", "type": "RICH_TEXT", "data": {"html": "<p>SEO는 검색 결과 노출을 위한 제목·설명·키워드 최적화이고, GEO는 AI 검색 서비스가 콘텐츠를 인용하도록 AI 요약·FAQ·핵심 포인트와 JSON-LD 구조화 데이터를 갖추는 최적화입니다.</p><p>SUNSET CMS는 페이지 속성에서 두 가지를 함께 등록하고 GEO 점수로 수준을 확인할 수 있습니다.</p>"}}, {"id": "b-seed0188", "type": "HEADING", "data": {"text": "질문: 조회 통계와 AI 인용은 어디서 확인하나요?", "level": 3, "align": "left", "variant": "accent"}}, {"id": "b-seed0189", "type": "RICH_TEXT", "data": {"html": "<p>통계 메뉴에서 콘텐츠별 조회수와 기간별 추이를 확인합니다. GEO 메뉴에서는 점수 이력과 AI 인용 기록을 질의 세트 단위로 추적할 수 있습니다. 발행 후에도 이 지표를 보며 제목과 리드 문단, FAQ를 다듬으면 인용 가능성이 높아집니다.</p>"}}]}'::jsonb, tpl.id, 'MERGED', 1 FROM content, tpl
         RETURNING id, content_id
     )
SELECT revision.id FROM revision;

-- [자료실] 자료실 이용 안내 (/menu5/resource-library)
WITH node AS (SELECT id FROM cms_site_node WHERE path = 'menu5'),
     tpl AS (SELECT id FROM cms_content_type WHERE code = 'tpl-page'),
     content AS (
         INSERT INTO cms_content (title, slug, metadata, service_status, version, published_at, site_node_id, content_type_id)
         SELECT '자료실 이용 안내', 'resource-library', '{"schemaVersion": 1, "page": {"meta": {"slug": "resource-library", "language": "ko-KR", "region": "KR", "contentType": "PAGE", "category": "자료실", "tags": ["자료실", "서식", "운영 문서"], "status": "PUBLISHED", "author": "sunset", "readingTimeMinutes": 2, "wordCount": 469}, "seo": {"title": "자료실 이용 안내 — 서식과 운영 문서", "description": "SUNSET CMS 자료실에서는 운영 체크리스트, 콘텐츠 작성 서식, 브랜드 가이드 같은 서식과 운영 문서를 내려받을 수 있습니다. 이용 기준과 자료 목록을 안내합니다.", "keywords": ["자료실", "서식", "운영 문서"], "robots": "index,follow", "canonicalUrl": "", "focusKeyword": "자료실", "secondaryKeywords": ["서식", "운영 문서"], "ogImage": "/assets/62dbc494a600cec20354006eda8a10a0/og-sunset.svg", "ogTitle": "자료실 이용 안내 — 서식과 운영 문서", "ogDescription": "SUNSET CMS 자료실에서는 운영 체크리스트, 콘텐츠 작성 서식, 브랜드 가이드 같은 서식과 운영 문서를 내려받을 수 있습니다. 이용 기준과 자료 목록을 안내합니다."}, "social": {"openGraph": {"og:title": "자료실 이용 안내 — 서식과 운영 문서", "og:description": "SUNSET CMS 자료실에서는 운영 체크리스트, 콘텐츠 작성 서식, 브랜드 가이드 같은 서식과 운영 문서를 내려받을 수 있습니다. 이용 기준과 자료 목록을 안내합니다.", "og:type": "article", "og:url": "", "og:image": "/assets/62dbc494a600cec20354006eda8a10a0/og-sunset.svg", "og:image:width": 1200, "og:image:height": 630, "og:site_name": "SUNSET CMS", "og:locale": "ko_KR"}, "twitter": {"twitter:card": "summary_large_image", "twitter:title": "자료실 이용 안내 — 서식과 운영 문서", "twitter:description": "SUNSET CMS 자료실에서는 운영 체크리스트, 콘텐츠 작성 서식, 브랜드 가이드 같은 서식과 운영 문서를 내려받을 수 있습니다. 이용 기준과 자료 목록을 안내합니다.", "twitter:image": "/assets/62dbc494a600cec20354006eda8a10a0/og-sunset.svg", "twitter:site": "", "twitter:creator": ""}}, "geo": {"authorName": "sunset", "aiSummary": "SUNSET CMS 자료실은 운영 체크리스트, 콘텐츠 작성 서식, 브랜드 가이드 등 서식과 운영 문서를 제공하는 메뉴입니다. 각 자료는 파일 다운로드 블록으로 제공되며, 조직 기준에 맞게 수정해 사용할 수 있습니다.", "faqSchema": [{"question": "자료실 파일은 자유롭게 수정해도 되나요?", "answer": "네. 샘플 서식이므로 조직의 운영 기준에 맞게 수정해서 사용하세요."}, {"question": "새 자료는 어떻게 등록하나요?", "answer": "자산 관리에 파일을 등록하고 자료실 콘텐츠에 파일 다운로드 블록으로 연결합니다."}, {"question": "자료 파일은 누가 내려받을 수 있나요?", "answer": "자료실에 공개된 파일은 방문자 누구나 내려받을 수 있으며, 운영 문서는 최신본으로 교체해 관리합니다."}], "llm": {"aiKeyPoints": ["운영 체크리스트 제공", "콘텐츠 작성 서식 제공", "브랜드 가이드 제공", "파일 다운로드 블록으로 연결"], "aiTopics": ["자료실", "서식", "운영 문서"], "aiEntities": ["SUNSET CMS"], "searchIntent": "자료실 자료 확인과 다운로드", "audience": "운영 담당자와 작성자", "expertiseLevel": "입문", "contentFreshness": "최신"}}, "source": {"name": "sunset", "url": "https://github.com/devsunset/sunset-cms"}, "i18n": {"alternate": []}, "discovery": {"seriesId": "", "relatedSlugs": ["brand-assets", "content-guidelines"], "recommendedSlugs": ["brand-assets", "content-guidelines"], "navigation": {"prevSlug": "", "nextSlug": ""}}, "structuredData": {"@context": "https://schema.org", "@graph": []}}, "entities": ["SUNSET CMS"], "contentAnalysis": {"mainTopic": "자료실", "subTopics": ["서식", "운영 문서"], "semanticKeywords": ["자료실", "서식", "운영 문서"], "difficultyLevel": "입문", "sentiment": "중립", "contentScore": 0}, "analytics": {"source": "", "period": "", "searchClicks": 0, "searchImpressions": 0, "averagePosition": null, "ctr": null}, "blocks": [{"id": "b-seed0190", "type": "IMAGE", "data": {"alt": "자산 관리 일러스트 — 이미지와 파일을 분류해 재사용하는 모습", "webAlt": "자산 관리 일러스트 — 이미지와 파일을 분류해 재사용하는 모습", "mobileAlt": "자산 관리 일러스트 — 이미지와 파일을 분류해 재사용하는 모습", "caption": "자료실의 파일은 자산으로 분류·관리되며, 이 페이지에서 바로 내려받을 수 있습니다.", "webCaption": "자료실의 파일은 자산으로 분류·관리되며, 이 페이지에서 바로 내려받을 수 있습니다.", "mobileCaption": "자료실의 파일은 자산으로 분류·관리되며, 이 페이지에서 바로 내려받을 수 있습니다.", "webSrc": "", "mobileSrc": "", "webAssetId": null, "mobileAssetId": null, "webStorageUuid": "d34189ea85098bd6679d04bda087beca", "mobileStorageUuid": "d34189ea85098bd6679d04bda087beca", "webPublishResource": "gallery-assets.svg", "mobilePublishResource": "gallery-assets.svg"}}, {"id": "b-seed0191", "type": "RICH_TEXT", "data": {"html": "<p>자료실은 운영에 필요한 <strong>서식과 문서</strong>를 한곳에 모아 둔 메뉴입니다. 초기화 설치와 함께 운영 체크리스트, 콘텐츠 작성 서식, 브랜드 가이드 샘플이 등록되어 있어 바로 내려받아 조직 기준에 맞게 고쳐 쓸 수 있습니다.</p>"}}, {"id": "b-seed0194", "type": "LAYOUT_ROW", "data": {"ratio": "1:1", "gap": "md", "columns": {"left": [{"id": "b-seed0192", "type": "CARD", "data": {"title": "운영 체크리스트", "text": "설치 직후부터 정기 점검까지, 운영자가 순서대로 확인할 항목을 모았습니다.", "label": "", "href": ""}}], "right": [{"id": "b-seed0193", "type": "CARD", "data": {"title": "콘텐츠 작성 서식", "text": "제목·리드·태그·SEO·GEO 등록 기준을 표로 정리한 작성 서식입니다.", "label": "", "href": ""}}]}, "children": [{"id": "b-seed0192", "type": "CARD", "data": {"title": "운영 체크리스트", "text": "설치 직후부터 정기 점검까지, 운영자가 순서대로 확인할 항목을 모았습니다.", "label": "", "href": ""}}, {"id": "b-seed0193", "type": "CARD", "data": {"title": "콘텐츠 작성 서식", "text": "제목·리드·태그·SEO·GEO 등록 기준을 표로 정리한 작성 서식입니다.", "label": "", "href": ""}}]}}, {"id": "b-seed0195", "type": "HEADING", "data": {"text": "자료 내려받기", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-seed0196", "type": "FILE_DOWNLOAD", "data": {"label": "sunset-cms-operations-checklist.md", "href": "/assets/0474d4a6731a26a3d7b390fa3e1079d3/sunset-cms-operations-checklist.md", "description": "운영 체크리스트 — 설치 직후, 계정·권한, 콘텐츠 운영, 정기 점검 항목"}}, {"id": "b-seed0197", "type": "FILE_DOWNLOAD", "data": {"label": "content-writing-form.csv", "href": "/assets/0617b266cdead20904f6a9aca8d59b15/content-writing-form.csv", "description": "콘텐츠 작성 서식 — 항목별 작성 기준과 예시 (CSV)"}}, {"id": "b-seed0198", "type": "FILE_DOWNLOAD", "data": {"label": "sunset-cms-brand-guide.md", "href": "/assets/d5442e466796a996b21f521fab9c00dd/sunset-cms-brand-guide.md", "description": "브랜드 자산 가이드 — 색상, 로고·이미지, 문체 기준"}}, {"id": "b-seed0199", "type": "HEADING", "data": {"text": "자료 목록과 관리 기준", "level": 2, "align": "left", "variant": "default"}}, {"id": "b-seed0200", "type": "TABLE", "data": {"title": "자료실 기본 자료", "rows": "자료 | 형식 | 용도\n운영 체크리스트 | Markdown | 설치·운영 점검\n콘텐츠 작성 서식 | CSV | 작성 기준 공유\n브랜드 가이드 | Markdown | 색상·이미지·문체 기준\n브랜드 자산과 디자인 기준 | 자료실 글 | 색상 팔레트와 사용 예시"}}, {"id": "b-seed0201", "type": "LIST", "data": {"style": "check", "items": "자료를 교체하면 파일 이름과 설명을 함께 갱신합니다\n오래된 서식은 비공개로 전환해 혼동을 막습니다\n다운로드 파일은 자산 관리에 등록해 이력을 남깁니다\n외부 파일 주소 핫링크 대신 저장소 안의 파일을 참조합니다"}}, {"id": "b-seed0202", "type": "BANNER", "data": {"title": "자료 등록 요청", "text": "새 서식이나 운영 문서가 필요하면 운영팀에 요청하세요. 검토 후 자료실에 등록하고 공지사항으로 알립니다.", "label": "공지사항 보기", "href": "/menu2", "tone": "info"}}]}'::jsonb, 'PUBLISHED', 1, NOW(), node.id, tpl.id FROM node, tpl
         RETURNING id
     ),
     revision AS (
         INSERT INTO cms_content_revision (content_id, title, slug, metadata, content_type_id, workflow_status, version)
         SELECT content.id, '자료실 이용 안내', 'resource-library', '{"schemaVersion": 1, "page": {"meta": {"slug": "resource-library", "language": "ko-KR", "region": "KR", "contentType": "PAGE", "category": "자료실", "tags": ["자료실", "서식", "운영 문서"], "status": "PUBLISHED", "author": "sunset", "readingTimeMinutes": 2, "wordCount": 469}, "seo": {"title": "자료실 이용 안내 — 서식과 운영 문서", "description": "SUNSET CMS 자료실에서는 운영 체크리스트, 콘텐츠 작성 서식, 브랜드 가이드 같은 서식과 운영 문서를 내려받을 수 있습니다. 이용 기준과 자료 목록을 안내합니다.", "keywords": ["자료실", "서식", "운영 문서"], "robots": "index,follow", "canonicalUrl": "", "focusKeyword": "자료실", "secondaryKeywords": ["서식", "운영 문서"], "ogImage": "/assets/62dbc494a600cec20354006eda8a10a0/og-sunset.svg", "ogTitle": "자료실 이용 안내 — 서식과 운영 문서", "ogDescription": "SUNSET CMS 자료실에서는 운영 체크리스트, 콘텐츠 작성 서식, 브랜드 가이드 같은 서식과 운영 문서를 내려받을 수 있습니다. 이용 기준과 자료 목록을 안내합니다."}, "social": {"openGraph": {"og:title": "자료실 이용 안내 — 서식과 운영 문서", "og:description": "SUNSET CMS 자료실에서는 운영 체크리스트, 콘텐츠 작성 서식, 브랜드 가이드 같은 서식과 운영 문서를 내려받을 수 있습니다. 이용 기준과 자료 목록을 안내합니다.", "og:type": "article", "og:url": "", "og:image": "/assets/62dbc494a600cec20354006eda8a10a0/og-sunset.svg", "og:image:width": 1200, "og:image:height": 630, "og:site_name": "SUNSET CMS", "og:locale": "ko_KR"}, "twitter": {"twitter:card": "summary_large_image", "twitter:title": "자료실 이용 안내 — 서식과 운영 문서", "twitter:description": "SUNSET CMS 자료실에서는 운영 체크리스트, 콘텐츠 작성 서식, 브랜드 가이드 같은 서식과 운영 문서를 내려받을 수 있습니다. 이용 기준과 자료 목록을 안내합니다.", "twitter:image": "/assets/62dbc494a600cec20354006eda8a10a0/og-sunset.svg", "twitter:site": "", "twitter:creator": ""}}, "geo": {"authorName": "sunset", "aiSummary": "SUNSET CMS 자료실은 운영 체크리스트, 콘텐츠 작성 서식, 브랜드 가이드 등 서식과 운영 문서를 제공하는 메뉴입니다. 각 자료는 파일 다운로드 블록으로 제공되며, 조직 기준에 맞게 수정해 사용할 수 있습니다.", "faqSchema": [{"question": "자료실 파일은 자유롭게 수정해도 되나요?", "answer": "네. 샘플 서식이므로 조직의 운영 기준에 맞게 수정해서 사용하세요."}, {"question": "새 자료는 어떻게 등록하나요?", "answer": "자산 관리에 파일을 등록하고 자료실 콘텐츠에 파일 다운로드 블록으로 연결합니다."}, {"question": "자료 파일은 누가 내려받을 수 있나요?", "answer": "자료실에 공개된 파일은 방문자 누구나 내려받을 수 있으며, 운영 문서는 최신본으로 교체해 관리합니다."}], "llm": {"aiKeyPoints": ["운영 체크리스트 제공", "콘텐츠 작성 서식 제공", "브랜드 가이드 제공", "파일 다운로드 블록으로 연결"], "aiTopics": ["자료실", "서식", "운영 문서"], "aiEntities": ["SUNSET CMS"], "searchIntent": "자료실 자료 확인과 다운로드", "audience": "운영 담당자와 작성자", "expertiseLevel": "입문", "contentFreshness": "최신"}}, "source": {"name": "sunset", "url": "https://github.com/devsunset/sunset-cms"}, "i18n": {"alternate": []}, "discovery": {"seriesId": "", "relatedSlugs": ["brand-assets", "content-guidelines"], "recommendedSlugs": ["brand-assets", "content-guidelines"], "navigation": {"prevSlug": "", "nextSlug": ""}}, "structuredData": {"@context": "https://schema.org", "@graph": []}}, "entities": ["SUNSET CMS"], "contentAnalysis": {"mainTopic": "자료실", "subTopics": ["서식", "운영 문서"], "semanticKeywords": ["자료실", "서식", "운영 문서"], "difficultyLevel": "입문", "sentiment": "중립", "contentScore": 0}, "analytics": {"source": "", "period": "", "searchClicks": 0, "searchImpressions": 0, "averagePosition": null, "ctr": null}, "blocks": [{"id": "b-seed0190", "type": "IMAGE", "data": {"alt": "자산 관리 일러스트 — 이미지와 파일을 분류해 재사용하는 모습", "webAlt": "자산 관리 일러스트 — 이미지와 파일을 분류해 재사용하는 모습", "mobileAlt": "자산 관리 일러스트 — 이미지와 파일을 분류해 재사용하는 모습", "caption": "자료실의 파일은 자산으로 분류·관리되며, 이 페이지에서 바로 내려받을 수 있습니다.", "webCaption": "자료실의 파일은 자산으로 분류·관리되며, 이 페이지에서 바로 내려받을 수 있습니다.", "mobileCaption": "자료실의 파일은 자산으로 분류·관리되며, 이 페이지에서 바로 내려받을 수 있습니다.", "webSrc": "", "mobileSrc": "", "webAssetId": null, "mobileAssetId": null, "webStorageUuid": "d34189ea85098bd6679d04bda087beca", "mobileStorageUuid": "d34189ea85098bd6679d04bda087beca", "webPublishResource": "gallery-assets.svg", "mobilePublishResource": "gallery-assets.svg"}}, {"id": "b-seed0191", "type": "RICH_TEXT", "data": {"html": "<p>자료실은 운영에 필요한 <strong>서식과 문서</strong>를 한곳에 모아 둔 메뉴입니다. 초기화 설치와 함께 운영 체크리스트, 콘텐츠 작성 서식, 브랜드 가이드 샘플이 등록되어 있어 바로 내려받아 조직 기준에 맞게 고쳐 쓸 수 있습니다.</p>"}}, {"id": "b-seed0194", "type": "LAYOUT_ROW", "data": {"ratio": "1:1", "gap": "md", "columns": {"left": [{"id": "b-seed0192", "type": "CARD", "data": {"title": "운영 체크리스트", "text": "설치 직후부터 정기 점검까지, 운영자가 순서대로 확인할 항목을 모았습니다.", "label": "", "href": ""}}], "right": [{"id": "b-seed0193", "type": "CARD", "data": {"title": "콘텐츠 작성 서식", "text": "제목·리드·태그·SEO·GEO 등록 기준을 표로 정리한 작성 서식입니다.", "label": "", "href": ""}}]}, "children": [{"id": "b-seed0192", "type": "CARD", "data": {"title": "운영 체크리스트", "text": "설치 직후부터 정기 점검까지, 운영자가 순서대로 확인할 항목을 모았습니다.", "label": "", "href": ""}}, {"id": "b-seed0193", "type": "CARD", "data": {"title": "콘텐츠 작성 서식", "text": "제목·리드·태그·SEO·GEO 등록 기준을 표로 정리한 작성 서식입니다.", "label": "", "href": ""}}]}}, {"id": "b-seed0195", "type": "HEADING", "data": {"text": "자료 내려받기", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-seed0196", "type": "FILE_DOWNLOAD", "data": {"label": "sunset-cms-operations-checklist.md", "href": "/assets/0474d4a6731a26a3d7b390fa3e1079d3/sunset-cms-operations-checklist.md", "description": "운영 체크리스트 — 설치 직후, 계정·권한, 콘텐츠 운영, 정기 점검 항목"}}, {"id": "b-seed0197", "type": "FILE_DOWNLOAD", "data": {"label": "content-writing-form.csv", "href": "/assets/0617b266cdead20904f6a9aca8d59b15/content-writing-form.csv", "description": "콘텐츠 작성 서식 — 항목별 작성 기준과 예시 (CSV)"}}, {"id": "b-seed0198", "type": "FILE_DOWNLOAD", "data": {"label": "sunset-cms-brand-guide.md", "href": "/assets/d5442e466796a996b21f521fab9c00dd/sunset-cms-brand-guide.md", "description": "브랜드 자산 가이드 — 색상, 로고·이미지, 문체 기준"}}, {"id": "b-seed0199", "type": "HEADING", "data": {"text": "자료 목록과 관리 기준", "level": 2, "align": "left", "variant": "default"}}, {"id": "b-seed0200", "type": "TABLE", "data": {"title": "자료실 기본 자료", "rows": "자료 | 형식 | 용도\n운영 체크리스트 | Markdown | 설치·운영 점검\n콘텐츠 작성 서식 | CSV | 작성 기준 공유\n브랜드 가이드 | Markdown | 색상·이미지·문체 기준\n브랜드 자산과 디자인 기준 | 자료실 글 | 색상 팔레트와 사용 예시"}}, {"id": "b-seed0201", "type": "LIST", "data": {"style": "check", "items": "자료를 교체하면 파일 이름과 설명을 함께 갱신합니다\n오래된 서식은 비공개로 전환해 혼동을 막습니다\n다운로드 파일은 자산 관리에 등록해 이력을 남깁니다\n외부 파일 주소 핫링크 대신 저장소 안의 파일을 참조합니다"}}, {"id": "b-seed0202", "type": "BANNER", "data": {"title": "자료 등록 요청", "text": "새 서식이나 운영 문서가 필요하면 운영팀에 요청하세요. 검토 후 자료실에 등록하고 공지사항으로 알립니다.", "label": "공지사항 보기", "href": "/menu2", "tone": "info"}}]}'::jsonb, tpl.id, 'MERGED', 1 FROM content, tpl
         RETURNING id, content_id
     )
SELECT revision.id FROM revision;

-- [자료실] 브랜드 자산과 디자인 기준 (/menu5/brand-assets)
WITH node AS (SELECT id FROM cms_site_node WHERE path = 'menu5'),
     tpl AS (SELECT id FROM cms_content_type WHERE code = 'tpl-article'),
     content AS (
         INSERT INTO cms_content (title, slug, metadata, service_status, version, published_at, site_node_id, content_type_id)
         SELECT '브랜드 자산과 디자인 기준', 'brand-assets', '{"schemaVersion": 1, "page": {"meta": {"slug": "brand-assets", "language": "ko-KR", "region": "KR", "contentType": "ARTICLE", "category": "자료실", "tags": ["디자인", "브랜드 자산", "SUNSET CMS"], "status": "PUBLISHED", "author": "sunset", "readingTimeMinutes": 2, "wordCount": 485}, "seo": {"title": "브랜드 자산과 디자인 기준 — SUNSET CMS", "description": "SUNSET CMS 브랜드 색상 팔레트와 로고·이미지 사용 기준, 기본 콘텐츠에 쓰인 자체 제작 이미지 자산을 안내합니다.", "keywords": ["디자인", "브랜드 자산", "SUNSET CMS"], "robots": "index,follow", "canonicalUrl": "", "focusKeyword": "디자인", "secondaryKeywords": ["브랜드 자산", "SUNSET CMS"], "ogImage": "/assets/62dbc494a600cec20354006eda8a10a0/og-sunset.svg", "ogTitle": "브랜드 자산과 디자인 기준 — SUNSET CMS", "ogDescription": "SUNSET CMS 브랜드 색상 팔레트와 로고·이미지 사용 기준, 기본 콘텐츠에 쓰인 자체 제작 이미지 자산을 안내합니다."}, "social": {"openGraph": {"og:title": "브랜드 자산과 디자인 기준 — SUNSET CMS", "og:description": "SUNSET CMS 브랜드 색상 팔레트와 로고·이미지 사용 기준, 기본 콘텐츠에 쓰인 자체 제작 이미지 자산을 안내합니다.", "og:type": "article", "og:url": "", "og:image": "/assets/62dbc494a600cec20354006eda8a10a0/og-sunset.svg", "og:image:width": 1200, "og:image:height": 630, "og:site_name": "SUNSET CMS", "og:locale": "ko_KR"}, "twitter": {"twitter:card": "summary_large_image", "twitter:title": "브랜드 자산과 디자인 기준 — SUNSET CMS", "twitter:description": "SUNSET CMS 브랜드 색상 팔레트와 로고·이미지 사용 기준, 기본 콘텐츠에 쓰인 자체 제작 이미지 자산을 안내합니다.", "twitter:image": "/assets/62dbc494a600cec20354006eda8a10a0/og-sunset.svg", "twitter:site": "", "twitter:creator": ""}}, "geo": {"authorName": "sunset", "aiSummary": "SUNSET CMS 브랜드는 Sunset Ink, Orange, Amber, Red, Cream 색상과 노을 반원 로고로 구성됩니다. 기본 콘텐츠 이미지는 외부 핫링크 없이 저장소 안의 자체 제작 SVG 에셋을 사용합니다.", "faqSchema": [{"question": "브랜드 색상 값은 무엇인가요?", "answer": "Sunset Ink #131C30, Orange #E67E33, Amber #E8A33D, Red #C2432B, Cream #FFF7E8입니다."}, {"question": "기본 이미지는 어디에 있나요?", "answer": "공개 앱 정적 경로의 seed 폴더에 자체 제작 SVG와 소개 영상이 들어 있습니다."}, {"question": "로고 파일을 어디에서 받을 수 있나요?", "answer": "자료실의 브랜드 자산 문서와 로고 파일에서 색상·여백 기준과 함께 내려받을 수 있습니다."}], "llm": {"aiKeyPoints": ["브랜드 색상 5종", "노을 반원 로고", "자체 제작 SVG 에셋", "핫링크 금지"], "aiTopics": ["브랜드 자산", "디자인 기준"], "aiEntities": ["SUNSET CMS"], "searchIntent": "브랜드 색상과 이미지 기준 확인", "audience": "디자이너와 운영 담당자", "expertiseLevel": "입문", "contentFreshness": "최신"}}, "source": {"name": "sunset", "url": "https://github.com/devsunset/sunset-cms"}, "i18n": {"alternate": []}, "discovery": {"seriesId": "", "relatedSlugs": ["resource-library", "about-sunset-cms"], "recommendedSlugs": ["resource-library", "about-sunset-cms"], "navigation": {"prevSlug": "", "nextSlug": ""}}, "structuredData": {"@context": "https://schema.org", "@graph": []}}, "entities": ["SUNSET CMS"], "contentAnalysis": {"mainTopic": "브랜드 자산", "subTopics": ["디자인 기준"], "semanticKeywords": ["디자인", "브랜드 자산", "SUNSET CMS"], "difficultyLevel": "입문", "sentiment": "중립", "contentScore": 0}, "analytics": {"source": "", "period": "", "searchClicks": 0, "searchImpressions": 0, "averagePosition": null, "ctr": null}, "blocks": [{"id": "b-seed0203", "type": "IMAGE", "data": {"alt": "SUNSET CMS 제목과 노을 일러스트가 있는 공유 카드 이미지", "webAlt": "SUNSET CMS 제목과 노을 일러스트가 있는 공유 카드 이미지", "mobileAlt": "SUNSET CMS 제목과 노을 일러스트가 있는 공유 카드 이미지", "caption": "소셜 공유 카드(OG 이미지) 예시 — 1200×630 자체 제작 SVG입니다.", "webCaption": "소셜 공유 카드(OG 이미지) 예시 — 1200×630 자체 제작 SVG입니다.", "mobileCaption": "소셜 공유 카드(OG 이미지) 예시 — 1200×630 자체 제작 SVG입니다.", "webSrc": "", "mobileSrc": "", "webAssetId": null, "mobileAssetId": null, "webStorageUuid": "62dbc494a600cec20354006eda8a10a0", "mobileStorageUuid": "62dbc494a600cec20354006eda8a10a0", "webPublishResource": "og-sunset.svg", "mobilePublishResource": "og-sunset.svg"}}, {"id": "b-seed0204", "type": "RICH_TEXT", "data": {"html": "<p>SUNSET CMS의 브랜드는 하루를 마무리하는 <strong>노을</strong>에서 왔습니다. 깊은 잉크색 하늘에 주황과 호박색 빛이 번지는 장면이 로고와 기본 이미지, 소개 영상의 공통 모티프입니다. 이 글에서는 색상 팔레트와 이미지 사용 기준을 정리합니다.</p>"}}, {"id": "b-seed0205", "type": "HEADING", "data": {"text": "색상 팔레트", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-seed0206", "type": "TABLE", "data": {"title": "브랜드 색상", "rows": "이름 | 값 | 용도\nSunset Ink | #131C30 | 본문·헤더·푸터 기준 잉크색\nSunset Orange | #E67E33 | 주요 강조·행동 유도\nSunset Amber | #E8A33D | 보조 강조·배지·구분선\nSunset Red | #C2432B | 경고·핵심 포인트\nSunset Cream | #FFF7E8 | 어두운 배경 위 텍스트"}}, {"id": "b-seed0207", "type": "HEADING", "data": {"text": "기본 이미지 자산", "level": 2, "align": "left", "variant": "default"}}, {"id": "b-seed0208", "type": "GALLERY", "data": {"title": "기능별 일러스트 자산", "items": "/assets/1ff122c61acadb06fa93c7278bf21927/gallery-editor.svg | 블록 편집 일러스트 — 조립하듯 쌓는 본문 구성\n/assets/9c6e09d820a7c664d92e1b8cc8cca731/gallery-approval.svg | 결재 승인 일러스트 — 단계별 검토 후 발행\n/assets/e6799d9d5efd07fdd98d97ae2d592366/gallery-geo.svg | SEO·GEO 일러스트 — 검색과 AI 인용 최적화\n/assets/d34189ea85098bd6679d04bda087beca/gallery-assets.svg | 자산 관리 일러스트 — 이미지와 파일 분류·재사용\n/assets/dc2dd5496f15ef91c7694f893d90b343/gallery-permissions.svg | 권한 관리 일러스트 — 역할별 업무 범위\n/assets/d2639fdc46e9e2dbbeec5ae6322ae73c/gallery-publish.svg | 공개 발행 일러스트 — 메뉴 구조 그대로 전달"}}, {"id": "b-seed0209", "type": "RICH_TEXT", "data": {"html": "<p>위 일러스트는 기본 콘텐츠와 함께 제공되는 자체 제작 SVG입니다. 공개 앱 정적 경로의 seed 폴더에 들어 있어 외부 연결 없이 표시되며, 조직의 실제 이미지로 교체할 때는 자산 관리에 등록한 자산으로 바꾸는 것을 권장합니다.</p>"}}, {"id": "b-seed0210", "type": "HEADING", "data": {"text": "사용 기준", "level": 2, "align": "left", "variant": "default"}}, {"id": "b-seed0211", "type": "LIST", "data": {"style": "check", "items": "로고는 노을 반원과 지평선 세 줄 구성을 유지합니다\n어두운 배경에는 Cream, 밝은 배경에는 Ink 텍스트를 씁니다\n이미지에는 내용을 설명하는 대체 텍스트를 반드시 붙입니다\n외부 이미지 핫링크는 사용하지 않습니다\n공유 카드는 1200×630 비율을 기준으로 만듭니다"}}, {"id": "b-seed0212", "type": "CODE", "data": {"language": "css", "code": ":root {\n  --sunset-ink: #131C30;\n  --sunset-orange: #E67E33;\n  --sunset-amber: #E8A33D;\n  --sunset-red: #C2432B;\n  --sunset-cream: #FFF7E8;\n}"}}, {"id": "b-seed0213", "type": "QUOTE", "data": {"quote": "브랜드는 로고 한 장이 아니라, 모든 화면에서 반복되는 색과 문체의 약속입니다.", "cite": "sunset", "align": "left", "variant": "emphasis"}}, {"id": "b-seed0214", "type": "DIVIDER", "data": {"label": "자료 내려받기"}}, {"id": "b-seed0215", "type": "FILE_DOWNLOAD", "data": {"label": "sunset-cms-brand-guide.md", "href": "/assets/d5442e466796a996b21f521fab9c00dd/sunset-cms-brand-guide.md", "description": "브랜드 자산 가이드 문서 — 색상, 로고·이미지, 문체 기준"}}]}'::jsonb, 'PUBLISHED', 1, NOW(), node.id, tpl.id FROM node, tpl
         RETURNING id
     ),
     revision AS (
         INSERT INTO cms_content_revision (content_id, title, slug, metadata, content_type_id, workflow_status, version)
         SELECT content.id, '브랜드 자산과 디자인 기준', 'brand-assets', '{"schemaVersion": 1, "page": {"meta": {"slug": "brand-assets", "language": "ko-KR", "region": "KR", "contentType": "ARTICLE", "category": "자료실", "tags": ["디자인", "브랜드 자산", "SUNSET CMS"], "status": "PUBLISHED", "author": "sunset", "readingTimeMinutes": 2, "wordCount": 485}, "seo": {"title": "브랜드 자산과 디자인 기준 — SUNSET CMS", "description": "SUNSET CMS 브랜드 색상 팔레트와 로고·이미지 사용 기준, 기본 콘텐츠에 쓰인 자체 제작 이미지 자산을 안내합니다.", "keywords": ["디자인", "브랜드 자산", "SUNSET CMS"], "robots": "index,follow", "canonicalUrl": "", "focusKeyword": "디자인", "secondaryKeywords": ["브랜드 자산", "SUNSET CMS"], "ogImage": "/assets/62dbc494a600cec20354006eda8a10a0/og-sunset.svg", "ogTitle": "브랜드 자산과 디자인 기준 — SUNSET CMS", "ogDescription": "SUNSET CMS 브랜드 색상 팔레트와 로고·이미지 사용 기준, 기본 콘텐츠에 쓰인 자체 제작 이미지 자산을 안내합니다."}, "social": {"openGraph": {"og:title": "브랜드 자산과 디자인 기준 — SUNSET CMS", "og:description": "SUNSET CMS 브랜드 색상 팔레트와 로고·이미지 사용 기준, 기본 콘텐츠에 쓰인 자체 제작 이미지 자산을 안내합니다.", "og:type": "article", "og:url": "", "og:image": "/assets/62dbc494a600cec20354006eda8a10a0/og-sunset.svg", "og:image:width": 1200, "og:image:height": 630, "og:site_name": "SUNSET CMS", "og:locale": "ko_KR"}, "twitter": {"twitter:card": "summary_large_image", "twitter:title": "브랜드 자산과 디자인 기준 — SUNSET CMS", "twitter:description": "SUNSET CMS 브랜드 색상 팔레트와 로고·이미지 사용 기준, 기본 콘텐츠에 쓰인 자체 제작 이미지 자산을 안내합니다.", "twitter:image": "/assets/62dbc494a600cec20354006eda8a10a0/og-sunset.svg", "twitter:site": "", "twitter:creator": ""}}, "geo": {"authorName": "sunset", "aiSummary": "SUNSET CMS 브랜드는 Sunset Ink, Orange, Amber, Red, Cream 색상과 노을 반원 로고로 구성됩니다. 기본 콘텐츠 이미지는 외부 핫링크 없이 저장소 안의 자체 제작 SVG 에셋을 사용합니다.", "faqSchema": [{"question": "브랜드 색상 값은 무엇인가요?", "answer": "Sunset Ink #131C30, Orange #E67E33, Amber #E8A33D, Red #C2432B, Cream #FFF7E8입니다."}, {"question": "기본 이미지는 어디에 있나요?", "answer": "공개 앱 정적 경로의 seed 폴더에 자체 제작 SVG와 소개 영상이 들어 있습니다."}, {"question": "로고 파일을 어디에서 받을 수 있나요?", "answer": "자료실의 브랜드 자산 문서와 로고 파일에서 색상·여백 기준과 함께 내려받을 수 있습니다."}], "llm": {"aiKeyPoints": ["브랜드 색상 5종", "노을 반원 로고", "자체 제작 SVG 에셋", "핫링크 금지"], "aiTopics": ["브랜드 자산", "디자인 기준"], "aiEntities": ["SUNSET CMS"], "searchIntent": "브랜드 색상과 이미지 기준 확인", "audience": "디자이너와 운영 담당자", "expertiseLevel": "입문", "contentFreshness": "최신"}}, "source": {"name": "sunset", "url": "https://github.com/devsunset/sunset-cms"}, "i18n": {"alternate": []}, "discovery": {"seriesId": "", "relatedSlugs": ["resource-library", "about-sunset-cms"], "recommendedSlugs": ["resource-library", "about-sunset-cms"], "navigation": {"prevSlug": "", "nextSlug": ""}}, "structuredData": {"@context": "https://schema.org", "@graph": []}}, "entities": ["SUNSET CMS"], "contentAnalysis": {"mainTopic": "브랜드 자산", "subTopics": ["디자인 기준"], "semanticKeywords": ["디자인", "브랜드 자산", "SUNSET CMS"], "difficultyLevel": "입문", "sentiment": "중립", "contentScore": 0}, "analytics": {"source": "", "period": "", "searchClicks": 0, "searchImpressions": 0, "averagePosition": null, "ctr": null}, "blocks": [{"id": "b-seed0203", "type": "IMAGE", "data": {"alt": "SUNSET CMS 제목과 노을 일러스트가 있는 공유 카드 이미지", "webAlt": "SUNSET CMS 제목과 노을 일러스트가 있는 공유 카드 이미지", "mobileAlt": "SUNSET CMS 제목과 노을 일러스트가 있는 공유 카드 이미지", "caption": "소셜 공유 카드(OG 이미지) 예시 — 1200×630 자체 제작 SVG입니다.", "webCaption": "소셜 공유 카드(OG 이미지) 예시 — 1200×630 자체 제작 SVG입니다.", "mobileCaption": "소셜 공유 카드(OG 이미지) 예시 — 1200×630 자체 제작 SVG입니다.", "webSrc": "", "mobileSrc": "", "webAssetId": null, "mobileAssetId": null, "webStorageUuid": "62dbc494a600cec20354006eda8a10a0", "mobileStorageUuid": "62dbc494a600cec20354006eda8a10a0", "webPublishResource": "og-sunset.svg", "mobilePublishResource": "og-sunset.svg"}}, {"id": "b-seed0204", "type": "RICH_TEXT", "data": {"html": "<p>SUNSET CMS의 브랜드는 하루를 마무리하는 <strong>노을</strong>에서 왔습니다. 깊은 잉크색 하늘에 주황과 호박색 빛이 번지는 장면이 로고와 기본 이미지, 소개 영상의 공통 모티프입니다. 이 글에서는 색상 팔레트와 이미지 사용 기준을 정리합니다.</p>"}}, {"id": "b-seed0205", "type": "HEADING", "data": {"text": "색상 팔레트", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-seed0206", "type": "TABLE", "data": {"title": "브랜드 색상", "rows": "이름 | 값 | 용도\nSunset Ink | #131C30 | 본문·헤더·푸터 기준 잉크색\nSunset Orange | #E67E33 | 주요 강조·행동 유도\nSunset Amber | #E8A33D | 보조 강조·배지·구분선\nSunset Red | #C2432B | 경고·핵심 포인트\nSunset Cream | #FFF7E8 | 어두운 배경 위 텍스트"}}, {"id": "b-seed0207", "type": "HEADING", "data": {"text": "기본 이미지 자산", "level": 2, "align": "left", "variant": "default"}}, {"id": "b-seed0208", "type": "GALLERY", "data": {"title": "기능별 일러스트 자산", "items": "/assets/1ff122c61acadb06fa93c7278bf21927/gallery-editor.svg | 블록 편집 일러스트 — 조립하듯 쌓는 본문 구성\n/assets/9c6e09d820a7c664d92e1b8cc8cca731/gallery-approval.svg | 결재 승인 일러스트 — 단계별 검토 후 발행\n/assets/e6799d9d5efd07fdd98d97ae2d592366/gallery-geo.svg | SEO·GEO 일러스트 — 검색과 AI 인용 최적화\n/assets/d34189ea85098bd6679d04bda087beca/gallery-assets.svg | 자산 관리 일러스트 — 이미지와 파일 분류·재사용\n/assets/dc2dd5496f15ef91c7694f893d90b343/gallery-permissions.svg | 권한 관리 일러스트 — 역할별 업무 범위\n/assets/d2639fdc46e9e2dbbeec5ae6322ae73c/gallery-publish.svg | 공개 발행 일러스트 — 메뉴 구조 그대로 전달"}}, {"id": "b-seed0209", "type": "RICH_TEXT", "data": {"html": "<p>위 일러스트는 기본 콘텐츠와 함께 제공되는 자체 제작 SVG입니다. 공개 앱 정적 경로의 seed 폴더에 들어 있어 외부 연결 없이 표시되며, 조직의 실제 이미지로 교체할 때는 자산 관리에 등록한 자산으로 바꾸는 것을 권장합니다.</p>"}}, {"id": "b-seed0210", "type": "HEADING", "data": {"text": "사용 기준", "level": 2, "align": "left", "variant": "default"}}, {"id": "b-seed0211", "type": "LIST", "data": {"style": "check", "items": "로고는 노을 반원과 지평선 세 줄 구성을 유지합니다\n어두운 배경에는 Cream, 밝은 배경에는 Ink 텍스트를 씁니다\n이미지에는 내용을 설명하는 대체 텍스트를 반드시 붙입니다\n외부 이미지 핫링크는 사용하지 않습니다\n공유 카드는 1200×630 비율을 기준으로 만듭니다"}}, {"id": "b-seed0212", "type": "CODE", "data": {"language": "css", "code": ":root {\n  --sunset-ink: #131C30;\n  --sunset-orange: #E67E33;\n  --sunset-amber: #E8A33D;\n  --sunset-red: #C2432B;\n  --sunset-cream: #FFF7E8;\n}"}}, {"id": "b-seed0213", "type": "QUOTE", "data": {"quote": "브랜드는 로고 한 장이 아니라, 모든 화면에서 반복되는 색과 문체의 약속입니다.", "cite": "sunset", "align": "left", "variant": "emphasis"}}, {"id": "b-seed0214", "type": "DIVIDER", "data": {"label": "자료 내려받기"}}, {"id": "b-seed0215", "type": "FILE_DOWNLOAD", "data": {"label": "sunset-cms-brand-guide.md", "href": "/assets/d5442e466796a996b21f521fab9c00dd/sunset-cms-brand-guide.md", "description": "브랜드 자산 가이드 문서 — 색상, 로고·이미지, 문체 기준"}}]}'::jsonb, tpl.id, 'MERGED', 1 FROM content, tpl
         RETURNING id, content_id
     )
SELECT revision.id FROM revision;

-- 활성 리비전 연결(데이터 변경 CTE는 같은 문장의 UPDATE에서 보이지 않으므로 분리)
UPDATE cms_content c
SET active_revision_id = r.id
FROM cms_content_revision r
WHERE r.content_id = c.id
    AND r.workflow_status = 'MERGED'
    AND c.active_revision_id IS NULL;

-- 기본 페이지 ↔ 텍사너미 분류 연결
INSERT INTO cms_content_taxonomy_map (content_id, taxonomy_id) SELECT c.id, n.id FROM cms_content c JOIN cms_taxonomy_group g ON g.code = 'TOPIC' JOIN cms_taxonomy_node n ON n.group_id = g.id AND n.code IN ('INTRO') WHERE c.slug = 'about-sunset-cms';
INSERT INTO cms_content_taxonomy_map (content_id, taxonomy_id) SELECT c.id, n.id FROM cms_content c JOIN cms_taxonomy_group g ON g.code = 'TOPIC' JOIN cms_taxonomy_node n ON n.group_id = g.id AND n.code IN ('NOTICE') WHERE c.slug = 'service-opening';
INSERT INTO cms_content_taxonomy_map (content_id, taxonomy_id) SELECT c.id, n.id FROM cms_content c JOIN cms_taxonomy_group g ON g.code = 'TOPIC' JOIN cms_taxonomy_node n ON n.group_id = g.id AND n.code IN ('NOTICE', 'OPERATIONS') WHERE c.slug = 'content-guidelines';
INSERT INTO cms_content_taxonomy_map (content_id, taxonomy_id) SELECT c.id, n.id FROM cms_content c JOIN cms_taxonomy_group g ON g.code = 'TOPIC' JOIN cms_taxonomy_node n ON n.group_id = g.id AND n.code IN ('GUIDE', 'GETTING_STARTED') WHERE c.slug = 'getting-started';
INSERT INTO cms_content_taxonomy_map (content_id, taxonomy_id) SELECT c.id, n.id FROM cms_content c JOIN cms_taxonomy_group g ON g.code = 'TOPIC' JOIN cms_taxonomy_node n ON n.group_id = g.id AND n.code IN ('GUIDE', 'GEO') WHERE c.slug = 'writing-with-templates';
INSERT INTO cms_content_taxonomy_map (content_id, taxonomy_id) SELECT c.id, n.id FROM cms_content c JOIN cms_taxonomy_group g ON g.code = 'TOPIC' JOIN cms_taxonomy_node n ON n.group_id = g.id AND n.code IN ('GUIDE', 'BLOCKS') WHERE c.slug = 'block-components-guide';
INSERT INTO cms_content_taxonomy_map (content_id, taxonomy_id) SELECT c.id, n.id FROM cms_content c JOIN cms_taxonomy_group g ON g.code = 'TOPIC' JOIN cms_taxonomy_node n ON n.group_id = g.id AND n.code IN ('GUIDE') WHERE c.slug = 'menu-guide';
INSERT INTO cms_content_taxonomy_map (content_id, taxonomy_id) SELECT c.id, n.id FROM cms_content c JOIN cms_taxonomy_group g ON g.code = 'TOPIC' JOIN cms_taxonomy_node n ON n.group_id = g.id AND n.code IN ('FAQ') WHERE c.slug = 'faq';
INSERT INTO cms_content_taxonomy_map (content_id, taxonomy_id) SELECT c.id, n.id FROM cms_content c JOIN cms_taxonomy_group g ON g.code = 'TOPIC' JOIN cms_taxonomy_node n ON n.group_id = g.id AND n.code IN ('RESOURCE') WHERE c.slug = 'resource-library';
INSERT INTO cms_content_taxonomy_map (content_id, taxonomy_id) SELECT c.id, n.id FROM cms_content c JOIN cms_taxonomy_group g ON g.code = 'TOPIC' JOIN cms_taxonomy_node n ON n.group_id = g.id AND n.code IN ('RESOURCE', 'BRAND') WHERE c.slug = 'brand-assets';
