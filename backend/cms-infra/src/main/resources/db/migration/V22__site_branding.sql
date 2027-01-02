-- V22 브랜딩(사이트 이름·로고·파비콘·대표 색).
--
-- cms_site_branding은 단일 행(id=1) 설정이다. 값이 NULL이면 설치 환경변수
-- (CMS_BRAND_NAME 등)와 기본 마크를 그대로 쓴다. 관리자 화면에서 저장한
-- 값이 환경변수보다 우선하며, 공개 화면과 관리자 화면이 같은 행을 읽는다.
-- 로고·파비콘 파일 본체는 오브젝트 스토리지에 두고 키와 검증된
-- Content-Type만 저장한다(업로드 시 매직 바이트로 형식을 확정한다).

CREATE TABLE cms_site_branding (
    id INT PRIMARY KEY,
    site_name VARCHAR(80),
    logo_file_key VARCHAR(512),
    logo_content_type VARCHAR(100),
    favicon_file_key VARCHAR(512),
    favicon_content_type VARCHAR(100),
    primary_color VARCHAR(7),
    updated_by VARCHAR(50) REFERENCES cms_user(userid) ON UPDATE CASCADE,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT ck_cms_site_branding_singleton CHECK (id = 1),
    CONSTRAINT ck_cms_site_branding_color CHECK (
        primary_color IS NULL OR primary_color ~ '^#[0-9A-Fa-f]{6}$'
    )
);
COMMENT ON TABLE cms_site_branding IS '브랜딩 단일 행 설정. NULL인 항목은 설치 환경변수·기본값을 쓴다';
COMMENT ON COLUMN cms_site_branding.site_name IS '사이트 이름(NULL이면 CMS_BRAND_NAME 또는 SUNSET CMS)';
COMMENT ON COLUMN cms_site_branding.logo_file_key IS '로고 오브젝트 스토리지 키(NULL이면 기본 마크)';
COMMENT ON COLUMN cms_site_branding.favicon_file_key IS '파비콘 오브젝트 스토리지 키(NULL이면 기본 아이콘)';
COMMENT ON COLUMN cms_site_branding.primary_color IS '대표 색 #RRGGBB(NULL이면 기본 테마 색)';

INSERT INTO cms_site_branding (id) VALUES (1)
ON CONFLICT (id) DO NOTHING;

-- 브랜딩은 사이트 정체성을 바꾸므로 기본은 최고 관리자·편집자만 수정한다.
-- 조회는 관리자 전 역할에 열어 현재 적용값을 확인할 수 있게 한다.
INSERT INTO cms_role_permission (role_id, resource_code, action)
VALUES
    ('SUPER_ADMIN', 'SITE_BRANDING', 'READ'),
    ('SUPER_ADMIN', 'SITE_BRANDING', 'UPDATE'),
    ('EDITOR', 'SITE_BRANDING', 'READ'),
    ('EDITOR', 'SITE_BRANDING', 'UPDATE'),
    ('AUTHOR', 'SITE_BRANDING', 'READ'),
    ('REVIEWER', 'SITE_BRANDING', 'READ'),
    ('VIEWER', 'SITE_BRANDING', 'READ')
ON CONFLICT (role_id, resource_code, action) DO NOTHING;

INSERT INTO cms_menu (
        group_label, group_sort_order, sort_order, label, href, icon_key,
        description, enabled, sidebar_visible, resource_code,
        required_action, match_mode, supports_excel_export
    )
SELECT '사이트 관리', 5,
    COALESCE((SELECT MAX(sort_order) + 1 FROM cms_menu WHERE group_label = '사이트 관리'), 13),
    '브랜딩', '/admin/site/branding', 'site-branding',
    '사이트 이름·로고·파비콘·대표 색을 바꿔 공개 화면과 관리자 화면에 반영합니다.',
    TRUE, TRUE, 'SITE_BRANDING', 'READ', 'EXACT', FALSE
WHERE NOT EXISTS (
        SELECT 1 FROM cms_menu WHERE href = '/admin/site/branding'
    );

INSERT INTO cms_role_menu_access (role_id, menu_id, allowed)
SELECT r.role_id,
    m.id,
    EXISTS (
        SELECT 1 FROM cms_role_permission p
        WHERE p.role_id = r.role_id
            AND p.resource_code = m.resource_code
            AND p.action = m.required_action
    )
FROM cms_role r
    CROSS JOIN cms_menu m
WHERE m.href = '/admin/site/branding'
ON CONFLICT (role_id, menu_id) DO NOTHING;

INSERT INTO cms_role_menu_action (
        role_id, menu_id, allow_read, allow_create, allow_update, allow_delete, allow_export
    )
SELECT r.role_id,
    m.id,
    EXISTS (SELECT 1 FROM cms_role_permission p
            WHERE p.role_id = r.role_id AND p.resource_code = m.resource_code AND p.action = 'READ'),
    EXISTS (SELECT 1 FROM cms_role_permission p
            WHERE p.role_id = r.role_id AND p.resource_code = m.resource_code AND p.action = 'CREATE'),
    EXISTS (SELECT 1 FROM cms_role_permission p
            WHERE p.role_id = r.role_id AND p.resource_code = m.resource_code AND p.action = 'UPDATE'),
    EXISTS (SELECT 1 FROM cms_role_permission p
            WHERE p.role_id = r.role_id AND p.resource_code = m.resource_code AND p.action = 'DELETE'),
    EXISTS (SELECT 1 FROM cms_role_permission p
            WHERE p.role_id = r.role_id AND p.resource_code = m.resource_code AND p.action = 'EXPORT_EXCEL')
FROM cms_role r
    CROSS JOIN cms_menu m
WHERE m.href = '/admin/site/branding'
ON CONFLICT (role_id, menu_id) DO NOTHING;
