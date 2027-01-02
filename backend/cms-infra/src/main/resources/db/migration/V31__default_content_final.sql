-- V31 기본 콘텐츠 최종 현행화.
--
-- 최종 구현 기능(기본 CMS + 만료·승인 기한 알림, 링크·접근성 점검,
-- 콘텐츠 잠금, 백업·복원, 브랜딩, 사이트 설정, 동의·개인정보,
-- 사이트 상태 점검, API 신청·토큰, 외부 임베드, 동영상 처리,
-- SSO·SCIM, CDN 캐시 무효화)에 맞춰 기본 콘텐츠를 다시 제작한다.
--   - 가이드가 없던 메뉴·기능 13건과 설치 설명서·컴포넌트 개발
--     가이드 2건을 기본 콘텐츠로 등록한다(없을 때만).
--   - 소개·메뉴 가이드·FAQ·처음 시작하기·블록 가이드·오픈 안내와
--     영어 기본 콘텐츠에 최종 기능 설명을 덧붙인다(표식 가드).
--   - 블록 수 표기를 실제 21종으로 맞추고, 로컬 주소 표기와
--     옛 로고 설명을 현재 기준으로 바꾼다.
--   - 버린 기능(방문자 조건 노출) 샘플 배너를 제거한다.
-- 운영 중 관리자가 바꾼 값은 표식·존재 가드로 덮어쓰지 않는다.

-- 1) 설치 설명서·컴포넌트 개발 가이드 공개 메뉴 노드
INSERT INTO cms_site_node (parent_id, name, slug_segment, path, node_role, binding_type, binding_ref, binding_params, name_i18n, status, sort_order)
SELECT p.id, v.name, v.slug_segment, v.path, 'LEAF_CMS', 'CMS_CONTENT', v.binding_ref, '{}'::jsonb, v.name_i18n::jsonb, 'ACTIVE', v.sort_order
FROM cms_site_node p
CROSS JOIN (VALUES
    ('menu3', '설치 설명서', 'install', 'menu3/install', 'installation-guide', 5, '{"en": "Installation"}'),
    ('menu3', '컴포넌트 개발 가이드', 'component-dev', 'menu3/component-dev', 'component-development-guide', 6, '{"en": "Component development"}')
) AS v(parent_path, name, slug_segment, path, binding_ref, sort_order, name_i18n)
WHERE p.path = v.parent_path
ON CONFLICT (path) DO UPDATE
SET node_role = 'LEAF_CMS',
    binding_type = 'CMS_CONTENT',
    binding_ref = EXCLUDED.binding_ref,
    sort_order = EXCLUDED.sort_order,
    status = 'ACTIVE'
WHERE cms_site_node.binding_type IN ('NONE', 'CMS_CONTENT');


-- 2) 최종 기능 가이드 15건 등록(운영 가이드 노드 아래, 없을 때만)
WITH seed(sort_no, slug, title, grp, path, summary, intro, steps, table_title, table_rows, faq) AS (
    VALUES
    (1, 'admin-guide-35-site-quality-check', '관리자 메뉴 가이드 — 링크·접근성 점검', '사이트 관리', '/admin/site/quality-check', '발행 콘텐츠의 깨진 링크와 접근성 문제를 점검하고 콘텐츠별 문제 목록으로 정리합니다.', '<p><strong>링크·접근성 점검</strong> 메뉴는 발행된 콘텐츠 본문 블록을 검사해 깨진 링크와 접근성 문제를 찾아 줍니다. 점검 실행 이력과 콘텐츠별 문제 목록이 저장되어 화면을 다시 열어도 마지막 결과를 그대로 확인할 수 있습니다.</p><p>링크 검사는 내부 링크와 외부 링크를 확인하고, 접근성 점검은 이미지 대체 텍스트 누락처럼 독자가 콘텐츠를 읽는 데 방해가 되는 항목을 점검합니다. 오래된 실행 중 상태는 다음 실행 때 실패로 정리됩니다.</p>', '관리자에서 사이트 관리 그룹의 링크·접근성 점검 메뉴를 엽니다
링크 검사와 접근성 점검 중 실행할 점검을 고릅니다
외부 링크까지 확인할지 선택하고 점검을 실행합니다
콘텐츠별 문제 목록에서 오류와 경고를 확인합니다
해당 콘텐츠를 열어 링크와 대체 텍스트를 고친 뒤 다시 발행합니다
점검을 다시 실행해 문제 건수가 줄었는지 확인합니다', '점검 종류', '구분 | 확인하는 것 | 결과
링크 검사 | 본문 블록의 내부·외부 링크 응답 | 콘텐츠별 깨진 링크 목록
접근성 점검 | 대체 텍스트 등 블록 단위 접근성 항목 | 콘텐츠별 오류·경고 목록
실행 이력 | 점검 종류별 최근 실행과 건수 | 다시 열어도 마지막 결과 표시', '점검 결과가 저장되나요? | 네. 실행 이력과 문제 목록이 저장되어 화면을 다시 열어도 마지막 점검 결과를 확인할 수 있습니다.
외부 링크 검사를 끄면 어떻게 되나요? | 내부 링크만 확인합니다. 외부 사이트 응답이 느린 환경에서는 내부만 먼저 점검하는 편이 빠릅니다.
메뉴가 보이지 않습니다 | 역할에 메뉴 접근 권한이 없으면 메뉴와 직접 주소, API가 함께 막힙니다. 권한 관리에서 부여를 요청하세요.'),
    (2, 'admin-guide-36-system-backup', '관리자 메뉴 가이드 — 백업·복원', '시스템 관리', '/admin/system/backup', '콘텐츠와 운영 데이터를 백업 파일로 내보내고, 필요할 때 복원하며 실행 이력을 남깁니다.', '<p><strong>백업·복원</strong> 메뉴는 콘텐츠와 운영 데이터를 하나의 백업 파일로 내보내고, 그 파일로 다시 복원하는 기능을 제공합니다. 내보내기와 복원의 성공·실패는 모두 실행 이력으로 기록됩니다.</p><p>기본 권한은 최고 관리자만 부여되며, 권한 관리 메뉴에서 역할별로 위임할 수 있습니다. 복원은 현재 데이터를 백업 시점 상태로 되돌리는 작업이므로 실행 전에 현재 상태의 백업을 먼저 내보내는 것을 권장합니다.</p>', '관리자에서 시스템 관리 그룹의 백업·복원 메뉴를 엽니다
백업 내보내기를 실행해 백업 파일을 내려받습니다
파일을 조직의 보관 기준에 맞는 위치에 저장합니다
복원이 필요하면 복원할 백업 파일을 선택합니다
복원 대상과 건수를 확인한 뒤 복원을 실행합니다
실행 이력에서 성공 여부와 처리 건수를 확인합니다', '백업·복원 구성', '구분 | 내용
백업 내보내기 | 콘텐츠·운영 데이터를 백업 파일로 생성
복원 | 백업 파일로 데이터 상태를 되돌림
실행 이력 | 성공·실패와 처리 건수를 모두 기록
기본 권한 | 최고 관리자만, 권한 관리에서 위임 가능', '복원하면 현재 데이터는 어떻게 되나요? | 백업 시점 상태로 되돌아갑니다. 복원 전에 현재 상태의 백업을 먼저 내보내 두세요.
백업은 얼마나 자주 해야 하나요? | 콘텐츠 변경이 잦은 조직은 주 단위, 정기 점검 때는 월 단위 백업을 권장합니다. 운영 체크리스트 자료를 참고하세요.
메뉴가 보이지 않습니다 | 기본은 최고 관리자만 접근할 수 있습니다. 권한 관리에서 역할별 부여를 확인하세요.'),
    (3, 'admin-guide-37-site-branding', '관리자 메뉴 가이드 — 브랜딩', '사이트 관리', '/admin/site/branding', '사이트 이름·로고·파비콘·대표 색을 바꾸면 공개 화면과 관리자 화면에 함께 반영됩니다.', '<p><strong>브랜딩</strong> 메뉴에서는 사이트 이름, 로고, 파비콘, 대표 색을 한곳에서 관리합니다. 저장한 값은 공개 화면과 관리자 화면이 같은 설정을 읽어 함께 반영됩니다.</p><p>값을 비워 두면 설치 환경 변수와 기본 마크(콘텐츠 그리드 마크)를 그대로 사용합니다. 로고와 파비콘 파일은 업로드 시 파일 형식을 검증해 저장하므로 잘못된 형식의 파일은 등록되지 않습니다.</p>', '관리자에서 사이트 관리 그룹의 브랜딩 메뉴를 엽니다
사이트 이름을 조직의 서비스 이름으로 바꿉니다
로고와 파비콘 파일을 업로드합니다
대표 색을 조직의 브랜드 색으로 지정합니다
저장한 뒤 공개 홈과 관리자 화면에서 반영 결과를 확인합니다', '브랜딩 항목', '항목 | 비워 두면 | 반영 범위
사이트 이름 | 설치 환경 변수 또는 SUNSET CMS | 공개·관리자 화면 제목
로고 | 기본 콘텐츠 그리드 마크 | 헤더 로고
파비콘 | 기본 아이콘 | 브라우저 탭 아이콘
대표 색 | 기본 테마 색 | 강조 요소 색상', '브랜딩을 바꾸면 CSS 테마도 바뀌나요? | 아닙니다. 브랜딩은 이름·로고·파비콘·대표 색을 정하고, 화면 전체 디자인은 CSS 테마에서 따로 관리합니다.
로고 파일 형식은 무엇을 쓰나요? | 업로드 시 실제 파일 형식을 검증합니다. 투명 배경이 필요한 로고는 PNG나 SVG를 권장합니다.
메뉴가 보이지 않습니다 | 역할에 메뉴 접근 권한이 없으면 메뉴와 직접 주소, API가 함께 막힙니다. 권한 관리에서 부여를 요청하세요.'),
    (4, 'admin-guide-38-system-site-settings', '관리자 메뉴 가이드 — 사이트 설정', '시스템 관리', '/admin/system/site-settings', '검색·배너·팝업·사이트맵·외부 연동 API·동의 배너를 켜고 끄며, 끄면 공개 기능이 실제로 막힙니다.', '<p><strong>사이트 설정</strong> 메뉴는 공개 기능 하나의 사용 여부를 스위치로 정하는 화면입니다. 검색, 배너, 팝업, 사이트맵, 외부 연동 API, 동의 배너를 각각 켜고 끌 수 있습니다.</p><p>끄면 저장만 되는 것이 아니라 공개 기능이 실제로 막힙니다. 예를 들어 검색을 끄면 공개 검색이 거부되고 화면에서도 검색 진입점이 사라지며, 배너와 팝업을 끄면 빈 목록이 내려갑니다. 기본 권한은 최고 관리자만 부여되며 권한 관리에서 위임할 수 있습니다.</p>', '관리자에서 시스템 관리 그룹의 사이트 설정 메뉴를 엽니다
운영 정책에 맞게 기능별 스위치를 켜거나 끕니다
저장한 뒤 공개 화면에서 진입점과 동작이 실제로 바뀌었는지 확인합니다
외부 연동을 중단할 때는 외부 연동 API 스위치부터 끕니다', '설정 항목', '항목 | 끄면 일어나는 일
검색 | 공개 검색이 거부되고 검색 진입점이 사라짐
배너 | 공개 화면에 배너가 표시되지 않음
팝업 | 공개 화면에 팝업이 표시되지 않음
사이트맵 | 사이트맵 주소가 응답하지 않음
외부 연동 API | 외부 연동 API 호출이 거부됨
동의 배너 | 동의 배너가 표시되지 않음(철회 기록은 계속 받음)', '스위치를 끄면 데이터가 삭제되나요? | 아닙니다. 기능만 막히고 등록된 데이터는 그대로 남습니다. 다시 켜면 이전 설정으로 돌아갑니다.
동의 배너를 꺼도 철회는 되나요? | 네. 배너 표시만 꺼지고 동의 철회 기록은 계속 받습니다.
메뉴가 보이지 않습니다 | 기본은 최고 관리자만 접근할 수 있습니다. 권한 관리에서 역할별 부여를 확인하세요.'),
    (5, 'admin-guide-39-site-consent', '관리자 메뉴 가이드 — 동의·개인정보', '사이트 관리', '/admin/site/consent', '개인정보 처리방침과 동의 배너 문구를 관리하고, 동의·거부·철회 기록을 확인합니다.', '<p><strong>동의·개인정보</strong> 메뉴에서는 개인정보 처리방침 본문과 동의 배너 안내 문구를 관리합니다. 처리방침을 저장하면 버전이 올라가고, 방문자는 바뀐 버전에 대해 동의 배너를 다시 보게 됩니다.</p><p>동의·거부·철회 기록은 방문자 키와 접속 주소를 해시로만 저장해 원본 식별자를 남기지 않습니다. 동의 배너 자체의 표시 여부는 사이트 설정의 동의 배너 스위치로 제어합니다.</p>', '관리자에서 사이트 관리 그룹의 동의·개인정보 메뉴를 엽니다
개인정보 처리방침 제목과 본문을 조직 기준으로 등록합니다
동의 배너 안내 문구와 시행일을 확인합니다
공개 처리방침 페이지와 동의 배너 표시를 확인합니다
동의·거부·철회 기록 건수를 정기적으로 점검합니다', '관리 항목', '항목 | 설명
처리방침 본문 | 저장하면 버전이 올라가 동의 배너가 다시 표시됨
배너 안내 문구 | 동의 배너에 보이는 안내 문장
공개 여부 | 끄면 공개 처리방침 페이지와 배너가 숨겨짐
동의 기록 | 동의·거부·철회를 해시 식별자로 기록', '처리방침을 수정하면 기존 동의는 어떻게 되나요? | 버전이 올라가 방문자가 새 버전에 대해 동의 배너를 다시 보게 됩니다.
동의 기록에서 방문자를 특정할 수 있나요? | 방문자 키와 접속 주소는 해시만 저장하므로 원본 식별자는 남지 않습니다.
메뉴가 보이지 않습니다 | 역할에 메뉴 접근 권한이 없으면 메뉴와 직접 주소, API가 함께 막힙니다. 권한 관리에서 부여를 요청하세요.'),
    (6, 'admin-guide-40-system-health', '관리자 메뉴 가이드 — 사이트 상태 점검', '시스템 관리', '/admin/system/health', '데이터베이스·캐시·검색·스토리지·작업 큐와 화면 응답을 실제로 점검해 항목별 결과를 남깁니다.', '<p><strong>사이트 상태 점검</strong> 메뉴는 데이터베이스, 캐시, 검색, 스토리지, 작업 큐, 공개·관리자 화면 응답을 실제로 점검하는 화면입니다. 점검 결과는 실행 단위로 저장되어 최근 점검과 이력을 그대로 다시 볼 수 있습니다.</p><p>항목마다 상태와 원인, 조치 안내가 함께 표시되므로 장애가 생겼을 때 어느 구성 요소부터 확인해야 하는지 바로 알 수 있습니다. 조회는 편집자까지, 점검 실행은 최고 관리자만 기본 부여됩니다.</p>', '관리자에서 시스템 관리 그룹의 사이트 상태 점검 메뉴를 엽니다
점검 실행을 눌러 전체 항목을 점검합니다
전체 상태가 정상인지, 일부 이상인지 확인합니다
이상 항목의 원인과 조치 안내를 확인합니다
조치 후 다시 점검해 정상으로 돌아왔는지 확인합니다', '점검 항목', '항목 | 확인하는 것
데이터베이스 | 연결과 응답
캐시 | 캐시 저장소 응답
검색 | 검색 색인 응답
스토리지 | 자산 파일 저장소 응답
작업 큐 | 발행·알림 등 비동기 작업 처리 상태
화면 응답 | 공개 화면과 관리자 화면 응답', '일부 이상 상태는 무엇을 뜻하나요? | 전체가 멈춘 것은 아니지만 일부 구성 요소에 이상이 있다는 뜻입니다. 항목별 조치 안내를 따라 확인하세요.
점검을 실행할 수 없습니다 | 점검 실행은 최고 관리자만 기본 부여됩니다. 조회 권한만 있는 역할은 이력만 볼 수 있습니다.
메뉴가 보이지 않습니다 | 역할에 메뉴 접근 권한이 없으면 메뉴와 직접 주소, API가 함께 막힙니다. 권한 관리에서 부여를 요청하세요.'),
    (7, 'admin-guide-41-system-api-tokens', '관리자 메뉴 가이드 — API 신청·토큰', '시스템 관리', '/admin/system/api-tokens', '외부 사용자의 API 사용 신청을 승인해 토큰을 발급하고, 회수·만료·사용량을 관리합니다.', '<p><strong>API 신청·토큰</strong> 메뉴는 외부 사용자가 제출한 API 사용 신청을 검토해 토큰을 발급하는 화면입니다. 신청에는 신청자, 조직, 연락처, 사용 목적, 요청 범위와 만료 기간이 담깁니다.</p><p>토큰 평문은 발급 응답에서 한 번만 보여 주고, 데이터베이스에는 해시와 식별용 접두사만 저장합니다. 발급된 토큰은 회수할 수 있고, 누적·최근·일자별 사용량을 확인할 수 있습니다. 조회는 편집자까지, 승인·발급·회수는 최고 관리자만 기본 부여됩니다.</p>', '관리자에서 시스템 관리 그룹의 API 신청·토큰 메뉴를 엽니다
대기 중인 신청의 조직과 사용 목적, 요청 범위를 검토합니다
승인하면 토큰이 발급되며 평문은 이때 한 번만 표시됩니다
발급된 토큰을 신청자에게 안전한 경로로 전달합니다
사용량을 확인하고, 목적이 끝나면 토큰을 회수합니다', '관리 항목', '항목 | 설명
신청 검토 | 조직·목적·범위·만료 기간을 보고 승인 또는 반려
토큰 발급 | 평문은 한 번만 표시, 저장은 해시와 접두사만
회수·만료 | 회수 즉시 사용 중단, 만료 기간 경과 시 자동 만료
사용량 | 누적·최근·일자별 호출량 확인', '토큰 평문을 다시 볼 수 있나요? | 볼 수 없습니다. 발급 시 한 번만 표시되므로 분실하면 회수 후 새로 발급하세요.
외부 연동 전체를 중단하려면 어떻게 하나요? | 사이트 설정에서 외부 연동 API 스위치를 끄면 모든 외부 호출이 거부됩니다.
메뉴가 보이지 않습니다 | 역할에 메뉴 접근 권한이 없으면 메뉴와 직접 주소, API가 함께 막힙니다. 권한 관리에서 부여를 요청하세요.'),
    (8, 'admin-guide-42-site-embed', '관리자 메뉴 가이드 — 외부 임베드', '사이트 관리', '/admin/site/embed', '발행 콘텐츠를 외부 사이트에 임베드할 코드와 헤드리스 JSON을 제공하고 허용 도메인을 제한합니다.', '<p><strong>외부 임베드</strong> 메뉴는 발행된 콘텐츠를 외부 사이트에 끼워 넣을 수 있는 임베드 코드와 헤드리스 JSON을 제공합니다. 임베드마다 허용 도메인을 지정해, 허용 목록에 없는 도메인에서의 요청은 거부됩니다.</p><p>테마(자동·라이트·다크), 최대 너비, 제목 표시 여부를 정할 수 있고, 조회수와 마지막 조회 시각이 기록됩니다. 조회·등록·수정은 편집자까지, 삭제는 최고 관리자만 기본 부여됩니다.</p>', '관리자에서 사이트 관리 그룹의 외부 임베드 메뉴를 엽니다
임베드할 발행 콘텐츠를 고르고 이름을 정합니다
허용 도메인에 외부 사이트 주소를 등록합니다
테마와 최대 너비, 제목 표시 여부를 정합니다
생성된 임베드 코드를 외부 사이트에 전달합니다
조회수와 마지막 조회 시각으로 사용 현황을 확인합니다', '설정 항목', '항목 | 설명
허용 도메인 | 이 목록의 도메인에서만 임베드 조회 허용
테마 | 자동·라이트·다크 중 선택
최대 너비 | 임베드 영역의 최대 너비
제목 표시 | 콘텐츠 제목을 함께 보일지 여부
사용 여부 | 끄면 임베드 조회가 중단됨', '허용 도메인에 없는 사이트에서 보이나요? | 보이지 않습니다. 요청 도메인이 허용 목록에 없으면 거부됩니다.
콘텐츠를 수정하면 임베드도 바뀌나요? | 발행된 콘텐츠를 기준으로 제공되므로, 수정 후 다시 발행하면 임베드에도 반영됩니다.
메뉴가 보이지 않습니다 | 역할에 메뉴 접근 권한이 없으면 메뉴와 직접 주소, API가 함께 막힙니다. 권한 관리에서 부여를 요청하세요.'),
    (9, 'admin-guide-43-system-identity', '관리자 메뉴 가이드 — SSO·SCIM 설정', '시스템 관리', '/admin/system/identity', '외부 계정 시스템(OIDC) 로그인 연동과 SCIM 사용자 프로비저닝을 설정합니다. 기본값은 비활성입니다.', '<p><strong>SSO·SCIM 설정</strong> 메뉴는 외부 계정 시스템과 연동해 단일 로그인(SSO)을 제공하고, SCIM으로 사용자 계정을 자동으로 등록·변경·비활성화하는 설정을 관리합니다. 기본값은 비활성이며, 관리자가 켜고 값을 채웠을 때만 동작합니다.</p><p>클라이언트 비밀값은 암호문으로만 저장하고, SCIM 토큰은 해시만 저장해 발급 시 한 번만 표시합니다. 계정 연결은 이메일이 아니라 외부 계정의 고유 식별자를 기준으로 하므로 이메일이 바뀌어도 같은 사용자로 인식합니다. 기본 권한은 최고 관리자만 부여됩니다.</p>', '관리자에서 시스템 관리 그룹의 SSO·SCIM 설정 메뉴를 엽니다
외부 계정 시스템의 발급자 주소와 클라이언트 정보를 등록합니다
사용자 이름·이메일·표시 이름으로 쓸 클레임을 확인합니다
SSO 로그인을 켜고 테스트 계정으로 로그인해 봅니다
SCIM 토큰을 발급해 외부 계정 시스템에 등록합니다
계정 출처가 SSO·SCIM으로 표시되는지 사용자 관리에서 확인합니다', '설정 항목', '항목 | 설명
SSO 사용 여부 | 끄면 SSO 로그인과 SCIM 엔드포인트가 동작하지 않음
발급자·클라이언트 | 외부 계정 시스템(OIDC) 연동 정보
클레임 매핑 | 사용자 이름·이메일·표시 이름으로 쓸 항목
SCIM 토큰 | 해시만 저장, 발급 시 한 번만 표시
계정 출처 | 로컬·SSO·SCIM 중 하나로 표시', 'SSO를 켜면 기존 로컬 계정은 어떻게 되나요? | 그대로 사용할 수 있습니다. 외부 계정으로 로그인하면 고유 식별자 기준으로 계정이 연결됩니다.
비밀값이 화면에 다시 보이나요? | 보이지 않습니다. 비밀값은 암호문으로, SCIM 토큰은 해시로만 저장합니다.
메뉴가 보이지 않습니다 | 기본은 최고 관리자만 접근할 수 있습니다. 권한 관리에서 역할별 부여를 확인하세요.'),
    (10, 'admin-guide-44-site-cdn', '관리자 메뉴 가이드 — CDN 캐시 무효화', '사이트 관리', '/admin/site/cdn', '발행·취소·삭제 이벤트 때 CDN 캐시 무효화 웹훅을 서명해 발송하고 결과를 기록합니다.', '<p><strong>CDN 캐시 무효화</strong> 메뉴는 콘텐츠 발행·취소·삭제 이벤트가 생길 때 등록된 CDN 대상에 캐시 무효화 웹훅을 보내는 설정 화면입니다. 웹훅에는 서명이 붙어 수신 측에서 발송자를 검증할 수 있습니다.</p><p>대상이 없거나 비활성이면 아무것도 보내지 않습니다. 발송 결과는 이력으로 남고, 실패한 건은 화면에서 재발송할 수 있습니다. 설정 변경과 수동 발송은 최고 관리자만, 이력 조회는 편집자까지 기본 부여됩니다.</p>', '관리자에서 사이트 관리 그룹의 CDN 캐시 무효화 메뉴를 엽니다
CDN 대상 이름과 웹훅 주소, 공개 기준 주소를 등록합니다
서명 키를 등록하고 대상을 활성화합니다
테스트 발송으로 수신 측 응답을 확인합니다
콘텐츠를 발행한 뒤 발송 이력에서 성공 여부를 확인합니다
실패 건이 있으면 원인을 고치고 재발송합니다', '설정 항목', '항목 | 설명
웹훅 주소 | 캐시 무효화 요청을 보낼 주소
공개 기준 주소 | 무효화할 공개 주소의 기준
서명 키 | 암호문으로만 저장, 발송 시 서명에 사용
시간 제한·재시도 | 응답 대기 시간과 최대 시도 횟수
발송 이력 | 성공·실패와 재발송 기록', 'CDN을 쓰지 않으면 어떻게 하나요? | 대상을 등록하지 않으면 아무것도 발송되지 않으므로 그대로 두면 됩니다.
발행했는데 공개 화면이 옛 내용입니다 | 발송 이력에서 실패 건이 있는지 확인하고, 캐시 운영 메뉴의 무효화도 함께 확인하세요.
메뉴가 보이지 않습니다 | 역할에 메뉴 접근 권한이 없으면 메뉴와 직접 주소, API가 함께 막힙니다. 권한 관리에서 부여를 요청하세요.'),
    (11, 'admin-guide-45-expiry-approval-alerts', '관리자 메뉴 가이드 — 만료·승인 기한 알림', '인박스', '/admin/notifications', '콘텐츠 만료 임박·만료와 결재 승인 기한 임박·초과를 인박스 알림으로 알려 줍니다.', '<p>발행 콘텐츠에 만료일이 있으면 <strong>만료 임박 알림</strong>이, 만료가 지나면 <strong>만료 알림</strong>이 인박스로 발송됩니다. 만료된 콘텐츠는 공개 화면에서 제외되고 보관 상태로 전환되므로, 계속 게시하려면 만료일을 연장해야 합니다.</p><p>결재 단계에 승인 기한이 걸려 있으면 기한 임박과 기한 초과를 단계별로 알려 줍니다. 같은 사건에 대한 알림은 한 번만 생성되며, 만료일이나 기한이 바뀌면 새 사건으로 다시 알립니다. 알림 문구는 인박스 템플릿 관리에서 바꿀 수 있고, 템플릿을 지워도 기본 문구로 발송이 계속됩니다.</p>', '콘텐츠를 발행할 때 만료일이 필요한 글은 만료일을 등록합니다
결재라인 설정에서 단계별 승인 기한을 정합니다
인박스 조회에서 만료·승인 기한 알림을 확인합니다
만료 임박 알림을 받으면 만료일을 연장하거나 보관 전환을 준비합니다
승인 기한 알림을 받으면 해당 결재를 처리합니다
알림 문구는 인박스 템플릿 관리에서 조직 표현으로 바꿉니다', '알림 종류', '알림 | 발송 시점 | 받는 사람
콘텐츠 만료 임박 | 만료일이 가까워졌을 때 | 콘텐츠 담당자
콘텐츠 만료 | 만료일이 지났을 때 | 콘텐츠 담당자
승인 기한 임박 | 결재 단계 기한이 가까워졌을 때 | 해당 단계 승인자
승인 기한 초과 | 결재 단계 기한이 지났을 때 | 해당 단계 승인자', '같은 알림이 반복해서 오나요? | 같은 사건은 한 번만 발송됩니다. 만료일이나 기한을 바꾸면 새 사건으로 다시 알립니다.
알림 문구를 바꿀 수 있나요? | 인박스 템플릿 관리에서 제목과 본문을 바꿀 수 있습니다. 템플릿을 지워도 기본 문구로 발송됩니다.
만료된 콘텐츠를 다시 게시하려면 어떻게 하나요? | 만료일을 연장하고 다시 발행하면 공개 화면에 다시 표시됩니다.'),
    (12, 'admin-guide-46-content-lock', '관리자 메뉴 가이드 — 콘텐츠 편집 잠금', '콘텐츠 관리', '/admin/content/contents', '같은 콘텐츠를 두 사람이 동시에 편집해 덮어쓰는 일을 막는 편집 잠금입니다.', '<p><strong>콘텐츠 편집 잠금</strong>은 편집 화면에 들어간 사용자가 해당 콘텐츠의 잠금을 보유해, 다른 사용자가 동시에 편집해 내용을 덮어쓰는 일을 막는 장치입니다. 잠금은 편집 중 주기적으로 연장되고, 편집을 마치거나 만료되면 다음 편집자가 가져갈 수 있습니다.</p><p>잠금을 보유한 사용자와 만료 시각이 표시되므로 누가 편집 중인지 알 수 있습니다. 보유자가 자리를 비워 잠금이 풀리지 않으면 권한을 가진 관리자가 강제 해제할 수 있습니다.</p>', '콘텐츠 작성 메뉴에서 편집할 콘텐츠를 엽니다
편집 화면에 들어가면 잠금이 자동으로 획득됩니다
다른 사용자가 편집 중이면 보유자와 만료 시각을 확인합니다
편집이 끝나면 저장하고 화면을 나가 잠금을 풉니다
잠금이 오래 풀리지 않으면 관리자에게 강제 해제를 요청합니다', '잠금 동작', '상황 | 동작
편집 화면 진입 | 잠금 획득, 보유자 표시
편집 중 | 주기적 연장으로 잠금 유지
편집 종료·만료 | 다음 편집자가 잠금 획득 가능
강제 해제 | 권한을 가진 관리자만 실행 가능', '잠긴 콘텐츠를 읽을 수는 있나요? | 조회와 미리보기는 가능하고, 편집만 잠금 보유자에게 열립니다.
브라우저를 닫으면 잠금은 어떻게 되나요? | 연장이 멈춰 만료 시각이 지나면 자동으로 풀리고 다음 편집자가 가져갈 수 있습니다.
강제 해제는 누가 할 수 있나요? | 콘텐츠 잠금 해제 권한을 부여받은 관리자만 할 수 있습니다.'),
    (13, 'admin-guide-47-video-processing', '관리자 메뉴 가이드 — 동영상 자산 처리', '자산 관리', '/admin/assets/list', '동영상을 업로드하면 길이·해상도 정보와 포스터 이미지, 재생용 사본이 자동으로 만들어집니다.', '<p>자산 관리에 동영상 파일을 업로드하면 <strong>동영상 처리</strong>가 자동으로 실행됩니다. 길이, 해상도, 코덱 같은 기술 정보를 읽어 자산에 기록하고, 포스터 썸네일 이미지와 재생용 사본을 만들어 둡니다.</p><p>처리 상태는 처리 중, 처리 완료, 실패로 표시되며 이미지 자산과 같은 상태·이력 규칙을 따릅니다. 처리가 끝나면 동영상 블록에서 자산을 선택해 본문에 넣을 수 있습니다.</p>', '자산 조회 메뉴에서 동영상 파일을 업로드합니다
처리 상태가 처리 완료로 바뀌는지 확인합니다
자산 상세에서 길이와 해상도, 포스터 이미지를 확인합니다
콘텐츠 본문의 동영상 블록에서 해당 자산을 선택합니다
미리보기에서 재생과 포스터 표시를 확인합니다', '처리 결과', '항목 | 내용
기술 정보 | 길이·해상도·코덱·프레임레이트
포스터 이미지 | 재생 전 보여 줄 썸네일
재생용 사본 | 브라우저 재생에 맞춘 사본 파일
처리 상태 | 처리 중·처리 완료·실패 표시', '처리 중에도 본문에 넣을 수 있나요? | 처리 완료 후 넣는 것을 권장합니다. 포스터와 재생용 사본이 준비되어야 공개 화면에서 안정적으로 재생됩니다.
처리가 실패하면 어떻게 하나요? | 자산 상세의 실패 상태를 확인하고 파일 형식을 점검한 뒤 다시 업로드하세요.
메뉴가 보이지 않습니다 | 역할에 메뉴 접근 권한이 없으면 메뉴와 직접 주소, API가 함께 막힙니다. 권한 관리에서 부여를 요청하세요.'),
    (14, 'installation-guide', '설치 설명서 — 설치부터 첫 로그인까지', '가이드', '/menu3/install', '설치 스크립트 실행 처음에 나오는 설정 선택부터 설치 완료와 첫 로그인까지를 안내합니다.', '<p>SUNSET CMS는 설치 스크립트 하나로 설치합니다. Windows에서는 <strong>install.bat</strong>, Linux에서는 <strong>install.sh</strong>를 실행하면 됩니다. 실행 처음에 설정 선택이 단계별로 나오므로, 처음 사용하는 분도 순서대로 고르기만 하면 됩니다.</p><p>설치에 필요한 실행 환경이 없으면 스크립트가 설치를 안내하고, 중지된 상태면 자동으로 시작합니다. 설치가 끝나면 공개 사이트와 관리자 접속 주소, 최초 관리자 계정 안내가 표시됩니다.</p>', '설치 스크립트(install.bat 또는 install.sh)를 실행합니다
[설정 1/7] 기존 데이터를 지우고 새로 설치할지, 유지하고 갱신할지 고릅니다
[설정 2/7] 검색 방식을 고릅니다
[설정 3/7] 캐시 사용 여부를 고릅니다
[설정 4/7] 이미지·첨부 파일 저장 위치를 고릅니다
[설정 5/7] 공개 사이트 앞단 구성 사용 여부를 고릅니다
[설정 6/7] 데이터베이스 이중화 여부를 고릅니다
[설정 7/7] 공개 화면에 보여 줄 사이트 이름을 정합니다
설치가 끝나면 안내된 주소로 관리자에 접속해 최초 관리자 비밀번호를 변경합니다
공개 홈에서 기본 콘텐츠가 표시되는지 확인합니다', '설정 선택', '단계 | 선택 내용 | 참고
설정 1/7 | 기존 데이터 삭제 후 설치 또는 유지·갱신 | 삭제 선택 시 확인 절차를 거침
설정 2/7 | 검색 방식 | 기본값 사용 가능
설정 3/7 | 캐시 사용 여부 | 기본값 사용 가능
설정 4/7 | 파일 저장 위치 | 기본값 사용 가능
설정 5/7 | 공개 앞단 구성 | 기본값 사용 가능
설정 6/7 | 데이터베이스 이중화 | 운영 규모에 맞게 선택
설정 7/7 | 사이트 이름 | 설치 후 브랜딩 메뉴에서 변경 가능', '기존 데이터를 유지하고 갱신하려면 어떻게 하나요? | 설정 1단계에서 데이터 유지를 고르면 기존 데이터를 그대로 두고 갱신된 부분만 반영합니다. 없는 부분은 새로 만들어집니다.
설치 중 실행 환경이 없다는 안내가 나옵니다 | 스크립트가 필요한 환경을 설치하거나 중지된 환경을 자동으로 시작합니다. 안내에 따라 승인만 하면 됩니다.
설치 후 무엇부터 확인하나요? | 최초 관리자 비밀번호 변경, 공개 홈 기본 콘텐츠 표시, 사이트 상태 점검의 전체 상태를 순서대로 확인하세요.'),
    (15, 'component-development-guide', '컴포넌트 개발 가이드 — 블록 컴포넌트 만들기', '가이드', '/menu3/component-dev', '블록 컴포넌트의 매니페스트 계약과 편집·공개·미리보기·비교 화면이 공유하는 규칙을 안내합니다.', '<p>SUNSET CMS의 본문 블록은 <strong>매니페스트 계약</strong> 하나로 등록됩니다. 블록 폴더마다 매니페스트를 두면 편집 화면(스튜디오), 공개 화면, 미리보기, 리비전 비교가 같은 정의를 공유합니다. 현재 블록은 제목·본문·이미지 등 21종이 이 계약으로 등록되어 있습니다.</p><p>새 블록을 만들 때는 타입 식별자, 표시 이름과 설명, 데이터 파싱, 공개용 뷰, 편집용 뷰와 편집기, 기본값과 자리표시 데이터, 복제 규칙, 비교 서명을 함께 제공해야 합니다. 빠진 항목이 있으면 등록 단계에서 걸러지므로 반쪽짜리 블록이 화면에 나가지 않습니다.</p>', '블록 폴더를 만들고 타입 식별자와 표시 이름, 설명을 정합니다
저장된 블록 데이터를 읽는 파싱 규칙을 작성합니다
공개 화면과 미리보기, 비교 화면이 함께 쓰는 뷰를 작성합니다
편집 화면에서 보이는 뷰와 값을 바꾸는 편집기를 작성합니다
기본값과 자리표시 데이터, 입력 검증 규칙을 제공합니다
복제 시 새 식별자를 부여하는 규칙과 비교 서명을 제공합니다
CSS 테마 키 계약에 맞춰 블록 루트에 테마 속성을 붙입니다
편집·미리보기·공개 화면에서 같은 모습으로 보이는지 확인합니다', '매니페스트 구성', '구성 | 역할
타입·이름·설명 | 팔레트와 목록, 문서에 표시되는 식별 정보
데이터 파싱 | 저장된 블록 데이터를 화면 데이터로 변환
공개 뷰 | 공개·미리보기·비교 화면 공용 렌더링
편집 뷰·편집기 | 스튜디오 캔버스 표시와 값 편집
기본값·자리표시 | 새 블록 삽입과 빈 상태 표시
복제·비교 서명 | 복제 시 식별자 재발급, 리비전 비교 기준
테마 키 | CSS 테마가 블록 모양을 바꿀 수 있는 루트 속성', '편집 화면과 공개 화면이 다르게 보입니다 | 두 화면이 같은 뷰 정의를 공유하는지, 테마 키가 블록 루트에 붙었는지 확인하세요.
블록 데이터를 바꿔도 옛 콘텐츠가 깨지지 않나요? | 파싱 규칙에서 없는 값을 기본값으로 채우면 옛 콘텐츠도 그대로 표시됩니다.
새 블록을 등록하면 어디에 나타나나요? | 편집 화면 블록 팔레트에 표시 이름과 설명으로 나타나고, 템플릿 서식에도 배치할 수 있습니다.')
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
                    'language', 'ko-KR',
                    'region', 'KR',
                    'contentType', 'ARTICLE',
                    'category', '가이드',
                    'tags', jsonb_build_array('SUNSET CMS', '가이드', '메뉴 가이드', '운영'),
                    'status', 'PUBLISHED',
                    'author', 'sunset',
                    'readingTimeMinutes', 3,
                    'wordCount', 640
                ),
                'seo', jsonb_build_object(
                    'title', seed.title,
                    'description', seed.summary,
                    'keywords', jsonb_build_array('SUNSET CMS', '메뉴 가이드', seed.grp),
                    'robots', 'index,follow',
                    'canonicalUrl', '',
                    'focusKeyword', seed.grp,
                    'secondaryKeywords', jsonb_build_array('메뉴 가이드', '운영'),
                    'ogImage', '/assets/62dbc494a600cec20354006eda8a10a0/og-sunset.svg',
                    'ogTitle', seed.title,
                    'ogDescription', seed.summary
                ),
                'social', jsonb_build_object(
                    'openGraph', jsonb_build_object(
                        'og:title', seed.title,
                        'og:description', seed.summary,
                        'og:type', 'article',
                        'og:url', '',
                        'og:image', '/assets/62dbc494a600cec20354006eda8a10a0/og-sunset.svg',
                        'og:image:width', 1200,
                        'og:image:height', 630,
                        'og:site_name', 'SUNSET CMS',
                        'og:locale', 'ko_KR'
                    ),
                    'twitter', jsonb_build_object(
                        'twitter:card', 'summary_large_image',
                        'twitter:title', seed.title,
                        'twitter:description', seed.summary,
                        'twitter:image', '/assets/62dbc494a600cec20354006eda8a10a0/og-sunset.svg',
                        'twitter:site', '',
                        'twitter:creator', ''
                    )
                ),
                'geo', jsonb_build_object(
                    'authorName', 'sunset',
                    'aiSummary', seed.summary,
                    'llm', jsonb_build_object(
                        'aiKeyPoints', jsonb_build_array(seed.grp || ' 그룹', '경로 ' || seed.path, seed.summary),
                        'aiTopics', jsonb_build_array('메뉴 가이드', seed.grp),
                        'aiEntities', jsonb_build_array('SUNSET CMS'),
                        'searchIntent', seed.title || ' 사용법 파악',
                        'audience', '운영 담당자',
                        'expertiseLevel', '입문',
                        'contentFreshness', '최신'
                    )
                ),
                'source', jsonb_build_object('name', 'sunset', 'url', 'https://github.com/devsunset/sunset-cms'),
                'i18n', jsonb_build_object('alternate', jsonb_build_array()),
                'discovery', jsonb_build_object(
                    'seriesId', '',
                    'relatedSlugs', jsonb_build_array('menu-guide', 'getting-started'),
                    'recommendedSlugs', jsonb_build_array('menu-guide'),
                    'navigation', jsonb_build_object('prevSlug', '', 'nextSlug', '')
                ),
                'structuredData', jsonb_build_object('@context', 'https://schema.org', '@graph', jsonb_build_array())
            ),
            'entities', jsonb_build_array('SUNSET CMS'),
            'blocks', jsonb_build_array(
                jsonb_build_object('id', 'b-final-' || seed.slug || '-a', 'type', 'BANNER',
                    'data', jsonb_build_object('title', seed.grp || ' 메뉴', 'text', seed.summary,
                        'label', '메뉴별 사용 가이드로 돌아가기', 'href', '/menu3/operations', 'tone', 'info')),
                jsonb_build_object('id', 'b-final-' || seed.slug || '-b', 'type', 'RICH_TEXT',
                    'data', jsonb_build_object('html', seed.intro)),
                jsonb_build_object('id', 'b-final-' || seed.slug || '-c', 'type', 'HEADING',
                    'data', jsonb_build_object('text', '사용 순서', 'level', 2, 'align', 'left', 'variant', 'accent')),
                jsonb_build_object('id', 'b-final-' || seed.slug || '-d', 'type', 'LIST',
                    'data', jsonb_build_object('style', 'number', 'items', seed.steps)),
                jsonb_build_object('id', 'b-final-' || seed.slug || '-e', 'type', 'TABLE',
                    'data', jsonb_build_object('title', seed.table_title, 'rows', seed.table_rows)),
                jsonb_build_object('id', 'b-final-' || seed.slug || '-f', 'type', 'ACCORDION',
                    'data', jsonb_build_object('items', seed.faq)),
                jsonb_build_object('id', 'b-final-' || seed.slug || '-g', 'type', 'CTA',
                    'data', jsonb_build_object('title', '다른 메뉴도 확인해 보세요',
                        'text', '관리자 메뉴 전체를 한눈에 정리한 메뉴별 사용 가이드로 돌아갑니다.',
                        'label', '메뉴별 사용 가이드', 'href', '/menu3/operations'))
            )
        ) AS metadata
    FROM seed
    JOIN cms_site_node node ON node.path = 'menu3/operations'
    LEFT JOIN cms_content_type tpl ON tpl.code = 'tpl-guide'
    WHERE NOT EXISTS (SELECT 1 FROM cms_content existing WHERE existing.slug = seed.slug)
),
inserted AS (
    INSERT INTO cms_content (title, slug, metadata, service_status, version, published_at, site_node_id, content_type_id, created_at, updated_at)
    SELECT title, slug, metadata, 'PUBLISHED', 1,
           NOW() - INTERVAL '30 days' + (sort_no * INTERVAL '1 minute'),
           node_id, tpl_id,
           NOW() - INTERVAL '30 days' + (sort_no * INTERVAL '1 minute'),
           NOW() - INTERVAL '30 days' + (sort_no * INTERVAL '1 minute')
    FROM prepared
    RETURNING id, title, slug, metadata, content_type_id
)
INSERT INTO cms_content_revision (content_id, title, slug, metadata, content_type_id, workflow_status, version)
SELECT id, title, slug, metadata, content_type_id, 'MERGED', 1
FROM inserted;


-- 3) 소개 페이지에 최종 기능 표를 덧붙인다
UPDATE cms_content SET metadata = jsonb_set(metadata, '{blocks}', (
    SELECT jsonb_agg(elem ORDER BY ord) FROM (
        SELECT elem, (CASE WHEN elem->>'type' = 'CTA' THEN 1000000 ELSE ord END) AS ord
        FROM jsonb_array_elements(metadata->'blocks') WITH ORDINALITY AS t(elem, ord)
        UNION ALL
        SELECT elem, 500000 + ord FROM jsonb_array_elements('[{"id": "b-final-about-a", "type": "HEADING", "data": {"text": "운영과 연동까지 갖춘 기능", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-final-about-b", "type": "RICH_TEXT", "data": {"html": "<p>작성·결재·발행의 기본 흐름에 더해, 운영 안전과 외부 연동을 위한 기능을 함께 제공합니다. 각 기능은 관리자 메뉴에서 켜고 끄거나 권한을 나눠 위임할 수 있으며, 설정한 내용은 공개 화면과 API 동작에 실제로 반영됩니다.</p>"}}, {"id": "b-final-about-c", "type": "TABLE", "data": {"title": "최종 제공 기능", "rows": "영역 | 제공 기능\n작성·발행 | 템플릿 5종, 블록 21종, 리비전, 결재 승인, 즉시·예약 발행, 콘텐츠 편집 잠금\n자산 | 이미지·파일·동영상 분류와 버전 관리, 동영상 포스터·재생용 사본 자동 생성\n디자인 | CSS 테마 적용·미리보기·롤백, 브랜딩(이름·로고·파비콘·대표 색)\n운영 점검 | 링크·접근성 점검, 사이트 상태 점검, 통계, 감사 로그\n알림 | 콘텐츠 만료 임박·만료 알림, 결재 승인 기한 임박·초과 알림\n안전·복구 | 백업 내보내기·복원, 휴지통, 권한 관리\n개인정보 | 동의 배너, 개인정보 처리방침 버전 관리, 동의·철회 기록\n연동 | API 신청·토큰, 외부 임베드(허용 도메인 제한), SSO·SCIM, CDN 캐시 무효화 웹훅\n사이트 설정 | 검색·배너·팝업·사이트맵·외부 연동 API·동의 배너 사용 여부 스위치"}}]'::jsonb) WITH ORDINALITY AS t(elem, ord)
    ) merged
)) WHERE slug = 'about-sunset-cms' AND metadata::text NOT LIKE '%b-final-about-a%';
UPDATE cms_content_revision SET metadata = jsonb_set(metadata, '{blocks}', (
    SELECT jsonb_agg(elem ORDER BY ord) FROM (
        SELECT elem, (CASE WHEN elem->>'type' = 'CTA' THEN 1000000 ELSE ord END) AS ord
        FROM jsonb_array_elements(metadata->'blocks') WITH ORDINALITY AS t(elem, ord)
        UNION ALL
        SELECT elem, 500000 + ord FROM jsonb_array_elements('[{"id": "b-final-about-a", "type": "HEADING", "data": {"text": "운영과 연동까지 갖춘 기능", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-final-about-b", "type": "RICH_TEXT", "data": {"html": "<p>작성·결재·발행의 기본 흐름에 더해, 운영 안전과 외부 연동을 위한 기능을 함께 제공합니다. 각 기능은 관리자 메뉴에서 켜고 끄거나 권한을 나눠 위임할 수 있으며, 설정한 내용은 공개 화면과 API 동작에 실제로 반영됩니다.</p>"}}, {"id": "b-final-about-c", "type": "TABLE", "data": {"title": "최종 제공 기능", "rows": "영역 | 제공 기능\n작성·발행 | 템플릿 5종, 블록 21종, 리비전, 결재 승인, 즉시·예약 발행, 콘텐츠 편집 잠금\n자산 | 이미지·파일·동영상 분류와 버전 관리, 동영상 포스터·재생용 사본 자동 생성\n디자인 | CSS 테마 적용·미리보기·롤백, 브랜딩(이름·로고·파비콘·대표 색)\n운영 점검 | 링크·접근성 점검, 사이트 상태 점검, 통계, 감사 로그\n알림 | 콘텐츠 만료 임박·만료 알림, 결재 승인 기한 임박·초과 알림\n안전·복구 | 백업 내보내기·복원, 휴지통, 권한 관리\n개인정보 | 동의 배너, 개인정보 처리방침 버전 관리, 동의·철회 기록\n연동 | API 신청·토큰, 외부 임베드(허용 도메인 제한), SSO·SCIM, CDN 캐시 무효화 웹훅\n사이트 설정 | 검색·배너·팝업·사이트맵·외부 연동 API·동의 배너 사용 여부 스위치"}}]'::jsonb) WITH ORDINALITY AS t(elem, ord)
    ) merged
)) WHERE content_id IN (SELECT id FROM cms_content WHERE slug = 'about-sunset-cms') AND metadata::text NOT LIKE '%b-final-about-a%';


-- 4) 메뉴 가이드에 최종 메뉴 가이드 목록을 덧붙인다
UPDATE cms_content SET metadata = jsonb_set(metadata, '{blocks}', (
    SELECT jsonb_agg(elem ORDER BY ord) FROM (
        SELECT elem, (CASE WHEN elem->>'type' = 'CTA' THEN 1000000 ELSE ord END) AS ord
        FROM jsonb_array_elements(metadata->'blocks') WITH ORDINALITY AS t(elem, ord)
        UNION ALL
        SELECT elem, 500000 + ord FROM jsonb_array_elements('[{"id": "b-final-menu-a", "type": "HEADING", "data": {"text": "운영·연동 메뉴 가이드", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-final-menu-b", "type": "RICH_TEXT", "data": {"html": "<p>링크·접근성 점검부터 백업·복원, 브랜딩, 사이트 설정, 동의·개인정보, 사이트 상태 점검, API 신청·토큰, 외부 임베드, SSO·SCIM, CDN 캐시 무효화까지 운영·연동 메뉴의 가이드를 한 건씩 등록했습니다. 만료·승인 기한 알림, 콘텐츠 편집 잠금, 동영상 자산 처리처럼 별도 메뉴가 없는 기능도 가이드로 정리했습니다.</p><ul><li><a href=\"/menu3/operations/admin-guide-35-site-quality-check\">링크·접근성 점검 가이드</a></li><li><a href=\"/menu3/operations/admin-guide-36-system-backup\">백업·복원 가이드</a></li><li><a href=\"/menu3/operations/admin-guide-37-site-branding\">브랜딩 가이드</a></li><li><a href=\"/menu3/operations/admin-guide-38-system-site-settings\">사이트 설정 가이드</a></li><li><a href=\"/menu3/operations/admin-guide-39-site-consent\">동의·개인정보 가이드</a></li><li><a href=\"/menu3/operations/admin-guide-40-system-health\">사이트 상태 점검 가이드</a></li><li><a href=\"/menu3/operations/admin-guide-41-system-api-tokens\">API 신청·토큰 가이드</a></li><li><a href=\"/menu3/operations/admin-guide-42-site-embed\">외부 임베드 가이드</a></li><li><a href=\"/menu3/operations/admin-guide-43-system-identity\">SSO·SCIM 설정 가이드</a></li><li><a href=\"/menu3/operations/admin-guide-44-site-cdn\">CDN 캐시 무효화 가이드</a></li><li><a href=\"/menu3/operations/admin-guide-45-expiry-approval-alerts\">만료·승인 기한 알림 가이드</a></li><li><a href=\"/menu3/operations/admin-guide-46-content-lock\">콘텐츠 편집 잠금 가이드</a></li><li><a href=\"/menu3/operations/admin-guide-47-video-processing\">동영상 자산 처리 가이드</a></li></ul>"}}, {"id": "b-final-menu-c", "type": "RICH_TEXT", "data": {"html": "<p>설치 과정은 <a href=\"/menu3/install\">설치 설명서</a>에서, 블록 컴포넌트를 직접 만드는 방법은 <a href=\"/menu3/component-dev\">컴포넌트 개발 가이드</a>에서 확인할 수 있습니다.</p>"}}]'::jsonb) WITH ORDINALITY AS t(elem, ord)
    ) merged
)) WHERE slug = 'menu-guide' AND metadata::text NOT LIKE '%b-final-menu-a%';
UPDATE cms_content_revision SET metadata = jsonb_set(metadata, '{blocks}', (
    SELECT jsonb_agg(elem ORDER BY ord) FROM (
        SELECT elem, (CASE WHEN elem->>'type' = 'CTA' THEN 1000000 ELSE ord END) AS ord
        FROM jsonb_array_elements(metadata->'blocks') WITH ORDINALITY AS t(elem, ord)
        UNION ALL
        SELECT elem, 500000 + ord FROM jsonb_array_elements('[{"id": "b-final-menu-a", "type": "HEADING", "data": {"text": "운영·연동 메뉴 가이드", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-final-menu-b", "type": "RICH_TEXT", "data": {"html": "<p>링크·접근성 점검부터 백업·복원, 브랜딩, 사이트 설정, 동의·개인정보, 사이트 상태 점검, API 신청·토큰, 외부 임베드, SSO·SCIM, CDN 캐시 무효화까지 운영·연동 메뉴의 가이드를 한 건씩 등록했습니다. 만료·승인 기한 알림, 콘텐츠 편집 잠금, 동영상 자산 처리처럼 별도 메뉴가 없는 기능도 가이드로 정리했습니다.</p><ul><li><a href=\"/menu3/operations/admin-guide-35-site-quality-check\">링크·접근성 점검 가이드</a></li><li><a href=\"/menu3/operations/admin-guide-36-system-backup\">백업·복원 가이드</a></li><li><a href=\"/menu3/operations/admin-guide-37-site-branding\">브랜딩 가이드</a></li><li><a href=\"/menu3/operations/admin-guide-38-system-site-settings\">사이트 설정 가이드</a></li><li><a href=\"/menu3/operations/admin-guide-39-site-consent\">동의·개인정보 가이드</a></li><li><a href=\"/menu3/operations/admin-guide-40-system-health\">사이트 상태 점검 가이드</a></li><li><a href=\"/menu3/operations/admin-guide-41-system-api-tokens\">API 신청·토큰 가이드</a></li><li><a href=\"/menu3/operations/admin-guide-42-site-embed\">외부 임베드 가이드</a></li><li><a href=\"/menu3/operations/admin-guide-43-system-identity\">SSO·SCIM 설정 가이드</a></li><li><a href=\"/menu3/operations/admin-guide-44-site-cdn\">CDN 캐시 무효화 가이드</a></li><li><a href=\"/menu3/operations/admin-guide-45-expiry-approval-alerts\">만료·승인 기한 알림 가이드</a></li><li><a href=\"/menu3/operations/admin-guide-46-content-lock\">콘텐츠 편집 잠금 가이드</a></li><li><a href=\"/menu3/operations/admin-guide-47-video-processing\">동영상 자산 처리 가이드</a></li></ul>"}}, {"id": "b-final-menu-c", "type": "RICH_TEXT", "data": {"html": "<p>설치 과정은 <a href=\"/menu3/install\">설치 설명서</a>에서, 블록 컴포넌트를 직접 만드는 방법은 <a href=\"/menu3/component-dev\">컴포넌트 개발 가이드</a>에서 확인할 수 있습니다.</p>"}}]'::jsonb) WITH ORDINALITY AS t(elem, ord)
    ) merged
)) WHERE content_id IN (SELECT id FROM cms_content WHERE slug = 'menu-guide') AND metadata::text NOT LIKE '%b-final-menu-a%';


-- 5) FAQ에 운영·연동 질문을 덧붙인다
UPDATE cms_content SET metadata = jsonb_set(metadata, '{blocks}', (
    SELECT jsonb_agg(elem ORDER BY ord) FROM (
        SELECT elem, (CASE WHEN elem->>'type' = 'CTA' THEN 1000000 ELSE ord END) AS ord
        FROM jsonb_array_elements(metadata->'blocks') WITH ORDINALITY AS t(elem, ord)
        UNION ALL
        SELECT elem, 500000 + ord FROM jsonb_array_elements('[{"id": "b-final-faq-a", "type": "HEADING", "data": {"text": "질문: 백업과 복원은 어떻게 하나요?", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-final-faq-b", "type": "RICH_TEXT", "data": {"html": "<p>시스템 관리의 백업·복원 메뉴에서 콘텐츠와 운영 데이터를 백업 파일로 내보내고, 그 파일로 복원할 수 있습니다. 복원 전에는 현재 상태의 백업을 먼저 내보내 두세요. 실행 결과는 이력으로 남습니다.</p>"}}, {"id": "b-final-faq-c", "type": "HEADING", "data": {"text": "질문: 외부 계정으로 로그인할 수 있나요?", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-final-faq-d", "type": "RICH_TEXT", "data": {"html": "<p>SSO·SCIM 설정에서 외부 계정 시스템을 연동하면 단일 로그인과 자동 계정 등록을 사용할 수 있습니다. 기본값은 비활성이며 관리자가 켰을 때만 동작합니다.</p>"}}, {"id": "b-final-faq-e", "type": "HEADING", "data": {"text": "질문: 외부 서비스에서 콘텐츠를 가져가려면 어떻게 하나요?", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-final-faq-f", "type": "RICH_TEXT", "data": {"html": "<p>API 신청·토큰 메뉴에서 신청을 승인해 토큰을 발급하거나, 외부 임베드 메뉴에서 허용 도메인을 제한한 임베드 코드를 만들 수 있습니다. 사이트 설정에서 외부 연동 API를 끄면 모든 외부 호출이 거부됩니다.</p>"}}, {"id": "b-final-faq-g", "type": "HEADING", "data": {"text": "질문: 동의 배너와 개인정보 처리방침은 어디서 관리하나요?", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-final-faq-h", "type": "RICH_TEXT", "data": {"html": "<p>동의·개인정보 메뉴에서 처리방침 본문과 배너 문구를 관리합니다. 처리방침을 저장하면 버전이 올라가 방문자가 동의 배너를 다시 보게 되고, 동의·거부·철회 기록은 해시 식별자로만 남습니다.</p>"}}]'::jsonb) WITH ORDINALITY AS t(elem, ord)
    ) merged
)) WHERE slug = 'faq' AND metadata::text NOT LIKE '%b-final-faq-a%';
UPDATE cms_content_revision SET metadata = jsonb_set(metadata, '{blocks}', (
    SELECT jsonb_agg(elem ORDER BY ord) FROM (
        SELECT elem, (CASE WHEN elem->>'type' = 'CTA' THEN 1000000 ELSE ord END) AS ord
        FROM jsonb_array_elements(metadata->'blocks') WITH ORDINALITY AS t(elem, ord)
        UNION ALL
        SELECT elem, 500000 + ord FROM jsonb_array_elements('[{"id": "b-final-faq-a", "type": "HEADING", "data": {"text": "질문: 백업과 복원은 어떻게 하나요?", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-final-faq-b", "type": "RICH_TEXT", "data": {"html": "<p>시스템 관리의 백업·복원 메뉴에서 콘텐츠와 운영 데이터를 백업 파일로 내보내고, 그 파일로 복원할 수 있습니다. 복원 전에는 현재 상태의 백업을 먼저 내보내 두세요. 실행 결과는 이력으로 남습니다.</p>"}}, {"id": "b-final-faq-c", "type": "HEADING", "data": {"text": "질문: 외부 계정으로 로그인할 수 있나요?", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-final-faq-d", "type": "RICH_TEXT", "data": {"html": "<p>SSO·SCIM 설정에서 외부 계정 시스템을 연동하면 단일 로그인과 자동 계정 등록을 사용할 수 있습니다. 기본값은 비활성이며 관리자가 켰을 때만 동작합니다.</p>"}}, {"id": "b-final-faq-e", "type": "HEADING", "data": {"text": "질문: 외부 서비스에서 콘텐츠를 가져가려면 어떻게 하나요?", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-final-faq-f", "type": "RICH_TEXT", "data": {"html": "<p>API 신청·토큰 메뉴에서 신청을 승인해 토큰을 발급하거나, 외부 임베드 메뉴에서 허용 도메인을 제한한 임베드 코드를 만들 수 있습니다. 사이트 설정에서 외부 연동 API를 끄면 모든 외부 호출이 거부됩니다.</p>"}}, {"id": "b-final-faq-g", "type": "HEADING", "data": {"text": "질문: 동의 배너와 개인정보 처리방침은 어디서 관리하나요?", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-final-faq-h", "type": "RICH_TEXT", "data": {"html": "<p>동의·개인정보 메뉴에서 처리방침 본문과 배너 문구를 관리합니다. 처리방침을 저장하면 버전이 올라가 방문자가 동의 배너를 다시 보게 되고, 동의·거부·철회 기록은 해시 식별자로만 남습니다.</p>"}}]'::jsonb) WITH ORDINALITY AS t(elem, ord)
    ) merged
)) WHERE content_id IN (SELECT id FROM cms_content WHERE slug = 'faq') AND metadata::text NOT LIKE '%b-final-faq-a%';


-- 6) 처음 시작하기에 운영 시작 점검을 덧붙인다
UPDATE cms_content SET metadata = jsonb_set(metadata, '{blocks}', (
    SELECT jsonb_agg(elem ORDER BY ord) FROM (
        SELECT elem, (CASE WHEN elem->>'type' = 'CTA' THEN 1000000 ELSE ord END) AS ord
        FROM jsonb_array_elements(metadata->'blocks') WITH ORDINALITY AS t(elem, ord)
        UNION ALL
        SELECT elem, 500000 + ord FROM jsonb_array_elements('[{"id": "b-final-start-a", "type": "HEADING", "data": {"text": "6단계: 발행 후 운영 시작 점검", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-final-start-b", "type": "RICH_TEXT", "data": {"html": "<p>첫 발행을 마쳤다면 운영 기준을 정할 차례입니다. 아래 항목을 순서대로 확인하면 공개 사이트를 조직의 모습으로 바꿀 수 있습니다.</p>"}}, {"id": "b-final-start-c", "type": "LIST", "data": {"style": "check", "items": "브랜딩 메뉴에서 사이트 이름·로고·파비콘·대표 색을 교체합니다\n사이트 설정에서 검색·배너·팝업·사이트맵·외부 연동 API·동의 배너 사용 여부를 정합니다\n동의·개인정보 메뉴에서 개인정보 처리방침과 동의 배너 문구를 등록합니다\n링크·접근성 점검을 실행해 깨진 링크와 대체 텍스트 누락을 정리합니다\n백업·복원 메뉴에서 첫 백업을 내보내고 보관 위치를 정합니다\n사이트 상태 점검에서 전체 상태가 정상인지 확인합니다"}}]'::jsonb) WITH ORDINALITY AS t(elem, ord)
    ) merged
)) WHERE slug = 'getting-started' AND metadata::text NOT LIKE '%b-final-start-a%';
UPDATE cms_content_revision SET metadata = jsonb_set(metadata, '{blocks}', (
    SELECT jsonb_agg(elem ORDER BY ord) FROM (
        SELECT elem, (CASE WHEN elem->>'type' = 'CTA' THEN 1000000 ELSE ord END) AS ord
        FROM jsonb_array_elements(metadata->'blocks') WITH ORDINALITY AS t(elem, ord)
        UNION ALL
        SELECT elem, 500000 + ord FROM jsonb_array_elements('[{"id": "b-final-start-a", "type": "HEADING", "data": {"text": "6단계: 발행 후 운영 시작 점검", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-final-start-b", "type": "RICH_TEXT", "data": {"html": "<p>첫 발행을 마쳤다면 운영 기준을 정할 차례입니다. 아래 항목을 순서대로 확인하면 공개 사이트를 조직의 모습으로 바꿀 수 있습니다.</p>"}}, {"id": "b-final-start-c", "type": "LIST", "data": {"style": "check", "items": "브랜딩 메뉴에서 사이트 이름·로고·파비콘·대표 색을 교체합니다\n사이트 설정에서 검색·배너·팝업·사이트맵·외부 연동 API·동의 배너 사용 여부를 정합니다\n동의·개인정보 메뉴에서 개인정보 처리방침과 동의 배너 문구를 등록합니다\n링크·접근성 점검을 실행해 깨진 링크와 대체 텍스트 누락을 정리합니다\n백업·복원 메뉴에서 첫 백업을 내보내고 보관 위치를 정합니다\n사이트 상태 점검에서 전체 상태가 정상인지 확인합니다"}}]'::jsonb) WITH ORDINALITY AS t(elem, ord)
    ) merged
)) WHERE content_id IN (SELECT id FROM cms_content WHERE slug = 'getting-started') AND metadata::text NOT LIKE '%b-final-start-a%';


-- 7) 블록 가이드에 타이틀 배너·지표 카드·빠른 메뉴·공지 목록 예시를 덧붙인다
UPDATE cms_content SET metadata = jsonb_set(metadata, '{blocks}', (
    SELECT jsonb_agg(elem ORDER BY ord) FROM (
        SELECT elem, (CASE WHEN elem->>'type' = 'CTA' THEN 1000000 ELSE ord END) AS ord
        FROM jsonb_array_elements(metadata->'blocks') WITH ORDINALITY AS t(elem, ord)
        UNION ALL
        SELECT elem, 500000 + ord FROM jsonb_array_elements('[{"id": "b-final-blocks-a", "type": "HEADING", "data": {"text": "타이틀 배너 블록 (TITLE_BANNER)", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-final-blocks-b", "type": "TITLE_BANNER", "data": {"eyebrow": "블록 컴포넌트", "title": "타이틀 배너 블록 예시", "subtitle": "페이지 상단에 큰 제목 영역을 만들 때 씁니다. 배경 이미지를 비우면 테마 색상 배너로 표시됩니다.", "image": "", "align": "left"}}, {"id": "b-final-blocks-c", "type": "RICH_TEXT", "data": {"html": "<p>상단 라벨, 큰 제목, 부제목으로 구성합니다. 메뉴 대표 페이지나 기획 페이지의 머리 영역에 어울립니다.</p>"}}, {"id": "b-final-blocks-d", "type": "HEADING", "data": {"text": "지표 카드 블록 (STATS)", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-final-blocks-e", "type": "STATS", "data": {"title": "지표 카드 예시", "items": "발행 콘텐츠 | 128건 | 결재를 거쳐 공개된 콘텐츠\n관리자 메뉴 | 44종 | 그룹별로 정리된 운영 메뉴\n블록 컴포넌트 | 21종 | 조립하듯 쌓는 본문 구성"}}, {"id": "b-final-blocks-f", "type": "RICH_TEXT", "data": {"html": "<p>큰 숫자로 보여 주는 지표 격자입니다. 한 줄에 이름, 값, 보조 설명 순서로 적습니다.</p>"}}, {"id": "b-final-blocks-g", "type": "HEADING", "data": {"text": "빠른 메뉴 블록 (QUICK_LINKS)", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-final-blocks-h", "type": "QUICK_LINKS", "data": {"title": "빠른 메뉴 예시", "items": "처음 시작하기 | 로그인부터 첫 발행까지 | /menu3/start\n메뉴별 사용 가이드 | 관리자 메뉴 전체 안내 | /menu3/operations\n설치 설명서 | 설치부터 첫 로그인까지 | /menu3/install\n자주 묻는 질문 | 운영·연동 질문 모음 | /menu4/faq"}}, {"id": "b-final-blocks-i", "type": "RICH_TEXT", "data": {"html": "<p>자주 찾는 메뉴를 타일 격자로 보여 줍니다. 한 줄에 이름, 설명, 링크 순서로 적습니다.</p>"}}, {"id": "b-final-blocks-j", "type": "HEADING", "data": {"text": "공지 목록 블록 (NOTICE_LIST)", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-final-blocks-k", "type": "NOTICE_LIST", "data": {"title": "공지 목록 예시", "items": "공개 사이트 오픈 안내 | | /menu2/opening\n콘텐츠 작성·발행 운영 기준 안내 | | /menu2/guidelines"}}, {"id": "b-final-blocks-l", "type": "RICH_TEXT", "data": {"html": "<p>제목과 날짜, 링크로 이루어진 공지 목록입니다. 홈이나 메뉴 대표 페이지에서 최신 공지를 모아 보여 줄 때 씁니다.</p>"}}]'::jsonb) WITH ORDINALITY AS t(elem, ord)
    ) merged
)) WHERE slug = 'block-components-guide' AND metadata::text NOT LIKE '%b-final-blocks-a%';
UPDATE cms_content_revision SET metadata = jsonb_set(metadata, '{blocks}', (
    SELECT jsonb_agg(elem ORDER BY ord) FROM (
        SELECT elem, (CASE WHEN elem->>'type' = 'CTA' THEN 1000000 ELSE ord END) AS ord
        FROM jsonb_array_elements(metadata->'blocks') WITH ORDINALITY AS t(elem, ord)
        UNION ALL
        SELECT elem, 500000 + ord FROM jsonb_array_elements('[{"id": "b-final-blocks-a", "type": "HEADING", "data": {"text": "타이틀 배너 블록 (TITLE_BANNER)", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-final-blocks-b", "type": "TITLE_BANNER", "data": {"eyebrow": "블록 컴포넌트", "title": "타이틀 배너 블록 예시", "subtitle": "페이지 상단에 큰 제목 영역을 만들 때 씁니다. 배경 이미지를 비우면 테마 색상 배너로 표시됩니다.", "image": "", "align": "left"}}, {"id": "b-final-blocks-c", "type": "RICH_TEXT", "data": {"html": "<p>상단 라벨, 큰 제목, 부제목으로 구성합니다. 메뉴 대표 페이지나 기획 페이지의 머리 영역에 어울립니다.</p>"}}, {"id": "b-final-blocks-d", "type": "HEADING", "data": {"text": "지표 카드 블록 (STATS)", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-final-blocks-e", "type": "STATS", "data": {"title": "지표 카드 예시", "items": "발행 콘텐츠 | 128건 | 결재를 거쳐 공개된 콘텐츠\n관리자 메뉴 | 44종 | 그룹별로 정리된 운영 메뉴\n블록 컴포넌트 | 21종 | 조립하듯 쌓는 본문 구성"}}, {"id": "b-final-blocks-f", "type": "RICH_TEXT", "data": {"html": "<p>큰 숫자로 보여 주는 지표 격자입니다. 한 줄에 이름, 값, 보조 설명 순서로 적습니다.</p>"}}, {"id": "b-final-blocks-g", "type": "HEADING", "data": {"text": "빠른 메뉴 블록 (QUICK_LINKS)", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-final-blocks-h", "type": "QUICK_LINKS", "data": {"title": "빠른 메뉴 예시", "items": "처음 시작하기 | 로그인부터 첫 발행까지 | /menu3/start\n메뉴별 사용 가이드 | 관리자 메뉴 전체 안내 | /menu3/operations\n설치 설명서 | 설치부터 첫 로그인까지 | /menu3/install\n자주 묻는 질문 | 운영·연동 질문 모음 | /menu4/faq"}}, {"id": "b-final-blocks-i", "type": "RICH_TEXT", "data": {"html": "<p>자주 찾는 메뉴를 타일 격자로 보여 줍니다. 한 줄에 이름, 설명, 링크 순서로 적습니다.</p>"}}, {"id": "b-final-blocks-j", "type": "HEADING", "data": {"text": "공지 목록 블록 (NOTICE_LIST)", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-final-blocks-k", "type": "NOTICE_LIST", "data": {"title": "공지 목록 예시", "items": "공개 사이트 오픈 안내 | | /menu2/opening\n콘텐츠 작성·발행 운영 기준 안내 | | /menu2/guidelines"}}, {"id": "b-final-blocks-l", "type": "RICH_TEXT", "data": {"html": "<p>제목과 날짜, 링크로 이루어진 공지 목록입니다. 홈이나 메뉴 대표 페이지에서 최신 공지를 모아 보여 줄 때 씁니다.</p>"}}]'::jsonb) WITH ORDINALITY AS t(elem, ord)
    ) merged
)) WHERE content_id IN (SELECT id FROM cms_content WHERE slug = 'block-components-guide') AND metadata::text NOT LIKE '%b-final-blocks-a%';


-- 8) 오픈 안내에 제공 기능 설명을 덧붙인다
UPDATE cms_content SET metadata = jsonb_set(metadata, '{blocks}', (
    SELECT jsonb_agg(elem ORDER BY ord) FROM (
        SELECT elem, (CASE WHEN elem->>'type' = 'CTA' THEN 1000000 ELSE ord END) AS ord
        FROM jsonb_array_elements(metadata->'blocks') WITH ORDINALITY AS t(elem, ord)
        UNION ALL
        SELECT elem, 500000 + ord FROM jsonb_array_elements('[{"id": "b-final-open-a", "type": "HEADING", "data": {"text": "제공 기능", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-final-open-b", "type": "RICH_TEXT", "data": {"html": "<p>기본 콘텐츠와 함께 제공되는 기능은 작성·결재·발행·자산·CSS 테마·통계·권한의 기본 기능에, 만료·승인 기한 알림, 링크·접근성 점검, 콘텐츠 편집 잠금, 백업·복원, 브랜딩, 사이트 설정, 동의·개인정보, 사이트 상태 점검, API 신청·토큰, 외부 임베드, 동영상 처리, SSO·SCIM, CDN 캐시 무효화가 더해진 구성입니다. 메뉴별 사용법은 가이드 메뉴의 메뉴별 사용 가이드에서 확인할 수 있습니다.</p>"}}]'::jsonb) WITH ORDINALITY AS t(elem, ord)
    ) merged
)) WHERE slug = 'service-opening' AND metadata::text NOT LIKE '%b-final-open-a%';
UPDATE cms_content_revision SET metadata = jsonb_set(metadata, '{blocks}', (
    SELECT jsonb_agg(elem ORDER BY ord) FROM (
        SELECT elem, (CASE WHEN elem->>'type' = 'CTA' THEN 1000000 ELSE ord END) AS ord
        FROM jsonb_array_elements(metadata->'blocks') WITH ORDINALITY AS t(elem, ord)
        UNION ALL
        SELECT elem, 500000 + ord FROM jsonb_array_elements('[{"id": "b-final-open-a", "type": "HEADING", "data": {"text": "제공 기능", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-final-open-b", "type": "RICH_TEXT", "data": {"html": "<p>기본 콘텐츠와 함께 제공되는 기능은 작성·결재·발행·자산·CSS 테마·통계·권한의 기본 기능에, 만료·승인 기한 알림, 링크·접근성 점검, 콘텐츠 편집 잠금, 백업·복원, 브랜딩, 사이트 설정, 동의·개인정보, 사이트 상태 점검, API 신청·토큰, 외부 임베드, 동영상 처리, SSO·SCIM, CDN 캐시 무효화가 더해진 구성입니다. 메뉴별 사용법은 가이드 메뉴의 메뉴별 사용 가이드에서 확인할 수 있습니다.</p>"}}]'::jsonb) WITH ORDINALITY AS t(elem, ord)
    ) merged
)) WHERE content_id IN (SELECT id FROM cms_content WHERE slug = 'service-opening') AND metadata::text NOT LIKE '%b-final-open-a%';


-- 9) 영어 기본 콘텐츠(about-sunset-cms-en)에 최종 기능을 덧붙인다
UPDATE cms_content SET metadata = jsonb_set(metadata, '{blocks}', (
    SELECT jsonb_agg(elem ORDER BY ord) FROM (
        SELECT elem, (CASE WHEN elem->>'type' = 'CTA' THEN 1000000 ELSE ord END) AS ord
        FROM jsonb_array_elements(metadata->'blocks') WITH ORDINALITY AS t(elem, ord)
        UNION ALL
        SELECT elem, 500000 + ord FROM jsonb_array_elements('[{"id": "b-final-en-about-a", "type": "HEADING", "data": {"text": "Operations and integration features", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-final-en-about-b", "type": "RICH_TEXT", "data": {"html": "<p>SUNSET CMS also provides content expiry and approval-deadline alerts, link and accessibility checks, content edit locking, backup and restore, branding, site feature switches, consent and privacy policy management, site health checks, API token requests, external embeds with allowed domains, video processing, SSO and SCIM provisioning, and CDN cache purge webhooks. See the Korean operations guide for menu-by-menu instructions.</p>"}}]'::jsonb) WITH ORDINALITY AS t(elem, ord)
    ) merged
)) WHERE slug = 'about-sunset-cms-en' AND metadata::text NOT LIKE '%b-final-en-about%';
UPDATE cms_content_revision SET metadata = jsonb_set(metadata, '{blocks}', (
    SELECT jsonb_agg(elem ORDER BY ord) FROM (
        SELECT elem, (CASE WHEN elem->>'type' = 'CTA' THEN 1000000 ELSE ord END) AS ord
        FROM jsonb_array_elements(metadata->'blocks') WITH ORDINALITY AS t(elem, ord)
        UNION ALL
        SELECT elem, 500000 + ord FROM jsonb_array_elements('[{"id": "b-final-en-about-a", "type": "HEADING", "data": {"text": "Operations and integration features", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-final-en-about-b", "type": "RICH_TEXT", "data": {"html": "<p>SUNSET CMS also provides content expiry and approval-deadline alerts, link and accessibility checks, content edit locking, backup and restore, branding, site feature switches, consent and privacy policy management, site health checks, API token requests, external embeds with allowed domains, video processing, SSO and SCIM provisioning, and CDN cache purge webhooks. See the Korean operations guide for menu-by-menu instructions.</p>"}}]'::jsonb) WITH ORDINALITY AS t(elem, ord)
    ) merged
)) WHERE content_id IN (SELECT id FROM cms_content WHERE slug = 'about-sunset-cms-en') AND metadata::text NOT LIKE '%b-final-en-about%';


-- 9) 영어 기본 콘텐츠(getting-started-en)에 최종 기능을 덧붙인다
UPDATE cms_content SET metadata = jsonb_set(metadata, '{blocks}', (
    SELECT jsonb_agg(elem ORDER BY ord) FROM (
        SELECT elem, (CASE WHEN elem->>'type' = 'CTA' THEN 1000000 ELSE ord END) AS ord
        FROM jsonb_array_elements(metadata->'blocks') WITH ORDINALITY AS t(elem, ord)
        UNION ALL
        SELECT elem, 500000 + ord FROM jsonb_array_elements('[{"id": "b-final-en-start-a", "type": "HEADING", "data": {"text": "Operations and integration features", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-final-en-start-b", "type": "RICH_TEXT", "data": {"html": "<p>SUNSET CMS also provides content expiry and approval-deadline alerts, link and accessibility checks, content edit locking, backup and restore, branding, site feature switches, consent and privacy policy management, site health checks, API token requests, external embeds with allowed domains, video processing, SSO and SCIM provisioning, and CDN cache purge webhooks. See the Korean operations guide for menu-by-menu instructions.</p>"}}]'::jsonb) WITH ORDINALITY AS t(elem, ord)
    ) merged
)) WHERE slug = 'getting-started-en' AND metadata::text NOT LIKE '%b-final-en-start%';
UPDATE cms_content_revision SET metadata = jsonb_set(metadata, '{blocks}', (
    SELECT jsonb_agg(elem ORDER BY ord) FROM (
        SELECT elem, (CASE WHEN elem->>'type' = 'CTA' THEN 1000000 ELSE ord END) AS ord
        FROM jsonb_array_elements(metadata->'blocks') WITH ORDINALITY AS t(elem, ord)
        UNION ALL
        SELECT elem, 500000 + ord FROM jsonb_array_elements('[{"id": "b-final-en-start-a", "type": "HEADING", "data": {"text": "Operations and integration features", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-final-en-start-b", "type": "RICH_TEXT", "data": {"html": "<p>SUNSET CMS also provides content expiry and approval-deadline alerts, link and accessibility checks, content edit locking, backup and restore, branding, site feature switches, consent and privacy policy management, site health checks, API token requests, external embeds with allowed domains, video processing, SSO and SCIM provisioning, and CDN cache purge webhooks. See the Korean operations guide for menu-by-menu instructions.</p>"}}]'::jsonb) WITH ORDINALITY AS t(elem, ord)
    ) merged
)) WHERE content_id IN (SELECT id FROM cms_content WHERE slug = 'getting-started-en') AND metadata::text NOT LIKE '%b-final-en-start%';


-- 9) 영어 기본 콘텐츠(faq-en)에 최종 기능을 덧붙인다
UPDATE cms_content SET metadata = jsonb_set(metadata, '{blocks}', (
    SELECT jsonb_agg(elem ORDER BY ord) FROM (
        SELECT elem, (CASE WHEN elem->>'type' = 'CTA' THEN 1000000 ELSE ord END) AS ord
        FROM jsonb_array_elements(metadata->'blocks') WITH ORDINALITY AS t(elem, ord)
        UNION ALL
        SELECT elem, 500000 + ord FROM jsonb_array_elements('[{"id": "b-final-en-faq-a", "type": "HEADING", "data": {"text": "Operations and integration features", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-final-en-faq-b", "type": "RICH_TEXT", "data": {"html": "<p>SUNSET CMS also provides content expiry and approval-deadline alerts, link and accessibility checks, content edit locking, backup and restore, branding, site feature switches, consent and privacy policy management, site health checks, API token requests, external embeds with allowed domains, video processing, SSO and SCIM provisioning, and CDN cache purge webhooks. See the Korean operations guide for menu-by-menu instructions.</p>"}}]'::jsonb) WITH ORDINALITY AS t(elem, ord)
    ) merged
)) WHERE slug = 'faq-en' AND metadata::text NOT LIKE '%b-final-en-faq%';
UPDATE cms_content_revision SET metadata = jsonb_set(metadata, '{blocks}', (
    SELECT jsonb_agg(elem ORDER BY ord) FROM (
        SELECT elem, (CASE WHEN elem->>'type' = 'CTA' THEN 1000000 ELSE ord END) AS ord
        FROM jsonb_array_elements(metadata->'blocks') WITH ORDINALITY AS t(elem, ord)
        UNION ALL
        SELECT elem, 500000 + ord FROM jsonb_array_elements('[{"id": "b-final-en-faq-a", "type": "HEADING", "data": {"text": "Operations and integration features", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-final-en-faq-b", "type": "RICH_TEXT", "data": {"html": "<p>SUNSET CMS also provides content expiry and approval-deadline alerts, link and accessibility checks, content edit locking, backup and restore, branding, site feature switches, consent and privacy policy management, site health checks, API token requests, external embeds with allowed domains, video processing, SSO and SCIM provisioning, and CDN cache purge webhooks. See the Korean operations guide for menu-by-menu instructions.</p>"}}]'::jsonb) WITH ORDINALITY AS t(elem, ord)
    ) merged
)) WHERE content_id IN (SELECT id FROM cms_content WHERE slug = 'faq-en') AND metadata::text NOT LIKE '%b-final-en-faq%';


-- 10) 블록 수 표기를 실제 21종으로 맞춘다(핵심 5종 + 심플 16종).
UPDATE cms_content SET metadata = replace(replace(replace(replace(replace(replace(metadata::text,
    '심플 블록 12종(갤러리·동영상·표·목록·CTA·카드·아코디언·탭·구분선·코드·파일 다운로드·배너), 모두 17종',
    '심플 블록 16종(갤러리·동영상·표·목록·CTA·카드·아코디언·탭·구분선·코드·파일 다운로드·배너·타이틀 배너·지표 카드·빠른 메뉴·공지 목록), 모두 21종'),
    '심플 블록 12종, 모두 17종', '심플 블록 16종, 모두 21종'),
    '블록 컴포넌트 17종', '블록 컴포넌트 21종'),
    '17종 블록', '21종 블록'),
    '<strong>17종</strong>', '<strong>21종</strong>'),
    '17 block components', '21 block components')::jsonb
WHERE metadata::text LIKE '%17종%' OR metadata::text LIKE '%17 block components%';
UPDATE cms_content_revision SET metadata = replace(replace(replace(replace(replace(replace(metadata::text,
    '심플 블록 12종(갤러리·동영상·표·목록·CTA·카드·아코디언·탭·구분선·코드·파일 다운로드·배너), 모두 17종',
    '심플 블록 16종(갤러리·동영상·표·목록·CTA·카드·아코디언·탭·구분선·코드·파일 다운로드·배너·타이틀 배너·지표 카드·빠른 메뉴·공지 목록), 모두 21종'),
    '심플 블록 12종, 모두 17종', '심플 블록 16종, 모두 21종'),
    '블록 컴포넌트 17종', '블록 컴포넌트 21종'),
    '17종 블록', '21종 블록'),
    '<strong>17종</strong>', '<strong>21종</strong>'),
    '17 block components', '21 block components')::jsonb
WHERE metadata::text LIKE '%17종%' OR metadata::text LIKE '%17 block components%';

-- 11) 코드 블록 예시의 로컬 주소 표기를 설치 안내 문구로 바꾼다.
UPDATE cms_content SET metadata = replace(metadata::text,
    '# 초기화 설치 후 기본 콘텐츠 확인\n./install.sh\n# 공개 사이트: http://localhost:3000\n# 관리자:      http://localhost:3001',
    '# 설치 스크립트 실행\n./install.sh\n# 실행 처음에 설정 선택이 단계별로 나옵니다\n# 완료 후 안내되는 주소로 공개 사이트와 관리자에 접속합니다')::jsonb
WHERE metadata::text LIKE '%localhost%';
UPDATE cms_content_revision SET metadata = replace(metadata::text,
    '# 초기화 설치 후 기본 콘텐츠 확인\n./install.sh\n# 공개 사이트: http://localhost:3000\n# 관리자:      http://localhost:3001',
    '# 설치 스크립트 실행\n./install.sh\n# 실행 처음에 설정 선택이 단계별로 나옵니다\n# 완료 후 안내되는 주소로 공개 사이트와 관리자에 접속합니다')::jsonb
WHERE metadata::text LIKE '%localhost%';

-- 12) 브랜드 자산 페이지의 옛 로고 설명을 콘텐츠 그리드 마크로 바꾼다.
UPDATE cms_content SET metadata = replace(replace(replace(metadata::text,
    '노을 반원 로고', '콘텐츠 그리드 마크 로고'),
    '로고는 노을 반원과 지평선 세 줄 구성을 유지합니다',
    '로고는 콘텐츠 그리드 마크(3×3 격자, 가운데 황동색 셀) 구성을 유지합니다'),
    '깊은 잉크색 하늘에 주황과 호박색 빛이 번지는 장면이 로고와 기본 이미지, 소개 영상의 공통 모티프입니다',
    '콘텐츠 블록을 격자로 조립하는 모습이 로고(콘텐츠 그리드 마크)와 기본 이미지의 공통 모티프입니다')::jsonb
WHERE slug = 'brand-assets';
UPDATE cms_content_revision SET metadata = replace(replace(replace(metadata::text,
    '노을 반원 로고', '콘텐츠 그리드 마크 로고'),
    '로고는 노을 반원과 지평선 세 줄 구성을 유지합니다',
    '로고는 콘텐츠 그리드 마크(3×3 격자, 가운데 황동색 셀) 구성을 유지합니다'),
    '깊은 잉크색 하늘에 주황과 호박색 빛이 번지는 장면이 로고와 기본 이미지, 소개 영상의 공통 모티프입니다',
    '콘텐츠 블록을 격자로 조립하는 모습이 로고(콘텐츠 그리드 마크)와 기본 이미지의 공통 모티프입니다')::jsonb
WHERE content_id IN (SELECT id FROM cms_content WHERE slug = 'brand-assets');

-- 13) 버린 기능(방문자 조건 노출) 샘플 배너를 제거한다.
DELETE FROM cms_banner WHERE title = '신규 방문자 환영 띠배너 샘플' AND targeting IS NOT NULL;

-- 14) 운영·연동 게시물 2건 추가(제목 가드).
INSERT INTO cms_post (group_id, title, body_html, status, active, created_by, updated_by)
SELECT g.id, '백업·복원과 사이트 상태 점검으로 운영 안전하게',
       '<p>운영을 시작하면 백업·복원 메뉴에서 첫 백업을 내보내고 보관 위치를 정하세요. 복원은 현재 데이터를 백업 시점 상태로 되돌리므로, 복원 전에는 현재 상태의 백업을 먼저 내보내는 것이 안전합니다. 사이트 상태 점검에서는 데이터베이스·캐시·검색·스토리지·작업 큐와 화면 응답을 실제로 점검해 항목별 원인과 조치 안내를 확인할 수 있습니다. 링크·접근성 점검까지 정기적으로 실행하면 깨진 링크와 대체 텍스트 누락을 미리 정리할 수 있습니다.</p>',
       'PUBLISHED', TRUE, NULL, NULL
FROM cms_post_group g WHERE g.group_code = 'GUIDE'
  AND NOT EXISTS (SELECT 1 FROM cms_post WHERE title = '백업·복원과 사이트 상태 점검으로 운영 안전하게');
INSERT INTO cms_post (group_id, title, body_html, status, active, created_by, updated_by)
SELECT g.id, 'SSO·SCIM과 API 토큰으로 외부 연동하기',
       '<p>외부 계정 시스템을 쓰면 SSO·SCIM 설정에서 단일 로그인과 자동 계정 등록을 연동할 수 있습니다. 기본값은 비활성이며 관리자가 켰을 때만 동작하고, 비밀값은 암호문으로만 저장됩니다. 외부 서비스가 콘텐츠를 가져가야 하면 API 신청·토큰에서 신청을 승인해 토큰을 발급하거나, 외부 임베드에서 허용 도메인을 제한한 임베드 코드를 만드세요. 연동을 중단할 때는 사이트 설정에서 외부 연동 API를 끄면 모든 외부 호출이 거부됩니다.</p>',
       'PUBLISHED', TRUE, NULL, NULL
FROM cms_post_group g WHERE g.group_code = 'GUIDE'
  AND NOT EXISTS (SELECT 1 FROM cms_post WHERE title = 'SSO·SCIM과 API 토큰으로 외부 연동하기');
INSERT INTO cms_post_tag_map (post_id, tag_id, created_by)
SELECT p.id, t.id, NULL FROM cms_post p, cms_tag t
WHERE p.title IN ('백업·복원과 사이트 상태 점검으로 운영 안전하게', 'SSO·SCIM과 API 토큰으로 외부 연동하기')
  AND t.keyword IN ('가이드', '운영')
ON CONFLICT DO NOTHING;
INSERT INTO cms_post_author_map (post_id, author_id, created_by)
SELECT p.id, a.id, NULL FROM cms_post p, cms_author_profile a
WHERE a.display_name = 'sunset'
  AND p.title IN ('백업·복원과 사이트 상태 점검으로 운영 안전하게', 'SSO·SCIM과 API 토큰으로 외부 연동하기')
ON CONFLICT DO NOTHING;
