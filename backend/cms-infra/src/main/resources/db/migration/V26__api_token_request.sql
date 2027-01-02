-- V26 API 신청·토큰.
--
-- 외부 사용자가 API 사용을 신청하면 관리자가 승인해 토큰을 발급한다.
-- 토큰 평문은 발급 응답에서 한 번만 보여주고 DB에는 SHA-256 해시와
-- 식별용 접두사만 저장한다. 회수·만료·사용량(누적/최근/일자별)을 관리한다.
-- 권한·메뉴: 시스템 관리 > API 신청·토큰(SYSTEM_API_TOKEN).
-- 조회는 편집자까지, 승인·발급·회수는 최고 관리자만 기본 부여한다.

CREATE TABLE cms_api_token_request (
    id BIGSERIAL PRIMARY KEY,
    applicant_name VARCHAR(100) NOT NULL,
    organization VARCHAR(200) NOT NULL,
    email VARCHAR(200) NOT NULL,
    purpose VARCHAR(1000) NOT NULL,
    requested_scopes VARCHAR(200) NOT NULL DEFAULT 'CONTENTS_READ',
    requested_expiry_days INT NOT NULL DEFAULT 90,
    status VARCHAR(20) NOT NULL DEFAULT 'PENDING',
    reviewed_by VARCHAR(50) REFERENCES cms_user(userid) ON UPDATE CASCADE,
    reviewed_at TIMESTAMPTZ,
    review_note VARCHAR(1000),
    issued_token_id BIGINT,
    client_ip VARCHAR(64),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT ck_cms_api_token_request_status CHECK (
        status IN ('PENDING', 'APPROVED', 'REJECTED')
    ),
    CONSTRAINT ck_cms_api_token_request_expiry CHECK (
        requested_expiry_days BETWEEN 1 AND 730
    )
);
COMMENT ON TABLE cms_api_token_request IS '외부 API 사용 신청. 관리자 승인 시 토큰이 발급된다';
COMMENT ON COLUMN cms_api_token_request.requested_scopes IS '신청 권한 범위(CSV: CONTENTS_READ, HEADLESS_READ)';
COMMENT ON COLUMN cms_api_token_request.review_note IS '반려 사유 또는 승인 메모';
CREATE INDEX idx_cms_api_token_request_status ON cms_api_token_request (status, created_at DESC);
COMMENT ON INDEX idx_cms_api_token_request_status IS '신청 상태별 목록 조회 최적화';
CREATE UNIQUE INDEX uq_cms_api_token_request_pending_email
    ON cms_api_token_request (LOWER(email)) WHERE status = 'PENDING';
COMMENT ON INDEX uq_cms_api_token_request_pending_email IS '같은 이메일의 대기 중 신청 중복 방지';

CREATE TABLE cms_api_token (
    id BIGSERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    organization VARCHAR(200) NOT NULL,
    email VARCHAR(200) NOT NULL,
    purpose VARCHAR(1000),
    scopes VARCHAR(200) NOT NULL DEFAULT 'CONTENTS_READ',
    token_prefix VARCHAR(32) NOT NULL,
    token_hash VARCHAR(64) NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
    expires_at TIMESTAMPTZ NOT NULL,
    revoked_at TIMESTAMPTZ,
    revoked_by VARCHAR(50) REFERENCES cms_user(userid) ON UPDATE CASCADE,
    revoke_reason VARCHAR(500),
    usage_count BIGINT NOT NULL DEFAULT 0,
    last_used_at TIMESTAMPTZ,
    last_used_ip VARCHAR(64),
    created_by VARCHAR(50) REFERENCES cms_user(userid) ON UPDATE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT ck_cms_api_token_status CHECK (status IN ('ACTIVE', 'REVOKED'))
);
COMMENT ON TABLE cms_api_token IS '외부 연동 API 토큰. 평문은 저장하지 않고 SHA-256 해시만 저장한다';
COMMENT ON COLUMN cms_api_token.token_prefix IS '토큰 식별용 접두사(평문 앞부분, 인증에는 쓰지 않는다)';
COMMENT ON COLUMN cms_api_token.token_hash IS '토큰 평문의 SHA-256 해시(hex). 인증 시 제시 토큰 해시와 비교한다';
COMMENT ON COLUMN cms_api_token.scopes IS '허용 권한 범위(CSV: CONTENTS_READ, HEADLESS_READ)';
CREATE UNIQUE INDEX uq_cms_api_token_hash ON cms_api_token (token_hash);
COMMENT ON INDEX uq_cms_api_token_hash IS '토큰 해시 조회와 중복 방지';
CREATE INDEX idx_cms_api_token_status ON cms_api_token (status, created_at DESC);
COMMENT ON INDEX idx_cms_api_token_status IS '토큰 상태별 목록 조회 최적화';

ALTER TABLE cms_api_token_request
    ADD CONSTRAINT fk_cms_api_token_request_token
    FOREIGN KEY (issued_token_id) REFERENCES cms_api_token(id) ON DELETE SET NULL;

CREATE TABLE cms_api_token_usage_day (
    token_id BIGINT NOT NULL REFERENCES cms_api_token(id) ON DELETE CASCADE,
    usage_date DATE NOT NULL,
    request_count BIGINT NOT NULL DEFAULT 0,
    PRIMARY KEY (token_id, usage_date)
);
COMMENT ON TABLE cms_api_token_usage_day IS 'API 토큰 일자별 사용량. 인증 성공 시 당일 건수를 올린다';

INSERT INTO cms_role_permission (role_id, resource_code, action)
VALUES
    ('SUPER_ADMIN', 'SYSTEM_API_TOKEN', 'READ'),
    ('SUPER_ADMIN', 'SYSTEM_API_TOKEN', 'CREATE'),
    ('SUPER_ADMIN', 'SYSTEM_API_TOKEN', 'UPDATE'),
    ('SUPER_ADMIN', 'SYSTEM_API_TOKEN', 'DELETE'),
    ('EDITOR', 'SYSTEM_API_TOKEN', 'READ')
ON CONFLICT (role_id, resource_code, action) DO NOTHING;

INSERT INTO cms_menu (
        group_label, group_sort_order, sort_order, label, href, icon_key,
        description, enabled, sidebar_visible, resource_code,
        required_action, match_mode, supports_excel_export
    )
SELECT '시스템 관리', 6,
    COALESCE((SELECT MAX(sort_order) + 1 FROM cms_menu WHERE group_label = '시스템 관리'), 14),
    'API 신청·토큰', '/admin/system/api-tokens', 'system-api-token',
    '외부 API 사용 신청을 승인하고 토큰 발급·회수·사용량을 관리합니다.',
    TRUE, TRUE, 'SYSTEM_API_TOKEN', 'READ', 'EXACT', FALSE
WHERE NOT EXISTS (
        SELECT 1 FROM cms_menu WHERE href = '/admin/system/api-tokens'
    );
