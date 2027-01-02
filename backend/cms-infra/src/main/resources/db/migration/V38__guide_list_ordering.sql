-- V38 관리자 메뉴 가이드 목록 순서 보정.
--
-- 공개 목록(메뉴 목록·전체 콘텐츠)은 updated_at 내림차순으로 정렬한다.
-- V37이 관리자 메뉴 가이드 44종 본문을 교체하면서 updated_at을 적용
-- 시각(NOW())으로 올리는 바람에, 가이드가 기본 페이지보다 전부 앞에
-- 서게 됐다. 그 결과 사용설명서 목록 첫 페이지(pageSize 10)가 가이드
-- 10건으로만 차서 시작하기·템플릿·블록 같은 대표 페이지가 밀려나고,
-- 전체 콘텐츠 첫 페이지(20건)에도 기본 페이지가 하나도 보이지 않았다.
--
-- 가이드 시드는 published_at을 메뉴 순서대로 날짜를 벌려 심어 목록
-- 순서를 설계해 두었으므로, updated_at을 published_at으로 되돌려
-- 그 설계를 복원한다. 본문·발행 상태는 건드리지 않으며, 이미
-- published_at과 같거나 그보다 오래된 행(기능 가이드 3종 등)은
-- 그대로 둔다.
UPDATE cms_content
SET updated_at = published_at
WHERE slug LIKE 'admin-guide-%'
  AND published_at IS NOT NULL
  AND updated_at > published_at;
