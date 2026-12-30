-- 영어 기본 콘텐츠 보정: 활성 리비전 연결과 CSS 테마 안내.
--
-- V3 영어 기본 콘텐츠는 리비전만 만들고 cms_content.active_revision_id를
-- 연결하지 않아, 관리자 작업본 조회(활성 리비전 JOIN)에서 열리지 않았다.
-- 한국어 기본 콘텐츠·메뉴 가이드와 같은 상태로 맞춘다. 이미 연결된
-- 콘텐츠(운영 중 수정 포함)는 덮어쓰지 않는다.
-- 영어 시작 가이드(사용설명서)에는 CSS 테마 안내 블록을 덧붙인다.

-- 1) 활성 리비전이 비어 있는 영어 기본 콘텐츠에 MERGED 리비전을 연결한다.
UPDATE cms_content c
SET active_revision_id = r.id
FROM cms_content_revision r
WHERE r.content_id = c.id
  AND r.workflow_status = 'MERGED'
  AND c.active_revision_id IS NULL
  AND c.slug IN ('about-sunset-cms-en', 'service-opening-en',
                 'getting-started-en', 'faq-en', 'resources-en');

-- 2) 영어 시작 가이드에 CSS 테마 안내를 덧붙인다(없을 때만).
UPDATE cms_content
SET metadata = jsonb_set(metadata, '{blocks}', (metadata -> 'blocks')
    || '[{"id": "b-en-css-theme", "type": "RICH_TEXT", "data": {"html": "<p><strong>CSS themes</strong> change the public site design without a code deploy. In the admin, open <strong>Site management &gt; CSS themes</strong> to preview the five samples or register your own .css file, then apply it to the whole site, the home page, a menu, or a single post. The narrowest scope wins (post &gt; menu &gt; home &gt; whole site), and version history can roll back to an earlier body.</p>"}}]'::jsonb)
WHERE slug = 'getting-started-en'
  AND jsonb_typeof(metadata -> 'blocks') = 'array'
  AND metadata::text NOT LIKE '%b-en-css-theme%';

UPDATE cms_content_revision r
SET metadata = jsonb_set(r.metadata, '{blocks}', (r.metadata -> 'blocks')
    || '[{"id": "b-en-css-theme", "type": "RICH_TEXT", "data": {"html": "<p><strong>CSS themes</strong> change the public site design without a code deploy. In the admin, open <strong>Site management &gt; CSS themes</strong> to preview the five samples or register your own .css file, then apply it to the whole site, the home page, a menu, or a single post. The narrowest scope wins (post &gt; menu &gt; home &gt; whole site), and version history can roll back to an earlier body.</p>"}}]'::jsonb)
FROM cms_content c
WHERE r.content_id = c.id
  AND c.slug = 'getting-started-en'
  AND r.workflow_status = 'MERGED'
  AND jsonb_typeof(r.metadata -> 'blocks') = 'array'
  AND r.metadata::text NOT LIKE '%b-en-css-theme%';
