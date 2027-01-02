-- V21 콘텐츠 편집 잠금 + 백업·복원.
--
-- 1) cms_content_lock: 콘텐츠당 최대 1행의 편집 잠금. 편집 화면 진입 시 획득하고
--    하트비트로 만료를 연장한다. 만료된 잠금은 다음 획득자가 가져갈 수 있으며,
--    강제 해제는 CONTENT_LOCK:UPDATE 권한자만 할 수 있다. 잠금 토큰은 해시만 저장한다.
-- 2) cms_backup_history: 백업 내보내기·복원 실행 이력(성공·실패 모두 기록).
-- 3) 권한·메뉴: 백업·복원은 시스템 관리 메뉴(SYSTEM_BACKUP)로 두고 기본은
--    최고 관리자만 부여한다. 권한 부여 메뉴(매트릭스)에서 역할별로 위임할 수 있다.
--    CONTENT_LOCK은 메뉴로 표현되지 않는 코드라 매트릭스 동기화 때 보존된다.

CREATE TABLE cms_content_lock (
    content_id BIGINT PRIMARY KEY REFERENCES cms_content(id) ON DELETE CASCADE,
    locked_by VARCHAR(50) NOT NULL REFERENCES cms_user(userid) ON UPDATE CASCADE,
    lock_token_hash VARCHAR(64) NOT NULL,
    acquired_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    heartbeat_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    expires_at TIMESTAMPTZ NOT NULL
);
COMMENT ON TABLE cms_content_lock IS '콘텐츠 편집 잠금. 콘텐츠당 1행, 만료 시 다음 편집자가 획득할 수 있다';
COMMENT ON COLUMN cms_content_lock.locked_by IS '잠금을 보유한 사용자 ID(cms_user.userid)';
COMMENT ON COLUMN cms_content_lock.lock_token_hash IS '잠금 토큰의 SHA-256 해시(원문은 보유자에게만 반환)';
COMMENT ON COLUMN cms_content_lock.expires_at IS '잠금 만료 시각. 하트비트가 연장하며 지나면 잠금이 없는 것으로 본다';
CREATE INDEX idx_cms_content_lock_expires ON cms_content_lock (expires_at);
COMMENT ON INDEX idx_cms_content_lock_expires IS '만료 잠금 조회·정리 최적화';

CREATE TABLE cms_backup_history (
    id BIGSERIAL PRIMARY KEY,
    action VARCHAR(16) NOT NULL,
    file_name VARCHAR(255),
    content_count INT NOT NULL DEFAULT 0,
    asset_count INT NOT NULL DEFAULT 0,
    checksum_sha256 VARCHAR(64),
    success BOOLEAN NOT NULL DEFAULT TRUE,
    message VARCHAR(1000),
    actor_user_id VARCHAR(50) REFERENCES cms_user(userid) ON UPDATE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT ck_cms_backup_history_action CHECK (action IN ('EXPORT', 'RESTORE'))
);
COMMENT ON TABLE cms_backup_history IS '백업 내보내기·복원 실행 이력. 실패한 복원도 롤백 후 별도로 기록한다';
COMMENT ON COLUMN cms_backup_history.action IS 'EXPORT(내보내기) 또는 RESTORE(복원)';
COMMENT ON COLUMN cms_backup_history.checksum_sha256 IS '백업 파일 본문 체크섬(SHA-256)';
CREATE INDEX idx_cms_backup_history_created ON cms_backup_history (created_at DESC, id DESC);
COMMENT ON INDEX idx_cms_backup_history_created IS '백업 이력 최신순 조회 최적화';

-- 강제 해제 권한: 최고 관리자·편집자 기본 부여, 그 외 역할은 그룹 권한으로 위임 가능.
INSERT INTO cms_role_permission (role_id, resource_code, action)
VALUES
    ('SUPER_ADMIN', 'CONTENT_LOCK', 'UPDATE'),
    ('EDITOR', 'CONTENT_LOCK', 'UPDATE'),
    -- 백업·복원: 전체 콘텐츠·자산 메타데이터가 담기므로 기본은 최고 관리자만.
    ('SUPER_ADMIN', 'SYSTEM_BACKUP', 'READ'),
    ('SUPER_ADMIN', 'SYSTEM_BACKUP', 'CREATE'),
    ('SUPER_ADMIN', 'SYSTEM_BACKUP', 'UPDATE')
ON CONFLICT (role_id, resource_code, action) DO NOTHING;

-- 관리자 메뉴: 시스템 관리 그룹 맨 뒤에 백업·복원을 추가한다.
INSERT INTO cms_menu (
        group_label, group_sort_order, sort_order, label, href, icon_key,
        description, enabled, sidebar_visible, resource_code,
        required_action, match_mode, supports_excel_export
    )
SELECT '시스템 관리', 6,
    COALESCE((SELECT MAX(sort_order) + 1 FROM cms_menu WHERE group_label = '시스템 관리'), 10),
    '백업·복원', '/admin/system/backup', 'download',
    '콘텐츠와 자산 메타데이터를 파일로 백업하고 검증·미리보기 후 복원합니다.',
    TRUE, TRUE, 'SYSTEM_BACKUP', 'READ', 'EXACT', FALSE
WHERE NOT EXISTS (
        SELECT 1 FROM cms_menu WHERE href = '/admin/system/backup'
    );

-- 메뉴 접근·세부 액션: V1·V4 시드와 같은 규칙(권한 행 존재 여부)으로 이 메뉴만 채운다.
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
WHERE m.href = '/admin/system/backup'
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
WHERE m.href = '/admin/system/backup'
ON CONFLICT (role_id, menu_id) DO NOTHING;
