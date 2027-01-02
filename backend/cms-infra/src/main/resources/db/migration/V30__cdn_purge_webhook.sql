-- V30 CDN purge 웹훅.
--
-- 콘텐츠 발행·취소·삭제 이벤트가 발행 후처리 큐를 통과할 때, 활성화된 CDN 대상마다
-- 서명된 웹훅(HMAC-SHA256)을 발송해 CDN 캐시 무효화를 요청한다. 대상이 없거나
-- 비활성이면 아무것도 보내지 않는다. 발송 결과는 cms_cdn_purge_log에 남기고
-- 실패 건은 설정 화면에서 재발송할 수 있다.
-- 서명 키는 AES-256-GCM 암호문만 저장한다(키는 CMS_SECRET_ENCRYPTION_KEY 환경변수).
-- 권한·메뉴: 사이트 관리 > CDN 캐시 무효화(SITE_CDN). 설정 변경·수동 발송은
-- 최고 관리자만, 이력 조회는 편집자까지 기본 부여한다.

CREATE TABLE cms_cdn_target (
    id BIGSERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    provider VARCHAR(30) NOT NULL DEFAULT 'GENERIC',
    webhook_url VARCHAR(1000) NOT NULL,
    public_base_url VARCHAR(1000),
    signing_secret_encrypted TEXT,
    enabled BOOLEAN NOT NULL DEFAULT TRUE,
    timeout_seconds INT NOT NULL DEFAULT 10,
    max_attempts INT NOT NULL DEFAULT 3,
    created_by VARCHAR(50) REFERENCES cms_user(userid) ON UPDATE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT ck_cms_cdn_target_provider CHECK (
        provider IN ('GENERIC', 'CLOUDFLARE', 'CLOUDFRONT', 'FASTLY', 'AKAMAI')
    ),
    CONSTRAINT ck_cms_cdn_target_timeout CHECK (timeout_seconds BETWEEN 1 AND 30),
    CONSTRAINT ck_cms_cdn_target_attempts CHECK (max_attempts BETWEEN 1 AND 5)
);
COMMENT ON TABLE cms_cdn_target IS 'CDN purge 웹훅 수신 대상. 활성화된 대상에만 발행 이벤트를 발송한다';
COMMENT ON COLUMN cms_cdn_target.provider IS 'CDN 종류(설정 예제 안내용). 발송 자체는 서명 웹훅으로 통일한다';
COMMENT ON COLUMN cms_cdn_target.public_base_url IS '공개 사이트 기준 URL. purge 대상 URL을 만들 때 경로 앞에 붙인다';
COMMENT ON COLUMN cms_cdn_target.signing_secret_encrypted IS '웹훅 HMAC 서명 키의 AES-256-GCM 암호문(평문 저장 금지)';

CREATE TABLE cms_cdn_purge_log (
    id BIGSERIAL PRIMARY KEY,
    target_id BIGINT REFERENCES cms_cdn_target(id) ON DELETE SET NULL,
    target_name VARCHAR(100) NOT NULL,
    event_type VARCHAR(50) NOT NULL,
    content_id BIGINT,
    delivery_id VARCHAR(64) NOT NULL,
    urls JSONB NOT NULL DEFAULT '[]',
    success BOOLEAN NOT NULL DEFAULT FALSE,
    attempts INT NOT NULL DEFAULT 0,
    http_status INT,
    error_message VARCHAR(1000),
    elapsed_ms BIGINT NOT NULL DEFAULT 0,
    requested_by VARCHAR(50),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
COMMENT ON TABLE cms_cdn_purge_log IS 'CDN purge 웹훅 발송 이력(성공·실패 모두 기록, 실패 건 재발송 가능)';
COMMENT ON COLUMN cms_cdn_purge_log.delivery_id IS '발송 식별자. 수신 측 멱등 처리와 서명 검증 추적에 쓴다';
COMMENT ON COLUMN cms_cdn_purge_log.urls IS '무효화를 요청한 URL 목록(JSON 배열)';
CREATE INDEX idx_cms_cdn_purge_log_created ON cms_cdn_purge_log (created_at DESC, id DESC);
COMMENT ON INDEX idx_cms_cdn_purge_log_created IS 'purge 이력 최신순 조회 최적화';
CREATE INDEX idx_cms_cdn_purge_log_target ON cms_cdn_purge_log (target_id, created_at DESC);
COMMENT ON INDEX idx_cms_cdn_purge_log_target IS '대상별 purge 이력 조회 최적화';

INSERT INTO cms_role_permission (role_id, resource_code, action)
VALUES
    ('SUPER_ADMIN', 'SITE_CDN', 'READ'),
    ('SUPER_ADMIN', 'SITE_CDN', 'CREATE'),
    ('SUPER_ADMIN', 'SITE_CDN', 'UPDATE'),
    ('SUPER_ADMIN', 'SITE_CDN', 'DELETE'),
    ('EDITOR', 'SITE_CDN', 'READ')
ON CONFLICT (role_id, resource_code, action) DO NOTHING;

INSERT INTO cms_menu (
        group_label, group_sort_order, sort_order, label, href, icon_key,
        description, enabled, sidebar_visible, resource_code,
        required_action, match_mode, supports_excel_export
    )
SELECT '사이트 관리', 5,
    COALESCE((SELECT MAX(sort_order) + 1 FROM cms_menu WHERE group_label = '사이트 관리'), 13),
    'CDN 캐시 무효화', '/admin/site/cdn', 'site-cdn',
    '발행 시 CDN purge 웹훅을 발송하고 발송 이력을 확인합니다.',
    TRUE, TRUE, 'SITE_CDN', 'READ', 'EXACT', FALSE
WHERE NOT EXISTS (
        SELECT 1 FROM cms_menu WHERE href = '/admin/site/cdn'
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
WHERE m.href = '/admin/site/cdn'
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
WHERE m.href = '/admin/site/cdn'
ON CONFLICT (role_id, menu_id) DO NOTHING;
