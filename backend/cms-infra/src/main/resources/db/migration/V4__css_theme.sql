-- V4 CSS 테마: 테마·할당 테이블, 관리자 메뉴(사이트 관리 > CSS 테마), 권한, 샘플·가이드 시드.
--
-- 적용 우선순위는 게시물(CONTENT) > 메뉴(MENU, 상위 메뉴 상속) > 메인(HOME) > 전체(SITE)이며,
-- 해석은 Author 미리보기와 Publish 공개 조회가 같은 규칙으로 수행한다.
-- 샘플 테마 5종은 등록만 하고 어디에도 할당하지 않는다(적용은 운영자가 메뉴에서 선택).
-- 기존 DB와 신규 DB(V1~V3 적용 직후) 모두에서 같은 결과가 되도록 멱등하게 작성했다.

-- 1) CSS 테마 본문. version은 본문이 바뀔 때 오르고, content_hash는 본문 SHA-256이다.
CREATE TABLE IF NOT EXISTS cms_css_theme (
    id BIGSERIAL PRIMARY KEY,
    name VARCHAR(120) NOT NULL,
    description VARCHAR(500),
    css_body TEXT NOT NULL,
    version INT NOT NULL DEFAULT 1,
    content_hash VARCHAR(64) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_by VARCHAR(50) REFERENCES cms_user(userid) ON UPDATE CASCADE,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_by VARCHAR(50) REFERENCES cms_user(userid) ON UPDATE CASCADE,
    CONSTRAINT chk_css_theme_version CHECK (version >= 1),
    CONSTRAINT chk_css_theme_hash CHECK (content_hash ~ '^[0-9a-f]{64}$'),
    CONSTRAINT chk_css_theme_size CHECK (octet_length(css_body) <= 524288)
);
COMMENT ON TABLE cms_css_theme IS 'CSS 테마 본문. 공개 화면은 해시 URL(/api/publish/css-theme/{hash}.css)로 불러온다';
COMMENT ON COLUMN cms_css_theme.name IS '테마 이름(관리 화면 표시용)';
COMMENT ON COLUMN cms_css_theme.description IS '테마 설명(어디에 쓰면 좋은지)';
COMMENT ON COLUMN cms_css_theme.css_body IS 'CSS 본문(최대 512KB). 저장 시 외부 @import·스크립트 URL 등을 차단한다';
COMMENT ON COLUMN cms_css_theme.version IS '본문 버전. CSS 본문이 바뀔 때 1씩 오른다';
COMMENT ON COLUMN cms_css_theme.content_hash IS 'CSS 본문 SHA-256 해시(16진수). 해시 URL과 장기 캐시의 기준값';
CREATE INDEX IF NOT EXISTS idx_css_theme_hash ON cms_css_theme (content_hash);
COMMENT ON INDEX idx_css_theme_hash IS '해시 URL 본문 조회 최적화';

-- 2) 할당: 범위(SITE/HOME/MENU/CONTENT)마다 테마 한 건.
--    MENU/CONTENT의 target_id는 각각 cms_site_node.id / cms_content.id이며,
--    대상 테이블이 범위마다 달라 FK 대신 서비스가 존재를 검사한다.
CREATE TABLE IF NOT EXISTS cms_css_theme_assignment (
    id BIGSERIAL PRIMARY KEY,
    scope VARCHAR(16) NOT NULL,
    target_id BIGINT,
    theme_id BIGINT NOT NULL REFERENCES cms_css_theme(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_by VARCHAR(50) REFERENCES cms_user(userid) ON UPDATE CASCADE,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_by VARCHAR(50) REFERENCES cms_user(userid) ON UPDATE CASCADE,
    CONSTRAINT chk_css_theme_assignment_scope CHECK (scope IN ('SITE', 'HOME', 'MENU', 'CONTENT')),
    CONSTRAINT chk_css_theme_assignment_target CHECK (
        (scope IN ('SITE', 'HOME') AND target_id IS NULL)
        OR (scope IN ('MENU', 'CONTENT') AND target_id IS NOT NULL AND target_id > 0))
);
COMMENT ON TABLE cms_css_theme_assignment IS 'CSS 테마 할당. 우선순위 게시물 > 메뉴(상위 상속) > 메인 > 전체';
COMMENT ON COLUMN cms_css_theme_assignment.scope IS 'SITE 전체, HOME 메인, MENU 공개 메뉴, CONTENT 게시물';
COMMENT ON COLUMN cms_css_theme_assignment.target_id IS 'MENU는 cms_site_node.id, CONTENT는 cms_content.id, SITE/HOME은 NULL';
COMMENT ON COLUMN cms_css_theme_assignment.theme_id IS '적용할 CSS 테마 ID(cms_css_theme.id)';
CREATE UNIQUE INDEX IF NOT EXISTS uq_css_theme_assignment_single
    ON cms_css_theme_assignment (scope) WHERE target_id IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uq_css_theme_assignment_target
    ON cms_css_theme_assignment (scope, target_id) WHERE target_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_css_theme_assignment_theme
    ON cms_css_theme_assignment (theme_id);
COMMENT ON INDEX uq_css_theme_assignment_single IS '전체·메인 할당은 범위마다 한 건만 유지';
COMMENT ON INDEX uq_css_theme_assignment_target IS '메뉴·게시물 할당은 대상마다 한 건만 유지';
COMMENT ON INDEX idx_css_theme_assignment_theme IS '테마별 적용 건수 조회 최적화';

-- 2-1) 버전 이력: 생성·수정·롤백 때마다 본문 스냅샷을 남긴다.
--      롤백은 옛 본문을 새 버전으로 다시 기록하므로 이력이 지워지지 않는다.
CREATE TABLE IF NOT EXISTS cms_css_theme_version (
    id BIGSERIAL PRIMARY KEY,
    theme_id BIGINT NOT NULL REFERENCES cms_css_theme(id) ON DELETE CASCADE,
    version INT NOT NULL,
    css_body TEXT NOT NULL,
    content_hash VARCHAR(64) NOT NULL,
    note VARCHAR(200),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_by VARCHAR(50) REFERENCES cms_user(userid) ON UPDATE CASCADE,
    CONSTRAINT chk_css_theme_version_no CHECK (version >= 1),
    CONSTRAINT chk_css_theme_version_hash CHECK (content_hash ~ '^[0-9a-f]{64}$'),
    CONSTRAINT uq_css_theme_version UNIQUE (theme_id, version)
);
COMMENT ON TABLE cms_css_theme_version IS 'CSS 테마 버전 이력. 롤백은 옛 본문을 새 버전으로 기록한다';
COMMENT ON COLUMN cms_css_theme_version.version IS '테마 본문 버전 번호(1부터)';
COMMENT ON COLUMN cms_css_theme_version.note IS '기록 사유(생성·수정·롤백 등)';
CREATE INDEX IF NOT EXISTS idx_css_theme_version_theme
    ON cms_css_theme_version (theme_id, version DESC);
COMMENT ON INDEX idx_css_theme_version_theme IS '테마별 버전 이력 조회 최적화';

-- 3) 권한 SITE_CSS_THEME: 조회는 전 역할, 쓰기(생성·수정·삭제·할당)는 편집자 이상.
INSERT INTO cms_role_permission (role_id, resource_code, action)
VALUES
    ('SUPER_ADMIN', 'SITE_CSS_THEME', 'READ'),
    ('SUPER_ADMIN', 'SITE_CSS_THEME', 'CREATE'),
    ('SUPER_ADMIN', 'SITE_CSS_THEME', 'UPDATE'),
    ('SUPER_ADMIN', 'SITE_CSS_THEME', 'DELETE'),
    ('EDITOR', 'SITE_CSS_THEME', 'READ'),
    ('EDITOR', 'SITE_CSS_THEME', 'CREATE'),
    ('EDITOR', 'SITE_CSS_THEME', 'UPDATE'),
    ('EDITOR', 'SITE_CSS_THEME', 'DELETE'),
    ('REVIEWER', 'SITE_CSS_THEME', 'READ'),
    ('AUTHOR', 'SITE_CSS_THEME', 'READ'),
    ('VIEWER', 'SITE_CSS_THEME', 'READ')
ON CONFLICT (role_id, resource_code, action) DO NOTHING;

-- 4) 관리자 메뉴: 사이트 관리 그룹 맨 뒤에 CSS 테마를 추가한다(메뉴 34종).
INSERT INTO cms_menu (
        group_label, group_sort_order, sort_order, label, href, icon_key,
        description, enabled, sidebar_visible, resource_code,
        required_action, match_mode, supports_excel_export
    )
SELECT '사이트 관리', 5,
    COALESCE((SELECT MAX(sort_order) + 1 FROM cms_menu WHERE group_label = '사이트 관리'), 12),
    'CSS 테마', '/admin/site/css-themes', 'site-css-themes',
    '공개 화면 CSS 테마를 만들고 전체·메인·메뉴·게시물에 적용합니다.',
    TRUE, TRUE, 'SITE_CSS_THEME', 'READ', 'EXACT', FALSE
WHERE NOT EXISTS (
        SELECT 1 FROM cms_menu WHERE href = '/admin/site/css-themes'
    );

-- 메뉴 접근·세부 액션: V1 시드와 같은 규칙(권한 행 존재 여부)으로 이 메뉴만 채운다.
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
WHERE m.href = '/admin/site/css-themes'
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
WHERE m.href = '/admin/site/css-themes'
ON CONFLICT (role_id, menu_id) DO NOTHING;

-- 5) 샘플 CSS 테마 5종. 할당하지 않으므로 공개 화면 모습은 바뀌지 않는다.
INSERT INTO cms_css_theme (name, description, css_body, version, content_hash)
SELECT v.name, v.description, v.css_body, 1,
       encode(sha256(convert_to(v.css_body, 'UTF8')), 'hex')
FROM (VALUES
    ('기본', '흰 배경·잉크·앰버 1색의 기본 디자인입니다. 처음 시작점으로 쓰세요.', $css$/* SUNSET CMS 샘플 테마 — 기본
   흰 배경·잉크·앰버 1색. 토큰(--sunset-*)과 영역·블록·화면 키만 사용합니다. */
:root {
  --sunset-background: 0 0% 100%;
  --sunset-foreground: 222 38% 13%;
  --sunset-card: 0 0% 100%;
  --sunset-card-foreground: 222 38% 13%;
  --sunset-primary: 26 90% 37%;
  --sunset-primary-foreground: 0 0% 100%;
  --sunset-muted: 220 14% 96%;
  --sunset-muted-foreground: 220 10% 42%;
  --sunset-border: 220 13% 88%;
  --sunset-ring: 32 92% 45%;
  --sunset-radius: 0.5rem;
  --sunset-ink: 222 42% 11%;
  --sunset-amber: 36 96% 48%;
  --sunset-paper: 0 0% 100%;
  --sunset-article-link: 26 90% 37%;
  --sunset-article-accent: 36 96% 48%;
  --sunset-article-ink: 222 42% 11%;
  --sunset-content-width: 1240px;
  --sunset-article-width: 960px;
}
body { background: hsl(var(--sunset-background)); color: hsl(var(--sunset-foreground)); }
.sunset-region-header { background: hsl(var(--sunset-card)); border-bottom: 1px solid hsl(var(--sunset-border)); }
.sunset-region-gnb a[aria-current] { box-shadow: inset 0 -2px 0 hsl(var(--sunset-amber)); }
.sunset-region-footer { background: hsl(var(--sunset-background)); border-top: 1px solid hsl(var(--sunset-border)); }
.sunset-region-hero h1 { letter-spacing: -0.03em; }
.sunset-block-card { border: 1px solid hsl(var(--sunset-border)); border-radius: var(--sunset-radius); }
.sunset-block-quote { border-left: 3px solid hsl(var(--sunset-amber)); padding-left: 1rem; }
.sunset-block-cta a, .sunset-block-cta button { border-radius: 999px; }
.sunset-region-article h1, .sunset-region-article h2 { color: hsl(var(--sunset-article-ink)); }
$css$),
    ('딥 네이비 기업형', '짙은 네이비 헤더·각진 모서리·대문자 메뉴의 기업형 디자인입니다.', $css$/* SUNSET CMS 샘플 테마 — 딥 네이비 기업형
   같은 HTML이 네이비 골격·각진 카드·표 중심 레이아웃으로 바뀝니다. */
:root {
  --sunset-background: 214 32% 96%;
  --sunset-foreground: 222 47% 12%;
  --sunset-card: 0 0% 100%;
  --sunset-card-foreground: 222 47% 12%;
  --sunset-primary: 221 83% 42%;
  --sunset-primary-foreground: 0 0% 100%;
  --sunset-secondary: 214 32% 90%;
  --sunset-secondary-foreground: 222 47% 16%;
  --sunset-muted: 214 28% 92%;
  --sunset-muted-foreground: 215 20% 38%;
  --sunset-accent: 214 80% 92%;
  --sunset-accent-foreground: 224 64% 28%;
  --sunset-border: 214 24% 80%;
  --sunset-input: 214 20% 70%;
  --sunset-ring: 221 83% 50%;
  --sunset-radius: 0rem;
  --sunset-ink: 222 55% 10%;
  --sunset-amber: 199 89% 48%;
  --sunset-coral: 221 83% 53%;
  --sunset-paper: 210 40% 95%;
  --sunset-shadow: 222 47% 12%;
  --sunset-article-link: 221 83% 42%;
  --sunset-article-accent: 199 89% 42%;
  --sunset-article-ink: 222 55% 12%;
  --sunset-content-width: 1280px;
  --sunset-article-width: 1080px;
}
body { background: hsl(var(--sunset-background)); color: hsl(var(--sunset-foreground)); }
.sunset-region-header { background: hsl(var(--sunset-ink)); color: hsl(0 0% 100%); border-bottom: 4px solid hsl(var(--sunset-amber)); }
.sunset-region-header a, .sunset-region-header button, .sunset-region-header span { color: hsl(0 0% 100%); }
.sunset-region-gnb { background: hsl(var(--sunset-ink)); border-top: 1px solid hsl(var(--sunset-amber) / 0.45); text-transform: uppercase; letter-spacing: 0.06em; font-size: 0.85em; }
.sunset-region-gnb a { color: hsl(214 60% 88%); }
.sunset-region-gnb a[aria-current] { background: hsl(var(--sunset-primary)); color: hsl(0 0% 100%); box-shadow: none; }
.sunset-region-lnb { background: hsl(var(--sunset-card)); border-top: 3px solid hsl(var(--sunset-primary)); }
.sunset-region-hero { background: linear-gradient(120deg, hsl(var(--sunset-ink)), hsl(var(--sunset-primary))); color: hsl(0 0% 100%); padding: 2.5rem; }
.sunset-region-hero h1, .sunset-region-hero p, .sunset-region-hero a { color: hsl(0 0% 100%); }
.sunset-region-main { background: hsl(var(--sunset-background)); }
.sunset-region-footer { background: hsl(var(--sunset-ink)); color: hsl(214 40% 82%); border-top: 4px solid hsl(var(--sunset-amber)); }
.sunset-region-footer a, .sunset-region-footer p, .sunset-region-footer span { color: hsl(214 40% 82%); }
.sunset-region-banner { border-radius: 0; }
.sunset-region-popup { border-radius: 0; border-top: 6px solid hsl(var(--sunset-primary)); }
.sunset-block-heading { text-transform: uppercase; letter-spacing: 0.04em; }
.sunset-block-card { background: hsl(var(--sunset-card)); border: 1px solid hsl(var(--sunset-border)); border-top: 4px solid hsl(var(--sunset-primary)); border-radius: 0; box-shadow: 0 10px 24px -18px hsl(var(--sunset-shadow) / 0.55); padding: 1rem; }
.sunset-block-cta { background: hsl(var(--sunset-ink)); color: hsl(0 0% 100%); border-radius: 0; padding: 1.5rem; }
.sunset-block-cta a, .sunset-block-cta button { background: hsl(var(--sunset-amber)); color: hsl(var(--sunset-ink)); border-radius: 0; font-weight: 700; text-transform: uppercase; }
.sunset-block-quote { background: hsl(var(--sunset-accent)); border-left: 6px solid hsl(var(--sunset-primary)); padding: 1rem 1.25rem; font-weight: 600; }
.sunset-block-table table { border-collapse: collapse; }
.sunset-block-table th { background: hsl(var(--sunset-ink)); color: hsl(0 0% 100%); text-transform: uppercase; letter-spacing: 0.05em; }
.sunset-block-table tr:nth-child(even) td { background: hsl(var(--sunset-muted)); }
.sunset-block-accordion { border: 1px solid hsl(var(--sunset-border)); background: hsl(var(--sunset-card)); }
.sunset-block-tabs [role="tab"][aria-selected="true"] { background: hsl(var(--sunset-primary)); color: hsl(0 0% 100%); }
.sunset-screen-home .sunset-block-card { min-height: 100%; }
.sunset-region-article h1 { text-transform: uppercase; letter-spacing: -0.01em; }
.sunset-region-article h2 { border-bottom: 3px solid hsl(var(--sunset-primary)); padding-bottom: 0.3em; }
$css$),
    ('웜 페이퍼 매거진형', '종이 배경·세리프 제목·좁은 본문의 매거진형 디자인입니다.', $css$/* SUNSET CMS 샘플 테마 — 웜 페이퍼 매거진형
   같은 HTML이 세리프 타이포와 좁은 기사 폭의 잡지 지면으로 바뀝니다. */
:root {
  --sunset-background: 40 38% 94%;
  --sunset-foreground: 28 24% 16%;
  --sunset-card: 42 45% 97%;
  --sunset-card-foreground: 28 24% 16%;
  --sunset-primary: 18 62% 34%;
  --sunset-primary-foreground: 42 45% 97%;
  --sunset-secondary: 38 30% 88%;
  --sunset-secondary-foreground: 28 24% 20%;
  --sunset-muted: 38 30% 90%;
  --sunset-muted-foreground: 30 14% 40%;
  --sunset-accent: 38 36% 87%;
  --sunset-accent-foreground: 24 40% 24%;
  --sunset-border: 34 24% 78%;
  --sunset-input: 34 20% 70%;
  --sunset-ring: 18 62% 40%;
  --sunset-radius: 0.125rem;
  --sunset-ink: 26 28% 14%;
  --sunset-amber: 32 84% 42%;
  --sunset-coral: 12 58% 44%;
  --sunset-paper: 40 42% 92%;
  --sunset-shadow: 28 30% 20%;
  --sunset-article-link: 18 62% 32%;
  --sunset-article-accent: 32 84% 38%;
  --sunset-article-ink: 26 28% 13%;
  --sunset-font-sans: Georgia, 'Noto Serif KR', 'Apple SD Gothic Neo', serif;
  --sunset-content-width: 1080px;
  --sunset-article-width: 720px;
}
body { background: hsl(var(--sunset-background)); color: hsl(var(--sunset-foreground)); font-family: var(--sunset-font-sans); }
.sunset-region-header { background: hsl(var(--sunset-paper)); border-bottom: 3px double hsl(var(--sunset-ink)); text-align: center; }
.sunset-region-header a { font-family: var(--sunset-font-sans); }
.sunset-region-gnb { justify-content: center; border-top: 1px solid hsl(var(--sunset-border)); border-bottom: 1px solid hsl(var(--sunset-border)); font-style: italic; }
.sunset-region-gnb a[aria-current] { color: hsl(var(--sunset-primary)); box-shadow: none; text-decoration: underline; text-underline-offset: 6px; }
.sunset-region-lnb { background: hsl(var(--sunset-card)); font-style: italic; }
.sunset-region-hero { text-align: center; padding: 3rem 1rem 2rem; border-bottom: 1px solid hsl(var(--sunset-border)); }
.sunset-region-hero h1 { font-family: var(--sunset-font-sans); font-size: clamp(2.4rem, 6vw, 4.5rem); line-height: 1.05; font-weight: 500; }
.sunset-region-hero p { margin-inline: auto; font-style: italic; }
.sunset-region-main { background: hsl(var(--sunset-background)); }
.sunset-region-footer { background: hsl(var(--sunset-paper)); border-top: 3px double hsl(var(--sunset-ink)); text-align: center; font-style: italic; }
.sunset-region-banner { border: 1px solid hsl(var(--sunset-border)); background: hsl(var(--sunset-card)); }
.sunset-region-popup { background: hsl(var(--sunset-card)); border: 3px double hsl(var(--sunset-ink)); border-radius: 0; }
.sunset-block-heading { font-family: var(--sunset-font-sans); font-weight: 500; }
.sunset-block-rich-text { font-size: 1.08rem; line-height: 1.95; }
.sunset-block-card { background: transparent; border: 0; border-top: 2px solid hsl(var(--sunset-ink)); border-radius: 0; box-shadow: none; padding: 1rem 0.25rem; }
.sunset-block-quote { font-family: var(--sunset-font-sans); font-size: 1.6rem; line-height: 1.45; font-style: italic; text-align: center; border: 0; padding: 1.5rem 2rem; color: hsl(var(--sunset-primary)); }
.sunset-block-cta { background: hsl(var(--sunset-ink)); color: hsl(var(--sunset-paper)); text-align: center; padding: 2rem; border-radius: 0; }
.sunset-block-cta a, .sunset-block-cta button { background: transparent; color: hsl(var(--sunset-paper)); border: 1px solid hsl(var(--sunset-paper)); border-radius: 0; letter-spacing: 0.12em; text-transform: uppercase; }
.sunset-block-table th { font-family: var(--sunset-font-sans); border-bottom: 2px solid hsl(var(--sunset-ink)); background: transparent; }
.sunset-block-divider { border-top: 3px double hsl(var(--sunset-ink)); }
.sunset-block-image img, .sunset-block-gallery img { filter: sepia(0.25) contrast(0.96); border-radius: 0; }
.sunset-screen-article .sunset-region-article { margin-inline: auto; }
.sunset-region-article h1 { font-family: var(--sunset-font-sans); font-weight: 500; font-size: clamp(2.2rem, 5vw, 3.6rem); line-height: 1.12; text-align: center; }
.sunset-region-article h2 { font-family: var(--sunset-font-sans); font-style: italic; }
.sunset-region-breadcrumb { text-align: center; font-style: italic; }
$css$),
    ('모노크롬 미니멀형', '흑백·얇은 선·넓은 여백의 미니멀 디자인입니다.', $css$/* SUNSET CMS 샘플 테마 — 모노크롬 미니멀형
   같은 HTML이 흑백과 헤어라인, 넓은 여백만으로 정리됩니다. */
:root {
  --sunset-background: 0 0% 100%;
  --sunset-foreground: 0 0% 8%;
  --sunset-card: 0 0% 100%;
  --sunset-card-foreground: 0 0% 8%;
  --sunset-primary: 0 0% 8%;
  --sunset-primary-foreground: 0 0% 100%;
  --sunset-secondary: 0 0% 96%;
  --sunset-secondary-foreground: 0 0% 16%;
  --sunset-muted: 0 0% 97%;
  --sunset-muted-foreground: 0 0% 42%;
  --sunset-accent: 0 0% 94%;
  --sunset-accent-foreground: 0 0% 8%;
  --sunset-border: 0 0% 88%;
  --sunset-input: 0 0% 78%;
  --sunset-ring: 0 0% 8%;
  --sunset-radius: 0rem;
  --sunset-ink: 0 0% 8%;
  --sunset-amber: 0 0% 8%;
  --sunset-coral: 0 0% 32%;
  --sunset-paper: 0 0% 100%;
  --sunset-shadow: 0 0% 0%;
  --sunset-article-link: 0 0% 8%;
  --sunset-article-accent: 0 0% 42%;
  --sunset-article-ink: 0 0% 6%;
  --sunset-content-width: 1120px;
  --sunset-article-width: 760px;
}
body { background: hsl(var(--sunset-background)); color: hsl(var(--sunset-foreground)); letter-spacing: -0.02em; }
.sunset-region-header { background: hsl(var(--sunset-background)); border-bottom: 1px solid hsl(var(--sunset-foreground)); }
.sunset-region-gnb { font-size: 0.82em; letter-spacing: 0.14em; text-transform: uppercase; }
.sunset-region-gnb a { color: hsl(var(--sunset-muted-foreground)); }
.sunset-region-gnb a[aria-current] { color: hsl(var(--sunset-foreground)); box-shadow: inset 0 -1px 0 hsl(var(--sunset-foreground)); }
.sunset-region-lnb { background: hsl(var(--sunset-background)); border-bottom: 1px solid hsl(var(--sunset-border)); box-shadow: none; }
.sunset-region-hero { padding: 4.5rem 0 3rem; }
.sunset-region-hero h1 { font-weight: 300; font-size: clamp(2.6rem, 7vw, 5.5rem); letter-spacing: -0.05em; line-height: 1; }
.sunset-region-hero p { color: hsl(var(--sunset-muted-foreground)); max-width: 34rem; }
.sunset-region-footer { background: hsl(var(--sunset-background)); border-top: 1px solid hsl(var(--sunset-foreground)); font-size: 0.82em; letter-spacing: 0.08em; text-transform: uppercase; }
.sunset-region-banner { border: 1px solid hsl(var(--sunset-border)); border-radius: 0; box-shadow: none; }
.sunset-region-popup { border: 1px solid hsl(var(--sunset-foreground)); border-radius: 0; box-shadow: none; }
.sunset-block-heading { font-weight: 400; letter-spacing: -0.03em; }
.sunset-block-rich-text { line-height: 1.9; }
.sunset-block-card { background: transparent; border: 0; border-top: 1px solid hsl(var(--sunset-foreground)); border-radius: 0; box-shadow: none; padding: 1.25rem 0; }
.sunset-block-quote { border: 0; padding: 0; font-size: 1.5rem; font-weight: 300; line-height: 1.5; }
.sunset-block-cta { background: transparent; color: hsl(var(--sunset-foreground)); border-top: 1px solid hsl(var(--sunset-foreground)); border-bottom: 1px solid hsl(var(--sunset-foreground)); border-radius: 0; padding: 2rem 0; }
.sunset-block-cta a, .sunset-block-cta button { background: hsl(var(--sunset-foreground)); color: hsl(var(--sunset-background)); border-radius: 0; letter-spacing: 0.1em; text-transform: uppercase; }
.sunset-block-table th { background: transparent; border-bottom: 1px solid hsl(var(--sunset-foreground)); font-size: 0.78em; letter-spacing: 0.12em; text-transform: uppercase; }
.sunset-block-table td { border-bottom: 1px solid hsl(var(--sunset-border)); }
.sunset-block-accordion { border-top: 1px solid hsl(var(--sunset-border)); }
.sunset-block-image img, .sunset-block-gallery img { filter: grayscale(1); border-radius: 0; }
.sunset-region-article h1 { font-weight: 300; letter-spacing: -0.04em; }
.sunset-region-article a { text-decoration: underline; text-underline-offset: 4px; }
$css$),
    ('하이 콘트라스트 접근성형', '강한 대비·큰 글자·굵은 포커스의 접근성 디자인입니다.', $css$/* SUNSET CMS 샘플 테마 — 하이 콘트라스트 접근성형
   같은 HTML이 큰 글자·강한 대비·굵은 경계와 포커스로 바뀝니다. */
:root {
  --sunset-background: 0 0% 100%;
  --sunset-foreground: 0 0% 0%;
  --sunset-card: 0 0% 100%;
  --sunset-card-foreground: 0 0% 0%;
  --sunset-primary: 220 100% 28%;
  --sunset-primary-foreground: 0 0% 100%;
  --sunset-secondary: 54 100% 72%;
  --sunset-secondary-foreground: 0 0% 0%;
  --sunset-muted: 0 0% 94%;
  --sunset-muted-foreground: 0 0% 18%;
  --sunset-accent: 54 100% 82%;
  --sunset-accent-foreground: 0 0% 0%;
  --sunset-border: 0 0% 20%;
  --sunset-input: 0 0% 10%;
  --sunset-ring: 220 100% 35%;
  --sunset-radius: 0.25rem;
  --sunset-ink: 0 0% 0%;
  --sunset-amber: 54 100% 55%;
  --sunset-coral: 0 85% 38%;
  --sunset-paper: 0 0% 100%;
  --sunset-shadow: 0 0% 0%;
  --sunset-article-link: 220 100% 30%;
  --sunset-article-accent: 0 85% 34%;
  --sunset-article-ink: 0 0% 0%;
  --sunset-content-width: 1200px;
  --sunset-article-width: 820px;
}
body { background: hsl(var(--sunset-background)); color: hsl(var(--sunset-foreground)); font-size: 1.125rem; line-height: 1.75; }
a { color: hsl(var(--sunset-article-link)); text-decoration: underline; text-decoration-thickness: 2px; text-underline-offset: 3px; }
:focus-visible { outline: 4px solid hsl(var(--sunset-ring)); outline-offset: 3px; }
.sunset-region-header { background: hsl(var(--sunset-background)); border-bottom: 3px solid hsl(var(--sunset-foreground)); }
.sunset-region-gnb a { color: hsl(var(--sunset-foreground)); font-weight: 700; min-height: 3rem; }
.sunset-region-gnb a[aria-current] { background: hsl(var(--sunset-amber)); color: hsl(0 0% 0%); box-shadow: inset 0 -4px 0 hsl(0 0% 0%); }
.sunset-region-lnb { background: hsl(var(--sunset-background)); border: 2px solid hsl(var(--sunset-foreground)); }
.sunset-region-hero { background: hsl(var(--sunset-amber)); color: hsl(0 0% 0%); padding: 2.5rem; border: 3px solid hsl(0 0% 0%); }
.sunset-region-hero h1, .sunset-region-hero p, .sunset-region-hero a { color: hsl(0 0% 0%); }
.sunset-region-footer { background: hsl(0 0% 0%); color: hsl(0 0% 100%); border-top: 6px solid hsl(var(--sunset-amber)); }
.sunset-region-footer a, .sunset-region-footer p, .sunset-region-footer span { color: hsl(0 0% 100%); }
.sunset-region-banner { border: 3px solid hsl(var(--sunset-foreground)); border-radius: 0; }
.sunset-region-popup { border: 4px solid hsl(var(--sunset-foreground)); border-radius: 0; box-shadow: 8px 8px 0 hsl(0 0% 0%); }
.sunset-block-heading { color: hsl(0 0% 0%); }
.sunset-block-rich-text { font-size: 1.125rem; line-height: 1.85; }
.sunset-block-card { background: hsl(var(--sunset-card)); border: 3px solid hsl(var(--sunset-foreground)); border-radius: 0; box-shadow: 6px 6px 0 hsl(var(--sunset-amber)); padding: 1.25rem; }
.sunset-block-quote { background: hsl(var(--sunset-accent)); border-left: 8px solid hsl(0 0% 0%); padding: 1rem 1.25rem; font-size: 1.25rem; font-weight: 700; }
.sunset-block-cta { background: hsl(0 0% 0%); color: hsl(0 0% 100%); border-radius: 0; padding: 1.75rem; }
.sunset-block-cta a, .sunset-block-cta button { background: hsl(var(--sunset-amber)); color: hsl(0 0% 0%); border: 3px solid hsl(0 0% 0%); border-radius: 0; font-weight: 800; min-height: 3.25rem; }
.sunset-block-table th { background: hsl(0 0% 0%); color: hsl(0 0% 100%); }
.sunset-block-table th, .sunset-block-table td { border: 2px solid hsl(0 0% 0%); padding: 0.8em; }
.sunset-block-accordion { border: 2px solid hsl(var(--sunset-foreground)); }
.sunset-block-tabs [role="tab"] { border: 2px solid hsl(var(--sunset-foreground)); font-weight: 700; }
.sunset-block-tabs [role="tab"][aria-selected="true"] { background: hsl(0 0% 0%); color: hsl(var(--sunset-amber)); }
.sunset-region-article h1 { font-size: clamp(2.4rem, 6vw, 4rem); line-height: 1.15; }
.sunset-region-article h2 { border-bottom: 4px solid hsl(0 0% 0%); padding-bottom: 0.25em; }
$css$)
) AS v(name, description, css_body)
WHERE NOT EXISTS (
        SELECT 1 FROM cms_css_theme t WHERE t.name = v.name
    );

-- 샘플 테마의 첫 버전 이력을 함께 남긴다(이미 있으면 건너뜀).
INSERT INTO cms_css_theme_version (theme_id, version, css_body, content_hash, note)
SELECT t.id, t.version, t.css_body, t.content_hash, '샘플 테마 등록'
FROM cms_css_theme t
WHERE t.name IN ('기본', '딥 네이비 기업형', '웜 페이퍼 매거진형', '모노크롬 미니멀형', '하이 콘트라스트 접근성형')
ON CONFLICT (theme_id, version) DO NOTHING;

-- 6) 관리자 메뉴 가이드 게시물 1건(CSS 테마)을 운영 가이드 노드 아래에 등록한다.
--    V2의 메뉴 가이드 33건과 같은 형식이며, 이로써 가이드 게시물은 34건이 된다.
WITH node AS (SELECT id FROM cms_site_node WHERE path = 'menu3/operations'),
     tpl AS (SELECT id FROM cms_content_type WHERE code = 'tpl-guide'),
     prepared AS (
         SELECT node.id AS node_id, tpl.id AS tpl_id,
                jsonb_build_object(
                    'schemaVersion', 1,
                    'page', jsonb_build_object(
                        'meta', jsonb_build_object(
                            'slug', 'admin-guide-34-site-css-themes',
                            'language', 'ko-KR',
                            'region', 'KR',
                            'contentType', 'ARTICLE',
                            'category', '가이드',
                            'tags', jsonb_build_array('SUNSET CMS', '가이드', '메뉴 가이드', 'CSS 테마'),
                            'status', 'PUBLISHED',
                            'author', 'sunset',
                            'readingTimeMinutes', 3,
                            'wordCount', 640),
                        'seo', jsonb_build_object(
                            'title', '관리자 메뉴 가이드 — CSS 테마',
                            'description', '관리자 사이트 관리 그룹의 CSS 테마 메뉴(/admin/site/css-themes) 사용 가이드입니다. 공개 화면 CSS 테마를 만들고 전체·메인·메뉴·게시물에 적용합니다.',
                            'keywords', jsonb_build_array('SUNSET CMS', '메뉴 가이드', 'CSS 테마'),
                            'robots', 'index,follow'),
                        'geo', jsonb_build_object(
                            'authorName', 'sunset',
                            'aiSummary', 'CSS 테마 메뉴는 SUNSET CMS 관리자 사이트 관리 그룹의 메뉴로, 경로는 /admin/site/css-themes입니다. CSS 테마를 만들어 전체 사이트, 메인(홈), 공개 메뉴, 게시물 한 건에 각각 적용할 수 있으며 우선순위는 게시물, 메뉴(상위 메뉴 상속), 메인, 전체 순입니다. 외부 파일을 불러오는 @import와 스크립트 주소는 저장할 수 없습니다.',
                            'faqSchema', jsonb_build_array(
                                jsonb_build_object(
                                    'question', 'CSS 테마 메뉴는 어디에 있나요?',
                                    'answer', '관리자 사이트 관리 그룹에 있으며 경로는 /admin/site/css-themes입니다.'),
                                jsonb_build_object(
                                    'question', '테마는 어디에 적용할 수 있나요?',
                                    'answer', '전체 사이트, 메인(홈), 공개 메뉴, 게시물 한 건에 적용할 수 있습니다. 우선순위는 게시물, 메뉴, 메인, 전체 순이며 메뉴 테마는 하위 메뉴에 상속됩니다.'),
                                jsonb_build_object(
                                    'question', '외부 CSS 파일을 @import로 불러올 수 있나요?',
                                    'answer', '보안을 위해 외부 @import와 javascript: 주소, expression() 같은 스크립트 구문은 저장할 수 없습니다. 필요한 스타일을 테마 안에 직접 넣어 주세요.')))),
                    'blocks', jsonb_build_array(
                        jsonb_build_object('id', 'b-seed0534a', 'type', 'BANNER',
                            'data', jsonb_build_object(
                                'title', '사이트 관리 메뉴',
                                'text', '공개 화면 CSS 테마를 만들고 전체·메인·메뉴·게시물에 적용합니다.',
                                'label', '메뉴별 사용 가이드로 돌아가기',
                                'href', '/menu3/operations',
                                'tone', 'info')),
                        jsonb_build_object('id', 'b-seed0534b', 'type', 'RICH_TEXT',
                            'data', jsonb_build_object(
                                'html', '<p><strong>CSS 테마</strong> 메뉴에서는 공개 화면의 색과 글자 모양을 CSS로 바꿀 수 있습니다. 관리자 화면의 <strong>사이트 관리</strong> 그룹에서 찾을 수 있으며, 경로는 <strong>/admin/site/css-themes</strong>입니다.</p><p>테마는 전체 사이트, 메인(홈), 공개 메뉴, 게시물 한 건에 각각 적용할 수 있고, 여러 곳에 적용돼 있으면 <strong>게시물 &gt; 메뉴 &gt; 메인 &gt; 전체</strong> 순으로 가까운 테마가 이깁니다. 메뉴 테마는 하위 메뉴와 그 아래 게시물에 상속되므로, 특정 게시물만 다르게 보이게 하려면 그 게시물에 테마를 따로 적용하세요.</p>')),
                        jsonb_build_object('id', 'b-seed0534c', 'type', 'HEADING',
                            'data', jsonb_build_object('text', '사용 순서', 'level', 2, 'align', 'left', 'variant', 'accent')),
                        jsonb_build_object('id', 'b-seed0534d', 'type', 'LIST',
                            'data', jsonb_build_object(
                                'style', 'number',
                                'items', '관리자에서 사이트 관리 그룹의 CSS 테마 메뉴를 엽니다
샘플 테마 5종 중 하나를 골라 미리보기로 확인하거나 새 테마를 만듭니다
저장 전 검사로 줄 번호 오류가 없는지 확인합니다
적용 범위(전체·메인·메뉴·게시물)를 골라 테마를 할당합니다
공개 화면을 열어 실제로 바뀌었는지 확인합니다')),
                        jsonb_build_object('id', 'b-seed0534e', 'type', 'TABLE',
                            'data', jsonb_build_object(
                                'title', '적용 범위와 우선순위',
                                'rows', '우선순위 | 범위 | 적용 대상
1 | 게시물 | 게시물 한 건에만 적용
2 | 메뉴 | 공개 메뉴와 하위 메뉴·게시물에 상속
3 | 메인 | 홈 화면에만 적용
4 | 전체 | 사이트 전체 기본값')),
                        jsonb_build_object('id', 'b-seed0534f', 'type', 'CODE',
                            'data', jsonb_build_object(
                                'language', 'css',
                                'code', ':root {
  --primary: 26 90% 37%;
  --ring: 32 92% 45%;
}
.sunset-article-body h2 {
  border-bottom: 2px solid hsl(var(--primary));
}')),
                        jsonb_build_object('id', 'b-seed0534g', 'type', 'ACCORDION',
                            'data', jsonb_build_object(
                                'items', '외부 CSS 파일을 @import로 불러올 수 있나요? | 보안을 위해 외부 @import, javascript: 주소, expression(), behavior, -moz-binding은 저장할 수 없습니다. 오류는 줄 번호와 쉬운 설명으로 알려주니 해당 줄을 고쳐 주세요.
테마를 고치면 공개 화면에 바로 반영되나요? | 본문이 바뀌면 해시 URL이 새로 발급되어 캐시와 무관하게 바로 반영됩니다. 할당을 바꾸는 것도 즉시 반영됩니다.
적용 중인 테마를 지울 수 있나요? | 적용 중인 테마는 실수로 화면이 바뀌지 않도록 삭제가 막힙니다. 먼저 할당을 해제하거나 다른 테마로 바꿔 주세요.')),
                        jsonb_build_object('id', 'b-seed0534h', 'type', 'CTA',
                            'data', jsonb_build_object(
                                'title', '다른 메뉴도 확인해 보세요',
                                'text', '관리자 메뉴 전체를 한눈에 정리한 메뉴별 사용 가이드로 돌아갑니다.',
                                'label', '메뉴별 사용 가이드',
                                'href', '/menu3/operations')))) AS metadata
         FROM node, tpl
         WHERE NOT EXISTS (SELECT 1 FROM cms_content WHERE slug = 'admin-guide-34-site-css-themes')
     ),
     content AS (
         INSERT INTO cms_content (title, slug, metadata, service_status, version, published_at,
                                  site_node_id, content_type_id, created_at, updated_at)
         SELECT '관리자 메뉴 가이드 — CSS 테마', 'admin-guide-34-site-css-themes', metadata,
                'PUBLISHED', 1, NOW() - INTERVAL '60 days' + INTERVAL '34 minutes',
                node_id, tpl_id,
                NOW() - INTERVAL '60 days' + INTERVAL '34 minutes',
                NOW() - INTERVAL '60 days' + INTERVAL '34 minutes'
         FROM prepared
         RETURNING id, metadata, content_type_id
     ),
     revision AS (
         INSERT INTO cms_content_revision (content_id, title, slug, metadata, content_type_id,
                                           workflow_status, version)
         SELECT content.id, '관리자 메뉴 가이드 — CSS 테마', 'admin-guide-34-site-css-themes',
                content.metadata, content.content_type_id, 'MERGED', 1
         FROM content
         RETURNING id, content_id
     )
UPDATE cms_content c SET active_revision_id = r.id
FROM revision r WHERE c.id = r.content_id;

-- WITH 안의 INSERT는 같은 문장의 UPDATE 스냅샷에 보이지 않으므로,
-- 활성 리비전 연결은 별도 문장으로 한 번 더 보장한다(V2 8단계와 같은 이유).
INSERT INTO cms_content_revision (content_id, title, slug, metadata, content_type_id, workflow_status, version)
SELECT c.id, c.title, c.slug, c.metadata, c.content_type_id, 'MERGED', 1
FROM cms_content c
WHERE c.slug = 'admin-guide-34-site-css-themes'
  AND NOT EXISTS (
      SELECT 1 FROM cms_content_revision r
      WHERE r.content_id = c.id AND r.workflow_status = 'MERGED'
  );

UPDATE cms_content c
SET active_revision_id = r.id
FROM cms_content_revision r
WHERE r.content_id = c.id
  AND r.workflow_status = 'MERGED'
  AND c.slug = 'admin-guide-34-site-css-themes'
  AND c.active_revision_id IS NULL;

-- 메뉴별 사용 가이드 색인 끝에 CSS 테마 가이드 링크를 붙인다(없을 때만).
UPDATE cms_content
SET metadata = jsonb_set(metadata, '{blocks}', (metadata -> 'blocks')
    || '[{"id": "b-seed0534i", "type": "RICH_TEXT", "data": {"html": "<p>새 메뉴 가이드: <a href=\"/menu3/operations/admin-guide-34-site-css-themes\">CSS 테마 가이드</a></p>"}}]'::jsonb)
WHERE slug = 'menu-guide'
  AND jsonb_typeof(metadata -> 'blocks') = 'array'
  AND metadata::text NOT LIKE '%admin-guide-34-site-css-themes%';

UPDATE cms_content_revision r
SET metadata = jsonb_set(r.metadata, '{blocks}', (r.metadata -> 'blocks')
    || '[{"id": "b-seed0534i", "type": "RICH_TEXT", "data": {"html": "<p>새 메뉴 가이드: <a href=\"/menu3/operations/admin-guide-34-site-css-themes\">CSS 테마 가이드</a></p>"}}]'::jsonb)
FROM cms_content c
WHERE r.content_id = c.id
  AND c.slug = 'menu-guide'
  AND r.workflow_status = 'MERGED'
  AND jsonb_typeof(r.metadata -> 'blocks') = 'array'
  AND r.metadata::text NOT LIKE '%admin-guide-34-site-css-themes%';
