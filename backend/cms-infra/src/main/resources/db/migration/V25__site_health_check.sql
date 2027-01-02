-- V25 사이트 상태 점검.
--
-- 관리자 화면에서 DB·Redis·검색·스토리지·worker 큐·공개/관리자 응답을
-- 실제로 점검한 결과를 실행 단위로 남긴다. 항목별 상태·원인·조치 안내는
-- items JSONB 배열에 저장해 최근 점검과 이력을 그대로 다시 보여준다.
-- 권한·메뉴: 시스템 관리 > 사이트 상태 점검(SYSTEM_HEALTH).
-- 조회는 편집자까지, 점검 실행은 최고 관리자만 기본 부여한다.

CREATE TABLE cms_site_health_run (
    id BIGSERIAL PRIMARY KEY,
    overall_status VARCHAR(20) NOT NULL,
    items JSONB NOT NULL DEFAULT '[]',
    checked_by VARCHAR(50) REFERENCES cms_user(userid) ON UPDATE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT ck_cms_site_health_run_status CHECK (
        overall_status IN ('UP', 'DEGRADED', 'DOWN')
    )
);
COMMENT ON TABLE cms_site_health_run IS '사이트 상태 점검 실행 이력. 항목별 결과는 items JSONB에 저장한다';
COMMENT ON COLUMN cms_site_health_run.overall_status IS '전체 상태(UP 정상, DEGRADED 일부 이상, DOWN 장애)';
COMMENT ON COLUMN cms_site_health_run.items IS '항목별 점검 결과 배열(key, label, status, detail, cause, action, latencyMs)';
CREATE INDEX idx_cms_site_health_run_created ON cms_site_health_run (created_at DESC, id DESC);
COMMENT ON INDEX idx_cms_site_health_run_created IS '최근 점검 이력 조회 최적화';

INSERT INTO cms_role_permission (role_id, resource_code, action)
VALUES
    ('SUPER_ADMIN', 'SYSTEM_HEALTH', 'READ'),
    ('SUPER_ADMIN', 'SYSTEM_HEALTH', 'UPDATE'),
    ('EDITOR', 'SYSTEM_HEALTH', 'READ')
ON CONFLICT (role_id, resource_code, action) DO NOTHING;

INSERT INTO cms_menu (
        group_label, group_sort_order, sort_order, label, href, icon_key,
        description, enabled, sidebar_visible, resource_code,
        required_action, match_mode, supports_excel_export
    )
SELECT '시스템 관리', 6,
    COALESCE((SELECT MAX(sort_order) + 1 FROM cms_menu WHERE group_label = '시스템 관리'), 13),
    '사이트 상태 점검', '/admin/system/health', 'system-health',
    'DB·Redis·검색·스토리지·worker·공개/관리자 응답을 실제로 점검합니다.',
    TRUE, TRUE, 'SYSTEM_HEALTH', 'READ', 'EXACT', FALSE
WHERE NOT EXISTS (
        SELECT 1 FROM cms_menu WHERE href = '/admin/system/health'
    );
