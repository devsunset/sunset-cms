-- V9: 권한 정책 정정 — 실무 메뉴의 전용 권한 코드 분리
--
-- 배경: 통계 3종·콘텐츠 템플릿·공통코드·게시물/팝업/배너/작성자·발행 결재·
-- 캐시/검색 운영 메뉴가 전부 RBAC_ADMIN:READ로 시드돼 있어, 권한 부여 메뉴
-- (/admin/system/rbac/menus)에서 역할별로 위임할 방법이 없었다. 실무자는
-- 일반 사용자(EDITOR/REVIEWER/AUTHOR/VIEWER)이며 통계 조회·템플릿 작성 같은
-- 실무 기능은 역할 권한(cms_role_permission)으로 관리돼야 한다.
--
-- 정정: 메뉴마다 전용 resource_code를 두고 메뉴·라우트 게이트·버튼·API를
-- 같은 코드로 통일한다(프론트/백엔드 코드도 함께 변경). RBAC_ADMIN은
-- 권한 관리 메뉴 전용으로 남긴다.
--
--   STATS            통계 3종 + 콘텐츠별 조회수       전 역할 READ
--   CONTENT_TEMPLATE 콘텐츠 템플릿                    EDITOR/AUTHOR CRUD, REVIEWER READ·UPDATE, VIEWER READ
--   COMMON_CODE      공통코드                         SUPER_ADMIN만 기본(위임 가능)
--   SITE_POST        게시물                           EDITOR CRUD, AUTHOR RCU, REVIEWER/VIEWER READ
--   SITE_POPUP       팝업                             (게시물과 동일)
--   SITE_BANNER      배너                             (게시물과 동일)
--   SITE_AUTHOR      작성자                           (게시물과 동일)
--   TAXONOMY         분류·태그(기존 코드 유지)          EDITOR CRUD, AUTHOR RCU 추가
--   INBOX_TEMPLATE   인박스 템플릿(기존 코드 유지)      EDITOR CRUD 추가, SUPER 전체(내보내기 포함)
--   CONTENT_DEPLOY   발행·취소 결재                   SUPER_ADMIN/EDITOR READ·UPDATE
--   SITE_CACHE       캐시 운영                        SUPER_ADMIN만 기본(위임 가능)
--   SEARCH_INDEX     검색 운영                        SUPER_ADMIN만 기본(위임 가능)
--
-- V1은 적용 후 수정 금지(체크섬, validate-on-migrate=true)이므로 고치지 않는다.
-- 신규 설치도 V1→…→V9를 순서대로 적용해 같은 최종 상태가 된다.
--
-- 매트릭스(cms_role_menu_access/action) 처리: resource_code가 바뀐 메뉴는
-- 기존 매트릭스 값이 RBAC_ADMIN 기준이라 새 코드로 해석할 수 없으므로,
-- 시드 반영 후 cms_role_permission 기준으로 다시 계산한다(V1 규칙 동일).
-- TAXONOMY·INBOX_TEMPLATE 메뉴도 기본 시드가 바뀌어 같은 방식으로 맞춘다.
-- 그 외 메뉴의 매트릭스 값(관리자가 조정해 둔 값)은 건드리지 않는다.
-- 이후 권한 부여 메뉴에서 조정하면 매트릭스 동기화가 이 코드들을 그대로
-- cms_role_permission에 재구성하므로 위임·회수가 유지된다.

-- 1. 메뉴 resource_code 변경 (href 기준)
UPDATE cms_menu SET resource_code = 'STATS', updated_at = NOW()
WHERE href IN ('/admin/stats/content', '/admin/stats/content-usage', '/admin/stats/assets');

UPDATE cms_menu SET resource_code = 'CONTENT_TEMPLATE', updated_at = NOW()
WHERE href = '/admin/content/types';

UPDATE cms_menu SET resource_code = 'CONTENT_DEPLOY', updated_at = NOW()
WHERE href = '/admin/content/deploy';

UPDATE cms_menu SET resource_code = 'SITE_POST', updated_at = NOW()
WHERE href = '/admin/site/posts';

UPDATE cms_menu SET resource_code = 'SITE_POPUP', updated_at = NOW()
WHERE href = '/admin/site/popups';

UPDATE cms_menu SET resource_code = 'SITE_BANNER', updated_at = NOW()
WHERE href = '/admin/site/banners';

UPDATE cms_menu SET resource_code = 'SITE_AUTHOR', updated_at = NOW()
WHERE href = '/admin/site/authors';

UPDATE cms_menu SET resource_code = 'COMMON_CODE', updated_at = NOW()
WHERE href = '/admin/system/code';

UPDATE cms_menu SET resource_code = 'SITE_CACHE', updated_at = NOW()
WHERE href = '/admin/site/cache';

UPDATE cms_menu SET resource_code = 'SEARCH_INDEX', updated_at = NOW()
WHERE href = '/admin/site/search-index';

-- 2. 역할별 기본 권한 시드
INSERT INTO cms_role_permission (role_id, resource_code, action)
VALUES
    -- 통계: 실무자 전원 조회
    ('SUPER_ADMIN', 'STATS', 'READ'),
    ('EDITOR', 'STATS', 'READ'),
    ('REVIEWER', 'STATS', 'READ'),
    ('AUTHOR', 'STATS', 'READ'),
    ('VIEWER', 'STATS', 'READ'),
    -- 콘텐츠 템플릿: 실무자 작성·수정·삭제, 검토자는 조회·수정(이전 실효 복원), 열람은 조회
    ('SUPER_ADMIN', 'CONTENT_TEMPLATE', 'READ'),
    ('SUPER_ADMIN', 'CONTENT_TEMPLATE', 'CREATE'),
    ('SUPER_ADMIN', 'CONTENT_TEMPLATE', 'UPDATE'),
    ('SUPER_ADMIN', 'CONTENT_TEMPLATE', 'DELETE'),
    ('EDITOR', 'CONTENT_TEMPLATE', 'READ'),
    ('EDITOR', 'CONTENT_TEMPLATE', 'CREATE'),
    ('EDITOR', 'CONTENT_TEMPLATE', 'UPDATE'),
    ('EDITOR', 'CONTENT_TEMPLATE', 'DELETE'),
    ('AUTHOR', 'CONTENT_TEMPLATE', 'READ'),
    ('AUTHOR', 'CONTENT_TEMPLATE', 'CREATE'),
    ('AUTHOR', 'CONTENT_TEMPLATE', 'UPDATE'),
    ('AUTHOR', 'CONTENT_TEMPLATE', 'DELETE'),
    ('REVIEWER', 'CONTENT_TEMPLATE', 'READ'),
    ('REVIEWER', 'CONTENT_TEMPLATE', 'UPDATE'),
    ('VIEWER', 'CONTENT_TEMPLATE', 'READ'),
    -- 공통코드: 최고 관리자만 기본, 권한 부여 메뉴에서 위임 가능
    ('SUPER_ADMIN', 'COMMON_CODE', 'READ'),
    ('SUPER_ADMIN', 'COMMON_CODE', 'CREATE'),
    ('SUPER_ADMIN', 'COMMON_CODE', 'UPDATE'),
    -- 게시물/팝업/배너/작성자: 실무 기능 기본 부여
    ('SUPER_ADMIN', 'SITE_POST', 'READ'),
    ('SUPER_ADMIN', 'SITE_POST', 'CREATE'),
    ('SUPER_ADMIN', 'SITE_POST', 'UPDATE'),
    ('SUPER_ADMIN', 'SITE_POST', 'DELETE'),
    ('EDITOR', 'SITE_POST', 'READ'),
    ('EDITOR', 'SITE_POST', 'CREATE'),
    ('EDITOR', 'SITE_POST', 'UPDATE'),
    ('EDITOR', 'SITE_POST', 'DELETE'),
    ('AUTHOR', 'SITE_POST', 'READ'),
    ('AUTHOR', 'SITE_POST', 'CREATE'),
    ('AUTHOR', 'SITE_POST', 'UPDATE'),
    ('REVIEWER', 'SITE_POST', 'READ'),
    ('VIEWER', 'SITE_POST', 'READ'),
    ('SUPER_ADMIN', 'SITE_POPUP', 'READ'),
    ('SUPER_ADMIN', 'SITE_POPUP', 'CREATE'),
    ('SUPER_ADMIN', 'SITE_POPUP', 'UPDATE'),
    ('SUPER_ADMIN', 'SITE_POPUP', 'DELETE'),
    ('EDITOR', 'SITE_POPUP', 'READ'),
    ('EDITOR', 'SITE_POPUP', 'CREATE'),
    ('EDITOR', 'SITE_POPUP', 'UPDATE'),
    ('EDITOR', 'SITE_POPUP', 'DELETE'),
    ('AUTHOR', 'SITE_POPUP', 'READ'),
    ('AUTHOR', 'SITE_POPUP', 'CREATE'),
    ('AUTHOR', 'SITE_POPUP', 'UPDATE'),
    ('REVIEWER', 'SITE_POPUP', 'READ'),
    ('VIEWER', 'SITE_POPUP', 'READ'),
    ('SUPER_ADMIN', 'SITE_BANNER', 'READ'),
    ('SUPER_ADMIN', 'SITE_BANNER', 'CREATE'),
    ('SUPER_ADMIN', 'SITE_BANNER', 'UPDATE'),
    ('SUPER_ADMIN', 'SITE_BANNER', 'DELETE'),
    ('EDITOR', 'SITE_BANNER', 'READ'),
    ('EDITOR', 'SITE_BANNER', 'CREATE'),
    ('EDITOR', 'SITE_BANNER', 'UPDATE'),
    ('EDITOR', 'SITE_BANNER', 'DELETE'),
    ('AUTHOR', 'SITE_BANNER', 'READ'),
    ('AUTHOR', 'SITE_BANNER', 'CREATE'),
    ('AUTHOR', 'SITE_BANNER', 'UPDATE'),
    ('REVIEWER', 'SITE_BANNER', 'READ'),
    ('VIEWER', 'SITE_BANNER', 'READ'),
    ('SUPER_ADMIN', 'SITE_AUTHOR', 'READ'),
    ('SUPER_ADMIN', 'SITE_AUTHOR', 'CREATE'),
    ('SUPER_ADMIN', 'SITE_AUTHOR', 'UPDATE'),
    ('SUPER_ADMIN', 'SITE_AUTHOR', 'DELETE'),
    ('EDITOR', 'SITE_AUTHOR', 'READ'),
    ('EDITOR', 'SITE_AUTHOR', 'CREATE'),
    ('EDITOR', 'SITE_AUTHOR', 'UPDATE'),
    ('EDITOR', 'SITE_AUTHOR', 'DELETE'),
    ('AUTHOR', 'SITE_AUTHOR', 'READ'),
    ('AUTHOR', 'SITE_AUTHOR', 'CREATE'),
    ('AUTHOR', 'SITE_AUTHOR', 'UPDATE'),
    ('REVIEWER', 'SITE_AUTHOR', 'READ'),
    ('VIEWER', 'SITE_AUTHOR', 'READ'),
    -- 분류·태그: 기존 SUPER_ADMIN 시드에 실무 역할 추가
    ('EDITOR', 'TAXONOMY', 'READ'),
    ('EDITOR', 'TAXONOMY', 'CREATE'),
    ('EDITOR', 'TAXONOMY', 'UPDATE'),
    ('EDITOR', 'TAXONOMY', 'DELETE'),
    ('AUTHOR', 'TAXONOMY', 'READ'),
    ('AUTHOR', 'TAXONOMY', 'CREATE'),
    ('AUTHOR', 'TAXONOMY', 'UPDATE'),
    -- 인박스 템플릿: SUPER 전체(기존 READ에 추가), EDITOR CRUD
    ('SUPER_ADMIN', 'INBOX_TEMPLATE', 'CREATE'),
    ('SUPER_ADMIN', 'INBOX_TEMPLATE', 'UPDATE'),
    ('SUPER_ADMIN', 'INBOX_TEMPLATE', 'DELETE'),
    ('SUPER_ADMIN', 'INBOX_TEMPLATE', 'EXPORT_EXCEL'),
    ('EDITOR', 'INBOX_TEMPLATE', 'READ'),
    ('EDITOR', 'INBOX_TEMPLATE', 'CREATE'),
    ('EDITOR', 'INBOX_TEMPLATE', 'UPDATE'),
    ('EDITOR', 'INBOX_TEMPLATE', 'DELETE'),
    -- 발행·취소 결재
    ('SUPER_ADMIN', 'CONTENT_DEPLOY', 'READ'),
    ('SUPER_ADMIN', 'CONTENT_DEPLOY', 'UPDATE'),
    ('EDITOR', 'CONTENT_DEPLOY', 'READ'),
    ('EDITOR', 'CONTENT_DEPLOY', 'UPDATE'),
    -- 캐시/검색 운영: 최고 관리자만 기본, 위임 가능
    ('SUPER_ADMIN', 'SITE_CACHE', 'READ'),
    ('SUPER_ADMIN', 'SITE_CACHE', 'UPDATE'),
    ('SUPER_ADMIN', 'SEARCH_INDEX', 'READ'),
    ('SUPER_ADMIN', 'SEARCH_INDEX', 'UPDATE')
ON CONFLICT (role_id, resource_code, action) DO NOTHING;

-- 3. 영향 메뉴의 역할×메뉴 매트릭스를 cms_role_permission 기준으로 재계산
--    (V1 규칙: 접근 허용 = resource_code+required_action 권한 보유,
--     세부 액션 = READ/CREATE/UPDATE/DELETE/EXPORT_EXCEL 보유 여부 복제)
INSERT INTO cms_role_menu_access (role_id, menu_id, allowed)
SELECT r.role_id,
    m.id,
    EXISTS (
        SELECT 1
        FROM cms_role_permission p
        WHERE p.role_id = r.role_id
            AND p.resource_code = m.resource_code
            AND p.action = m.required_action
    )
FROM cms_role r
    CROSS JOIN cms_menu m
WHERE m.href IN (
        '/admin/stats/content', '/admin/stats/content-usage', '/admin/stats/assets',
        '/admin/content/types', '/admin/content/deploy',
        '/admin/content/taxonomy', '/admin/site/tags',
        '/admin/site/posts', '/admin/site/popups', '/admin/site/banners',
        '/admin/site/authors', '/admin/system/code', '/admin/system/templates',
        '/admin/site/cache', '/admin/site/search-index'
    )
ON CONFLICT (role_id, menu_id) DO UPDATE SET allowed = EXCLUDED.allowed;

INSERT INTO cms_role_menu_action (
        role_id, menu_id, allow_read, allow_create, allow_update,
        allow_delete, allow_export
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
WHERE m.href IN (
        '/admin/stats/content', '/admin/stats/content-usage', '/admin/stats/assets',
        '/admin/content/types', '/admin/content/deploy',
        '/admin/content/taxonomy', '/admin/site/tags',
        '/admin/site/posts', '/admin/site/popups', '/admin/site/banners',
        '/admin/site/authors', '/admin/system/code', '/admin/system/templates',
        '/admin/site/cache', '/admin/site/search-index'
    )
ON CONFLICT (role_id, menu_id) DO UPDATE SET
    allow_read = EXCLUDED.allow_read,
    allow_create = EXCLUDED.allow_create,
    allow_update = EXCLUDED.allow_update,
    allow_delete = EXCLUDED.allow_delete,
    allow_export = EXCLUDED.allow_export;
