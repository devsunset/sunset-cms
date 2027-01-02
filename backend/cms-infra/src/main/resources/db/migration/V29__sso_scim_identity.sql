-- V29 SSO(OIDC)·SCIM 사용자 프로비저닝.
--
-- 1) cms_identity_provider: 외부 IdP 연동 설정 단일 행(id=1). 기본값은 비활성이며,
--    관리자가 설정 화면에서 켜고 값을 채웠을 때만 SSO 로그인·SCIM 엔드포인트가 동작한다.
--    client secret은 AES-256-GCM 암호문만 저장하고(키는 CMS_SECRET_ENCRYPTION_KEY 환경변수),
--    SCIM 토큰은 SHA-256 해시만 저장한다(원문은 발급 시 한 번만 표시).
-- 2) cms_user_identity_link: OIDC subject와 CMS 계정의 연결. 이메일이 바뀌어도
--    같은 사용자로 인식하기 위해 subject를 기준으로 삼는다.
-- 3) cms_sso_login_ticket: OIDC 콜백 후 프론트(NextAuth)로 세션을 넘기기 위한
--    일회용 티켓. 해시만 저장하고 60초 안에 한 번만 교환할 수 있다.
-- 4) cms_user.external_id / identity_source: SCIM externalId와 계정 출처(LOCAL/SSO/SCIM).
-- 5) 권한·메뉴: 시스템 관리 > SSO·SCIM 설정(SYSTEM_IDENTITY). IdP 설정은 계정 전체에
--    영향을 주므로 기본은 최고 관리자만 부여하고 권한 부여 메뉴에서 위임할 수 있다.

CREATE TABLE cms_identity_provider (
    id INT PRIMARY KEY CHECK (id = 1),
    sso_enabled BOOLEAN NOT NULL DEFAULT FALSE,
    display_name VARCHAR(100) NOT NULL DEFAULT 'SSO 로그인',
    issuer VARCHAR(500),
    client_id VARCHAR(255),
    client_secret_encrypted TEXT,
    scopes VARCHAR(500) NOT NULL DEFAULT 'openid profile email',
    username_claim VARCHAR(100) NOT NULL DEFAULT 'preferred_username',
    email_claim VARCHAR(100) NOT NULL DEFAULT 'email',
    name_claim VARCHAR(100) NOT NULL DEFAULT 'name',
    groups_claim VARCHAR(100) NOT NULL DEFAULT 'groups',
    role_mapping JSONB NOT NULL DEFAULT '{}',
    default_role VARCHAR(50) NOT NULL DEFAULT 'VIEWER' REFERENCES cms_role(role_id) ON UPDATE CASCADE,
    jit_provisioning BOOLEAN NOT NULL DEFAULT FALSE,
    scim_enabled BOOLEAN NOT NULL DEFAULT FALSE,
    scim_token_hash VARCHAR(64),
    scim_token_created_at TIMESTAMPTZ,
    updated_by VARCHAR(50) REFERENCES cms_user(userid) ON UPDATE CASCADE,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
COMMENT ON TABLE cms_identity_provider IS 'OIDC SSO·SCIM 연동 설정(단일 행). 비활성이 기본이며 설정했을 때만 동작한다';
COMMENT ON COLUMN cms_identity_provider.issuer IS 'OIDC issuer URL. 디스커버리 문서는 {issuer}/.well-known/openid-configuration에서 읽는다';
COMMENT ON COLUMN cms_identity_provider.client_secret_encrypted IS 'OIDC client secret의 AES-256-GCM 암호문(평문 저장 금지)';
COMMENT ON COLUMN cms_identity_provider.role_mapping IS 'IdP 그룹명 → CMS 역할 코드 매핑 JSON. 예: {"cms-editors":"EDITOR"}';
COMMENT ON COLUMN cms_identity_provider.jit_provisioning IS 'SSO 최초 로그인 시 계정을 자동 생성할지 여부. 끄면 기존 계정만 연결한다';
COMMENT ON COLUMN cms_identity_provider.scim_token_hash IS 'SCIM Bearer 토큰의 SHA-256 해시(원문은 발급 시 한 번만 표시)';
INSERT INTO cms_identity_provider (id) VALUES (1);

CREATE TABLE cms_user_identity_link (
    userid VARCHAR(50) NOT NULL REFERENCES cms_user(userid) ON UPDATE CASCADE ON DELETE CASCADE,
    provider VARCHAR(20) NOT NULL DEFAULT 'OIDC',
    subject VARCHAR(255) NOT NULL,
    email VARCHAR(255),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    last_login_at TIMESTAMPTZ,
    PRIMARY KEY (provider, subject)
);
COMMENT ON TABLE cms_user_identity_link IS 'OIDC subject와 CMS 계정 연결. subject가 사용자 식별 기준이다';
CREATE INDEX idx_cms_user_identity_link_userid ON cms_user_identity_link (userid);
COMMENT ON INDEX idx_cms_user_identity_link_userid IS '계정별 연동 연결 조회 최적화';

CREATE TABLE cms_sso_login_ticket (
    ticket_hash VARCHAR(64) PRIMARY KEY,
    userid VARCHAR(50) NOT NULL REFERENCES cms_user(userid) ON UPDATE CASCADE ON DELETE CASCADE,
    expires_at TIMESTAMPTZ NOT NULL,
    used_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
COMMENT ON TABLE cms_sso_login_ticket IS 'OIDC 콜백 후 세션 교환용 일회용 티켓(해시만 저장, 60초 유효)';
CREATE INDEX idx_cms_sso_login_ticket_expires ON cms_sso_login_ticket (expires_at);
COMMENT ON INDEX idx_cms_sso_login_ticket_expires IS '만료 티켓 정리 최적화';

ALTER TABLE cms_user ADD COLUMN external_id VARCHAR(255);
ALTER TABLE cms_user ADD COLUMN identity_source VARCHAR(20) NOT NULL DEFAULT 'LOCAL';
COMMENT ON COLUMN cms_user.external_id IS 'SCIM externalId(IdP 쪽 사용자 식별자)';
COMMENT ON COLUMN cms_user.identity_source IS '계정 출처(LOCAL, SSO, SCIM)';
CREATE UNIQUE INDEX uq_cms_user_external_id ON cms_user (external_id) WHERE external_id IS NOT NULL;
COMMENT ON INDEX uq_cms_user_external_id IS 'SCIM externalId 중복 방지(NULL은 제외)';

INSERT INTO cms_role_permission (role_id, resource_code, action)
VALUES
    ('SUPER_ADMIN', 'SYSTEM_IDENTITY', 'READ'),
    ('SUPER_ADMIN', 'SYSTEM_IDENTITY', 'UPDATE')
ON CONFLICT (role_id, resource_code, action) DO NOTHING;

INSERT INTO cms_menu (
        group_label, group_sort_order, sort_order, label, href, icon_key,
        description, enabled, sidebar_visible, resource_code,
        required_action, match_mode, supports_excel_export
    )
SELECT '시스템 관리', 6,
    COALESCE((SELECT MAX(sort_order) + 1 FROM cms_menu WHERE group_label = '시스템 관리'), 10),
    'SSO·SCIM 설정', '/admin/system/identity', 'system-identity',
    'OIDC 싱글사인온과 SCIM 사용자 프로비저닝을 설정합니다. 설정했을 때만 동작합니다.',
    TRUE, TRUE, 'SYSTEM_IDENTITY', 'READ', 'EXACT', FALSE
WHERE NOT EXISTS (
        SELECT 1 FROM cms_menu WHERE href = '/admin/system/identity'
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
WHERE m.href = '/admin/system/identity'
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
WHERE m.href = '/admin/system/identity'
ON CONFLICT (role_id, menu_id) DO NOTHING;
