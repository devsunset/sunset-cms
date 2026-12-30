-- V16 CSS 테마 할당 고아 행 정리.
--
-- 할당 target_id는 메뉴·게시물을 함께 가리키는 다형 참조라 FK를 걸 수
-- 없다. 게시물 영구 삭제·메뉴 삭제 때 할당을 함께 지우도록 고쳤지만,
-- 그 전에 남은 대상 없는 할당은 테마 삭제를 영원히 막으므로 여기서
-- 한 번 정리한다. 휴지통 게시물(deleted_at 있음)은 복원될 수 있어
-- 할당을 유지하고, 물리 삭제된 게시물·삭제된 메뉴의 할당만 지운다.

DELETE FROM cms_css_theme_assignment a
WHERE a.scope = 'CONTENT'
  AND NOT EXISTS (SELECT 1 FROM cms_content c WHERE c.id = a.target_id);

DELETE FROM cms_css_theme_assignment a
WHERE a.scope = 'MENU'
  AND NOT EXISTS (
      SELECT 1 FROM cms_site_node n
      WHERE n.id = a.target_id AND n.status != 'DELETED'
  );
