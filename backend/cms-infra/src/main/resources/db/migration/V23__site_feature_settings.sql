-- V23 사이트 설정 토글(기능 on/off).
--
-- cms_site_feature_setting의 행 하나가 공개 기능 하나의 스위치다. 끄면
-- 공개 API가 실제로 막히고(검색 403, 배너·팝업 빈 목록, 사이트맵 404,
-- 외부 연동 API 403) 공개 화면에서도 진입점이 사라진다. 저장만 하고
-- 반영되지 않는 토글은 두지 않는다. 행이 없으면 켜진 것으로 본다.
-- 기본 권한은 최고 관리자만이며 권한 부여 메뉴에서 위임할 수 있다.

CREATE TABLE cms_site_feature_setting (
    feature_code VARCHAR(40) PRIMARY KEY,
    enabled BOOLEAN NOT NULL DEFAULT TRUE,
    updated_by VARCHAR(50) REFERENCES cms_user(userid) ON UPDATE CASCADE,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
COMMENT ON TABLE cms_site_feature_setting IS '공개 기능 on/off 스위치. 행이 없으면 켜진 것으로 본다';
COMMENT ON COLUMN cms_site_feature_setting.feature_code IS 'SEARCH/BANNER/POPUP/SITEMAP/EXTERNAL_API/CONSENT_BANNER';

INSERT INTO cms_site_feature_setting (feature_code, enabled)
VALUES
    ('SEARCH', TRUE),
    ('BANNER', TRUE),
    ('POPUP', TRUE),
    ('SITEMAP', TRUE),
    ('EXTERNAL_API', TRUE)
ON CONFLICT (feature_code) DO NOTHING;

INSERT INTO cms_role_permission (role_id, resource_code, action)
VALUES
    ('SUPER_ADMIN', 'SYSTEM_SITE_SETTING', 'READ'),
    ('SUPER_ADMIN', 'SYSTEM_SITE_SETTING', 'UPDATE')
ON CONFLICT (role_id, resource_code, action) DO NOTHING;

INSERT INTO cms_menu (
        group_label, group_sort_order, sort_order, label, href, icon_key,
        description, enabled, sidebar_visible, resource_code,
        required_action, match_mode, supports_excel_export
    )
SELECT '시스템 관리', 6,
    COALESCE((SELECT MAX(sort_order) + 1 FROM cms_menu WHERE group_label = '시스템 관리'), 10),
    '사이트 설정', '/admin/system/site-settings', 'site-settings',
    '검색·배너·팝업·사이트맵·외부 연동 API·동의 배너를 켜고 끕니다. 끄면 공개 화면과 API에 즉시 반영됩니다.',
    TRUE, TRUE, 'SYSTEM_SITE_SETTING', 'READ', 'EXACT', FALSE
WHERE NOT EXISTS (
        SELECT 1 FROM cms_menu WHERE href = '/admin/system/site-settings'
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
WHERE m.href = '/admin/system/site-settings'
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
WHERE m.href = '/admin/system/site-settings'
ON CONFLICT (role_id, menu_id) DO NOTHING;
