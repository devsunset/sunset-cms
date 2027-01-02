-- V35 엑셀 내보내기 플래그를 실제 기능과 맞춘다.
-- 콘텐츠 작성(/admin/content/contents)은 내보내기 엔드포인트·버튼이 없는데
-- supports_excel_export=TRUE라 권한 관리에 다운로드 항목이 떴다.
-- 계정 신청 관리(/admin/system/requests)는 내보내기 엔드포인트
-- (POST /api/admin/system/requests/export)와 화면 버튼이 있는데 FALSE라
-- 권한 관리에서 다운로드 권한을 부여할 수 없었다.

UPDATE cms_menu
SET supports_excel_export = FALSE
WHERE href = '/admin/content/contents';

-- 내보내기가 없는 메뉴의 기존 다운로드 허용은 함께 해제한다.
UPDATE cms_role_menu_action a
SET allow_export = FALSE
FROM cms_menu m
WHERE a.menu_id = m.id
  AND m.href = '/admin/content/contents'
  AND a.allow_export = TRUE;

UPDATE cms_menu
SET supports_excel_export = TRUE
WHERE href = '/admin/system/requests';

-- 계정 신청 다운로드 허용은 ACCOUNT_REQUEST:EXPORT_EXCEL 권한 보유 역할에
-- 맞춘다. 운영자가 이미 바꾼 행은 덮어쓰지 않고, 허용이 꺼진 행만 켠다.
UPDATE cms_role_menu_action a
SET allow_export = TRUE
FROM cms_menu m
WHERE a.menu_id = m.id
  AND m.href = '/admin/system/requests'
  AND a.allow_export = FALSE
  AND EXISTS (
      SELECT 1 FROM cms_role_permission p
      WHERE p.role_id = a.role_id
        AND p.resource_code = 'ACCOUNT_REQUEST'
        AND p.action = 'EXPORT_EXCEL'
  );
