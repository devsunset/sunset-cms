-- 영어 기본 콘텐츠: EN 화면에서 메뉴·목록·상세가 영어로 이어지게 한다.
-- 이미 같은 슬러그가 있으면 건너뛴다(재실행·기존 DB 안전).

WITH seed(node_path, tpl_code, title, slug, category, summary, heading, body, items, cta_label, cta_href) AS (
    VALUES
    ('menu1', 'tpl-page', 'About SUNSET CMS', 'about-sunset-cms-en', 'About',
     'SUNSET CMS manages authoring, approval, publishing, and search/AI visibility in one flow.',
     'Content operations in one flow',
     'Write with templates and blocks, publish through approval, and keep every change as a revision. Structured data helps search engines and AI cite published pages accurately.',
     'Templates and 17 block components
Approval publishing and revision history
GEO score and AI citation tracking',
     'Read the guide', '/menu3/getting-started-en'),
    ('menu2', 'tpl-notice', 'SUNSET CMS public site is open', 'service-opening-en', 'Notices',
     'The SUNSET CMS public site is open with About, Notices, Guide, FAQ, and Resources.',
     'Welcome to SUNSET CMS',
     'Browse the guide to sign in and publish your first page, check notices for policy changes, and use Resources for forms and operating documents.',
     'About: product overview
Guide: step-by-step usage
FAQ and Resources: answers and documents',
     'Get started', '/menu3/getting-started-en'),
    ('menu3', 'tpl-guide', 'Getting started', 'getting-started-en', 'Guide',
     'Sign in, write with blocks, request approval, and publish your first page.',
     'From sign-in to your first publish',
     'Choose a template, compose the body with blocks, add tags and a representative image, then request approval. Approved revisions are published to the public site.',
     'Sign in with the initial administrator account
Write a page from a template
Request approval and publish',
     'About SUNSET CMS', '/menu1/about-sunset-cms-en'),
    ('menu4', 'tpl-faq', 'Frequently asked questions', 'faq-en', 'FAQ',
     'Answers about templates, approval, publishing, and language switching.',
     'Common questions',
     'Use KO/EN in the header to switch the public site language. Menus, coded screens, and English contents follow the selected language, and the choice is remembered.',
     'Templates: start from a fit-for-purpose format
Approval: only approved revisions are published
Language: KO/EN stays applied while you browse',
     'Read the guide', '/menu3/getting-started-en'),
    ('menu5', 'tpl-article', 'Resources and operating documents', 'resources-en', 'Resources',
     'Forms, brand assets, and operating documents for site operators.',
     'Operator resources',
     'Keep forms and operating documents in Resources so authors can reuse approved assets. Register images and files in asset management before referencing them in pages.',
     'Forms and checklists
Brand assets and usage rules
Operating documents',
     'View notices', '/menu2/service-opening-en')
),
prepared AS (
    SELECT
        seed.*,
        node.id AS node_id,
        tpl.id AS tpl_id,
        jsonb_build_object(
            'schemaVersion', 1,
            'page', jsonb_build_object(
                'meta', jsonb_build_object(
                    'slug', seed.slug,
                    'language', 'en-US',
                    'region', 'US',
                    'contentType', 'PAGE',
                    'category', seed.category,
                    'tags', jsonb_build_array('SUNSET CMS', seed.category),
                    'status', 'PUBLISHED',
                    'author', 'sunset'
                ),
                'seo', jsonb_build_object(
                    'title', seed.title,
                    'description', seed.summary,
                    'keywords', jsonb_build_array('SUNSET CMS', seed.category),
                    'robots', 'index,follow'
                ),
                'geo', jsonb_build_object('aiSummary', seed.summary)
            ),
            'blocks', jsonb_build_array(
                jsonb_build_object('id', 'b-en-1', 'type', 'HEADING',
                    'data', jsonb_build_object('text', seed.heading, 'level', 2, 'align', 'left', 'variant', 'default')),
                jsonb_build_object('id', 'b-en-2', 'type', 'RICH_TEXT',
                    'data', jsonb_build_object('html', '<p>' || seed.body || '</p>')),
                jsonb_build_object('id', 'b-en-3', 'type', 'LIST',
                    'data', jsonb_build_object('style', 'check', 'items', seed.items)),
                jsonb_build_object('id', 'b-en-4', 'type', 'CTA',
                    'data', jsonb_build_object('title', seed.heading, 'text', seed.summary, 'label', seed.cta_label, 'href', seed.cta_href))
            )
        ) AS metadata
    FROM seed
    JOIN cms_site_node node ON node.path = seed.node_path
    LEFT JOIN cms_content_type tpl ON tpl.code = seed.tpl_code
    WHERE NOT EXISTS (
        SELECT 1 FROM cms_content existing
        WHERE existing.slug = seed.slug AND existing.site_node_id = node.id
    )
),
inserted AS (
    INSERT INTO cms_content (title, slug, metadata, service_status, version, published_at, site_node_id, content_type_id)
    SELECT title, slug, metadata, 'PUBLISHED', 1, NOW(), node_id, tpl_id
    FROM prepared
    RETURNING id, title, slug, metadata, content_type_id
)
INSERT INTO cms_content_revision (content_id, title, slug, metadata, content_type_id, workflow_status, version)
SELECT id, title, slug, metadata, content_type_id, 'MERGED', 1
FROM inserted;
