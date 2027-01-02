-- V31은 설치 설명서·컴포넌트 개발 가이드 메뉴 노드(menu3/install,
-- menu3/component-dev)를 만들고 콘텐츠를 등록했지만, 콘텐츠의
-- site_node_id는 운영 가이드 노드(menu3/operations)에 남아 있었다.
-- 공개 경로 해석은 노드 id와 binding_ref 슬러그가 함께 맞는 콘텐츠를
-- 찾으므로 두 메뉴 링크가 404였다. 콘텐츠를 각 메뉴 노드로 옮긴다.

UPDATE cms_content c
SET site_node_id = n.id
FROM cms_site_node n
WHERE n.path = 'menu3/install'
    AND c.slug = 'installation-guide'
    AND c.deleted_at IS NULL;

UPDATE cms_content c
SET site_node_id = n.id
FROM cms_site_node n
WHERE n.path = 'menu3/component-dev'
    AND c.slug = 'component-development-guide'
    AND c.deleted_at IS NULL;
