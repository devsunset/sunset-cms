-- 링크 검사·접근성 점검(사이트 관리 > 링크·접근성 점검).
-- 발행 콘텐츠 본문 블록을 검사한 실행 이력과 콘텐츠별 문제 목록을 남겨,
-- 화면을 다시 열어도 마지막 점검 결과를 그대로 확인할 수 있게 한다.
CREATE TABLE cms_quality_check_run (
    id BIGSERIAL PRIMARY KEY,
    check_type VARCHAR(20) NOT NULL,
    -- LINK, ACCESSIBILITY
    status VARCHAR(20) NOT NULL DEFAULT 'RUNNING',
    -- RUNNING, COMPLETED, FAILED
    content_count INT NOT NULL DEFAULT 0,
    target_count INT NOT NULL DEFAULT 0,
    issue_count INT NOT NULL DEFAULT 0,
    error_count INT NOT NULL DEFAULT 0,
    warning_count INT NOT NULL DEFAULT 0,
    skipped_count INT NOT NULL DEFAULT 0,
    include_external BOOLEAN NOT NULL DEFAULT TRUE,
    started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    finished_at TIMESTAMPTZ,
    created_by VARCHAR(50) REFERENCES cms_user(userid) ON UPDATE CASCADE,
    CONSTRAINT ck_cms_quality_check_run_type CHECK (check_type IN ('LINK', 'ACCESSIBILITY')),
    CONSTRAINT ck_cms_quality_check_run_status CHECK (status IN ('RUNNING', 'COMPLETED', 'FAILED'))
);
COMMENT ON TABLE cms_quality_check_run IS '링크 검사·접근성 점검 실행 이력(종류별 최근 실행을 화면에 표시)';
COMMENT ON COLUMN cms_quality_check_run.check_type IS '점검 종류(LINK, ACCESSIBILITY)';
COMMENT ON COLUMN cms_quality_check_run.status IS '실행 상태(RUNNING, COMPLETED, FAILED). 오래된 RUNNING은 다음 실행 때 FAILED로 정리';
COMMENT ON COLUMN cms_quality_check_run.content_count IS '점검한 발행 콘텐츠 수';
COMMENT ON COLUMN cms_quality_check_run.target_count IS '검사 대상 수(링크 검사: 확인한 링크 수, 접근성: 점검한 블록 수)';
COMMENT ON COLUMN cms_quality_check_run.skipped_count IS '상한 초과 등으로 검사하지 못한 대상 수';
COMMENT ON COLUMN cms_quality_check_run.include_external IS '링크 검사에서 외부 링크까지 확인했는지 여부';
CREATE INDEX idx_cms_quality_check_run_type_started
    ON cms_quality_check_run (check_type, started_at DESC, id DESC);
COMMENT ON INDEX idx_cms_quality_check_run_type_started IS '종류별 최근 점검 실행 조회 최적화';

CREATE TABLE cms_quality_check_issue (
    id BIGSERIAL PRIMARY KEY,
    run_id BIGINT NOT NULL REFERENCES cms_quality_check_run(id) ON DELETE CASCADE,
    content_id BIGINT NOT NULL,
    content_title VARCHAR(255) NOT NULL,
    public_path VARCHAR(1024),
    block_id VARCHAR(100),
    block_type VARCHAR(50),
    rule_code VARCHAR(50) NOT NULL,
    severity VARCHAR(10) NOT NULL,
    -- ERROR, WARNING
    target TEXT,
    detail TEXT NOT NULL,
    guidance TEXT NOT NULL,
    http_status INT,
    CONSTRAINT ck_cms_quality_check_issue_severity CHECK (severity IN ('ERROR', 'WARNING'))
);
COMMENT ON TABLE cms_quality_check_issue IS '점검 실행별 콘텐츠·블록 단위 문제 목록(제목·공개 경로는 점검 시점 스냅샷)';
COMMENT ON COLUMN cms_quality_check_issue.content_id IS '대상 콘텐츠 ID(cms_content.id). 콘텐츠 삭제 후에도 이력이 남도록 FK를 걸지 않는다';
COMMENT ON COLUMN cms_quality_check_issue.rule_code IS '규칙 코드(예: LINK_BROKEN_INTERNAL, A11Y_IMAGE_ALT_MISSING)';
COMMENT ON COLUMN cms_quality_check_issue.target IS '문제 대상(링크 주소, 링크 문구, 색상 값 등)';
COMMENT ON COLUMN cms_quality_check_issue.http_status IS '외부 링크 검사 HTTP 상태 코드(해당 없으면 NULL)';
CREATE INDEX idx_cms_quality_check_issue_run ON cms_quality_check_issue (run_id, content_id, id);
COMMENT ON INDEX idx_cms_quality_check_issue_run IS '실행별 문제 목록 콘텐츠 단위 조회 최적화';

-- 권한: 실무 역할(편집자·검토자·작성자)은 조회·실행, 열람자는 조회만.
-- 권한 부여 메뉴에서 역할별로 위임·회수할 수 있다.
INSERT INTO cms_role_permission (role_id, resource_code, action)
VALUES ('SUPER_ADMIN', 'SITE_QUALITY_CHECK', 'READ'),
    ('SUPER_ADMIN', 'SITE_QUALITY_CHECK', 'UPDATE'),
    ('EDITOR', 'SITE_QUALITY_CHECK', 'READ'),
    ('EDITOR', 'SITE_QUALITY_CHECK', 'UPDATE'),
    ('REVIEWER', 'SITE_QUALITY_CHECK', 'READ'),
    ('REVIEWER', 'SITE_QUALITY_CHECK', 'UPDATE'),
    ('AUTHOR', 'SITE_QUALITY_CHECK', 'READ'),
    ('AUTHOR', 'SITE_QUALITY_CHECK', 'UPDATE'),
    ('VIEWER', 'SITE_QUALITY_CHECK', 'READ')
ON CONFLICT (role_id, resource_code, action) DO NOTHING;

INSERT INTO cms_menu (
        group_label, group_sort_order, sort_order, label, href, icon_key,
        description, enabled, sidebar_visible, resource_code,
        required_action, match_mode, supports_excel_export
    )
SELECT '사이트 관리', 5,
    COALESCE((SELECT MAX(sort_order) + 1 FROM cms_menu WHERE group_label = '사이트 관리'), 13),
    '링크·접근성 점검', '/admin/site/quality-check', 'site-quality-check',
    '발행 콘텐츠의 깨진 링크와 접근성 문제를 콘텐츠별로 점검합니다.',
    TRUE, TRUE, 'SITE_QUALITY_CHECK', 'READ', 'EXACT', FALSE
WHERE NOT EXISTS (
        SELECT 1 FROM cms_menu WHERE href = '/admin/site/quality-check'
    );

-- 메뉴 접근·세부 액션: V1 시드와 같은 규칙(권한 행 존재 여부)으로 이 메뉴만 채운다.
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
WHERE m.href = '/admin/site/quality-check'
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
WHERE m.href = '/admin/site/quality-check'
ON CONFLICT (role_id, menu_id) DO NOTHING;
