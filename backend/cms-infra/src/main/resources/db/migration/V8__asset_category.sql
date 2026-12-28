-- V8: 자산 분류(DAM 카테고리) 실구현
--
-- 배경: /admin/assets/categories/manage 화면은 백엔드 분류 CRUD API가 없어
-- 자산 목록 리다이렉트 스텁이었고 사이드바 메뉴에서도 숨겨져 있었다.
-- 분류 테이블과 cms_asset.category_id 연결, 전용 API(/api/assets/categories),
-- 자산 관리 메뉴 진입점을 함께 추가한다. ASSET_CATEGORY 권한은 V1에서
-- 최고 관리자에 이미 시드돼 있다.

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

-- 2. 자산-분류 연결 (분류 삭제는 연결 자산이 있으면 서비스가 거부하고, FK가 최종 방어선)
ALTER TABLE cms_asset
    ADD COLUMN category_id BIGINT REFERENCES cms_asset_category(id) ON DELETE RESTRICT;
COMMENT ON COLUMN cms_asset.category_id IS '자산 분류(cms_asset_category.id). NULL이면 미분류.';
CREATE INDEX idx_cms_asset_category_id ON cms_asset(category_id);
COMMENT ON INDEX idx_cms_asset_category_id IS '분류별 자산 목록 필터·연결 건수 조회 최적화';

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
WHERE NOT EXISTS (SELECT 1 FROM cms_menu WHERE href = '/admin/assets/categories/manage');

-- 4. 역할×메뉴 접근: 메뉴 resource_code + required_action 권한 보유 시 허용 (V1·V6 규칙 동일)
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
WHERE m.href = '/admin/assets/categories/manage'
ON CONFLICT (role_id, menu_id) DO NOTHING;

-- 5. 역할×메뉴 세부 액션: cms_role_permission 존재 여부를 플래그로 복제 (V1·V6 규칙 동일)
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
WHERE m.href = '/admin/assets/categories/manage'
ON CONFLICT (role_id, menu_id) DO NOTHING;
