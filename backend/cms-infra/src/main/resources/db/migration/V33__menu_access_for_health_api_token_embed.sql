-- V25(사이트 상태 점검)·V26(API 신청·토큰)·V27(외부 임베드)은 메뉴만 등록하고
-- 역할별 메뉴 접근/액션 행을 만들지 않아, 권한이 있는 최고 관리자조차
-- 사이드바에서 해당 메뉴를 볼 수 없었다. 다른 메뉴 마이그레이션(V20~V24, V29, V30)과
-- 같은 방식으로 cms_role_permission 기준으로 접근/액션을 부여한다.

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
WHERE m.href IN ('/admin/system/health', '/admin/system/api-tokens', '/admin/site/embed')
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
WHERE m.href IN ('/admin/system/health', '/admin/system/api-tokens', '/admin/site/embed')
ON CONFLICT (role_id, menu_id) DO NOTHING;
