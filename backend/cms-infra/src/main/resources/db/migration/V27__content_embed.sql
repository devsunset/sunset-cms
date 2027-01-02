-- V27 외부 제공 헤드리스 임베드.
--
-- 발행 콘텐츠를 외부 사이트에 임베드할 수 있는 코드 조각과 헤드리스 JSON을
-- 제공한다. 임베드마다 허용 도메인을 제한하고, JSON 요청의 Origin/Referer
-- 호스트가 허용 목록에 없으면 거부한다. embed_key는 공개 식별자이며
-- 인증 수단이 아니다(도메인 제한이 접근 통제다).
-- 권한·메뉴: 사이트 관리 > 외부 임베드(SITE_EMBED).
-- 조회·등록·수정은 편집자까지, 삭제는 최고 관리자만 기본 부여한다.

CREATE TABLE cms_content_embed (
    id BIGSERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    content_slug VARCHAR(300) NOT NULL,
    embed_key VARCHAR(64) NOT NULL,
    allowed_domains VARCHAR(2000) NOT NULL,
    theme VARCHAR(20) NOT NULL DEFAULT 'AUTO',
    max_width_px INT NOT NULL DEFAULT 720,
    show_title BOOLEAN NOT NULL DEFAULT TRUE,
    enabled BOOLEAN NOT NULL DEFAULT TRUE,
    view_count BIGINT NOT NULL DEFAULT 0,
    last_viewed_at TIMESTAMPTZ,
    created_by VARCHAR(50) REFERENCES cms_user(userid) ON UPDATE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT ck_cms_content_embed_theme CHECK (theme IN ('AUTO', 'LIGHT', 'DARK')),
    CONSTRAINT ck_cms_content_embed_width CHECK (max_width_px BETWEEN 320 AND 1200)
);
COMMENT ON TABLE cms_content_embed IS '외부 사이트 임베드 정의. 발행 콘텐츠 1건을 허용 도메인에만 제공한다';
COMMENT ON COLUMN cms_content_embed.embed_key IS '임베드 공개 식별자(코드 조각에 포함). 인증 수단이 아니다';
COMMENT ON COLUMN cms_content_embed.allowed_domains IS '허용 도메인 호스트 목록(CSV, *.도메인 와일드카드와 전체 허용 * 지원)';
CREATE UNIQUE INDEX uq_cms_content_embed_key ON cms_content_embed (embed_key);
COMMENT ON INDEX uq_cms_content_embed_key IS '임베드 키 조회와 중복 방지';
CREATE INDEX idx_cms_content_embed_slug ON cms_content_embed (content_slug);
COMMENT ON INDEX idx_cms_content_embed_slug IS '콘텐츠별 임베드 조회 최적화';

INSERT INTO cms_role_permission (role_id, resource_code, action)
VALUES
    ('SUPER_ADMIN', 'SITE_EMBED', 'READ'),
    ('SUPER_ADMIN', 'SITE_EMBED', 'CREATE'),
    ('SUPER_ADMIN', 'SITE_EMBED', 'UPDATE'),
    ('SUPER_ADMIN', 'SITE_EMBED', 'DELETE'),
    ('EDITOR', 'SITE_EMBED', 'READ'),
    ('EDITOR', 'SITE_EMBED', 'CREATE'),
    ('EDITOR', 'SITE_EMBED', 'UPDATE')
ON CONFLICT (role_id, resource_code, action) DO NOTHING;

INSERT INTO cms_menu (
        group_label, group_sort_order, sort_order, label, href, icon_key,
        description, enabled, sidebar_visible, resource_code,
        required_action, match_mode, supports_excel_export
    )
SELECT '사이트 관리', 5,
    COALESCE((SELECT MAX(sort_order) + 1 FROM cms_menu WHERE group_label = '사이트 관리'), 14),
    '외부 임베드', '/admin/site/embed', 'site-embed',
    '발행 콘텐츠를 외부 사이트에 임베드하는 코드와 헤드리스 JSON을 제공합니다.',
    TRUE, TRUE, 'SITE_EMBED', 'READ', 'EXACT', FALSE
WHERE NOT EXISTS (
        SELECT 1 FROM cms_menu WHERE href = '/admin/site/embed'
    );
