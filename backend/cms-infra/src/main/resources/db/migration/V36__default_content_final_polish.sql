-- V36 기본 콘텐츠 최종 현행화.
--
-- 자산 대량 업로드 진행률·실패 재시도, 콘텐츠 스튜디오 미저장 이탈
-- 가드와 로컬 자동저장·응급복구, 사이트 상태 점검 9개 항목(라이선스·
-- 메일 발송 설정 포함), SSO 연결 테스트를 기존 가이드·소개 게시물
-- 본문에 덧붙인다(표식 가드로 중복 적용 방지, 운영자가 바꾼 다른
-- 내용은 건드리지 않는다).

-- 자산 조회 가이드: 대량 업로드 진행률
UPDATE cms_content SET metadata = jsonb_set(metadata, '{blocks}', (
    SELECT jsonb_agg(elem ORDER BY ord) FROM (
        SELECT elem, (CASE WHEN elem->>'type' = 'CTA' THEN 1000000 ELSE ord END) AS ord
        FROM jsonb_array_elements(metadata->'blocks') WITH ORDINALITY AS t(elem, ord)
        UNION ALL
        SELECT elem, 500000 + ord FROM jsonb_array_elements('[{"id": "b-v36-assets-a", "type": "HEADING", "data": {"text": "대량 업로드 진행률과 실패 재시도", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-v36-assets-b", "type": "RICH_TEXT", "data": {"html": "<p>여러 파일을 한 번에 올리면 <strong>파일별 상태·전송량·퍼센트</strong>와 <strong>전체 진행률(바이트 기준)</strong>, 성공·실패 건수를 한 화면에서 보여 줍니다. 실패한 파일은 개별 재시도하거나 실패한 파일 전체를 한 번에 다시 시도할 수 있으며, 이미 성공한 파일은 다시 올리지 않습니다.</p>"}}]'::jsonb) WITH ORDINALITY AS t(elem, ord)
    ) merged
)) WHERE slug = 'admin-guide-10-assets-list' AND metadata ? 'blocks' AND metadata::text NOT LIKE '%b-v36-assets-a%';
UPDATE cms_content_revision SET metadata = jsonb_set(metadata, '{blocks}', (
    SELECT jsonb_agg(elem ORDER BY ord) FROM (
        SELECT elem, (CASE WHEN elem->>'type' = 'CTA' THEN 1000000 ELSE ord END) AS ord
        FROM jsonb_array_elements(metadata->'blocks') WITH ORDINALITY AS t(elem, ord)
        UNION ALL
        SELECT elem, 500000 + ord FROM jsonb_array_elements('[{"id": "b-v36-assets-a", "type": "HEADING", "data": {"text": "대량 업로드 진행률과 실패 재시도", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-v36-assets-b", "type": "RICH_TEXT", "data": {"html": "<p>여러 파일을 한 번에 올리면 <strong>파일별 상태·전송량·퍼센트</strong>와 <strong>전체 진행률(바이트 기준)</strong>, 성공·실패 건수를 한 화면에서 보여 줍니다. 실패한 파일은 개별 재시도하거나 실패한 파일 전체를 한 번에 다시 시도할 수 있으며, 이미 성공한 파일은 다시 올리지 않습니다.</p>"}}]'::jsonb) WITH ORDINALITY AS t(elem, ord)
    ) merged
)) WHERE content_id IN (SELECT id FROM cms_content WHERE slug = 'admin-guide-10-assets-list') AND metadata ? 'blocks' AND metadata::text NOT LIKE '%b-v36-assets-a%';

-- 콘텐츠 작성 가이드: 미저장 이탈 가드
UPDATE cms_content SET metadata = jsonb_set(metadata, '{blocks}', (
    SELECT jsonb_agg(elem ORDER BY ord) FROM (
        SELECT elem, (CASE WHEN elem->>'type' = 'CTA' THEN 1000000 ELSE ord END) AS ord
        FROM jsonb_array_elements(metadata->'blocks') WITH ORDINALITY AS t(elem, ord)
        UNION ALL
        SELECT elem, 500000 + ord FROM jsonb_array_elements('[{"id": "b-v36-content-a", "type": "HEADING", "data": {"text": "미저장 이탈 가드와 로컬 자동저장", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-v36-content-b", "type": "RICH_TEXT", "data": {"html": "<p>스튜디오에서 저장하지 않은 변경이 있는 채로 탭을 닫거나 새로고침하거나 다른 화면으로 이동하려 하면 <strong>이탈 확인</strong>을 묻습니다. 편집 내용은 브라우저에 <strong>로컬 초안으로 자동저장</strong>되므로, 실수로 떠났더라도 같은 콘텐츠를 다시 열어 <strong>응급복구</strong>로 불러올 수 있습니다. 로컬 초안은 해당 브라우저에만 남고 서버 저장본을 대체하지 않으며, 일주일이 지난 로컬 초안은 로그인 시 정리됩니다.</p>"}}]'::jsonb) WITH ORDINALITY AS t(elem, ord)
    ) merged
)) WHERE slug = 'admin-guide-05-content-contents' AND metadata ? 'blocks' AND metadata::text NOT LIKE '%b-v36-content-a%';
UPDATE cms_content_revision SET metadata = jsonb_set(metadata, '{blocks}', (
    SELECT jsonb_agg(elem ORDER BY ord) FROM (
        SELECT elem, (CASE WHEN elem->>'type' = 'CTA' THEN 1000000 ELSE ord END) AS ord
        FROM jsonb_array_elements(metadata->'blocks') WITH ORDINALITY AS t(elem, ord)
        UNION ALL
        SELECT elem, 500000 + ord FROM jsonb_array_elements('[{"id": "b-v36-content-a", "type": "HEADING", "data": {"text": "미저장 이탈 가드와 로컬 자동저장", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-v36-content-b", "type": "RICH_TEXT", "data": {"html": "<p>스튜디오에서 저장하지 않은 변경이 있는 채로 탭을 닫거나 새로고침하거나 다른 화면으로 이동하려 하면 <strong>이탈 확인</strong>을 묻습니다. 편집 내용은 브라우저에 <strong>로컬 초안으로 자동저장</strong>되므로, 실수로 떠났더라도 같은 콘텐츠를 다시 열어 <strong>응급복구</strong>로 불러올 수 있습니다. 로컬 초안은 해당 브라우저에만 남고 서버 저장본을 대체하지 않으며, 일주일이 지난 로컬 초안은 로그인 시 정리됩니다.</p>"}}]'::jsonb) WITH ORDINALITY AS t(elem, ord)
    ) merged
)) WHERE content_id IN (SELECT id FROM cms_content WHERE slug = 'admin-guide-05-content-contents') AND metadata ? 'blocks' AND metadata::text NOT LIKE '%b-v36-content-a%';

-- 사이트 상태 점검 가이드: 9개 항목
UPDATE cms_content SET metadata = jsonb_set(metadata, '{blocks}', (
    SELECT jsonb_agg(elem ORDER BY ord) FROM (
        SELECT elem, (CASE WHEN elem->>'type' = 'CTA' THEN 1000000 ELSE ord END) AS ord
        FROM jsonb_array_elements(metadata->'blocks') WITH ORDINALITY AS t(elem, ord)
        UNION ALL
        SELECT elem, 500000 + ord FROM jsonb_array_elements('[{"id": "b-v36-health-a", "type": "HEADING", "data": {"text": "점검 항목 9개", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-v36-health-b", "type": "RICH_TEXT", "data": {"html": "<p>점검 항목은 <strong>데이터베이스, Redis 캐시, 검색 엔진, 스토리지, 작업 큐, 공개 사이트 응답, 관리자 API 응답, 라이선스, 메일 발송 설정</strong> 9개입니다. 항목마다 상태와 응답 시간, 원인, 조치 안내를 보여 줍니다. 라이선스가 설정되지 않았거나 메일 발송이 구성되지 않은 항목은 장애가 아니라 비활성으로 구분해 표시하고, 만료된 라이선스는 경고로 표시합니다.</p>"}}]'::jsonb) WITH ORDINALITY AS t(elem, ord)
    ) merged
)) WHERE slug = 'admin-guide-40-system-health' AND metadata ? 'blocks' AND metadata::text NOT LIKE '%b-v36-health-a%';
UPDATE cms_content_revision SET metadata = jsonb_set(metadata, '{blocks}', (
    SELECT jsonb_agg(elem ORDER BY ord) FROM (
        SELECT elem, (CASE WHEN elem->>'type' = 'CTA' THEN 1000000 ELSE ord END) AS ord
        FROM jsonb_array_elements(metadata->'blocks') WITH ORDINALITY AS t(elem, ord)
        UNION ALL
        SELECT elem, 500000 + ord FROM jsonb_array_elements('[{"id": "b-v36-health-a", "type": "HEADING", "data": {"text": "점검 항목 9개", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-v36-health-b", "type": "RICH_TEXT", "data": {"html": "<p>점검 항목은 <strong>데이터베이스, Redis 캐시, 검색 엔진, 스토리지, 작업 큐, 공개 사이트 응답, 관리자 API 응답, 라이선스, 메일 발송 설정</strong> 9개입니다. 항목마다 상태와 응답 시간, 원인, 조치 안내를 보여 줍니다. 라이선스가 설정되지 않았거나 메일 발송이 구성되지 않은 항목은 장애가 아니라 비활성으로 구분해 표시하고, 만료된 라이선스는 경고로 표시합니다.</p>"}}]'::jsonb) WITH ORDINALITY AS t(elem, ord)
    ) merged
)) WHERE content_id IN (SELECT id FROM cms_content WHERE slug = 'admin-guide-40-system-health') AND metadata ? 'blocks' AND metadata::text NOT LIKE '%b-v36-health-a%';

-- SSO·SCIM 가이드: 연결 테스트
UPDATE cms_content SET metadata = jsonb_set(metadata, '{blocks}', (
    SELECT jsonb_agg(elem ORDER BY ord) FROM (
        SELECT elem, (CASE WHEN elem->>'type' = 'CTA' THEN 1000000 ELSE ord END) AS ord
        FROM jsonb_array_elements(metadata->'blocks') WITH ORDINALITY AS t(elem, ord)
        UNION ALL
        SELECT elem, 500000 + ord FROM jsonb_array_elements('[{"id": "b-v36-identity-a", "type": "HEADING", "data": {"text": "연결 테스트", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-v36-identity-b", "type": "RICH_TEXT", "data": {"html": "<p>SSO를 켜기 전에 <strong>연결 테스트</strong> 버튼으로 입력한 발급자 주소의 디스커버리 문서를 실제로 조회해 도달성, 필수 엔드포인트, 응답 시간을 항목별로 확인할 수 있습니다. 연결 테스트는 디스커버리 문서와 설정값의 도달성을 확인하는 단계이며 실제 로그인까지 보장하지는 않으므로, 테스트를 통과해도 테스트 계정으로 실제 로그인을 한 번 확인하세요.</p>"}}]'::jsonb) WITH ORDINALITY AS t(elem, ord)
    ) merged
)) WHERE slug = 'admin-guide-43-system-identity' AND metadata ? 'blocks' AND metadata::text NOT LIKE '%b-v36-identity-a%';
UPDATE cms_content_revision SET metadata = jsonb_set(metadata, '{blocks}', (
    SELECT jsonb_agg(elem ORDER BY ord) FROM (
        SELECT elem, (CASE WHEN elem->>'type' = 'CTA' THEN 1000000 ELSE ord END) AS ord
        FROM jsonb_array_elements(metadata->'blocks') WITH ORDINALITY AS t(elem, ord)
        UNION ALL
        SELECT elem, 500000 + ord FROM jsonb_array_elements('[{"id": "b-v36-identity-a", "type": "HEADING", "data": {"text": "연결 테스트", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-v36-identity-b", "type": "RICH_TEXT", "data": {"html": "<p>SSO를 켜기 전에 <strong>연결 테스트</strong> 버튼으로 입력한 발급자 주소의 디스커버리 문서를 실제로 조회해 도달성, 필수 엔드포인트, 응답 시간을 항목별로 확인할 수 있습니다. 연결 테스트는 디스커버리 문서와 설정값의 도달성을 확인하는 단계이며 실제 로그인까지 보장하지는 않으므로, 테스트를 통과해도 테스트 계정으로 실제 로그인을 한 번 확인하세요.</p>"}}]'::jsonb) WITH ORDINALITY AS t(elem, ord)
    ) merged
)) WHERE content_id IN (SELECT id FROM cms_content WHERE slug = 'admin-guide-43-system-identity') AND metadata ? 'blocks' AND metadata::text NOT LIKE '%b-v36-identity-a%';

-- 소개 게시물: 세부 기능
UPDATE cms_content SET metadata = jsonb_set(metadata, '{blocks}', (
    SELECT jsonb_agg(elem ORDER BY ord) FROM (
        SELECT elem, (CASE WHEN elem->>'type' = 'CTA' THEN 1000000 ELSE ord END) AS ord
        FROM jsonb_array_elements(metadata->'blocks') WITH ORDINALITY AS t(elem, ord)
        UNION ALL
        SELECT elem, 500000 + ord FROM jsonb_array_elements('[{"id": "b-v36-about-a", "type": "HEADING", "data": {"text": "운영 편의를 높이는 세부 기능", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-v36-about-b", "type": "RICH_TEXT", "data": {"html": "<p>자산 대량 업로드는 파일별·전체 진행률을 보여 주고 실패한 파일만 다시 시도할 수 있습니다. 콘텐츠 스튜디오는 저장하지 않은 변경이 있을 때 이탈 확인을 묻고 편집 내용을 브라우저에 로컬 초안으로 자동저장해 응급복구할 수 있습니다. 사이트 상태 점검은 라이선스와 메일 발송 설정을 포함한 9개 항목을 실제로 점검하고, SSO 설정은 켜기 전에 연결 테스트로 발급자 주소의 도달성을 확인할 수 있습니다.</p>"}}]'::jsonb) WITH ORDINALITY AS t(elem, ord)
    ) merged
)) WHERE slug = 'about-sunset-cms' AND metadata ? 'blocks' AND metadata::text NOT LIKE '%b-v36-about-a%';
UPDATE cms_content_revision SET metadata = jsonb_set(metadata, '{blocks}', (
    SELECT jsonb_agg(elem ORDER BY ord) FROM (
        SELECT elem, (CASE WHEN elem->>'type' = 'CTA' THEN 1000000 ELSE ord END) AS ord
        FROM jsonb_array_elements(metadata->'blocks') WITH ORDINALITY AS t(elem, ord)
        UNION ALL
        SELECT elem, 500000 + ord FROM jsonb_array_elements('[{"id": "b-v36-about-a", "type": "HEADING", "data": {"text": "운영 편의를 높이는 세부 기능", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-v36-about-b", "type": "RICH_TEXT", "data": {"html": "<p>자산 대량 업로드는 파일별·전체 진행률을 보여 주고 실패한 파일만 다시 시도할 수 있습니다. 콘텐츠 스튜디오는 저장하지 않은 변경이 있을 때 이탈 확인을 묻고 편집 내용을 브라우저에 로컬 초안으로 자동저장해 응급복구할 수 있습니다. 사이트 상태 점검은 라이선스와 메일 발송 설정을 포함한 9개 항목을 실제로 점검하고, SSO 설정은 켜기 전에 연결 테스트로 발급자 주소의 도달성을 확인할 수 있습니다.</p>"}}]'::jsonb) WITH ORDINALITY AS t(elem, ord)
    ) merged
)) WHERE content_id IN (SELECT id FROM cms_content WHERE slug = 'about-sunset-cms') AND metadata ? 'blocks' AND metadata::text NOT LIKE '%b-v36-about-a%';

-- FAQ: 업로드 재시도와 로컬 초안
UPDATE cms_content SET metadata = jsonb_set(metadata, '{blocks}', (
    SELECT jsonb_agg(elem ORDER BY ord) FROM (
        SELECT elem, (CASE WHEN elem->>'type' = 'CTA' THEN 1000000 ELSE ord END) AS ord
        FROM jsonb_array_elements(metadata->'blocks') WITH ORDINALITY AS t(elem, ord)
        UNION ALL
        SELECT elem, 500000 + ord FROM jsonb_array_elements('[{"id": "b-v36-faq-a", "type": "HEADING", "data": {"text": "질문: 대량 업로드 중 일부 파일이 실패하면 어떻게 하나요?", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-v36-faq-b", "type": "RICH_TEXT", "data": {"html": "<p>진행률 화면에서 실패한 파일만 골라 개별 재시도하거나 실패한 파일 전체를 한 번에 다시 시도할 수 있습니다. 이미 성공한 파일은 다시 올리지 않습니다. 작성 중인 콘텐츠는 저장하지 않은 변경이 있을 때 이탈 확인을 묻고, 편집 내용은 브라우저 로컬 초안으로 자동저장되어 응급복구로 불러올 수 있습니다.</p>"}}]'::jsonb) WITH ORDINALITY AS t(elem, ord)
    ) merged
)) WHERE slug = 'faq' AND metadata ? 'blocks' AND metadata::text NOT LIKE '%b-v36-faq-a%';
UPDATE cms_content_revision SET metadata = jsonb_set(metadata, '{blocks}', (
    SELECT jsonb_agg(elem ORDER BY ord) FROM (
        SELECT elem, (CASE WHEN elem->>'type' = 'CTA' THEN 1000000 ELSE ord END) AS ord
        FROM jsonb_array_elements(metadata->'blocks') WITH ORDINALITY AS t(elem, ord)
        UNION ALL
        SELECT elem, 500000 + ord FROM jsonb_array_elements('[{"id": "b-v36-faq-a", "type": "HEADING", "data": {"text": "질문: 대량 업로드 중 일부 파일이 실패하면 어떻게 하나요?", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-v36-faq-b", "type": "RICH_TEXT", "data": {"html": "<p>진행률 화면에서 실패한 파일만 골라 개별 재시도하거나 실패한 파일 전체를 한 번에 다시 시도할 수 있습니다. 이미 성공한 파일은 다시 올리지 않습니다. 작성 중인 콘텐츠는 저장하지 않은 변경이 있을 때 이탈 확인을 묻고, 편집 내용은 브라우저 로컬 초안으로 자동저장되어 응급복구로 불러올 수 있습니다.</p>"}}]'::jsonb) WITH ORDINALITY AS t(elem, ord)
    ) merged
)) WHERE content_id IN (SELECT id FROM cms_content WHERE slug = 'faq') AND metadata ? 'blocks' AND metadata::text NOT LIKE '%b-v36-faq-a%';

-- English about: operational details
UPDATE cms_content SET metadata = jsonb_set(metadata, '{blocks}', (
    SELECT jsonb_agg(elem ORDER BY ord) FROM (
        SELECT elem, (CASE WHEN elem->>'type' = 'CTA' THEN 1000000 ELSE ord END) AS ord
        FROM jsonb_array_elements(metadata->'blocks') WITH ORDINALITY AS t(elem, ord)
        UNION ALL
        SELECT elem, 500000 + ord FROM jsonb_array_elements('[{"id": "b-v36-about-en-a", "type": "HEADING", "data": {"text": "Operational details that save time", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-v36-about-en-b", "type": "RICH_TEXT", "data": {"html": "<p>Bulk asset uploads show per-file and overall progress, and only failed files need to be retried. The content studio warns before you leave with unsaved changes and autosaves a local draft in the browser for emergency recovery. Site health checks cover nine items including license and mail configuration, and SSO settings can be verified with a connection test before enabling sign-in.</p>"}}]'::jsonb) WITH ORDINALITY AS t(elem, ord)
    ) merged
)) WHERE slug = 'about-sunset-cms-en' AND metadata ? 'blocks' AND metadata::text NOT LIKE '%b-v36-about-en-a%';
UPDATE cms_content_revision SET metadata = jsonb_set(metadata, '{blocks}', (
    SELECT jsonb_agg(elem ORDER BY ord) FROM (
        SELECT elem, (CASE WHEN elem->>'type' = 'CTA' THEN 1000000 ELSE ord END) AS ord
        FROM jsonb_array_elements(metadata->'blocks') WITH ORDINALITY AS t(elem, ord)
        UNION ALL
        SELECT elem, 500000 + ord FROM jsonb_array_elements('[{"id": "b-v36-about-en-a", "type": "HEADING", "data": {"text": "Operational details that save time", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-v36-about-en-b", "type": "RICH_TEXT", "data": {"html": "<p>Bulk asset uploads show per-file and overall progress, and only failed files need to be retried. The content studio warns before you leave with unsaved changes and autosaves a local draft in the browser for emergency recovery. Site health checks cover nine items including license and mail configuration, and SSO settings can be verified with a connection test before enabling sign-in.</p>"}}]'::jsonb) WITH ORDINALITY AS t(elem, ord)
    ) merged
)) WHERE content_id IN (SELECT id FROM cms_content WHERE slug = 'about-sunset-cms-en') AND metadata ? 'blocks' AND metadata::text NOT LIKE '%b-v36-about-en-a%';

-- 사이트 상태 점검 가이드의 옛 항목 나열을 9개 항목 기준으로 바꾼다.
UPDATE cms_content SET metadata = replace(metadata::text,
    '데이터베이스·캐시·검색·스토리지·작업 큐와 화면 응답을 실제로 점검해 항목별 결과를 남깁니다',
    '데이터베이스·Redis 캐시·검색 엔진·스토리지·작업 큐·공개 사이트 응답·관리자 API 응답·라이선스·메일 발송 설정 9개 항목을 실제로 점검해 항목별 결과를 남깁니다')::jsonb
WHERE slug = 'admin-guide-40-system-health';
UPDATE cms_content_revision SET metadata = replace(metadata::text,
    '데이터베이스·캐시·검색·스토리지·작업 큐와 화면 응답을 실제로 점검해 항목별 결과를 남깁니다',
    '데이터베이스·Redis 캐시·검색 엔진·스토리지·작업 큐·공개 사이트 응답·관리자 API 응답·라이선스·메일 발송 설정 9개 항목을 실제로 점검해 항목별 결과를 남깁니다')::jsonb
WHERE content_id IN (SELECT id FROM cms_content WHERE slug = 'admin-guide-40-system-health');
