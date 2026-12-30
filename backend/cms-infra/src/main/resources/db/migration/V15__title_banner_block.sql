-- V15 타이틀 배너 블록·게시물 타이틀 배너.
--
-- 게시물 제목 영역을 큰 배너 모양 타이틀 컴포넌트로 보여 주고, 같은
-- 모양을 authoring 블록(TITLE_BANNER)으로도 쓸 수 있게 한다. 샘플
-- 테마 7종에 타이틀 배너 규칙을 덧붙여 CSS만 바꿔도 배너가 달라지고,
-- 기본 콘텐츠(소개·블록 가이드)에 타이틀 배너를 실제로 사용한다.
-- 운영자가 수정한 샘플 본문은 덮어쓰지 않고 규칙만 덧붙인다.

UPDATE cms_css_theme
SET css_body = css_body || E'\n/* 게시물 타이틀 배너: 제목 영역과 타이틀 배너 블록을 큰 배너로 보여 준다. */
.sunset-region-article-header, .sunset-block-title-banner { border: 1px solid hsl(var(--sunset-border)); border-radius: 1.5rem; background: linear-gradient(120deg, hsl(var(--sunset-muted)), hsl(36 96% 92%)); }
.sunset-region-article-header h1, .sunset-block-title-banner h2 { border-bottom: 0; padding-bottom: 0; color: hsl(var(--sunset-article-ink)); }
.sunset-region-article-header p:first-child, .sunset-block-title-banner p:first-child { color: hsl(var(--sunset-primary)); }\n',
    version = version + 1,
    updated_at = now()
WHERE name = '기본'
  AND source = 'SAMPLE'
  AND created_by IS NULL
  AND position('.sunset-block-title-banner' in css_body) = 0;

UPDATE cms_css_theme
SET css_body = css_body || E'\n/* 게시물 타이틀 배너: 짙은 네이비 배너에 흰 제목과 앰버 라벨. */
.sunset-region-article-header, .sunset-block-title-banner { border-radius: 0.25rem; background: linear-gradient(120deg, hsl(222 55% 14%), hsl(222 48% 24%)); }
.sunset-region-article-header h1, .sunset-block-title-banner h2 { border-bottom: 0; padding-bottom: 0; color: hsl(0 0% 100%); letter-spacing: -0.02em; }
.sunset-region-article-header p, .sunset-block-title-banner p { color: hsl(0 0% 100% / 0.78); }
.sunset-region-article-header p:first-child, .sunset-block-title-banner p:first-child { color: hsl(42 94% 64%); }
.sunset-block-title-banner a { border-radius: 0.25rem; background: hsl(42 94% 64%); color: hsl(222 55% 14%); }\n',
    version = version + 1,
    updated_at = now()
WHERE name = '딥 네이비 기업형'
  AND source = 'SAMPLE'
  AND created_by IS NULL
  AND position('.sunset-block-title-banner' in css_body) = 0;

UPDATE cms_css_theme
SET css_body = css_body || E'\n/* 게시물 타이틀 배너: 종이 질감 배너에 가운데 정렬 제목. */
.sunset-region-article-header, .sunset-block-title-banner { border: 1px solid hsl(28 30% 72%); border-radius: 0; background: hsl(36 48% 92%); text-align: center; }
.sunset-region-article-header h1, .sunset-block-title-banner h2 { margin-inline: auto; border-bottom: 0; padding-bottom: 0; font-weight: 500; }
.sunset-region-article-header p, .sunset-block-title-banner p { margin-inline: auto; }
.sunset-region-article-header p:first-child, .sunset-block-title-banner p:first-child { color: hsl(24 55% 32%); }\n',
    version = version + 1,
    updated_at = now()
WHERE name = '웜 페이퍼 매거진형'
  AND source = 'SAMPLE'
  AND created_by IS NULL
  AND position('.sunset-block-title-banner' in css_body) = 0;

UPDATE cms_css_theme
SET css_body = css_body || E'\n/* 게시물 타이틀 배너: 검은 배너에 흰 제목, 모서리 없이 단정하게. */
.sunset-region-article-header, .sunset-block-title-banner { border-radius: 0; background: hsl(0 0% 6%); }
.sunset-region-article-header h1, .sunset-block-title-banner h2 { border-bottom: 0; padding-bottom: 0; color: hsl(0 0% 100%); }
.sunset-region-article-header p, .sunset-block-title-banner p { color: hsl(0 0% 82%); }
.sunset-region-article-header p:first-child, .sunset-block-title-banner p:first-child { color: hsl(0 0% 100%); text-decoration: underline; text-underline-offset: 5px; }
.sunset-block-title-banner a { border-radius: 0; background: hsl(0 0% 100%); color: hsl(0 0% 6%); }\n',
    version = version + 1,
    updated_at = now()
WHERE name = '모노크롬 미니멀형'
  AND source = 'SAMPLE'
  AND created_by IS NULL
  AND position('.sunset-block-title-banner' in css_body) = 0;

UPDATE cms_css_theme
SET css_body = css_body || E'\n/* 게시물 타이틀 배너: 흰 배너에 굵은 검은 테두리와 노란 라벨. */
.sunset-region-article-header, .sunset-block-title-banner { border: 3px solid hsl(0 0% 0%); border-radius: 0; background: hsl(0 0% 100%); }
.sunset-region-article-header h1, .sunset-block-title-banner h2 { border-bottom: 0; padding-bottom: 0; color: hsl(0 0% 0%); }
.sunset-region-article-header p, .sunset-block-title-banner p { color: hsl(0 0% 12%); }
.sunset-region-article-header p:first-child, .sunset-block-title-banner p:first-child { display: inline-block; padding: 0.2rem 0.6rem; background: hsl(54 100% 50%); color: hsl(0 0% 0%); }
.sunset-block-title-banner a { border: 3px solid hsl(0 0% 0%); border-radius: 0; background: hsl(0 0% 0%); color: hsl(0 0% 100%); }\n',
    version = version + 1,
    updated_at = now()
WHERE name = '하이 콘트라스트 접근성형'
  AND source = 'SAMPLE'
  AND created_by IS NULL
  AND position('.sunset-block-title-banner' in css_body) = 0;

UPDATE cms_css_theme
SET css_body = css_body || E'\n/* 게시물 타이틀 배너: 밝은 블루 그라데이션의 큰 둥근 배너. */
.sunset-region-article-header, .sunset-block-title-banner { border: 0; border-radius: 2rem; background: linear-gradient(120deg, hsl(214 100% 94%), hsl(38 92% 92%)); padding: 3.5rem; text-align: left; }
.sunset-region-article-header h1, .sunset-block-title-banner h2 { margin-inline: 0; text-align: left; border-bottom: 0; padding-bottom: 0; color: hsl(224 58% 13%); font-size: clamp(2.4rem, 4.5vw, 3.4rem); }
.sunset-region-article-header p, .sunset-block-title-banner p { margin-inline: 0; text-align: left; color: hsl(218 22% 36%); }
.sunset-region-article-header p:first-child, .sunset-block-title-banner p:first-child { color: hsl(217 82% 44%); }
.sunset-block-title-banner a { border-radius: 999px; background: hsl(217 82% 48%); color: hsl(0 0% 100%); }
@media (max-width: 640px) { .sunset-region-article-header, .sunset-block-title-banner { padding: 2rem 1.5rem; border-radius: 1.5rem; } }\n',
    version = version + 1,
    updated_at = now()
WHERE name = '프리미엄 금융 포털형'
  AND source = 'SAMPLE'
  AND created_by IS NULL
  AND position('.sunset-block-title-banner' in css_body) = 0;

UPDATE cms_css_theme
SET css_body = css_body || E'\n/* 게시물 타이틀 배너: 민트 그라데이션 배너에 가운데 정렬 제목. */
.sunset-region-article-header, .sunset-block-title-banner { border: 0; border-radius: 2.5rem; background: linear-gradient(135deg, hsl(174 62% 92%), hsl(205 86% 92%)); padding: 3.5rem; text-align: center; }
.sunset-region-article-header h1, .sunset-block-title-banner h2 { margin-inline: auto; border-bottom: 0; padding-bottom: 0; color: hsl(222 42% 14%); font-size: clamp(2.3rem, 4.5vw, 3.3rem); }
.sunset-region-article-header p, .sunset-block-title-banner p { margin-inline: auto; color: hsl(210 20% 34%); }
.sunset-region-article-header p:first-child, .sunset-block-title-banner p:first-child { color: hsl(174 72% 28%); }
.sunset-block-title-banner a { border-radius: 999px; background: hsl(205 86% 38%); color: hsl(0 0% 100%); }
@media (max-width: 640px) { .sunset-region-article-header, .sunset-block-title-banner { padding: 2rem 1.5rem; border-radius: 1.75rem; } }\n',
    version = version + 1,
    updated_at = now()
WHERE name = '디지털 뱅킹형'
  AND source = 'SAMPLE'
  AND created_by IS NULL
  AND position('.sunset-block-title-banner' in css_body) = 0;

UPDATE cms_css_theme
SET content_hash = encode(sha256(convert_to(css_body, 'UTF8')), 'hex')
WHERE name IN ('기본', '딥 네이비 기업형', '웜 페이퍼 매거진형', '모노크롬 미니멀형', '하이 콘트라스트 접근성형', '프리미엄 금융 포털형', '디지털 뱅킹형')
  AND position('.sunset-block-title-banner' in css_body) > 0;

INSERT INTO cms_css_theme_version (theme_id, version, css_body, content_hash, note)
SELECT id, version, css_body, content_hash, '타이틀 배너 샘플 규칙 추가'
FROM cms_css_theme
WHERE name IN ('기본', '딥 네이비 기업형', '웜 페이퍼 매거진형', '모노크롬 미니멀형', '하이 콘트라스트 접근성형', '프리미엄 금융 포털형', '디지털 뱅킹형')
  AND position('.sunset-block-title-banner' in css_body) > 0
ON CONFLICT (theme_id, version) DO NOTHING;

-- 소개 페이지 금융 컴포넌트 구역에 타이틀 배너를 실제로 사용한다(없을 때만).
UPDATE cms_content
SET metadata = jsonb_set(metadata, '{blocks}', (metadata -> 'blocks') || '[{"id": "b-title-banner-about", "type": "TITLE_BANNER", "data": {"eyebrow": "예금 · 적금", "title": "목돈을 모으는 가장 쉬운 방법", "subtitle": "게시물 제목처럼 큰 배너로 여는 타이틀 배너 블록입니다. CSS 테마를 바꾸면 배너의 색과 모양도 함께 바뀝니다.", "image": "", "align": "left", "label": "블록 가이드 보기", "href": "/menu3/blocks"}}]'::jsonb)
WHERE slug = 'about-sunset-cms'
  AND jsonb_typeof(metadata -> 'blocks') = 'array'
  AND metadata::text NOT LIKE '%b-title-banner-about%';

UPDATE cms_content_revision r
SET metadata = jsonb_set(r.metadata, '{blocks}', (r.metadata -> 'blocks') || '[{"id": "b-title-banner-about", "type": "TITLE_BANNER", "data": {"eyebrow": "예금 · 적금", "title": "목돈을 모으는 가장 쉬운 방법", "subtitle": "게시물 제목처럼 큰 배너로 여는 타이틀 배너 블록입니다. CSS 테마를 바꾸면 배너의 색과 모양도 함께 바뀝니다.", "image": "", "align": "left", "label": "블록 가이드 보기", "href": "/menu3/blocks"}}]'::jsonb)
FROM cms_content c
WHERE r.content_id = c.id
  AND c.slug = 'about-sunset-cms'
  AND r.workflow_status = 'MERGED'
  AND jsonb_typeof(r.metadata -> 'blocks') = 'array'
  AND r.metadata::text NOT LIKE '%b-title-banner-about%';

-- 블록 가이드에 타이틀 배너 설명과 예시를 덧붙인다(없을 때만).
UPDATE cms_content
SET metadata = jsonb_set(metadata, '{blocks}', (metadata -> 'blocks') || '[{"id": "b-title-banner-guide-heading", "type": "HEADING", "data": {"text": "타이틀 배너 블록", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-title-banner-guide-rich", "type": "RICH_TEXT", "data": {"html": "<p><strong>타이틀 배너</strong>는 게시물 제목 영역처럼 큰 배너 모양으로 제목을 보여 주는 블록입니다. 상단 라벨, 큰 제목, 부제목, 배경 이미지, 정렬, 버튼을 authoring에서 바로 정할 수 있고, CSS 테마 키(<code>.sunset-block-title-banner</code>)와 게시물 타이틀 배너 키(<code>.sunset-region-article-header</code>)로 샘플 테마마다 배너 모양이 달라집니다. 게시물 자체의 제목 영역도 같은 배너 컴포넌트로 표시됩니다.</p>"}}, {"id": "b-title-banner-guide-example", "type": "TITLE_BANNER", "data": {"eyebrow": "타이틀 배너 예시", "title": "큰 배너로 여는 페이지 제목", "subtitle": "가운데 정렬과 배경 이미지도 선택할 수 있습니다. 샘플 CSS를 적용하면 이 배너부터 달라집니다.", "image": "", "align": "center", "label": "CSS 테마 가이드 보기", "href": "/menu3/operations/admin-guide-34-site-css-themes"}}]'::jsonb)
WHERE slug = 'block-components-guide'
  AND jsonb_typeof(metadata -> 'blocks') = 'array'
  AND metadata::text NOT LIKE '%b-title-banner-guide-example%';

UPDATE cms_content_revision r
SET metadata = jsonb_set(r.metadata, '{blocks}', (r.metadata -> 'blocks') || '[{"id": "b-title-banner-guide-heading", "type": "HEADING", "data": {"text": "타이틀 배너 블록", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-title-banner-guide-rich", "type": "RICH_TEXT", "data": {"html": "<p><strong>타이틀 배너</strong>는 게시물 제목 영역처럼 큰 배너 모양으로 제목을 보여 주는 블록입니다. 상단 라벨, 큰 제목, 부제목, 배경 이미지, 정렬, 버튼을 authoring에서 바로 정할 수 있고, CSS 테마 키(<code>.sunset-block-title-banner</code>)와 게시물 타이틀 배너 키(<code>.sunset-region-article-header</code>)로 샘플 테마마다 배너 모양이 달라집니다. 게시물 자체의 제목 영역도 같은 배너 컴포넌트로 표시됩니다.</p>"}}, {"id": "b-title-banner-guide-example", "type": "TITLE_BANNER", "data": {"eyebrow": "타이틀 배너 예시", "title": "큰 배너로 여는 페이지 제목", "subtitle": "가운데 정렬과 배경 이미지도 선택할 수 있습니다. 샘플 CSS를 적용하면 이 배너부터 달라집니다.", "image": "", "align": "center", "label": "CSS 테마 가이드 보기", "href": "/menu3/operations/admin-guide-34-site-css-themes"}}]'::jsonb)
FROM cms_content c
WHERE r.content_id = c.id
  AND c.slug = 'block-components-guide'
  AND r.workflow_status = 'MERGED'
  AND jsonb_typeof(r.metadata -> 'blocks') = 'array'
  AND r.metadata::text NOT LIKE '%b-title-banner-guide-example%';

-- 블록 수 표기를 현재 기준(21종)으로 맞춘다.
UPDATE cms_content
SET metadata = replace(metadata::text, '블록 20종', '블록 21종')::jsonb
WHERE metadata::text LIKE '%블록 20종%';

UPDATE cms_content_revision r
SET metadata = replace(r.metadata::text, '블록 20종', '블록 21종')::jsonb
FROM cms_content c
WHERE r.content_id = c.id
  AND r.workflow_status = 'MERGED'
  AND r.metadata::text LIKE '%블록 20종%';

UPDATE cms_post
SET title = replace(title, '블록 20종', '블록 21종'),
    body_html = replace(replace(body_html, '공지 목록, 총 20종', '공지 목록·타이틀 배너, 총 21종'), '블록 20종', '블록 21종')
WHERE title LIKE '%블록 20종%' OR body_html LIKE '%20종%';

-- 홈 지표 밴드의 콘텐츠 블록 수를 현재 기준으로 맞춘다.
UPDATE cms_site_node
SET binding_params = replace(binding_params::text, '"value": "20종", "label": "콘텐츠 블록"', '"value": "21종", "label": "콘텐츠 블록"')::jsonb
WHERE path = ''
  AND binding_params::text LIKE '%"value": "20종", "label": "콘텐츠 블록"%';
