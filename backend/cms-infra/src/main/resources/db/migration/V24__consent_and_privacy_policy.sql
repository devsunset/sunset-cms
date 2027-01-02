-- V24 동의·개인정보(쿠키/개인정보 동의 배너, 동의 기록, 처리방침 관리, 철회).
--
-- cms_privacy_policy는 단일 행(id=1) 처리방침이다. 본문을 저장하면 버전이
-- 올라가고, 방문자 브라우저는 버전이 바뀌면 동의 배너를 다시 본다.
-- cms_consent_record는 동의·거부·철회 기록으로, 방문자 키와 IP는 해시만
-- 저장해 원본 식별자를 남기지 않는다. 동의 배너 자체의 on/off는 V23
-- 토글(CONSENT_BANNER)로 제어하며, 꺼도 철회 기록은 계속 받는다.

CREATE TABLE cms_privacy_policy (
    id INT PRIMARY KEY,
    version INT NOT NULL DEFAULT 1,
    title VARCHAR(200) NOT NULL DEFAULT '개인정보 처리방침',
    body TEXT NOT NULL DEFAULT '',
    banner_message VARCHAR(500) NOT NULL DEFAULT
        '이 사이트는 서비스 제공과 이용 통계 분석을 위해 쿠키를 사용합니다. 동의하시면 쿠키 사용과 개인정보 처리에 동의한 것으로 봅니다.',
    effective_at DATE,
    published BOOLEAN NOT NULL DEFAULT TRUE,
    updated_by VARCHAR(50) REFERENCES cms_user(userid) ON UPDATE CASCADE,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT ck_cms_privacy_policy_singleton CHECK (id = 1),
    CONSTRAINT ck_cms_privacy_policy_version CHECK (version >= 1)
);
COMMENT ON TABLE cms_privacy_policy IS '개인정보 처리방침 단일 행. 저장 시 버전이 올라가 동의 배너가 다시 표시된다';
COMMENT ON COLUMN cms_privacy_policy.version IS '처리방침 버전. 동의 기록과 브라우저 동의 상태의 기준';
COMMENT ON COLUMN cms_privacy_policy.body IS '처리방침 본문(일반 텍스트, 줄바꿈 유지)';
COMMENT ON COLUMN cms_privacy_policy.banner_message IS '동의 배너 안내 문구';
COMMENT ON COLUMN cms_privacy_policy.published IS '공개 여부. 끄면 공개 처리방침 페이지와 배너가 숨겨진다';

INSERT INTO cms_privacy_policy (id, version, title, body, effective_at)
VALUES (
    1, 1, '개인정보 처리방침',
    '1. 개인정보의 처리 목적' || E'\n'
        || '이 사이트는 콘텐츠 제공, 문의 응대, 이용 통계 분석을 위해 필요한 최소한의 개인정보를 처리합니다.' || E'\n\n'
        || '2. 처리하는 개인정보 항목' || E'\n'
        || '쿠키 동의 기록(동의 여부, 동의 시각, 처리방침 버전)과 접속 기록(IP 해시, 브라우저 정보)을 처리합니다.' || E'\n\n'
        || '3. 개인정보의 보유 및 이용 기간' || E'\n'
        || '동의 기록은 동의 철회 후에도 분쟁 대응을 위해 관련 법령이 정한 기간 동안 보관한 뒤 파기합니다.' || E'\n\n'
        || '4. 동의 철회' || E'\n'
        || '방문자는 페이지 하단의 동의 철회 메뉴에서 언제든지 동의를 철회할 수 있으며, 철회 즉시 분석용 쿠키 사용이 중단됩니다.' || E'\n\n'
        || '5. 개인정보 보호책임자' || E'\n'
        || '개인정보 처리에 관한 문의는 사이트 운영자에게 연락해 주시기 바랍니다.',
    CURRENT_DATE
)
ON CONFLICT (id) DO NOTHING;

CREATE TABLE cms_consent_record (
    id BIGSERIAL PRIMARY KEY,
    visitor_key_hash VARCHAR(64) NOT NULL,
    action VARCHAR(16) NOT NULL,
    policy_version INT NOT NULL,
    ip_hash VARCHAR(64),
    user_agent VARCHAR(300),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT ck_cms_consent_record_action CHECK (action IN ('GRANT', 'DENY', 'WITHDRAW'))
);
COMMENT ON TABLE cms_consent_record IS '쿠키·개인정보 동의/거부/철회 기록. 방문자 키와 IP는 SHA-256 해시만 저장';
COMMENT ON COLUMN cms_consent_record.action IS 'GRANT(동의) / DENY(거부) / WITHDRAW(철회)';
COMMENT ON COLUMN cms_consent_record.policy_version IS '기록 당시 처리방침 버전';
CREATE INDEX idx_cms_consent_record_created ON cms_consent_record (created_at DESC, id DESC);
COMMENT ON INDEX idx_cms_consent_record_created IS '동의 기록 최신순 조회 최적화';
CREATE INDEX idx_cms_consent_record_visitor ON cms_consent_record (visitor_key_hash, created_at DESC);
COMMENT ON INDEX idx_cms_consent_record_visitor IS '방문자별 최근 동의 상태 조회 최적화';

-- 동의 배너 토글(V23 스위치에 행 추가).
INSERT INTO cms_site_feature_setting (feature_code, enabled)
VALUES ('CONSENT_BANNER', TRUE)
ON CONFLICT (feature_code) DO NOTHING;

-- 처리방침 수정과 동의 기록 조회는 기본 최고 관리자·편집자만 한다.
INSERT INTO cms_role_permission (role_id, resource_code, action)
VALUES
    ('SUPER_ADMIN', 'SITE_CONSENT', 'READ'),
    ('SUPER_ADMIN', 'SITE_CONSENT', 'UPDATE'),
    ('EDITOR', 'SITE_CONSENT', 'READ'),
    ('EDITOR', 'SITE_CONSENT', 'UPDATE')
ON CONFLICT (role_id, resource_code, action) DO NOTHING;

INSERT INTO cms_menu (
        group_label, group_sort_order, sort_order, label, href, icon_key,
        description, enabled, sidebar_visible, resource_code,
        required_action, match_mode, supports_excel_export
    )
SELECT '사이트 관리', 5,
    COALESCE((SELECT MAX(sort_order) + 1 FROM cms_menu WHERE group_label = '사이트 관리'), 13),
    '동의·개인정보', '/admin/site/consent', 'site-consent',
    '개인정보 처리방침과 동의 배너 문구를 관리하고 동의·거부·철회 기록을 조회합니다.',
    TRUE, TRUE, 'SITE_CONSENT', 'READ', 'EXACT', FALSE
WHERE NOT EXISTS (
        SELECT 1 FROM cms_menu WHERE href = '/admin/site/consent'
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
WHERE m.href = '/admin/site/consent'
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
WHERE m.href = '/admin/site/consent'
ON CONFLICT (role_id, menu_id) DO NOTHING;
