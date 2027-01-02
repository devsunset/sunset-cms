-- V32 최종 기능 가이드 활성 리비전 연결.
-- V31에서 등록한 가이드는 리비전만 만들고 active_revision_id를 연결하지 않아
-- 발행 콘텐츠로 조회되지 않았다. 활성 리비전이 없는 발행 콘텐츠에
-- 가장 최근 리비전을 연결한다.
UPDATE cms_content c
SET active_revision_id = r.id
FROM (
    SELECT DISTINCT ON (content_id) id, content_id
    FROM cms_content_revision
    ORDER BY content_id, version DESC, id DESC
) r
WHERE r.content_id = c.id
  AND c.active_revision_id IS NULL
  AND c.service_status = 'PUBLISHED';
