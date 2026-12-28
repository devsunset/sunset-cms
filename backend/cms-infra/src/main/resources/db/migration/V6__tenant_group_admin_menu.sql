-- V6: 그룹(테넌트) 관리 화면 메뉴 + 삭제 권한 시드
--
-- 배경: 그룹 소속은 공통 코드 TENANT_GROUP + 사용자 groupIds 매핑만 있고
-- 전용 관리 화면·컨트롤러가 없어 공통코드 화면에서 항목을 직접 다뤄야 했다.
-- 전용 API(/api/admin/system/groups)와 화면(/admin/system/groups)을 추가하면서
-- 메뉴 행과 GROUP_COMPANY DELETE 권한(기존 시드는 READ/CREATE/UPDATE만)을 심는다.
-- 삭제는 소속 사용자·자산이 있으면 서버가 거부하므로 최고 관리자 전용으로 둔다.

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
WHERE NOT EXISTS (SELECT 1 FROM cms_menu WHERE href = '/admin/system/groups');

-- 3. 역할×메뉴 접근: 메뉴 resource_code + required_action 권한 보유 시 허용 (V1·V4 규칙 동일)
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
    CROSS JOIN cms_menu m
WHERE m.href = '/admin/system/groups'
ON CONFLICT (role_id, menu_id) DO NOTHING;

-- 4. 역할×메뉴 세부 액션: cms_role_permission 존재 여부를 플래그로 복제 (V1·V4 규칙 동일)
INSERT INTO cms_role_menu_action (
        role_id, menu_id, allow_read, allow_create, allow_update,
        allow_delete, allow_export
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
WHERE m.href = '/admin/system/groups'
ON CONFLICT (role_id, menu_id) DO NOTHING;
