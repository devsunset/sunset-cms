-- 사용자 매뉴얼 기본 콘텐츠 보강: 관리자 메뉴 가이드 실내용, 게시물 시드·태그/작성자 연결, 브랜드명 일반화
-- 가이드 보강: CTA 블록 앞에 메뉴별 화면 구성·작업 절차·자주 묻는 질문 블록을 삽입한다. 마커로 중복 삽입을 막는다.
UPDATE cms_content SET metadata = jsonb_set(metadata, '{blocks}', (
  SELECT jsonb_agg(elem ORDER BY ord) FROM (
    SELECT elem, (CASE WHEN elem->>'type' = 'CTA' THEN 1000000 ELSE ord END) AS ord
    FROM jsonb_array_elements(metadata->'blocks') WITH ORDINALITY AS t(elem, ord)
    UNION ALL
    SELECT elem, 500000 + ord FROM jsonb_array_elements('[{"id": "b-manual-01-a", "type": "HEADING", "data": {"text": "화면 구성", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-01-b", "type": "TABLE", "data": {"caption": "대시보드 화면 구성", "rows": "영역 | 설명\n핵심 지표 | 콘텐츠 전체·자산 전체·사용자 수·발행 콘텐츠 수·발행률을 전체 누적 기준으로 보여 줍니다.\n일별 현황 | 최근 7일 콘텐츠·자산 일별 등록 현황과 콘텐츠 조회 현황을 차트로 보여 줍니다.\n콘텐츠 등록 현황 | 발행 현황과 워크플로우 현황을 전체 콘텐츠 기준으로 비교합니다.\n자산 등록 현황 | 파일 유형별·확장자별 등록 현황을 보여 줍니다.\n콘텐츠 발행/취소 현황 | 접수·결재중·승인·반려·요청취소·처리중·완료·실패 건수를 현재 요청 상태 기준으로 보여 줍니다."}}, {"id": "b-manual-01-c", "type": "HEADING", "data": {"text": "작업 절차", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-01-d", "type": "LIST", "data": {"style": "number", "items": "로그인하면 가장 먼저 대시보드가 열립니다. 핵심 지표에서 발행률과 전체 건수를 확인합니다.\n발행/취소 현황에서 결재중·실패 건수가 있으면 콘텐츠 발행·취소 관리로 이동해 처리합니다.\n일별 현황 차트로 최근 등록·조회 추세를 보고, 이상이 있으면 통계 메뉴에서 기간을 좁혀 확인합니다.\n최신 값으로 다시 보려면 우측 상단 새로고침을 누릅니다."}}, {"id": "b-manual-01-e", "type": "HEADING", "data": {"text": "자주 묻는 질문", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-01-f", "type": "ACCORDION", "data": {"items": "숫자가 방금 작업과 다릅니다. | 대시보드는 조회 시점 기준입니다. 새로고침을 누르면 최신 값으로 다시 불러옵니다.\n발행률이 낮게 나옵니다. | 발행 콘텐츠 수를 전체 콘텐츠 수로 나눈 값입니다. 미발행·보관 콘텐츠가 많으면 낮아집니다."}}]'::jsonb) WITH ORDINALITY AS t(elem, ord)
  ) merged
)) WHERE slug = 'admin-guide-01-dashboard' AND metadata::text NOT LIKE '%b-manual-01-a%';
UPDATE cms_content_revision SET metadata = jsonb_set(metadata, '{blocks}', (
  SELECT jsonb_agg(elem ORDER BY ord) FROM (
    SELECT elem, (CASE WHEN elem->>'type' = 'CTA' THEN 1000000 ELSE ord END) AS ord
    FROM jsonb_array_elements(metadata->'blocks') WITH ORDINALITY AS t(elem, ord)
    UNION ALL
    SELECT elem, 500000 + ord FROM jsonb_array_elements('[{"id": "b-manual-01-a", "type": "HEADING", "data": {"text": "화면 구성", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-01-b", "type": "TABLE", "data": {"caption": "대시보드 화면 구성", "rows": "영역 | 설명\n핵심 지표 | 콘텐츠 전체·자산 전체·사용자 수·발행 콘텐츠 수·발행률을 전체 누적 기준으로 보여 줍니다.\n일별 현황 | 최근 7일 콘텐츠·자산 일별 등록 현황과 콘텐츠 조회 현황을 차트로 보여 줍니다.\n콘텐츠 등록 현황 | 발행 현황과 워크플로우 현황을 전체 콘텐츠 기준으로 비교합니다.\n자산 등록 현황 | 파일 유형별·확장자별 등록 현황을 보여 줍니다.\n콘텐츠 발행/취소 현황 | 접수·결재중·승인·반려·요청취소·처리중·완료·실패 건수를 현재 요청 상태 기준으로 보여 줍니다."}}, {"id": "b-manual-01-c", "type": "HEADING", "data": {"text": "작업 절차", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-01-d", "type": "LIST", "data": {"style": "number", "items": "로그인하면 가장 먼저 대시보드가 열립니다. 핵심 지표에서 발행률과 전체 건수를 확인합니다.\n발행/취소 현황에서 결재중·실패 건수가 있으면 콘텐츠 발행·취소 관리로 이동해 처리합니다.\n일별 현황 차트로 최근 등록·조회 추세를 보고, 이상이 있으면 통계 메뉴에서 기간을 좁혀 확인합니다.\n최신 값으로 다시 보려면 우측 상단 새로고침을 누릅니다."}}, {"id": "b-manual-01-e", "type": "HEADING", "data": {"text": "자주 묻는 질문", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-01-f", "type": "ACCORDION", "data": {"items": "숫자가 방금 작업과 다릅니다. | 대시보드는 조회 시점 기준입니다. 새로고침을 누르면 최신 값으로 다시 불러옵니다.\n발행률이 낮게 나옵니다. | 발행 콘텐츠 수를 전체 콘텐츠 수로 나눈 값입니다. 미발행·보관 콘텐츠가 많으면 낮아집니다."}}]'::jsonb) WITH ORDINALITY AS t(elem, ord)
  ) merged
)) WHERE content_id IN (SELECT id FROM cms_content WHERE slug = 'admin-guide-01-dashboard') AND metadata::text NOT LIKE '%b-manual-01-a%';
UPDATE cms_content SET metadata = jsonb_set(metadata, '{blocks}', (
  SELECT jsonb_agg(elem ORDER BY ord) FROM (
    SELECT elem, (CASE WHEN elem->>'type' = 'CTA' THEN 1000000 ELSE ord END) AS ord
    FROM jsonb_array_elements(metadata->'blocks') WITH ORDINALITY AS t(elem, ord)
    UNION ALL
    SELECT elem, 500000 + ord FROM jsonb_array_elements('[{"id": "b-manual-02-a", "type": "HEADING", "data": {"text": "화면 구성", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-02-b", "type": "TABLE", "data": {"caption": "콘텐츠 현황 통계 화면 구성", "rows": "영역 | 설명\n검색 조건 | 기간 등 조건을 펼쳐 조회 범위를 정합니다.\n요약 지표 | 총 생성·승인 대기·반려·미발행·발행·보관 건수를 보여 줍니다.\n콘텐츠 추이 | 일자별 생성/발행 건수와 미발행 잔량 추이를 차트로 보여 줍니다.\n상태 분포 | 발행 상태와 워크플로우 상태를 함께 비교합니다.\n템플릿·분류 비교 | 템플릿별 생성/발행/승인대기, 분류 그룹별 비중, 분류 경로 상위 건수를 보여 줍니다."}}, {"id": "b-manual-02-c", "type": "HEADING", "data": {"text": "작업 절차", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-02-d", "type": "LIST", "data": {"style": "number", "items": "검색 조건을 펼쳐 조회 기간을 정하고 조회합니다.\n승인 대기·미발행 건수가 쌓이면 콘텐츠 작성과 발행·취소 관리에서 원인을 확인합니다.\n템플릿별·분류별 표에서 특정 서식이나 분류에 작업이 몰리는지 확인합니다."}}, {"id": "b-manual-02-e", "type": "HEADING", "data": {"text": "자주 묻는 질문", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-02-f", "type": "ACCORDION", "data": {"items": "대시보드 건수와 다릅니다. | 통계는 선택 기간 기준이고 대시보드는 전체 누적 기준이라 건수가 다를 수 있습니다.\n데이터가 없습니다라고 나옵니다. | 선택 기간에 생성·발행된 콘텐츠가 없을 때 표시됩니다. 기간을 넓혀 조회하세요."}}]'::jsonb) WITH ORDINALITY AS t(elem, ord)
  ) merged
)) WHERE slug = 'admin-guide-02-stats-content' AND metadata::text NOT LIKE '%b-manual-02-a%';
UPDATE cms_content_revision SET metadata = jsonb_set(metadata, '{blocks}', (
  SELECT jsonb_agg(elem ORDER BY ord) FROM (
    SELECT elem, (CASE WHEN elem->>'type' = 'CTA' THEN 1000000 ELSE ord END) AS ord
    FROM jsonb_array_elements(metadata->'blocks') WITH ORDINALITY AS t(elem, ord)
    UNION ALL
    SELECT elem, 500000 + ord FROM jsonb_array_elements('[{"id": "b-manual-02-a", "type": "HEADING", "data": {"text": "화면 구성", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-02-b", "type": "TABLE", "data": {"caption": "콘텐츠 현황 통계 화면 구성", "rows": "영역 | 설명\n검색 조건 | 기간 등 조건을 펼쳐 조회 범위를 정합니다.\n요약 지표 | 총 생성·승인 대기·반려·미발행·발행·보관 건수를 보여 줍니다.\n콘텐츠 추이 | 일자별 생성/발행 건수와 미발행 잔량 추이를 차트로 보여 줍니다.\n상태 분포 | 발행 상태와 워크플로우 상태를 함께 비교합니다.\n템플릿·분류 비교 | 템플릿별 생성/발행/승인대기, 분류 그룹별 비중, 분류 경로 상위 건수를 보여 줍니다."}}, {"id": "b-manual-02-c", "type": "HEADING", "data": {"text": "작업 절차", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-02-d", "type": "LIST", "data": {"style": "number", "items": "검색 조건을 펼쳐 조회 기간을 정하고 조회합니다.\n승인 대기·미발행 건수가 쌓이면 콘텐츠 작성과 발행·취소 관리에서 원인을 확인합니다.\n템플릿별·분류별 표에서 특정 서식이나 분류에 작업이 몰리는지 확인합니다."}}, {"id": "b-manual-02-e", "type": "HEADING", "data": {"text": "자주 묻는 질문", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-02-f", "type": "ACCORDION", "data": {"items": "대시보드 건수와 다릅니다. | 통계는 선택 기간 기준이고 대시보드는 전체 누적 기준이라 건수가 다를 수 있습니다.\n데이터가 없습니다라고 나옵니다. | 선택 기간에 생성·발행된 콘텐츠가 없을 때 표시됩니다. 기간을 넓혀 조회하세요."}}]'::jsonb) WITH ORDINALITY AS t(elem, ord)
  ) merged
)) WHERE content_id IN (SELECT id FROM cms_content WHERE slug = 'admin-guide-02-stats-content') AND metadata::text NOT LIKE '%b-manual-02-a%';
UPDATE cms_content SET metadata = jsonb_set(metadata, '{blocks}', (
  SELECT jsonb_agg(elem ORDER BY ord) FROM (
    SELECT elem, (CASE WHEN elem->>'type' = 'CTA' THEN 1000000 ELSE ord END) AS ord
    FROM jsonb_array_elements(metadata->'blocks') WITH ORDINALITY AS t(elem, ord)
    UNION ALL
    SELECT elem, 500000 + ord FROM jsonb_array_elements('[{"id": "b-manual-03-a", "type": "HEADING", "data": {"text": "화면 구성", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-03-b", "type": "TABLE", "data": {"caption": "콘텐츠 이용 통계 화면 구성", "rows": "영역 | 설명\n요약 지표 | 총 조회수·조회된 콘텐츠 수·일 평균/최대 조회수·상위 콘텐츠 비중·조회 발생 일수를 보여 줍니다.\n콘텐츠 조회 추이 | 선택 기간의 일별 조회수를 차트로 보여 줍니다.\n유입·디바이스 분포 | 유입 경로 비중과 브라우저·모바일/PC 비중을 보여 줍니다.\n템플릿·분류별 조회수 | 템플릿과 분류 그룹·경로 기준 조회수를 비교합니다.\n조회수 상위 콘텐츠 | 총 조회수 기준 순위와 일 평균을 표로 보여 줍니다."}}, {"id": "b-manual-03-c", "type": "HEADING", "data": {"text": "작업 절차", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-03-d", "type": "LIST", "data": {"style": "number", "items": "검색 조건에서 기간을 정해 조회합니다.\n조회 추이와 유입 경로로 어떤 경로에서 독자가 오는지 확인합니다.\n상위 콘텐츠의 제목·구성을 참고해 다음 콘텐츠 기획에 반영합니다."}}, {"id": "b-manual-03-e", "type": "HEADING", "data": {"text": "자주 묻는 질문", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-03-f", "type": "ACCORDION", "data": {"items": "조회수가 0으로 나옵니다. | 공개 페이지 조회가 기록된 뒤부터 집계됩니다. 방금 발행한 콘텐츠는 조회가 쌓인 뒤 확인하세요.\n관리자 미리보기도 조회수에 포함되나요? | 공개 사이트 조회 기준입니다. 관리자 화면 확인은 이용 통계와 분리해 보세요."}}]'::jsonb) WITH ORDINALITY AS t(elem, ord)
  ) merged
)) WHERE slug = 'admin-guide-03-stats-content-usage' AND metadata::text NOT LIKE '%b-manual-03-a%';
UPDATE cms_content_revision SET metadata = jsonb_set(metadata, '{blocks}', (
  SELECT jsonb_agg(elem ORDER BY ord) FROM (
    SELECT elem, (CASE WHEN elem->>'type' = 'CTA' THEN 1000000 ELSE ord END) AS ord
    FROM jsonb_array_elements(metadata->'blocks') WITH ORDINALITY AS t(elem, ord)
    UNION ALL
    SELECT elem, 500000 + ord FROM jsonb_array_elements('[{"id": "b-manual-03-a", "type": "HEADING", "data": {"text": "화면 구성", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-03-b", "type": "TABLE", "data": {"caption": "콘텐츠 이용 통계 화면 구성", "rows": "영역 | 설명\n요약 지표 | 총 조회수·조회된 콘텐츠 수·일 평균/최대 조회수·상위 콘텐츠 비중·조회 발생 일수를 보여 줍니다.\n콘텐츠 조회 추이 | 선택 기간의 일별 조회수를 차트로 보여 줍니다.\n유입·디바이스 분포 | 유입 경로 비중과 브라우저·모바일/PC 비중을 보여 줍니다.\n템플릿·분류별 조회수 | 템플릿과 분류 그룹·경로 기준 조회수를 비교합니다.\n조회수 상위 콘텐츠 | 총 조회수 기준 순위와 일 평균을 표로 보여 줍니다."}}, {"id": "b-manual-03-c", "type": "HEADING", "data": {"text": "작업 절차", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-03-d", "type": "LIST", "data": {"style": "number", "items": "검색 조건에서 기간을 정해 조회합니다.\n조회 추이와 유입 경로로 어떤 경로에서 독자가 오는지 확인합니다.\n상위 콘텐츠의 제목·구성을 참고해 다음 콘텐츠 기획에 반영합니다."}}, {"id": "b-manual-03-e", "type": "HEADING", "data": {"text": "자주 묻는 질문", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-03-f", "type": "ACCORDION", "data": {"items": "조회수가 0으로 나옵니다. | 공개 페이지 조회가 기록된 뒤부터 집계됩니다. 방금 발행한 콘텐츠는 조회가 쌓인 뒤 확인하세요.\n관리자 미리보기도 조회수에 포함되나요? | 공개 사이트 조회 기준입니다. 관리자 화면 확인은 이용 통계와 분리해 보세요."}}]'::jsonb) WITH ORDINALITY AS t(elem, ord)
  ) merged
)) WHERE content_id IN (SELECT id FROM cms_content WHERE slug = 'admin-guide-03-stats-content-usage') AND metadata::text NOT LIKE '%b-manual-03-a%';
UPDATE cms_content SET metadata = jsonb_set(metadata, '{blocks}', (
  SELECT jsonb_agg(elem ORDER BY ord) FROM (
    SELECT elem, (CASE WHEN elem->>'type' = 'CTA' THEN 1000000 ELSE ord END) AS ord
    FROM jsonb_array_elements(metadata->'blocks') WITH ORDINALITY AS t(elem, ord)
    UNION ALL
    SELECT elem, 500000 + ord FROM jsonb_array_elements('[{"id": "b-manual-04-a", "type": "HEADING", "data": {"text": "화면 구성", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-04-b", "type": "TABLE", "data": {"caption": "자산 활용 현황 화면 구성", "rows": "영역 | 설명\n요약 지표 | 업로드·휴지통 이동·활성 자산·총 용량·이미지 비중·평균 자산 크기를 보여 줍니다.\n자산 추이 | 기간별 업로드와 휴지통 이동 추이를 보여 줍니다.\nMIME 분포 | 파일 형식별 업로드 비중을 보여 줍니다.\n자산 사용 조회수 | 자산을 참조한 콘텐츠의 조회수를 템플릿·분류 그룹별로 합산해 보여 줍니다.\nMIME별 요약 | 형식별 업로드 수·용량·휴지통 이동 수를 표로 보여 줍니다."}}, {"id": "b-manual-04-c", "type": "HEADING", "data": {"text": "작업 절차", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-04-d", "type": "LIST", "data": {"style": "number", "items": "검색 조건에서 기간을 정해 조회합니다.\n총 용량과 형식별 용량을 보고 큰 파일이 저장소를 차지하는지 확인합니다.\n사용 조회수가 낮은 자산은 자산 조회에서 정리 대상인지 검토합니다."}}, {"id": "b-manual-04-e", "type": "HEADING", "data": {"text": "자주 묻는 질문", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-04-f", "type": "ACCORDION", "data": {"items": "용량이 예상보다 큽니다. | 동영상·원본 이미지처럼 큰 파일이 원인인 경우가 많습니다. MIME별 요약에서 형식을 먼저 확인하세요.\n삭제한 자산도 포함되나요? | 휴지통 이동 건수는 따로 집계되고 활성 자산은 현재 사용 가능한 자산 기준입니다."}}]'::jsonb) WITH ORDINALITY AS t(elem, ord)
  ) merged
)) WHERE slug = 'admin-guide-04-stats-assets' AND metadata::text NOT LIKE '%b-manual-04-a%';
UPDATE cms_content_revision SET metadata = jsonb_set(metadata, '{blocks}', (
  SELECT jsonb_agg(elem ORDER BY ord) FROM (
    SELECT elem, (CASE WHEN elem->>'type' = 'CTA' THEN 1000000 ELSE ord END) AS ord
    FROM jsonb_array_elements(metadata->'blocks') WITH ORDINALITY AS t(elem, ord)
    UNION ALL
    SELECT elem, 500000 + ord FROM jsonb_array_elements('[{"id": "b-manual-04-a", "type": "HEADING", "data": {"text": "화면 구성", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-04-b", "type": "TABLE", "data": {"caption": "자산 활용 현황 화면 구성", "rows": "영역 | 설명\n요약 지표 | 업로드·휴지통 이동·활성 자산·총 용량·이미지 비중·평균 자산 크기를 보여 줍니다.\n자산 추이 | 기간별 업로드와 휴지통 이동 추이를 보여 줍니다.\nMIME 분포 | 파일 형식별 업로드 비중을 보여 줍니다.\n자산 사용 조회수 | 자산을 참조한 콘텐츠의 조회수를 템플릿·분류 그룹별로 합산해 보여 줍니다.\nMIME별 요약 | 형식별 업로드 수·용량·휴지통 이동 수를 표로 보여 줍니다."}}, {"id": "b-manual-04-c", "type": "HEADING", "data": {"text": "작업 절차", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-04-d", "type": "LIST", "data": {"style": "number", "items": "검색 조건에서 기간을 정해 조회합니다.\n총 용량과 형식별 용량을 보고 큰 파일이 저장소를 차지하는지 확인합니다.\n사용 조회수가 낮은 자산은 자산 조회에서 정리 대상인지 검토합니다."}}, {"id": "b-manual-04-e", "type": "HEADING", "data": {"text": "자주 묻는 질문", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-04-f", "type": "ACCORDION", "data": {"items": "용량이 예상보다 큽니다. | 동영상·원본 이미지처럼 큰 파일이 원인인 경우가 많습니다. MIME별 요약에서 형식을 먼저 확인하세요.\n삭제한 자산도 포함되나요? | 휴지통 이동 건수는 따로 집계되고 활성 자산은 현재 사용 가능한 자산 기준입니다."}}]'::jsonb) WITH ORDINALITY AS t(elem, ord)
  ) merged
)) WHERE content_id IN (SELECT id FROM cms_content WHERE slug = 'admin-guide-04-stats-assets') AND metadata::text NOT LIKE '%b-manual-04-a%';
UPDATE cms_content SET metadata = jsonb_set(metadata, '{blocks}', (
  SELECT jsonb_agg(elem ORDER BY ord) FROM (
    SELECT elem, (CASE WHEN elem->>'type' = 'CTA' THEN 1000000 ELSE ord END) AS ord
    FROM jsonb_array_elements(metadata->'blocks') WITH ORDINALITY AS t(elem, ord)
    UNION ALL
    SELECT elem, 500000 + ord FROM jsonb_array_elements('[{"id": "b-manual-05-a", "type": "HEADING", "data": {"text": "화면 구성", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-05-b", "type": "TABLE", "data": {"caption": "콘텐츠 작성 화면 구성", "rows": "영역 | 설명\n사이트 구조 | 소개·공지사항·가이드·FAQ·자료실 등 메뉴 노드를 트리로 보여 줍니다. 항목을 더블 클릭하면 하위 콘텐츠가 조회됩니다.\n콘텐츠 목록 | 선택 노드와 하위 포함 여부, 페이지당 건수, 상세 필터·검색으로 목록을 좁힙니다.\n콘텐츠 제작 | 노드별 콘텐츠 제작 버튼으로 템플릿을 골라 새 콘텐츠를 만듭니다.\n발행신청·발행취소 | 선택한 콘텐츠의 발행과 발행 취소를 신청합니다. 신청은 결재를 거쳐 처리됩니다."}}, {"id": "b-manual-05-c", "type": "HEADING", "data": {"text": "작업 절차", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-05-d", "type": "LIST", "data": {"style": "number", "items": "사이트 구조에서 콘텐츠를 둘 메뉴 노드를 선택합니다.\n콘텐츠 제작을 눌러 템플릿(기본 글·일반 페이지·공지·가이드·FAQ 등)을 고릅니다.\n스튜디오에서 블록 20종으로 본문을 구성하고 제목·슬러그·태그·대표 이미지·SEO/GEO 정보를 등록합니다.\n미리보기로 공개 화면 모습을 확인한 뒤 발행신청을 합니다.\n결재가 승인되면 공개 사이트에 발행됩니다. 진행 상태는 콘텐츠 발행·취소 관리에서 확인합니다."}}, {"id": "b-manual-05-e", "type": "HEADING", "data": {"text": "자주 묻는 질문", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-05-f", "type": "ACCORDION", "data": {"items": "작성 중인 글이 방문자에게 보이나요? | 보이지 않습니다. 결재를 통과해 발행된 리비전만 공개됩니다.\n메뉴 노드를 지우면 콘텐츠도 지워지나요? | 노드 삭제 전에 연결된 콘텐츠를 먼저 확인하세요. 운영 중인 노드는 편집으로 이름·순서를 바꾸는 편이 안전합니다."}}]'::jsonb) WITH ORDINALITY AS t(elem, ord)
  ) merged
)) WHERE slug = 'admin-guide-05-content-contents' AND metadata::text NOT LIKE '%b-manual-05-a%';
UPDATE cms_content_revision SET metadata = jsonb_set(metadata, '{blocks}', (
  SELECT jsonb_agg(elem ORDER BY ord) FROM (
    SELECT elem, (CASE WHEN elem->>'type' = 'CTA' THEN 1000000 ELSE ord END) AS ord
    FROM jsonb_array_elements(metadata->'blocks') WITH ORDINALITY AS t(elem, ord)
    UNION ALL
    SELECT elem, 500000 + ord FROM jsonb_array_elements('[{"id": "b-manual-05-a", "type": "HEADING", "data": {"text": "화면 구성", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-05-b", "type": "TABLE", "data": {"caption": "콘텐츠 작성 화면 구성", "rows": "영역 | 설명\n사이트 구조 | 소개·공지사항·가이드·FAQ·자료실 등 메뉴 노드를 트리로 보여 줍니다. 항목을 더블 클릭하면 하위 콘텐츠가 조회됩니다.\n콘텐츠 목록 | 선택 노드와 하위 포함 여부, 페이지당 건수, 상세 필터·검색으로 목록을 좁힙니다.\n콘텐츠 제작 | 노드별 콘텐츠 제작 버튼으로 템플릿을 골라 새 콘텐츠를 만듭니다.\n발행신청·발행취소 | 선택한 콘텐츠의 발행과 발행 취소를 신청합니다. 신청은 결재를 거쳐 처리됩니다."}}, {"id": "b-manual-05-c", "type": "HEADING", "data": {"text": "작업 절차", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-05-d", "type": "LIST", "data": {"style": "number", "items": "사이트 구조에서 콘텐츠를 둘 메뉴 노드를 선택합니다.\n콘텐츠 제작을 눌러 템플릿(기본 글·일반 페이지·공지·가이드·FAQ 등)을 고릅니다.\n스튜디오에서 블록 20종으로 본문을 구성하고 제목·슬러그·태그·대표 이미지·SEO/GEO 정보를 등록합니다.\n미리보기로 공개 화면 모습을 확인한 뒤 발행신청을 합니다.\n결재가 승인되면 공개 사이트에 발행됩니다. 진행 상태는 콘텐츠 발행·취소 관리에서 확인합니다."}}, {"id": "b-manual-05-e", "type": "HEADING", "data": {"text": "자주 묻는 질문", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-05-f", "type": "ACCORDION", "data": {"items": "작성 중인 글이 방문자에게 보이나요? | 보이지 않습니다. 결재를 통과해 발행된 리비전만 공개됩니다.\n메뉴 노드를 지우면 콘텐츠도 지워지나요? | 노드 삭제 전에 연결된 콘텐츠를 먼저 확인하세요. 운영 중인 노드는 편집으로 이름·순서를 바꾸는 편이 안전합니다."}}]'::jsonb) WITH ORDINALITY AS t(elem, ord)
  ) merged
)) WHERE content_id IN (SELECT id FROM cms_content WHERE slug = 'admin-guide-05-content-contents') AND metadata::text NOT LIKE '%b-manual-05-a%';
UPDATE cms_content SET metadata = jsonb_set(metadata, '{blocks}', (
  SELECT jsonb_agg(elem ORDER BY ord) FROM (
    SELECT elem, (CASE WHEN elem->>'type' = 'CTA' THEN 1000000 ELSE ord END) AS ord
    FROM jsonb_array_elements(metadata->'blocks') WITH ORDINALITY AS t(elem, ord)
    UNION ALL
    SELECT elem, 500000 + ord FROM jsonb_array_elements('[{"id": "b-manual-06-a", "type": "HEADING", "data": {"text": "화면 구성", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-06-b", "type": "TABLE", "data": {"caption": "콘텐츠 분류 관리 화면 구성", "rows": "영역 | 설명\n그룹 | 주제(TOPIC) 같은 분류 그룹을 추가·수정하고 비활성 포함 여부를 정합니다.\n분류 트리 | 루트 분류와 하위 분류, 분류별 연결 건수를 트리로 보여 줍니다.\n연결 콘텐츠 | 선택한 분류에 연결된 콘텐츠를 하위 분류 포함 여부와 함께 조회합니다.\n콘텐츠 맵핑 | 제목·콘텐츠 ID·URL(slug)·연결유무 조건으로 후보를 검색해 연결합니다."}}, {"id": "b-manual-06-c", "type": "HEADING", "data": {"text": "작업 절차", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-06-d", "type": "LIST", "data": {"style": "number", "items": "그룹을 선택하거나 새 그룹을 추가합니다.\n분류 트리에서 추가·하위 추가로 분류를 만들고 순서를 정합니다.\n분류를 선택한 뒤 콘텐츠 검색으로 후보를 찾아 연결합니다.\n연결된 콘텐츠 목록에서 누락이나 중복이 없는지 확인합니다."}}, {"id": "b-manual-06-e", "type": "HEADING", "data": {"text": "자주 묻는 질문", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-06-f", "type": "ACCORDION", "data": {"items": "분류를 비활성화하면 어떻게 되나요? | 비활성 분류는 새 연결 대상에서 빠집니다. 이미 연결된 콘텐츠는 연결 콘텐츠에서 확인해 정리하세요.\n사이트 메뉴와 분류는 무엇이 다른가요? | 메뉴는 방문자가 이동하는 길이고 분류는 콘텐츠를 주제별로 묶는 기준입니다. 둘 다 운영할 수 있습니다."}}]'::jsonb) WITH ORDINALITY AS t(elem, ord)
  ) merged
)) WHERE slug = 'admin-guide-06-content-taxonomy' AND metadata::text NOT LIKE '%b-manual-06-a%';
UPDATE cms_content_revision SET metadata = jsonb_set(metadata, '{blocks}', (
  SELECT jsonb_agg(elem ORDER BY ord) FROM (
    SELECT elem, (CASE WHEN elem->>'type' = 'CTA' THEN 1000000 ELSE ord END) AS ord
    FROM jsonb_array_elements(metadata->'blocks') WITH ORDINALITY AS t(elem, ord)
    UNION ALL
    SELECT elem, 500000 + ord FROM jsonb_array_elements('[{"id": "b-manual-06-a", "type": "HEADING", "data": {"text": "화면 구성", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-06-b", "type": "TABLE", "data": {"caption": "콘텐츠 분류 관리 화면 구성", "rows": "영역 | 설명\n그룹 | 주제(TOPIC) 같은 분류 그룹을 추가·수정하고 비활성 포함 여부를 정합니다.\n분류 트리 | 루트 분류와 하위 분류, 분류별 연결 건수를 트리로 보여 줍니다.\n연결 콘텐츠 | 선택한 분류에 연결된 콘텐츠를 하위 분류 포함 여부와 함께 조회합니다.\n콘텐츠 맵핑 | 제목·콘텐츠 ID·URL(slug)·연결유무 조건으로 후보를 검색해 연결합니다."}}, {"id": "b-manual-06-c", "type": "HEADING", "data": {"text": "작업 절차", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-06-d", "type": "LIST", "data": {"style": "number", "items": "그룹을 선택하거나 새 그룹을 추가합니다.\n분류 트리에서 추가·하위 추가로 분류를 만들고 순서를 정합니다.\n분류를 선택한 뒤 콘텐츠 검색으로 후보를 찾아 연결합니다.\n연결된 콘텐츠 목록에서 누락이나 중복이 없는지 확인합니다."}}, {"id": "b-manual-06-e", "type": "HEADING", "data": {"text": "자주 묻는 질문", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-06-f", "type": "ACCORDION", "data": {"items": "분류를 비활성화하면 어떻게 되나요? | 비활성 분류는 새 연결 대상에서 빠집니다. 이미 연결된 콘텐츠는 연결 콘텐츠에서 확인해 정리하세요.\n사이트 메뉴와 분류는 무엇이 다른가요? | 메뉴는 방문자가 이동하는 길이고 분류는 콘텐츠를 주제별로 묶는 기준입니다. 둘 다 운영할 수 있습니다."}}]'::jsonb) WITH ORDINALITY AS t(elem, ord)
  ) merged
)) WHERE content_id IN (SELECT id FROM cms_content WHERE slug = 'admin-guide-06-content-taxonomy') AND metadata::text NOT LIKE '%b-manual-06-a%';
UPDATE cms_content SET metadata = jsonb_set(metadata, '{blocks}', (
  SELECT jsonb_agg(elem ORDER BY ord) FROM (
    SELECT elem, (CASE WHEN elem->>'type' = 'CTA' THEN 1000000 ELSE ord END) AS ord
    FROM jsonb_array_elements(metadata->'blocks') WITH ORDINALITY AS t(elem, ord)
    UNION ALL
    SELECT elem, 500000 + ord FROM jsonb_array_elements('[{"id": "b-manual-07-a", "type": "HEADING", "data": {"text": "화면 구성", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-07-b", "type": "TABLE", "data": {"caption": "콘텐츠 유형 관리 화면 구성", "rows": "영역 | 설명\n유형 목록 | 전체·활성·비활성·초안 상태와 최신 수정순 정렬로 유형을 조회합니다.\n유형 카드 | 설명, 블록 구성 개수와 블록 종류, 템플릿 기반으로 제작된 건수를 보여 줍니다.\n콘텐츠 유형 추가 | 새 유형을 만들어 블록 구성과 기본값을 정합니다."}}, {"id": "b-manual-07-c", "type": "HEADING", "data": {"text": "작업 절차", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-07-d", "type": "LIST", "data": {"style": "number", "items": "목록에서 유형을 골라 블록 구성과 제작 건수를 확인합니다.\n새 서식이 필요하면 콘텐츠 유형 추가에서 블록을 쌓아 템플릿을 만듭니다.\n사용하지 않는 유형은 비활성으로 바꿔 작성 화면 선택지에서 제외합니다.\n변경 후 콘텐츠 작성에서 새 콘텐츠를 만들어 서식이 의도대로 열리는지 확인합니다."}}, {"id": "b-manual-07-e", "type": "HEADING", "data": {"text": "자주 묻는 질문", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-07-f", "type": "ACCORDION", "data": {"items": "유형을 바꾸면 기존 콘텐츠도 바뀌나요? | 기존 콘텐츠 본문은 그대로입니다. 유형 변경은 이후 작성과 표시 기준에 영향을 주므로 제작 건수를 먼저 확인하세요.\n초안 유형이 작성 화면에 보이나요? | 활성 유형만 작성 선택지에 나옵니다. 준비가 끝나면 활성으로 전환하세요."}}]'::jsonb) WITH ORDINALITY AS t(elem, ord)
  ) merged
)) WHERE slug = 'admin-guide-07-content-types' AND metadata::text NOT LIKE '%b-manual-07-a%';
UPDATE cms_content_revision SET metadata = jsonb_set(metadata, '{blocks}', (
  SELECT jsonb_agg(elem ORDER BY ord) FROM (
    SELECT elem, (CASE WHEN elem->>'type' = 'CTA' THEN 1000000 ELSE ord END) AS ord
    FROM jsonb_array_elements(metadata->'blocks') WITH ORDINALITY AS t(elem, ord)
    UNION ALL
    SELECT elem, 500000 + ord FROM jsonb_array_elements('[{"id": "b-manual-07-a", "type": "HEADING", "data": {"text": "화면 구성", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-07-b", "type": "TABLE", "data": {"caption": "콘텐츠 유형 관리 화면 구성", "rows": "영역 | 설명\n유형 목록 | 전체·활성·비활성·초안 상태와 최신 수정순 정렬로 유형을 조회합니다.\n유형 카드 | 설명, 블록 구성 개수와 블록 종류, 템플릿 기반으로 제작된 건수를 보여 줍니다.\n콘텐츠 유형 추가 | 새 유형을 만들어 블록 구성과 기본값을 정합니다."}}, {"id": "b-manual-07-c", "type": "HEADING", "data": {"text": "작업 절차", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-07-d", "type": "LIST", "data": {"style": "number", "items": "목록에서 유형을 골라 블록 구성과 제작 건수를 확인합니다.\n새 서식이 필요하면 콘텐츠 유형 추가에서 블록을 쌓아 템플릿을 만듭니다.\n사용하지 않는 유형은 비활성으로 바꿔 작성 화면 선택지에서 제외합니다.\n변경 후 콘텐츠 작성에서 새 콘텐츠를 만들어 서식이 의도대로 열리는지 확인합니다."}}, {"id": "b-manual-07-e", "type": "HEADING", "data": {"text": "자주 묻는 질문", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-07-f", "type": "ACCORDION", "data": {"items": "유형을 바꾸면 기존 콘텐츠도 바뀌나요? | 기존 콘텐츠 본문은 그대로입니다. 유형 변경은 이후 작성과 표시 기준에 영향을 주므로 제작 건수를 먼저 확인하세요.\n초안 유형이 작성 화면에 보이나요? | 활성 유형만 작성 선택지에 나옵니다. 준비가 끝나면 활성으로 전환하세요."}}]'::jsonb) WITH ORDINALITY AS t(elem, ord)
  ) merged
)) WHERE content_id IN (SELECT id FROM cms_content WHERE slug = 'admin-guide-07-content-types') AND metadata::text NOT LIKE '%b-manual-07-a%';
UPDATE cms_content SET metadata = jsonb_set(metadata, '{blocks}', (
  SELECT jsonb_agg(elem ORDER BY ord) FROM (
    SELECT elem, (CASE WHEN elem->>'type' = 'CTA' THEN 1000000 ELSE ord END) AS ord
    FROM jsonb_array_elements(metadata->'blocks') WITH ORDINALITY AS t(elem, ord)
    UNION ALL
    SELECT elem, 500000 + ord FROM jsonb_array_elements('[{"id": "b-manual-08-a", "type": "HEADING", "data": {"text": "화면 구성", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-08-b", "type": "TABLE", "data": {"caption": "콘텐츠 발행·취소 관리 화면 구성", "rows": "영역 | 설명\n상태 요약 | 전체·접수·결재중·승인·반려·요청취소·처리중·완료·실패 건수를 보여 줍니다.\n검색 조건 | 상태·기간 등 조건을 펼쳐 신청 목록을 좁힙니다.\n신청 목록 | 요청 ID·유형·우선순위·상태·콘텐츠 제목·요청자·승인자·결재 단계·대상 건수·요청/예약 시각을 보여 줍니다."}}, {"id": "b-manual-08-c", "type": "HEADING", "data": {"text": "작업 절차", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-08-d", "type": "LIST", "data": {"style": "number", "items": "상태 요약에서 결재중·실패 건수를 먼저 확인합니다.\n신청을 열어 변경 내용을 비교하고 승인 또는 반려합니다. 반려할 때는 사유를 남깁니다.\n승인 뒤 처리중에서 완료로 바뀌는지 확인하고 공개 화면에서 반영 결과를 봅니다.\n실패 건은 사유를 확인해 재신청하거나 캐시·검색 운영 상태를 점검합니다."}}, {"id": "b-manual-08-e", "type": "HEADING", "data": {"text": "자주 묻는 질문", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-08-f", "type": "ACCORDION", "data": {"items": "내가 쓴 글을 내가 승인할 수 있나요? | 자기 승인 방지 정책이 켜져 있으면 본인 승인이 막힙니다. 단일 관리자 환경에서는 정책 설정으로 예외를 켤 수 있습니다.\n예약 발행은 어디서 보나요? | 신청 목록의 예약 시각에서 확인합니다. 예약 시각이 되면 배포 파이프라인이 발행합니다."}}]'::jsonb) WITH ORDINALITY AS t(elem, ord)
  ) merged
)) WHERE slug = 'admin-guide-08-content-deploy' AND metadata::text NOT LIKE '%b-manual-08-a%';
UPDATE cms_content_revision SET metadata = jsonb_set(metadata, '{blocks}', (
  SELECT jsonb_agg(elem ORDER BY ord) FROM (
    SELECT elem, (CASE WHEN elem->>'type' = 'CTA' THEN 1000000 ELSE ord END) AS ord
    FROM jsonb_array_elements(metadata->'blocks') WITH ORDINALITY AS t(elem, ord)
    UNION ALL
    SELECT elem, 500000 + ord FROM jsonb_array_elements('[{"id": "b-manual-08-a", "type": "HEADING", "data": {"text": "화면 구성", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-08-b", "type": "TABLE", "data": {"caption": "콘텐츠 발행·취소 관리 화면 구성", "rows": "영역 | 설명\n상태 요약 | 전체·접수·결재중·승인·반려·요청취소·처리중·완료·실패 건수를 보여 줍니다.\n검색 조건 | 상태·기간 등 조건을 펼쳐 신청 목록을 좁힙니다.\n신청 목록 | 요청 ID·유형·우선순위·상태·콘텐츠 제목·요청자·승인자·결재 단계·대상 건수·요청/예약 시각을 보여 줍니다."}}, {"id": "b-manual-08-c", "type": "HEADING", "data": {"text": "작업 절차", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-08-d", "type": "LIST", "data": {"style": "number", "items": "상태 요약에서 결재중·실패 건수를 먼저 확인합니다.\n신청을 열어 변경 내용을 비교하고 승인 또는 반려합니다. 반려할 때는 사유를 남깁니다.\n승인 뒤 처리중에서 완료로 바뀌는지 확인하고 공개 화면에서 반영 결과를 봅니다.\n실패 건은 사유를 확인해 재신청하거나 캐시·검색 운영 상태를 점검합니다."}}, {"id": "b-manual-08-e", "type": "HEADING", "data": {"text": "자주 묻는 질문", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-08-f", "type": "ACCORDION", "data": {"items": "내가 쓴 글을 내가 승인할 수 있나요? | 자기 승인 방지 정책이 켜져 있으면 본인 승인이 막힙니다. 단일 관리자 환경에서는 정책 설정으로 예외를 켤 수 있습니다.\n예약 발행은 어디서 보나요? | 신청 목록의 예약 시각에서 확인합니다. 예약 시각이 되면 배포 파이프라인이 발행합니다."}}]'::jsonb) WITH ORDINALITY AS t(elem, ord)
  ) merged
)) WHERE content_id IN (SELECT id FROM cms_content WHERE slug = 'admin-guide-08-content-deploy') AND metadata::text NOT LIKE '%b-manual-08-a%';
UPDATE cms_content SET metadata = jsonb_set(metadata, '{blocks}', (
  SELECT jsonb_agg(elem ORDER BY ord) FROM (
    SELECT elem, (CASE WHEN elem->>'type' = 'CTA' THEN 1000000 ELSE ord END) AS ord
    FROM jsonb_array_elements(metadata->'blocks') WITH ORDINALITY AS t(elem, ord)
    UNION ALL
    SELECT elem, 500000 + ord FROM jsonb_array_elements('[{"id": "b-manual-09-a", "type": "HEADING", "data": {"text": "화면 구성", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-09-b", "type": "TABLE", "data": {"caption": "결재라인 설정 화면 구성", "rows": "영역 | 설명\n나의 결재 라인 | 콘텐츠 화면에서 발행 요청·발행 취소 시 현재 설정을 기반으로 결재 대상이 지정됩니다.\n단계 설정 | 단계 추가와 단계별 규칙(1명 승인 ANY 등)을 정합니다.\n결재자 | 단계마다 결재자를 추가·삭제합니다."}}, {"id": "b-manual-09-c", "type": "HEADING", "data": {"text": "작업 절차", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-09-d", "type": "LIST", "data": {"style": "number", "items": "단계 추가으로 결재 단계를 만듭니다.\n단계마다 규칙을 고르고 결재자를 추가합니다.\n저장한 뒤 테스트 콘텐츠로 발행 신청을 해 결재 대상이 의도대로 지정되는지 확인합니다.\n담당자가 바뀌면 결재자를 교체하고 진행 중인 신청에 영향이 없는지 확인합니다."}}, {"id": "b-manual-09-e", "type": "HEADING", "data": {"text": "자주 묻는 질문", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-09-f", "type": "ACCORDION", "data": {"items": "결재자가 한 명뿐이면 어떻게 되나요? | 자기 승인 방지가 켜져 있으면 본인 신청을 승인할 사람이 없어 발행이 막힙니다. 두 번째 결재자를 두거나 단일 관리자 예외 정책을 켜세요.\n결재 중 라인을 바꾸면 진행 중인 신청은요? | 이미 접수된 신청은 접수 시점 기준으로 처리되는지 확인하고, 급하면 신청을 취소한 뒤 다시 신청하세요."}}]'::jsonb) WITH ORDINALITY AS t(elem, ord)
  ) merged
)) WHERE slug = 'admin-guide-09-content-approvers' AND metadata::text NOT LIKE '%b-manual-09-a%';
UPDATE cms_content_revision SET metadata = jsonb_set(metadata, '{blocks}', (
  SELECT jsonb_agg(elem ORDER BY ord) FROM (
    SELECT elem, (CASE WHEN elem->>'type' = 'CTA' THEN 1000000 ELSE ord END) AS ord
    FROM jsonb_array_elements(metadata->'blocks') WITH ORDINALITY AS t(elem, ord)
    UNION ALL
    SELECT elem, 500000 + ord FROM jsonb_array_elements('[{"id": "b-manual-09-a", "type": "HEADING", "data": {"text": "화면 구성", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-09-b", "type": "TABLE", "data": {"caption": "결재라인 설정 화면 구성", "rows": "영역 | 설명\n나의 결재 라인 | 콘텐츠 화면에서 발행 요청·발행 취소 시 현재 설정을 기반으로 결재 대상이 지정됩니다.\n단계 설정 | 단계 추가와 단계별 규칙(1명 승인 ANY 등)을 정합니다.\n결재자 | 단계마다 결재자를 추가·삭제합니다."}}, {"id": "b-manual-09-c", "type": "HEADING", "data": {"text": "작업 절차", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-09-d", "type": "LIST", "data": {"style": "number", "items": "단계 추가으로 결재 단계를 만듭니다.\n단계마다 규칙을 고르고 결재자를 추가합니다.\n저장한 뒤 테스트 콘텐츠로 발행 신청을 해 결재 대상이 의도대로 지정되는지 확인합니다.\n담당자가 바뀌면 결재자를 교체하고 진행 중인 신청에 영향이 없는지 확인합니다."}}, {"id": "b-manual-09-e", "type": "HEADING", "data": {"text": "자주 묻는 질문", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-09-f", "type": "ACCORDION", "data": {"items": "결재자가 한 명뿐이면 어떻게 되나요? | 자기 승인 방지가 켜져 있으면 본인 신청을 승인할 사람이 없어 발행이 막힙니다. 두 번째 결재자를 두거나 단일 관리자 예외 정책을 켜세요.\n결재 중 라인을 바꾸면 진행 중인 신청은요? | 이미 접수된 신청은 접수 시점 기준으로 처리되는지 확인하고, 급하면 신청을 취소한 뒤 다시 신청하세요."}}]'::jsonb) WITH ORDINALITY AS t(elem, ord)
  ) merged
)) WHERE content_id IN (SELECT id FROM cms_content WHERE slug = 'admin-guide-09-content-approvers') AND metadata::text NOT LIKE '%b-manual-09-a%';
UPDATE cms_content SET metadata = jsonb_set(metadata, '{blocks}', (
  SELECT jsonb_agg(elem ORDER BY ord) FROM (
    SELECT elem, (CASE WHEN elem->>'type' = 'CTA' THEN 1000000 ELSE ord END) AS ord
    FROM jsonb_array_elements(metadata->'blocks') WITH ORDINALITY AS t(elem, ord)
    UNION ALL
    SELECT elem, 500000 + ord FROM jsonb_array_elements('[{"id": "b-manual-10-a", "type": "HEADING", "data": {"text": "화면 구성", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-10-b", "type": "TABLE", "data": {"caption": "자산 조회 화면 구성", "rows": "영역 | 설명\n검색 조건 | 저장소(그룹)와 조건을 펼쳐 자산을 좁힙니다.\n자산 카드 | 문서·CSV·파일 등 유형, 등록일, 승인 상태, 제목, 용량을 카드로 보여 줍니다.\n등록 | 새 자산을 업로드하고 제목·분류·대체 텍스트 같은 정보를 등록합니다.\n선택 액션 | 카드를 클릭하거나 드래그로 영역을 지정하고 Ctrl+클릭으로 여러 개를 골라 상단 액션에서 세부 정보를 엽니다."}}, {"id": "b-manual-10-c", "type": "HEADING", "data": {"text": "작업 절차", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-10-d", "type": "LIST", "data": {"style": "number", "items": "등록으로 파일을 올리고 제목·분류·대체 텍스트를 채웁니다.\n검색 조건으로 자산을 찾아 카드에서 승인 상태와 용량을 확인합니다.\n콘텐츠 작성에서 자산 블록·이미지 블록에 연결해 재사용합니다.\n더 쓰지 않는 자산은 삭제해 삭제 관리로 보내고, 복구가 필요하면 그곳에서 되돌립니다."}}, {"id": "b-manual-10-e", "type": "HEADING", "data": {"text": "자주 묻는 질문", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-10-f", "type": "ACCORDION", "data": {"items": "외부 이미지 주소를 그대로 써도 되나요? | 원본이 사라지면 깨진 이미지가 됩니다. 자산으로 등록해 자체 저장소에서 참조하세요.\n대체 텍스트는 왜 필요한가요? | 이미지를 보지 못하는 독자와 검색 엔진이 내용을 이해하는 기준입니다. 등록할 때 함께 채우세요."}}]'::jsonb) WITH ORDINALITY AS t(elem, ord)
  ) merged
)) WHERE slug = 'admin-guide-10-assets-list' AND metadata::text NOT LIKE '%b-manual-10-a%';
UPDATE cms_content_revision SET metadata = jsonb_set(metadata, '{blocks}', (
  SELECT jsonb_agg(elem ORDER BY ord) FROM (
    SELECT elem, (CASE WHEN elem->>'type' = 'CTA' THEN 1000000 ELSE ord END) AS ord
    FROM jsonb_array_elements(metadata->'blocks') WITH ORDINALITY AS t(elem, ord)
    UNION ALL
    SELECT elem, 500000 + ord FROM jsonb_array_elements('[{"id": "b-manual-10-a", "type": "HEADING", "data": {"text": "화면 구성", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-10-b", "type": "TABLE", "data": {"caption": "자산 조회 화면 구성", "rows": "영역 | 설명\n검색 조건 | 저장소(그룹)와 조건을 펼쳐 자산을 좁힙니다.\n자산 카드 | 문서·CSV·파일 등 유형, 등록일, 승인 상태, 제목, 용량을 카드로 보여 줍니다.\n등록 | 새 자산을 업로드하고 제목·분류·대체 텍스트 같은 정보를 등록합니다.\n선택 액션 | 카드를 클릭하거나 드래그로 영역을 지정하고 Ctrl+클릭으로 여러 개를 골라 상단 액션에서 세부 정보를 엽니다."}}, {"id": "b-manual-10-c", "type": "HEADING", "data": {"text": "작업 절차", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-10-d", "type": "LIST", "data": {"style": "number", "items": "등록으로 파일을 올리고 제목·분류·대체 텍스트를 채웁니다.\n검색 조건으로 자산을 찾아 카드에서 승인 상태와 용량을 확인합니다.\n콘텐츠 작성에서 자산 블록·이미지 블록에 연결해 재사용합니다.\n더 쓰지 않는 자산은 삭제해 삭제 관리로 보내고, 복구가 필요하면 그곳에서 되돌립니다."}}, {"id": "b-manual-10-e", "type": "HEADING", "data": {"text": "자주 묻는 질문", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-10-f", "type": "ACCORDION", "data": {"items": "외부 이미지 주소를 그대로 써도 되나요? | 원본이 사라지면 깨진 이미지가 됩니다. 자산으로 등록해 자체 저장소에서 참조하세요.\n대체 텍스트는 왜 필요한가요? | 이미지를 보지 못하는 독자와 검색 엔진이 내용을 이해하는 기준입니다. 등록할 때 함께 채우세요."}}]'::jsonb) WITH ORDINALITY AS t(elem, ord)
  ) merged
)) WHERE content_id IN (SELECT id FROM cms_content WHERE slug = 'admin-guide-10-assets-list') AND metadata::text NOT LIKE '%b-manual-10-a%';
UPDATE cms_content SET metadata = jsonb_set(metadata, '{blocks}', (
  SELECT jsonb_agg(elem ORDER BY ord) FROM (
    SELECT elem, (CASE WHEN elem->>'type' = 'CTA' THEN 1000000 ELSE ord END) AS ord
    FROM jsonb_array_elements(metadata->'blocks') WITH ORDINALITY AS t(elem, ord)
    UNION ALL
    SELECT elem, 500000 + ord FROM jsonb_array_elements('[{"id": "b-manual-11-a", "type": "HEADING", "data": {"text": "화면 구성", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-11-b", "type": "TABLE", "data": {"caption": "삭제 관리 화면 구성", "rows": "영역 | 설명\n검색 | 파일명 등 조건으로 삭제된 자산을 찾습니다.\n삭제 목록 | ID·파일명·제목·삭제일시와 액션을 표로 보여 줍니다.\n복구·영구 삭제 | 자산별로 복구하거나 영구 삭제합니다. 휴지통이 비어 있으면 안내가 표시됩니다."}}, {"id": "b-manual-11-c", "type": "HEADING", "data": {"text": "작업 절차", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-11-d", "type": "LIST", "data": {"style": "number", "items": "검색으로 대상 자산을 찾습니다.\n잘못 지운 자산은 복구해 자산 조회로 되돌립니다.\n더 이상 필요 없고 콘텐츠에서도 쓰지 않는 자산만 영구 삭제합니다.\n영구 삭제 전에 해당 자산을 참조한 콘텐츠가 없는지 확인합니다."}}, {"id": "b-manual-11-e", "type": "HEADING", "data": {"text": "자주 묻는 질문", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-11-f", "type": "ACCORDION", "data": {"items": "영구 삭제한 자산을 되돌릴 수 있나요? | 되돌릴 수 없습니다. 복구 가능성이 조금이라도 있으면 휴지통에 남겨 두세요.\n삭제한 자산이 공개 화면에서 깨져 보입니다. | 콘텐츠가 삭제 자산을 참조하고 있을 수 있습니다. 자산을 복구하거나 콘텐츠의 참조를 교체하세요."}}]'::jsonb) WITH ORDINALITY AS t(elem, ord)
  ) merged
)) WHERE slug = 'admin-guide-11-assets-trash' AND metadata::text NOT LIKE '%b-manual-11-a%';
UPDATE cms_content_revision SET metadata = jsonb_set(metadata, '{blocks}', (
  SELECT jsonb_agg(elem ORDER BY ord) FROM (
    SELECT elem, (CASE WHEN elem->>'type' = 'CTA' THEN 1000000 ELSE ord END) AS ord
    FROM jsonb_array_elements(metadata->'blocks') WITH ORDINALITY AS t(elem, ord)
    UNION ALL
    SELECT elem, 500000 + ord FROM jsonb_array_elements('[{"id": "b-manual-11-a", "type": "HEADING", "data": {"text": "화면 구성", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-11-b", "type": "TABLE", "data": {"caption": "삭제 관리 화면 구성", "rows": "영역 | 설명\n검색 | 파일명 등 조건으로 삭제된 자산을 찾습니다.\n삭제 목록 | ID·파일명·제목·삭제일시와 액션을 표로 보여 줍니다.\n복구·영구 삭제 | 자산별로 복구하거나 영구 삭제합니다. 휴지통이 비어 있으면 안내가 표시됩니다."}}, {"id": "b-manual-11-c", "type": "HEADING", "data": {"text": "작업 절차", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-11-d", "type": "LIST", "data": {"style": "number", "items": "검색으로 대상 자산을 찾습니다.\n잘못 지운 자산은 복구해 자산 조회로 되돌립니다.\n더 이상 필요 없고 콘텐츠에서도 쓰지 않는 자산만 영구 삭제합니다.\n영구 삭제 전에 해당 자산을 참조한 콘텐츠가 없는지 확인합니다."}}, {"id": "b-manual-11-e", "type": "HEADING", "data": {"text": "자주 묻는 질문", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-11-f", "type": "ACCORDION", "data": {"items": "영구 삭제한 자산을 되돌릴 수 있나요? | 되돌릴 수 없습니다. 복구 가능성이 조금이라도 있으면 휴지통에 남겨 두세요.\n삭제한 자산이 공개 화면에서 깨져 보입니다. | 콘텐츠가 삭제 자산을 참조하고 있을 수 있습니다. 자산을 복구하거나 콘텐츠의 참조를 교체하세요."}}]'::jsonb) WITH ORDINALITY AS t(elem, ord)
  ) merged
)) WHERE content_id IN (SELECT id FROM cms_content WHERE slug = 'admin-guide-11-assets-trash') AND metadata::text NOT LIKE '%b-manual-11-a%';
UPDATE cms_content SET metadata = jsonb_set(metadata, '{blocks}', (
  SELECT jsonb_agg(elem ORDER BY ord) FROM (
    SELECT elem, (CASE WHEN elem->>'type' = 'CTA' THEN 1000000 ELSE ord END) AS ord
    FROM jsonb_array_elements(metadata->'blocks') WITH ORDINALITY AS t(elem, ord)
    UNION ALL
    SELECT elem, 500000 + ord FROM jsonb_array_elements('[{"id": "b-manual-12-a", "type": "HEADING", "data": {"text": "화면 구성", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-12-b", "type": "TABLE", "data": {"caption": "자산 분류 관리 화면 구성", "rows": "영역 | 설명\n검색 조건 | 분류명·코드 등 조건으로 목록을 좁힙니다.\n분류 목록 | 분류명·분류 코드·설명·정렬순서·연결 자산 수·사용 여부·수정일시를 보여 줍니다.\n등록 | 새 분류를 만들어 자산 등록 시 선택지로 제공합니다."}}, {"id": "b-manual-12-c", "type": "HEADING", "data": {"text": "작업 절차", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-12-d", "type": "LIST", "data": {"style": "number", "items": "등록으로 분류명·코드·설명·정렬순서를 정해 분류를 만듭니다.\n자산 조회에서 자산을 등록할 때 분류를 지정합니다.\n연결 자산 수를 보고 비어 있는 분류나 몰린 분류를 정리합니다.\n쓰지 않는 분류는 사용 여부를 꺼서 선택지에서 제외합니다."}}, {"id": "b-manual-12-e", "type": "HEADING", "data": {"text": "자주 묻는 질문", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-12-f", "type": "ACCORDION", "data": {"items": "분류 코드를 바꿔도 되나요? | 코드는 연동 기준이 될 수 있어 운영 중 변경은 피하세요. 새 분류를 만들어 자산을 옮기는 편이 안전합니다.\n분류를 지우면 자산도 지워지나요? | 연결 자산 수를 먼저 확인하세요. 자산이 연결된 분류는 사용 여부만 끄는 것을 권장합니다."}}]'::jsonb) WITH ORDINALITY AS t(elem, ord)
  ) merged
)) WHERE slug = 'admin-guide-12-assets-categories-manage' AND metadata::text NOT LIKE '%b-manual-12-a%';
UPDATE cms_content_revision SET metadata = jsonb_set(metadata, '{blocks}', (
  SELECT jsonb_agg(elem ORDER BY ord) FROM (
    SELECT elem, (CASE WHEN elem->>'type' = 'CTA' THEN 1000000 ELSE ord END) AS ord
    FROM jsonb_array_elements(metadata->'blocks') WITH ORDINALITY AS t(elem, ord)
    UNION ALL
    SELECT elem, 500000 + ord FROM jsonb_array_elements('[{"id": "b-manual-12-a", "type": "HEADING", "data": {"text": "화면 구성", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-12-b", "type": "TABLE", "data": {"caption": "자산 분류 관리 화면 구성", "rows": "영역 | 설명\n검색 조건 | 분류명·코드 등 조건으로 목록을 좁힙니다.\n분류 목록 | 분류명·분류 코드·설명·정렬순서·연결 자산 수·사용 여부·수정일시를 보여 줍니다.\n등록 | 새 분류를 만들어 자산 등록 시 선택지로 제공합니다."}}, {"id": "b-manual-12-c", "type": "HEADING", "data": {"text": "작업 절차", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-12-d", "type": "LIST", "data": {"style": "number", "items": "등록으로 분류명·코드·설명·정렬순서를 정해 분류를 만듭니다.\n자산 조회에서 자산을 등록할 때 분류를 지정합니다.\n연결 자산 수를 보고 비어 있는 분류나 몰린 분류를 정리합니다.\n쓰지 않는 분류는 사용 여부를 꺼서 선택지에서 제외합니다."}}, {"id": "b-manual-12-e", "type": "HEADING", "data": {"text": "자주 묻는 질문", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-12-f", "type": "ACCORDION", "data": {"items": "분류 코드를 바꿔도 되나요? | 코드는 연동 기준이 될 수 있어 운영 중 변경은 피하세요. 새 분류를 만들어 자산을 옮기는 편이 안전합니다.\n분류를 지우면 자산도 지워지나요? | 연결 자산 수를 먼저 확인하세요. 자산이 연결된 분류는 사용 여부만 끄는 것을 권장합니다."}}]'::jsonb) WITH ORDINALITY AS t(elem, ord)
  ) merged
)) WHERE content_id IN (SELECT id FROM cms_content WHERE slug = 'admin-guide-12-assets-categories-manage') AND metadata::text NOT LIKE '%b-manual-12-a%';
UPDATE cms_content SET metadata = jsonb_set(metadata, '{blocks}', (
  SELECT jsonb_agg(elem ORDER BY ord) FROM (
    SELECT elem, (CASE WHEN elem->>'type' = 'CTA' THEN 1000000 ELSE ord END) AS ord
    FROM jsonb_array_elements(metadata->'blocks') WITH ORDINALITY AS t(elem, ord)
    UNION ALL
    SELECT elem, 500000 + ord FROM jsonb_array_elements('[{"id": "b-manual-13-a", "type": "HEADING", "data": {"text": "화면 구성", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-13-b", "type": "TABLE", "data": {"caption": "게시물 관리 화면 구성", "rows": "영역 | 설명\n검색 조건 | 그룹·상태 등 조건을 펼쳐 게시물을 좁힙니다.\n게시물 목록 | 제목·그룹·상태·조회수를 표로 보여 줍니다.\n그룹 등록·수정 | 게시물 그룹을 만들고 이름을 바꿉니다.\n등록 | 새 게시물을 등록하고 본문·노출 기간·태그·작성자를 연결합니다."}}, {"id": "b-manual-13-c", "type": "HEADING", "data": {"text": "작업 절차", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-13-d", "type": "LIST", "data": {"style": "number", "items": "그룹을 선택하거나 그룹 등록으로 새 그룹을 만듭니다.\n등록에서 제목과 본문을 쓰고 상태를 발행으로 정합니다.\n태그와 작성자를 연결해 검색과 저자 표시가 이어지게 합니다.\n노출 기간이 있는 게시물은 시작·종료 시각을 정하고 목록에서 상태를 확인합니다."}}, {"id": "b-manual-13-e", "type": "HEADING", "data": {"text": "자주 묻는 질문", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-13-f", "type": "ACCORDION", "data": {"items": "게시물과 콘텐츠는 무엇이 다른가요? | 게시물은 그룹 단위로 빠르게 운영하는 글 묶음이고, 콘텐츠는 메뉴 노드와 결재·발행 흐름을 타는 페이지입니다. 목적에 맞게 나눠 쓰세요.\n게시물이 목록에 안 보입니다. | 검색 조건의 그룹·상태 필터를 초기화하고 상태가 발행인지 확인하세요."}}]'::jsonb) WITH ORDINALITY AS t(elem, ord)
  ) merged
)) WHERE slug = 'admin-guide-13-site-posts' AND metadata::text NOT LIKE '%b-manual-13-a%';
UPDATE cms_content_revision SET metadata = jsonb_set(metadata, '{blocks}', (
  SELECT jsonb_agg(elem ORDER BY ord) FROM (
    SELECT elem, (CASE WHEN elem->>'type' = 'CTA' THEN 1000000 ELSE ord END) AS ord
    FROM jsonb_array_elements(metadata->'blocks') WITH ORDINALITY AS t(elem, ord)
    UNION ALL
    SELECT elem, 500000 + ord FROM jsonb_array_elements('[{"id": "b-manual-13-a", "type": "HEADING", "data": {"text": "화면 구성", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-13-b", "type": "TABLE", "data": {"caption": "게시물 관리 화면 구성", "rows": "영역 | 설명\n검색 조건 | 그룹·상태 등 조건을 펼쳐 게시물을 좁힙니다.\n게시물 목록 | 제목·그룹·상태·조회수를 표로 보여 줍니다.\n그룹 등록·수정 | 게시물 그룹을 만들고 이름을 바꿉니다.\n등록 | 새 게시물을 등록하고 본문·노출 기간·태그·작성자를 연결합니다."}}, {"id": "b-manual-13-c", "type": "HEADING", "data": {"text": "작업 절차", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-13-d", "type": "LIST", "data": {"style": "number", "items": "그룹을 선택하거나 그룹 등록으로 새 그룹을 만듭니다.\n등록에서 제목과 본문을 쓰고 상태를 발행으로 정합니다.\n태그와 작성자를 연결해 검색과 저자 표시가 이어지게 합니다.\n노출 기간이 있는 게시물은 시작·종료 시각을 정하고 목록에서 상태를 확인합니다."}}, {"id": "b-manual-13-e", "type": "HEADING", "data": {"text": "자주 묻는 질문", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-13-f", "type": "ACCORDION", "data": {"items": "게시물과 콘텐츠는 무엇이 다른가요? | 게시물은 그룹 단위로 빠르게 운영하는 글 묶음이고, 콘텐츠는 메뉴 노드와 결재·발행 흐름을 타는 페이지입니다. 목적에 맞게 나눠 쓰세요.\n게시물이 목록에 안 보입니다. | 검색 조건의 그룹·상태 필터를 초기화하고 상태가 발행인지 확인하세요."}}]'::jsonb) WITH ORDINALITY AS t(elem, ord)
  ) merged
)) WHERE content_id IN (SELECT id FROM cms_content WHERE slug = 'admin-guide-13-site-posts') AND metadata::text NOT LIKE '%b-manual-13-a%';
UPDATE cms_content SET metadata = jsonb_set(metadata, '{blocks}', (
  SELECT jsonb_agg(elem ORDER BY ord) FROM (
    SELECT elem, (CASE WHEN elem->>'type' = 'CTA' THEN 1000000 ELSE ord END) AS ord
    FROM jsonb_array_elements(metadata->'blocks') WITH ORDINALITY AS t(elem, ord)
    UNION ALL
    SELECT elem, 500000 + ord FROM jsonb_array_elements('[{"id": "b-manual-14-a", "type": "HEADING", "data": {"text": "화면 구성", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-14-b", "type": "TABLE", "data": {"caption": "팝업 관리 화면 구성", "rows": "영역 | 설명\n검색 조건 | 제목·사용 여부 등 조건으로 팝업을 좁힙니다.\n팝업 목록 | 제목·노출 채널·대상 경로·본문 형태·다시보지않기 정책·지정 기간·우선순위·사용 여부를 보여 줍니다.\n등록 | 새 팝업을 만들고 본문·이미지·링크·노출 조건을 정합니다."}}, {"id": "b-manual-14-c", "type": "HEADING", "data": {"text": "작업 절차", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-14-d", "type": "LIST", "data": {"style": "number", "items": "등록에서 제목과 본문을 쓰고 대상 경로를 정합니다. 전체 화면이면 루트 경로를 씁니다.\n다시보지않기 정책과 지정 기간, 우선순위를 정합니다. 여러 팝업이 겹치면 우선순위가 높은 것부터 보입니다.\n사용 여부를 켜고 공개 화면에서 실제로 뜨는지 확인합니다.\n행사가 끝나면 사용 여부를 꺼서 내립니다. 삭제보다 끄기가 기록 보존에 유리합니다."}}, {"id": "b-manual-14-e", "type": "HEADING", "data": {"text": "자주 묻는 질문", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-14-f", "type": "ACCORDION", "data": {"items": "팝업이 안 뜹니다. | 사용 여부, 대상 경로, 다시보지않기 정책으로 이미 닫은 상태인지 확인하세요. 브라우저 저장소를 지우면 다시 확인할 수 있습니다.\n팝업이 너무 자주 뜹니다. | 다시보지않기 기간을 늘리고 우선순위를 조정해 한 번에 하나만 보이게 하세요."}}]'::jsonb) WITH ORDINALITY AS t(elem, ord)
  ) merged
)) WHERE slug = 'admin-guide-14-site-popups' AND metadata::text NOT LIKE '%b-manual-14-a%';
UPDATE cms_content_revision SET metadata = jsonb_set(metadata, '{blocks}', (
  SELECT jsonb_agg(elem ORDER BY ord) FROM (
    SELECT elem, (CASE WHEN elem->>'type' = 'CTA' THEN 1000000 ELSE ord END) AS ord
    FROM jsonb_array_elements(metadata->'blocks') WITH ORDINALITY AS t(elem, ord)
    UNION ALL
    SELECT elem, 500000 + ord FROM jsonb_array_elements('[{"id": "b-manual-14-a", "type": "HEADING", "data": {"text": "화면 구성", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-14-b", "type": "TABLE", "data": {"caption": "팝업 관리 화면 구성", "rows": "영역 | 설명\n검색 조건 | 제목·사용 여부 등 조건으로 팝업을 좁힙니다.\n팝업 목록 | 제목·노출 채널·대상 경로·본문 형태·다시보지않기 정책·지정 기간·우선순위·사용 여부를 보여 줍니다.\n등록 | 새 팝업을 만들고 본문·이미지·링크·노출 조건을 정합니다."}}, {"id": "b-manual-14-c", "type": "HEADING", "data": {"text": "작업 절차", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-14-d", "type": "LIST", "data": {"style": "number", "items": "등록에서 제목과 본문을 쓰고 대상 경로를 정합니다. 전체 화면이면 루트 경로를 씁니다.\n다시보지않기 정책과 지정 기간, 우선순위를 정합니다. 여러 팝업이 겹치면 우선순위가 높은 것부터 보입니다.\n사용 여부를 켜고 공개 화면에서 실제로 뜨는지 확인합니다.\n행사가 끝나면 사용 여부를 꺼서 내립니다. 삭제보다 끄기가 기록 보존에 유리합니다."}}, {"id": "b-manual-14-e", "type": "HEADING", "data": {"text": "자주 묻는 질문", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-14-f", "type": "ACCORDION", "data": {"items": "팝업이 안 뜹니다. | 사용 여부, 대상 경로, 다시보지않기 정책으로 이미 닫은 상태인지 확인하세요. 브라우저 저장소를 지우면 다시 확인할 수 있습니다.\n팝업이 너무 자주 뜹니다. | 다시보지않기 기간을 늘리고 우선순위를 조정해 한 번에 하나만 보이게 하세요."}}]'::jsonb) WITH ORDINALITY AS t(elem, ord)
  ) merged
)) WHERE content_id IN (SELECT id FROM cms_content WHERE slug = 'admin-guide-14-site-popups') AND metadata::text NOT LIKE '%b-manual-14-a%';
UPDATE cms_content SET metadata = jsonb_set(metadata, '{blocks}', (
  SELECT jsonb_agg(elem ORDER BY ord) FROM (
    SELECT elem, (CASE WHEN elem->>'type' = 'CTA' THEN 1000000 ELSE ord END) AS ord
    FROM jsonb_array_elements(metadata->'blocks') WITH ORDINALITY AS t(elem, ord)
    UNION ALL
    SELECT elem, 500000 + ord FROM jsonb_array_elements('[{"id": "b-manual-15-a", "type": "HEADING", "data": {"text": "화면 구성", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-15-b", "type": "TABLE", "data": {"caption": "배너 관리 화면 구성", "rows": "영역 | 설명\n검색 조건 | 슬롯·사용 여부 등 조건으로 배너를 좁힙니다.\n배너 목록 | 제목·노출 슬롯 코드·링크 열기 방식·정렬순서·노출 언어·A/B 그룹·사용 여부를 보여 줍니다.\n등록 | 새 배너를 만들고 이미지·본문·링크·타기팅·A/B 변형을 정합니다."}}, {"id": "b-manual-15-c", "type": "HEADING", "data": {"text": "작업 절차", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-15-d", "type": "LIST", "data": {"style": "number", "items": "등록에서 노출 슬롯을 고르고 이미지·본문·링크를 채웁니다.\n같은 슬롯에 여러 배너가 있으면 정렬순서로 표시 순서를 정합니다.\n신규 방문자 같은 타기팅이나 A/B 그룹·가중치를 쓰면 변형별로 등록합니다.\n사용 여부를 켜고 공개 화면에서 슬롯 위치와 링크 이동을 확인합니다."}}, {"id": "b-manual-15-e", "type": "HEADING", "data": {"text": "자주 묻는 질문", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-15-f", "type": "ACCORDION", "data": {"items": "배너가 안 보입니다. | 사용 여부와 슬롯 코드, 노출 언어가 현재 화면 언어와 맞는지 확인하세요.\nA/B 테스트 승자는 어떻게 정해지나요? | 변형별 노출이 최소 기준에 도달하면 클릭률이 높은 변형이 자동으로 고정되는 정책을 쓸 수 있습니다. 결과는 배너 목록에서 확인하세요."}}]'::jsonb) WITH ORDINALITY AS t(elem, ord)
  ) merged
)) WHERE slug = 'admin-guide-15-site-banners' AND metadata::text NOT LIKE '%b-manual-15-a%';
UPDATE cms_content_revision SET metadata = jsonb_set(metadata, '{blocks}', (
  SELECT jsonb_agg(elem ORDER BY ord) FROM (
    SELECT elem, (CASE WHEN elem->>'type' = 'CTA' THEN 1000000 ELSE ord END) AS ord
    FROM jsonb_array_elements(metadata->'blocks') WITH ORDINALITY AS t(elem, ord)
    UNION ALL
    SELECT elem, 500000 + ord FROM jsonb_array_elements('[{"id": "b-manual-15-a", "type": "HEADING", "data": {"text": "화면 구성", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-15-b", "type": "TABLE", "data": {"caption": "배너 관리 화면 구성", "rows": "영역 | 설명\n검색 조건 | 슬롯·사용 여부 등 조건으로 배너를 좁힙니다.\n배너 목록 | 제목·노출 슬롯 코드·링크 열기 방식·정렬순서·노출 언어·A/B 그룹·사용 여부를 보여 줍니다.\n등록 | 새 배너를 만들고 이미지·본문·링크·타기팅·A/B 변형을 정합니다."}}, {"id": "b-manual-15-c", "type": "HEADING", "data": {"text": "작업 절차", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-15-d", "type": "LIST", "data": {"style": "number", "items": "등록에서 노출 슬롯을 고르고 이미지·본문·링크를 채웁니다.\n같은 슬롯에 여러 배너가 있으면 정렬순서로 표시 순서를 정합니다.\n신규 방문자 같은 타기팅이나 A/B 그룹·가중치를 쓰면 변형별로 등록합니다.\n사용 여부를 켜고 공개 화면에서 슬롯 위치와 링크 이동을 확인합니다."}}, {"id": "b-manual-15-e", "type": "HEADING", "data": {"text": "자주 묻는 질문", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-15-f", "type": "ACCORDION", "data": {"items": "배너가 안 보입니다. | 사용 여부와 슬롯 코드, 노출 언어가 현재 화면 언어와 맞는지 확인하세요.\nA/B 테스트 승자는 어떻게 정해지나요? | 변형별 노출이 최소 기준에 도달하면 클릭률이 높은 변형이 자동으로 고정되는 정책을 쓸 수 있습니다. 결과는 배너 목록에서 확인하세요."}}]'::jsonb) WITH ORDINALITY AS t(elem, ord)
  ) merged
)) WHERE content_id IN (SELECT id FROM cms_content WHERE slug = 'admin-guide-15-site-banners') AND metadata::text NOT LIKE '%b-manual-15-a%';
UPDATE cms_content SET metadata = jsonb_set(metadata, '{blocks}', (
  SELECT jsonb_agg(elem ORDER BY ord) FROM (
    SELECT elem, (CASE WHEN elem->>'type' = 'CTA' THEN 1000000 ELSE ord END) AS ord
    FROM jsonb_array_elements(metadata->'blocks') WITH ORDINALITY AS t(elem, ord)
    UNION ALL
    SELECT elem, 500000 + ord FROM jsonb_array_elements('[{"id": "b-manual-16-a", "type": "HEADING", "data": {"text": "화면 구성", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-16-b", "type": "TABLE", "data": {"caption": "태그 관리 화면 구성", "rows": "영역 | 설명\n검색 조건 | 태그 값 등 조건으로 목록을 좁힙니다.\n태그 목록 | 태그 값·디스플레이값·사용 여부·제외 여부를 표로 보여 줍니다.\n등록 | 새 태그를 만들어 작성 화면 선택지로 제공합니다."}}, {"id": "b-manual-16-c", "type": "HEADING", "data": {"text": "작업 절차", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-16-d", "type": "LIST", "data": {"style": "number", "items": "등록으로 태그 값과 디스플레이값을 정합니다. 값은 검색 기준, 디스플레이값은 화면 표시 기준입니다.\n콘텐츠·게시물 작성에서 태그를 연결합니다.\n비슷한 태그가 늘면 대표 태그로 정리하고 나머지는 제외로 바꿉니다.\n쓰지 않는 태그는 사용 여부를 꺼서 선택지에서 제외합니다."}}, {"id": "b-manual-16-e", "type": "HEADING", "data": {"text": "자주 묻는 질문", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-16-f", "type": "ACCORDION", "data": {"items": "태그를 제외하면 어떻게 되나요? | 제외된 태그는 추천·자동 완성에서 빠집니다. 이미 붙은 태그는 콘텐츠에서 확인해 정리하세요.\n태그 값과 디스플레이값이 왜 나뉘어 있나요? | 검색·연동 기준값은 고정하고 화면 표시 문구만 바꿀 수 있게 하기 위해서입니다."}}]'::jsonb) WITH ORDINALITY AS t(elem, ord)
  ) merged
)) WHERE slug = 'admin-guide-16-site-tags' AND metadata::text NOT LIKE '%b-manual-16-a%';
UPDATE cms_content_revision SET metadata = jsonb_set(metadata, '{blocks}', (
  SELECT jsonb_agg(elem ORDER BY ord) FROM (
    SELECT elem, (CASE WHEN elem->>'type' = 'CTA' THEN 1000000 ELSE ord END) AS ord
    FROM jsonb_array_elements(metadata->'blocks') WITH ORDINALITY AS t(elem, ord)
    UNION ALL
    SELECT elem, 500000 + ord FROM jsonb_array_elements('[{"id": "b-manual-16-a", "type": "HEADING", "data": {"text": "화면 구성", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-16-b", "type": "TABLE", "data": {"caption": "태그 관리 화면 구성", "rows": "영역 | 설명\n검색 조건 | 태그 값 등 조건으로 목록을 좁힙니다.\n태그 목록 | 태그 값·디스플레이값·사용 여부·제외 여부를 표로 보여 줍니다.\n등록 | 새 태그를 만들어 작성 화면 선택지로 제공합니다."}}, {"id": "b-manual-16-c", "type": "HEADING", "data": {"text": "작업 절차", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-16-d", "type": "LIST", "data": {"style": "number", "items": "등록으로 태그 값과 디스플레이값을 정합니다. 값은 검색 기준, 디스플레이값은 화면 표시 기준입니다.\n콘텐츠·게시물 작성에서 태그를 연결합니다.\n비슷한 태그가 늘면 대표 태그로 정리하고 나머지는 제외로 바꿉니다.\n쓰지 않는 태그는 사용 여부를 꺼서 선택지에서 제외합니다."}}, {"id": "b-manual-16-e", "type": "HEADING", "data": {"text": "자주 묻는 질문", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-16-f", "type": "ACCORDION", "data": {"items": "태그를 제외하면 어떻게 되나요? | 제외된 태그는 추천·자동 완성에서 빠집니다. 이미 붙은 태그는 콘텐츠에서 확인해 정리하세요.\n태그 값과 디스플레이값이 왜 나뉘어 있나요? | 검색·연동 기준값은 고정하고 화면 표시 문구만 바꿀 수 있게 하기 위해서입니다."}}]'::jsonb) WITH ORDINALITY AS t(elem, ord)
  ) merged
)) WHERE content_id IN (SELECT id FROM cms_content WHERE slug = 'admin-guide-16-site-tags') AND metadata::text NOT LIKE '%b-manual-16-a%';
UPDATE cms_content SET metadata = jsonb_set(metadata, '{blocks}', (
  SELECT jsonb_agg(elem ORDER BY ord) FROM (
    SELECT elem, (CASE WHEN elem->>'type' = 'CTA' THEN 1000000 ELSE ord END) AS ord
    FROM jsonb_array_elements(metadata->'blocks') WITH ORDINALITY AS t(elem, ord)
    UNION ALL
    SELECT elem, 500000 + ord FROM jsonb_array_elements('[{"id": "b-manual-17-a", "type": "HEADING", "data": {"text": "화면 구성", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-17-b", "type": "TABLE", "data": {"caption": "작성자 관리 화면 구성", "rows": "영역 | 설명\n검색 조건 | 이름 등 조건으로 작성자를 좁힙니다.\n작성자 목록 | 이름·소속·직책·소개·사용 여부를 표로 보여 줍니다.\n등록 | 새 작성자를 만들고 프로필 정보를 채웁니다."}}, {"id": "b-manual-17-c", "type": "HEADING", "data": {"text": "작업 절차", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-17-d", "type": "LIST", "data": {"style": "number", "items": "등록으로 이름·소속·직책·소개와 프로필 이미지를 등록합니다.\n게시물·콘텐츠 작성에서 작성자를 연결합니다.\n공개 화면 상세에서 저자 표시가 의도대로 나오는지 확인합니다.\n퇴사·역할 변경 시 사용 여부를 끄고 연결된 글의 저자 표시를 점검합니다."}}, {"id": "b-manual-17-e", "type": "HEADING", "data": {"text": "자주 묻는 질문", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-17-f", "type": "ACCORDION", "data": {"items": "작성자와 사용자 계정은 같은가요? | 작성자는 공개 화면에 표시되는 저자 프로필이고 사용자 계정은 로그인 권한입니다. 한 계정이 여러 저자 프로필을 운영할 수도 있습니다.\n소개 문구는 어디에 보이나요? | 저자 정보가 표시되는 상세 화면과 구조화 데이터에 함께 쓰입니다. 짧고 정확하게 적으세요."}}]'::jsonb) WITH ORDINALITY AS t(elem, ord)
  ) merged
)) WHERE slug = 'admin-guide-17-site-authors' AND metadata::text NOT LIKE '%b-manual-17-a%';
UPDATE cms_content_revision SET metadata = jsonb_set(metadata, '{blocks}', (
  SELECT jsonb_agg(elem ORDER BY ord) FROM (
    SELECT elem, (CASE WHEN elem->>'type' = 'CTA' THEN 1000000 ELSE ord END) AS ord
    FROM jsonb_array_elements(metadata->'blocks') WITH ORDINALITY AS t(elem, ord)
    UNION ALL
    SELECT elem, 500000 + ord FROM jsonb_array_elements('[{"id": "b-manual-17-a", "type": "HEADING", "data": {"text": "화면 구성", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-17-b", "type": "TABLE", "data": {"caption": "작성자 관리 화면 구성", "rows": "영역 | 설명\n검색 조건 | 이름 등 조건으로 작성자를 좁힙니다.\n작성자 목록 | 이름·소속·직책·소개·사용 여부를 표로 보여 줍니다.\n등록 | 새 작성자를 만들고 프로필 정보를 채웁니다."}}, {"id": "b-manual-17-c", "type": "HEADING", "data": {"text": "작업 절차", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-17-d", "type": "LIST", "data": {"style": "number", "items": "등록으로 이름·소속·직책·소개와 프로필 이미지를 등록합니다.\n게시물·콘텐츠 작성에서 작성자를 연결합니다.\n공개 화면 상세에서 저자 표시가 의도대로 나오는지 확인합니다.\n퇴사·역할 변경 시 사용 여부를 끄고 연결된 글의 저자 표시를 점검합니다."}}, {"id": "b-manual-17-e", "type": "HEADING", "data": {"text": "자주 묻는 질문", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-17-f", "type": "ACCORDION", "data": {"items": "작성자와 사용자 계정은 같은가요? | 작성자는 공개 화면에 표시되는 저자 프로필이고 사용자 계정은 로그인 권한입니다. 한 계정이 여러 저자 프로필을 운영할 수도 있습니다.\n소개 문구는 어디에 보이나요? | 저자 정보가 표시되는 상세 화면과 구조화 데이터에 함께 쓰입니다. 짧고 정확하게 적으세요."}}]'::jsonb) WITH ORDINALITY AS t(elem, ord)
  ) merged
)) WHERE content_id IN (SELECT id FROM cms_content WHERE slug = 'admin-guide-17-site-authors') AND metadata::text NOT LIKE '%b-manual-17-a%';
UPDATE cms_content SET metadata = jsonb_set(metadata, '{blocks}', (
  SELECT jsonb_agg(elem ORDER BY ord) FROM (
    SELECT elem, (CASE WHEN elem->>'type' = 'CTA' THEN 1000000 ELSE ord END) AS ord
    FROM jsonb_array_elements(metadata->'blocks') WITH ORDINALITY AS t(elem, ord)
    UNION ALL
    SELECT elem, 500000 + ord FROM jsonb_array_elements('[{"id": "b-manual-18-a", "type": "HEADING", "data": {"text": "화면 구성", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-18-b", "type": "TABLE", "data": {"caption": "SEO/GEO 메타 설정 화면 구성", "rows": "영역 | 설명\n기본 설정 | siteKey와 버전을 확인하고 Site Base URL, robots Host, Sitemap Chunk Size·기본 변경주기·우선순위를 정합니다.\n크롤러 파일 | robots.txt, ai.txt, llm.txt 소개 문구를 편집합니다.\n저장 | 변경한 정책을 저장해 공개 사이트 메타와 크롤러 파일에 반영합니다."}}, {"id": "b-manual-18-c", "type": "HEADING", "data": {"text": "작업 절차", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-18-d", "type": "LIST", "data": {"style": "number", "items": "Site Base URL이 실제 공개 주소와 같은지 먼저 확인합니다.\nsitemap 분할 크기와 기본 변경주기·우선순위를 운영 규모에 맞게 정합니다.\nrobots.txt·ai.txt·llm.txt 문구를 조직 정책에 맞게 다듬습니다.\n저장한 뒤 공개 사이트의 sitemap.xml과 robots.txt를 열어 반영을 확인합니다."}}, {"id": "b-manual-18-e", "type": "HEADING", "data": {"text": "자주 묻는 질문", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-18-f", "type": "ACCORDION", "data": {"items": "Base URL을 잘못 넣으면 어떻게 되나요? | canonical과 sitemap 주소가 틀어져 검색 색인에 악영향을 줍니다. 도메인 변경 시 가장 먼저 고치세요.\nrobots에서 전체를 막으면 어떻게 되나요? | 검색 엔진과 AI 크롤러가 사이트를 읽지 못합니다. 점검 목적이 아니면 전체 차단은 피하세요."}}]'::jsonb) WITH ORDINALITY AS t(elem, ord)
  ) merged
)) WHERE slug = 'admin-guide-18-site-seo-geo-settings' AND metadata::text NOT LIKE '%b-manual-18-a%';
UPDATE cms_content_revision SET metadata = jsonb_set(metadata, '{blocks}', (
  SELECT jsonb_agg(elem ORDER BY ord) FROM (
    SELECT elem, (CASE WHEN elem->>'type' = 'CTA' THEN 1000000 ELSE ord END) AS ord
    FROM jsonb_array_elements(metadata->'blocks') WITH ORDINALITY AS t(elem, ord)
    UNION ALL
    SELECT elem, 500000 + ord FROM jsonb_array_elements('[{"id": "b-manual-18-a", "type": "HEADING", "data": {"text": "화면 구성", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-18-b", "type": "TABLE", "data": {"caption": "SEO/GEO 메타 설정 화면 구성", "rows": "영역 | 설명\n기본 설정 | siteKey와 버전을 확인하고 Site Base URL, robots Host, Sitemap Chunk Size·기본 변경주기·우선순위를 정합니다.\n크롤러 파일 | robots.txt, ai.txt, llm.txt 소개 문구를 편집합니다.\n저장 | 변경한 정책을 저장해 공개 사이트 메타와 크롤러 파일에 반영합니다."}}, {"id": "b-manual-18-c", "type": "HEADING", "data": {"text": "작업 절차", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-18-d", "type": "LIST", "data": {"style": "number", "items": "Site Base URL이 실제 공개 주소와 같은지 먼저 확인합니다.\nsitemap 분할 크기와 기본 변경주기·우선순위를 운영 규모에 맞게 정합니다.\nrobots.txt·ai.txt·llm.txt 문구를 조직 정책에 맞게 다듬습니다.\n저장한 뒤 공개 사이트의 sitemap.xml과 robots.txt를 열어 반영을 확인합니다."}}, {"id": "b-manual-18-e", "type": "HEADING", "data": {"text": "자주 묻는 질문", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-18-f", "type": "ACCORDION", "data": {"items": "Base URL을 잘못 넣으면 어떻게 되나요? | canonical과 sitemap 주소가 틀어져 검색 색인에 악영향을 줍니다. 도메인 변경 시 가장 먼저 고치세요.\nrobots에서 전체를 막으면 어떻게 되나요? | 검색 엔진과 AI 크롤러가 사이트를 읽지 못합니다. 점검 목적이 아니면 전체 차단은 피하세요."}}]'::jsonb) WITH ORDINALITY AS t(elem, ord)
  ) merged
)) WHERE content_id IN (SELECT id FROM cms_content WHERE slug = 'admin-guide-18-site-seo-geo-settings') AND metadata::text NOT LIKE '%b-manual-18-a%';
UPDATE cms_content SET metadata = jsonb_set(metadata, '{blocks}', (
  SELECT jsonb_agg(elem ORDER BY ord) FROM (
    SELECT elem, (CASE WHEN elem->>'type' = 'CTA' THEN 1000000 ELSE ord END) AS ord
    FROM jsonb_array_elements(metadata->'blocks') WITH ORDINALITY AS t(elem, ord)
    UNION ALL
    SELECT elem, 500000 + ord FROM jsonb_array_elements('[{"id": "b-manual-19-a", "type": "HEADING", "data": {"text": "화면 구성", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-19-b", "type": "TABLE", "data": {"caption": "GEO 관리 화면 구성", "rows": "영역 | 설명\n탭 | GEO 점수, AI 인용 추적, AI 글쓰기 탭으로 나뉩니다.\n콘텐츠별 GEO 점수 | AI 답변 인용에 유리한 구조인지 항목별로 평가한 결과를 목록으로 보여 줍니다.\n검색·정렬 | 제목·콘텐츠 ID 검색, 등급 필터, 점수순 정렬로 대상을 좁힙니다.\n상세·재평가 | 행을 선택하면 상세·JSON-LD·배포 준비 상태를 보고, 콘텐츠 ID 직접 조회로 목록에 없는 콘텐츠도 평가합니다."}}, {"id": "b-manual-19-c", "type": "HEADING", "data": {"text": "작업 절차", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-19-d", "type": "LIST", "data": {"style": "number", "items": "점수가 낮은 콘텐츠부터 열어 항목별 평가 근거를 확인합니다.\n제목·요약·FAQ·구조화 데이터처럼 부족한 항목을 콘텐츠 작성에서 보완합니다.\n재평가를 실행해 점수와 JSON-LD가 개선됐는지 확인합니다.\n배포 준비 상태가 완료인지 보고 발행 흐름으로 넘깁니다."}}, {"id": "b-manual-19-e", "type": "HEADING", "data": {"text": "자주 묻는 질문", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-19-f", "type": "ACCORDION", "data": {"items": "평가된 콘텐츠가 없습니다라고 나옵니다. | 아직 평가가 실행되지 않은 상태입니다. 콘텐츠 ID를 직접 입력해 첫 평가를 실행하세요.\n점수가 높으면 인용이 보장되나요? | 보장되지 않습니다. 인용에 유리한 구조를 갖추는 지표이며 실제 인용은 AI 인용 추적에서 확인합니다."}}]'::jsonb) WITH ORDINALITY AS t(elem, ord)
  ) merged
)) WHERE slug = 'admin-guide-19-geo' AND metadata::text NOT LIKE '%b-manual-19-a%';
UPDATE cms_content_revision SET metadata = jsonb_set(metadata, '{blocks}', (
  SELECT jsonb_agg(elem ORDER BY ord) FROM (
    SELECT elem, (CASE WHEN elem->>'type' = 'CTA' THEN 1000000 ELSE ord END) AS ord
    FROM jsonb_array_elements(metadata->'blocks') WITH ORDINALITY AS t(elem, ord)
    UNION ALL
    SELECT elem, 500000 + ord FROM jsonb_array_elements('[{"id": "b-manual-19-a", "type": "HEADING", "data": {"text": "화면 구성", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-19-b", "type": "TABLE", "data": {"caption": "GEO 관리 화면 구성", "rows": "영역 | 설명\n탭 | GEO 점수, AI 인용 추적, AI 글쓰기 탭으로 나뉩니다.\n콘텐츠별 GEO 점수 | AI 답변 인용에 유리한 구조인지 항목별로 평가한 결과를 목록으로 보여 줍니다.\n검색·정렬 | 제목·콘텐츠 ID 검색, 등급 필터, 점수순 정렬로 대상을 좁힙니다.\n상세·재평가 | 행을 선택하면 상세·JSON-LD·배포 준비 상태를 보고, 콘텐츠 ID 직접 조회로 목록에 없는 콘텐츠도 평가합니다."}}, {"id": "b-manual-19-c", "type": "HEADING", "data": {"text": "작업 절차", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-19-d", "type": "LIST", "data": {"style": "number", "items": "점수가 낮은 콘텐츠부터 열어 항목별 평가 근거를 확인합니다.\n제목·요약·FAQ·구조화 데이터처럼 부족한 항목을 콘텐츠 작성에서 보완합니다.\n재평가를 실행해 점수와 JSON-LD가 개선됐는지 확인합니다.\n배포 준비 상태가 완료인지 보고 발행 흐름으로 넘깁니다."}}, {"id": "b-manual-19-e", "type": "HEADING", "data": {"text": "자주 묻는 질문", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-19-f", "type": "ACCORDION", "data": {"items": "평가된 콘텐츠가 없습니다라고 나옵니다. | 아직 평가가 실행되지 않은 상태입니다. 콘텐츠 ID를 직접 입력해 첫 평가를 실행하세요.\n점수가 높으면 인용이 보장되나요? | 보장되지 않습니다. 인용에 유리한 구조를 갖추는 지표이며 실제 인용은 AI 인용 추적에서 확인합니다."}}]'::jsonb) WITH ORDINALITY AS t(elem, ord)
  ) merged
)) WHERE content_id IN (SELECT id FROM cms_content WHERE slug = 'admin-guide-19-geo') AND metadata::text NOT LIKE '%b-manual-19-a%';
UPDATE cms_content SET metadata = jsonb_set(metadata, '{blocks}', (
  SELECT jsonb_agg(elem ORDER BY ord) FROM (
    SELECT elem, (CASE WHEN elem->>'type' = 'CTA' THEN 1000000 ELSE ord END) AS ord
    FROM jsonb_array_elements(metadata->'blocks') WITH ORDINALITY AS t(elem, ord)
    UNION ALL
    SELECT elem, 500000 + ord FROM jsonb_array_elements('[{"id": "b-manual-20-a", "type": "HEADING", "data": {"text": "화면 구성", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-20-b", "type": "TABLE", "data": {"caption": "GEO 인용 추적 화면 구성", "rows": "영역 | 설명\nAI 인용률 대시보드 | 질의 세트를 AI 엔진에 물었을 때 우리 콘텐츠가 인용된 비율을 기간별로 보여 줍니다.\n질의 세트 | 엔진·질의 문구·연결 콘텐츠·활성 여부를 등록하고 검색합니다.\n인용 기록 | 엔진별 점검 결과를 직접 등록하거나 CSV로 일괄 가져옵니다."}}, {"id": "b-manual-20-c", "type": "HEADING", "data": {"text": "작업 절차", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-20-d", "type": "LIST", "data": {"style": "number", "items": "질의 세트 등록에서 엔진과 질의 문구를 넣고 추적할 콘텐츠를 연결합니다.\n주기적으로 엔진을 점검해 인용 기록을 등록하거나 CSV로 가져옵니다.\n인용률 대시보드에서 기간별 변화를 보고 인용이 없는 질의는 콘텐츠 보완 대상으로 삼습니다.\n인용 URL이 있으면 기록에 남겨 어떤 페이지가 인용됐는지 추적합니다."}}, {"id": "b-manual-20-e", "type": "HEADING", "data": {"text": "자주 묻는 질문", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-20-f", "type": "ACCORDION", "data": {"items": "인용 기록이 없으면 인용률이 안 보입니다. | 질의 세트만으로는 비율을 계산할 수 없습니다. 점검 결과를 기록으로 남겨야 대시보드가 채워집니다.\nCSV 가져오기가 실패합니다. | 엔진·질의 문구·인용 여부 열 형식이 맞는지 확인하고, 실패 행만 골라 다시 가져오세요."}}]'::jsonb) WITH ORDINALITY AS t(elem, ord)
  ) merged
)) WHERE slug = 'admin-guide-20-geo-tab-citation' AND metadata::text NOT LIKE '%b-manual-20-a%';
UPDATE cms_content_revision SET metadata = jsonb_set(metadata, '{blocks}', (
  SELECT jsonb_agg(elem ORDER BY ord) FROM (
    SELECT elem, (CASE WHEN elem->>'type' = 'CTA' THEN 1000000 ELSE ord END) AS ord
    FROM jsonb_array_elements(metadata->'blocks') WITH ORDINALITY AS t(elem, ord)
    UNION ALL
    SELECT elem, 500000 + ord FROM jsonb_array_elements('[{"id": "b-manual-20-a", "type": "HEADING", "data": {"text": "화면 구성", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-20-b", "type": "TABLE", "data": {"caption": "GEO 인용 추적 화면 구성", "rows": "영역 | 설명\nAI 인용률 대시보드 | 질의 세트를 AI 엔진에 물었을 때 우리 콘텐츠가 인용된 비율을 기간별로 보여 줍니다.\n질의 세트 | 엔진·질의 문구·연결 콘텐츠·활성 여부를 등록하고 검색합니다.\n인용 기록 | 엔진별 점검 결과를 직접 등록하거나 CSV로 일괄 가져옵니다."}}, {"id": "b-manual-20-c", "type": "HEADING", "data": {"text": "작업 절차", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-20-d", "type": "LIST", "data": {"style": "number", "items": "질의 세트 등록에서 엔진과 질의 문구를 넣고 추적할 콘텐츠를 연결합니다.\n주기적으로 엔진을 점검해 인용 기록을 등록하거나 CSV로 가져옵니다.\n인용률 대시보드에서 기간별 변화를 보고 인용이 없는 질의는 콘텐츠 보완 대상으로 삼습니다.\n인용 URL이 있으면 기록에 남겨 어떤 페이지가 인용됐는지 추적합니다."}}, {"id": "b-manual-20-e", "type": "HEADING", "data": {"text": "자주 묻는 질문", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-20-f", "type": "ACCORDION", "data": {"items": "인용 기록이 없으면 인용률이 안 보입니다. | 질의 세트만으로는 비율을 계산할 수 없습니다. 점검 결과를 기록으로 남겨야 대시보드가 채워집니다.\nCSV 가져오기가 실패합니다. | 엔진·질의 문구·인용 여부 열 형식이 맞는지 확인하고, 실패 행만 골라 다시 가져오세요."}}]'::jsonb) WITH ORDINALITY AS t(elem, ord)
  ) merged
)) WHERE content_id IN (SELECT id FROM cms_content WHERE slug = 'admin-guide-20-geo-tab-citation') AND metadata::text NOT LIKE '%b-manual-20-a%';
UPDATE cms_content SET metadata = jsonb_set(metadata, '{blocks}', (
  SELECT jsonb_agg(elem ORDER BY ord) FROM (
    SELECT elem, (CASE WHEN elem->>'type' = 'CTA' THEN 1000000 ELSE ord END) AS ord
    FROM jsonb_array_elements(metadata->'blocks') WITH ORDINALITY AS t(elem, ord)
    UNION ALL
    SELECT elem, 500000 + ord FROM jsonb_array_elements('[{"id": "b-manual-21-a", "type": "HEADING", "data": {"text": "화면 구성", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-21-b", "type": "TABLE", "data": {"caption": "GEO AI 글쓰기 화면 구성", "rows": "영역 | 설명\nAI 글쓰기 상태 | 서버에 설정된 AI 제공자·모델과 월 토큰 사용량을 보여 줍니다. API 키는 서버 환경변수로만 관리합니다.\nAI 생성 요청 | 작업 종류·콘텐츠 ID·지시문·원문을 넣어 생성을 요청합니다. 결과는 자동 반영되지 않습니다.\n생성 이력 | 콘텐츠별 생성 이력과 승인 상태를 조회합니다."}}, {"id": "b-manual-21-c", "type": "HEADING", "data": {"text": "작업 절차", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-21-d", "type": "LIST", "data": {"style": "number", "items": "AI 글쓰기 상태에서 제공자와 토큰 사용량을 확인합니다. 설정이 없으면 서버 환경변수부터 설정합니다.\n작업 종류를 고르고 원문과 지시문을 넣어 생성 요청을 합니다.\n생성 결과를 검토해 승인한 결과만 콘텐츠에 반영합니다.\n생성 이력에서 누가 어떤 결과를 승인했는지 추적합니다."}}, {"id": "b-manual-21-e", "type": "HEADING", "data": {"text": "자주 묻는 질문", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-21-f", "type": "ACCORDION", "data": {"items": "AI가 설정되지 않았다고 나옵니다. | 서버 환경변수에 제공자 API 키와 모델을 설정해야 합니다. 설정 전에는 가짜 결과를 만들지 않으며 생성 요청도 비활성화됩니다.\n생성 결과가 바로 발행되나요? | 아닙니다. 검토 후 승인한 결과만 사용하며 발행은 기존 결재 흐름을 따릅니다."}}]'::jsonb) WITH ORDINALITY AS t(elem, ord)
  ) merged
)) WHERE slug = 'admin-guide-21-geo-tab-ai' AND metadata::text NOT LIKE '%b-manual-21-a%';
UPDATE cms_content_revision SET metadata = jsonb_set(metadata, '{blocks}', (
  SELECT jsonb_agg(elem ORDER BY ord) FROM (
    SELECT elem, (CASE WHEN elem->>'type' = 'CTA' THEN 1000000 ELSE ord END) AS ord
    FROM jsonb_array_elements(metadata->'blocks') WITH ORDINALITY AS t(elem, ord)
    UNION ALL
    SELECT elem, 500000 + ord FROM jsonb_array_elements('[{"id": "b-manual-21-a", "type": "HEADING", "data": {"text": "화면 구성", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-21-b", "type": "TABLE", "data": {"caption": "GEO AI 글쓰기 화면 구성", "rows": "영역 | 설명\nAI 글쓰기 상태 | 서버에 설정된 AI 제공자·모델과 월 토큰 사용량을 보여 줍니다. API 키는 서버 환경변수로만 관리합니다.\nAI 생성 요청 | 작업 종류·콘텐츠 ID·지시문·원문을 넣어 생성을 요청합니다. 결과는 자동 반영되지 않습니다.\n생성 이력 | 콘텐츠별 생성 이력과 승인 상태를 조회합니다."}}, {"id": "b-manual-21-c", "type": "HEADING", "data": {"text": "작업 절차", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-21-d", "type": "LIST", "data": {"style": "number", "items": "AI 글쓰기 상태에서 제공자와 토큰 사용량을 확인합니다. 설정이 없으면 서버 환경변수부터 설정합니다.\n작업 종류를 고르고 원문과 지시문을 넣어 생성 요청을 합니다.\n생성 결과를 검토해 승인한 결과만 콘텐츠에 반영합니다.\n생성 이력에서 누가 어떤 결과를 승인했는지 추적합니다."}}, {"id": "b-manual-21-e", "type": "HEADING", "data": {"text": "자주 묻는 질문", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-21-f", "type": "ACCORDION", "data": {"items": "AI가 설정되지 않았다고 나옵니다. | 서버 환경변수에 제공자 API 키와 모델을 설정해야 합니다. 설정 전에는 가짜 결과를 만들지 않으며 생성 요청도 비활성화됩니다.\n생성 결과가 바로 발행되나요? | 아닙니다. 검토 후 승인한 결과만 사용하며 발행은 기존 결재 흐름을 따릅니다."}}]'::jsonb) WITH ORDINALITY AS t(elem, ord)
  ) merged
)) WHERE content_id IN (SELECT id FROM cms_content WHERE slug = 'admin-guide-21-geo-tab-ai') AND metadata::text NOT LIKE '%b-manual-21-a%';
UPDATE cms_content SET metadata = jsonb_set(metadata, '{blocks}', (
  SELECT jsonb_agg(elem ORDER BY ord) FROM (
    SELECT elem, (CASE WHEN elem->>'type' = 'CTA' THEN 1000000 ELSE ord END) AS ord
    FROM jsonb_array_elements(metadata->'blocks') WITH ORDINALITY AS t(elem, ord)
    UNION ALL
    SELECT elem, 500000 + ord FROM jsonb_array_elements('[{"id": "b-manual-22-a", "type": "HEADING", "data": {"text": "화면 구성", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-22-b", "type": "TABLE", "data": {"caption": "캐시 운영 화면 구성", "rows": "영역 | 설명\n무효화 범위 | 전체, 콘텐츠(상세/경로/목록), 모듈(모듈/메뉴) 중 범위를 고릅니다.\n실행 사유 | 무효화 실행에는 사유 입력이 필요합니다.\n실행 이력 | 최근 50건의 무효화 실행 기록을 보여 줍니다."}}, {"id": "b-manual-22-c", "type": "HEADING", "data": {"text": "작업 절차", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-22-d", "type": "LIST", "data": {"style": "number", "items": "발행했는데 공개 화면이 옛 내용이면 먼저 콘텐츠 범위 무효화를 실행합니다.\n메뉴 구조나 공통 영역이 바뀌었으면 모듈 범위를, 사이트 전체 점검이면 전체 범위를 씁니다.\n실행 사유를 적고 캐시 무효화 실행을 누릅니다.\n공개 화면을 새로 열어 반영을 확인하고 이력에 기록이 남았는지 봅니다."}}, {"id": "b-manual-22-e", "type": "HEADING", "data": {"text": "자주 묻는 질문", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-22-f", "type": "ACCORDION", "data": {"items": "전체 무효화를 자주 해도 되나요? | 캐시가 비면 첫 조회가 느려집니다. 필요한 범위만 골라 실행하세요.\n무효화해도 옛 화면이 보입니다. | 브라우저 캐시나 CDN 캐시가 남아 있을 수 있습니다. 강력 새로고침으로 확인하고, 계속되면 배포 상태를 점검하세요."}}]'::jsonb) WITH ORDINALITY AS t(elem, ord)
  ) merged
)) WHERE slug = 'admin-guide-22-site-cache' AND metadata::text NOT LIKE '%b-manual-22-a%';
UPDATE cms_content_revision SET metadata = jsonb_set(metadata, '{blocks}', (
  SELECT jsonb_agg(elem ORDER BY ord) FROM (
    SELECT elem, (CASE WHEN elem->>'type' = 'CTA' THEN 1000000 ELSE ord END) AS ord
    FROM jsonb_array_elements(metadata->'blocks') WITH ORDINALITY AS t(elem, ord)
    UNION ALL
    SELECT elem, 500000 + ord FROM jsonb_array_elements('[{"id": "b-manual-22-a", "type": "HEADING", "data": {"text": "화면 구성", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-22-b", "type": "TABLE", "data": {"caption": "캐시 운영 화면 구성", "rows": "영역 | 설명\n무효화 범위 | 전체, 콘텐츠(상세/경로/목록), 모듈(모듈/메뉴) 중 범위를 고릅니다.\n실행 사유 | 무효화 실행에는 사유 입력이 필요합니다.\n실행 이력 | 최근 50건의 무효화 실행 기록을 보여 줍니다."}}, {"id": "b-manual-22-c", "type": "HEADING", "data": {"text": "작업 절차", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-22-d", "type": "LIST", "data": {"style": "number", "items": "발행했는데 공개 화면이 옛 내용이면 먼저 콘텐츠 범위 무효화를 실행합니다.\n메뉴 구조나 공통 영역이 바뀌었으면 모듈 범위를, 사이트 전체 점검이면 전체 범위를 씁니다.\n실행 사유를 적고 캐시 무효화 실행을 누릅니다.\n공개 화면을 새로 열어 반영을 확인하고 이력에 기록이 남았는지 봅니다."}}, {"id": "b-manual-22-e", "type": "HEADING", "data": {"text": "자주 묻는 질문", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-22-f", "type": "ACCORDION", "data": {"items": "전체 무효화를 자주 해도 되나요? | 캐시가 비면 첫 조회가 느려집니다. 필요한 범위만 골라 실행하세요.\n무효화해도 옛 화면이 보입니다. | 브라우저 캐시나 CDN 캐시가 남아 있을 수 있습니다. 강력 새로고침으로 확인하고, 계속되면 배포 상태를 점검하세요."}}]'::jsonb) WITH ORDINALITY AS t(elem, ord)
  ) merged
)) WHERE content_id IN (SELECT id FROM cms_content WHERE slug = 'admin-guide-22-site-cache') AND metadata::text NOT LIKE '%b-manual-22-a%';
UPDATE cms_content SET metadata = jsonb_set(metadata, '{blocks}', (
  SELECT jsonb_agg(elem ORDER BY ord) FROM (
    SELECT elem, (CASE WHEN elem->>'type' = 'CTA' THEN 1000000 ELSE ord END) AS ord
    FROM jsonb_array_elements(metadata->'blocks') WITH ORDINALITY AS t(elem, ord)
    UNION ALL
    SELECT elem, 500000 + ord FROM jsonb_array_elements('[{"id": "b-manual-23-a", "type": "HEADING", "data": {"text": "화면 구성", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-23-b", "type": "TABLE", "data": {"caption": "검색 운영 화면 구성", "rows": "영역 | 설명\n실행 유형 | 빠른 재색인과 초기화 후 재색인 중 고릅니다. 대량 데이터 환경에서는 작업 시간이 길어질 수 있습니다.\n실행 이력 | 최근 50건의 재색인 실행 기록을 보여 줍니다."}}, {"id": "b-manual-23-c", "type": "HEADING", "data": {"text": "작업 절차", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-23-d", "type": "LIST", "data": {"style": "number", "items": "새 콘텐츠가 검색에 안 나오면 빠른 재색인을 먼저 실행합니다.\n삭제된 콘텐츠가 검색에 남거나 색인 구조가 바뀌었으면 초기화 후 재색인을 실행합니다.\n실행 이력에서 완료 여부를 확인합니다.\n공개 통합검색에서 대표 키워드로 결과가 맞는지 확인합니다."}}, {"id": "b-manual-23-e", "type": "HEADING", "data": {"text": "자주 묻는 질문", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-23-f", "type": "ACCORDION", "data": {"items": "재색인 중 검색이 멈추나요? | 빠른 재색인은 기존 색인을 유지하며 채웁니다. 초기화 후 재색인은 완료 전까지 결과가 비어 보일 수 있어 점검 시간에 실행하세요.\n재색인해도 특정 글이 안 나옵니다. | 콘텐츠가 발행 상태인지, 만료·보관 상태가 아닌지 먼저 확인하세요."}}]'::jsonb) WITH ORDINALITY AS t(elem, ord)
  ) merged
)) WHERE slug = 'admin-guide-23-site-search-index' AND metadata::text NOT LIKE '%b-manual-23-a%';
UPDATE cms_content_revision SET metadata = jsonb_set(metadata, '{blocks}', (
  SELECT jsonb_agg(elem ORDER BY ord) FROM (
    SELECT elem, (CASE WHEN elem->>'type' = 'CTA' THEN 1000000 ELSE ord END) AS ord
    FROM jsonb_array_elements(metadata->'blocks') WITH ORDINALITY AS t(elem, ord)
    UNION ALL
    SELECT elem, 500000 + ord FROM jsonb_array_elements('[{"id": "b-manual-23-a", "type": "HEADING", "data": {"text": "화면 구성", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-23-b", "type": "TABLE", "data": {"caption": "검색 운영 화면 구성", "rows": "영역 | 설명\n실행 유형 | 빠른 재색인과 초기화 후 재색인 중 고릅니다. 대량 데이터 환경에서는 작업 시간이 길어질 수 있습니다.\n실행 이력 | 최근 50건의 재색인 실행 기록을 보여 줍니다."}}, {"id": "b-manual-23-c", "type": "HEADING", "data": {"text": "작업 절차", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-23-d", "type": "LIST", "data": {"style": "number", "items": "새 콘텐츠가 검색에 안 나오면 빠른 재색인을 먼저 실행합니다.\n삭제된 콘텐츠가 검색에 남거나 색인 구조가 바뀌었으면 초기화 후 재색인을 실행합니다.\n실행 이력에서 완료 여부를 확인합니다.\n공개 통합검색에서 대표 키워드로 결과가 맞는지 확인합니다."}}, {"id": "b-manual-23-e", "type": "HEADING", "data": {"text": "자주 묻는 질문", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-23-f", "type": "ACCORDION", "data": {"items": "재색인 중 검색이 멈추나요? | 빠른 재색인은 기존 색인을 유지하며 채웁니다. 초기화 후 재색인은 완료 전까지 결과가 비어 보일 수 있어 점검 시간에 실행하세요.\n재색인해도 특정 글이 안 나옵니다. | 콘텐츠가 발행 상태인지, 만료·보관 상태가 아닌지 먼저 확인하세요."}}]'::jsonb) WITH ORDINALITY AS t(elem, ord)
  ) merged
)) WHERE content_id IN (SELECT id FROM cms_content WHERE slug = 'admin-guide-23-site-search-index') AND metadata::text NOT LIKE '%b-manual-23-a%';
UPDATE cms_content SET metadata = jsonb_set(metadata, '{blocks}', (
  SELECT jsonb_agg(elem ORDER BY ord) FROM (
    SELECT elem, (CASE WHEN elem->>'type' = 'CTA' THEN 1000000 ELSE ord END) AS ord
    FROM jsonb_array_elements(metadata->'blocks') WITH ORDINALITY AS t(elem, ord)
    UNION ALL
    SELECT elem, 500000 + ord FROM jsonb_array_elements('[{"id": "b-manual-24-a", "type": "HEADING", "data": {"text": "화면 구성", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-24-b", "type": "TABLE", "data": {"caption": "사용자 관리 화면 구성", "rows": "영역 | 설명\n검색 조건 | 사용자ID·이름·상태 등 조건으로 계정을 좁힙니다.\n사용자 목록 | 사용자ID·사용자명·이메일·계정 상태·역할명·부서·전화번호·마지막 로그인·유효 기간·생성/수정 시각을 보여 줍니다.\n계정 추가 | 새 계정을 만들고 역할과 유효 기간을 정합니다.\n다운로드 | 목록을 파일로 내려받습니다. 다운로드 사유와 이력은 다운로드 사유 관리에 남습니다."}}, {"id": "b-manual-24-c", "type": "HEADING", "data": {"text": "작업 절차", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-24-d", "type": "LIST", "data": {"style": "number", "items": "계정 추가에서 사용자ID·이메일·역할을 정해 계정을 만듭니다.\n역할은 권한 관리에서 메뉴·액션 범위가 맞는지 함께 확인합니다.\n퇴사·휴직 시 계정 상태를 비활성으로 바꾸거나 유효 종료일을 정합니다.\n마지막 로그인으로 장기 미사용 계정을 점검합니다."}}, {"id": "b-manual-24-e", "type": "HEADING", "data": {"text": "자주 묻는 질문", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-24-f", "type": "ACCORDION", "data": {"items": "최고 관리자 계정을 지워도 되나요? | 마지막 최고 관리자를 지우면 운영이 막힐 수 있습니다. 다른 최고 관리자를 먼저 지정하세요.\n비밀번호를 잊었다고 합니다. | 관리자 초기화 절차로 임시 비밀번호를 발급하고 첫 로그인 시 변경하게 하세요."}}]'::jsonb) WITH ORDINALITY AS t(elem, ord)
  ) merged
)) WHERE slug = 'admin-guide-24-system-users' AND metadata::text NOT LIKE '%b-manual-24-a%';
UPDATE cms_content_revision SET metadata = jsonb_set(metadata, '{blocks}', (
  SELECT jsonb_agg(elem ORDER BY ord) FROM (
    SELECT elem, (CASE WHEN elem->>'type' = 'CTA' THEN 1000000 ELSE ord END) AS ord
    FROM jsonb_array_elements(metadata->'blocks') WITH ORDINALITY AS t(elem, ord)
    UNION ALL
    SELECT elem, 500000 + ord FROM jsonb_array_elements('[{"id": "b-manual-24-a", "type": "HEADING", "data": {"text": "화면 구성", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-24-b", "type": "TABLE", "data": {"caption": "사용자 관리 화면 구성", "rows": "영역 | 설명\n검색 조건 | 사용자ID·이름·상태 등 조건으로 계정을 좁힙니다.\n사용자 목록 | 사용자ID·사용자명·이메일·계정 상태·역할명·부서·전화번호·마지막 로그인·유효 기간·생성/수정 시각을 보여 줍니다.\n계정 추가 | 새 계정을 만들고 역할과 유효 기간을 정합니다.\n다운로드 | 목록을 파일로 내려받습니다. 다운로드 사유와 이력은 다운로드 사유 관리에 남습니다."}}, {"id": "b-manual-24-c", "type": "HEADING", "data": {"text": "작업 절차", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-24-d", "type": "LIST", "data": {"style": "number", "items": "계정 추가에서 사용자ID·이메일·역할을 정해 계정을 만듭니다.\n역할은 권한 관리에서 메뉴·액션 범위가 맞는지 함께 확인합니다.\n퇴사·휴직 시 계정 상태를 비활성으로 바꾸거나 유효 종료일을 정합니다.\n마지막 로그인으로 장기 미사용 계정을 점검합니다."}}, {"id": "b-manual-24-e", "type": "HEADING", "data": {"text": "자주 묻는 질문", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-24-f", "type": "ACCORDION", "data": {"items": "최고 관리자 계정을 지워도 되나요? | 마지막 최고 관리자를 지우면 운영이 막힐 수 있습니다. 다른 최고 관리자를 먼저 지정하세요.\n비밀번호를 잊었다고 합니다. | 관리자 초기화 절차로 임시 비밀번호를 발급하고 첫 로그인 시 변경하게 하세요."}}]'::jsonb) WITH ORDINALITY AS t(elem, ord)
  ) merged
)) WHERE content_id IN (SELECT id FROM cms_content WHERE slug = 'admin-guide-24-system-users') AND metadata::text NOT LIKE '%b-manual-24-a%';
UPDATE cms_content SET metadata = jsonb_set(metadata, '{blocks}', (
  SELECT jsonb_agg(elem ORDER BY ord) FROM (
    SELECT elem, (CASE WHEN elem->>'type' = 'CTA' THEN 1000000 ELSE ord END) AS ord
    FROM jsonb_array_elements(metadata->'blocks') WITH ORDINALITY AS t(elem, ord)
    UNION ALL
    SELECT elem, 500000 + ord FROM jsonb_array_elements('[{"id": "b-manual-25-a", "type": "HEADING", "data": {"text": "화면 구성", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-25-b", "type": "TABLE", "data": {"caption": "계정 신청 관리 화면 구성", "rows": "영역 | 설명\n검색 조건 | 상태 등 조건으로 신청을 좁힙니다.\n신청 목록 | ID·상태·사용자 ID·사용자명·이메일·신청일시·처리일시·처리자를 보여 줍니다.\n다운로드 | 신청 목록을 파일로 내려받습니다."}}, {"id": "b-manual-25-c", "type": "HEADING", "data": {"text": "작업 절차", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-25-d", "type": "LIST", "data": {"style": "number", "items": "새 신청이 접수되면 신청자 정보와 소속을 확인합니다.\n승인할 때는 부여할 역할과 유효 기간을 정합니다.\n반려할 때는 사유를 남겨 신청자가 알 수 있게 합니다.\n처리일시·처리자로 누가 언제 처리했는지 추적합니다."}}, {"id": "b-manual-25-e", "type": "HEADING", "data": {"text": "자주 묻는 질문", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-25-f", "type": "ACCORDION", "data": {"items": "신청이 안 보입니다. | 검색 조건의 상태 필터를 초기화하세요. 새 신청은 접수 상태로 들어옵니다.\n승인했는데 로그인이 안 됩니다. | 계정 상태와 유효 기간, 역할 권한을 사용자 관리에서 확인하세요."}}]'::jsonb) WITH ORDINALITY AS t(elem, ord)
  ) merged
)) WHERE slug = 'admin-guide-25-system-requests' AND metadata::text NOT LIKE '%b-manual-25-a%';
UPDATE cms_content_revision SET metadata = jsonb_set(metadata, '{blocks}', (
  SELECT jsonb_agg(elem ORDER BY ord) FROM (
    SELECT elem, (CASE WHEN elem->>'type' = 'CTA' THEN 1000000 ELSE ord END) AS ord
    FROM jsonb_array_elements(metadata->'blocks') WITH ORDINALITY AS t(elem, ord)
    UNION ALL
    SELECT elem, 500000 + ord FROM jsonb_array_elements('[{"id": "b-manual-25-a", "type": "HEADING", "data": {"text": "화면 구성", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-25-b", "type": "TABLE", "data": {"caption": "계정 신청 관리 화면 구성", "rows": "영역 | 설명\n검색 조건 | 상태 등 조건으로 신청을 좁힙니다.\n신청 목록 | ID·상태·사용자 ID·사용자명·이메일·신청일시·처리일시·처리자를 보여 줍니다.\n다운로드 | 신청 목록을 파일로 내려받습니다."}}, {"id": "b-manual-25-c", "type": "HEADING", "data": {"text": "작업 절차", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-25-d", "type": "LIST", "data": {"style": "number", "items": "새 신청이 접수되면 신청자 정보와 소속을 확인합니다.\n승인할 때는 부여할 역할과 유효 기간을 정합니다.\n반려할 때는 사유를 남겨 신청자가 알 수 있게 합니다.\n처리일시·처리자로 누가 언제 처리했는지 추적합니다."}}, {"id": "b-manual-25-e", "type": "HEADING", "data": {"text": "자주 묻는 질문", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-25-f", "type": "ACCORDION", "data": {"items": "신청이 안 보입니다. | 검색 조건의 상태 필터를 초기화하세요. 새 신청은 접수 상태로 들어옵니다.\n승인했는데 로그인이 안 됩니다. | 계정 상태와 유효 기간, 역할 권한을 사용자 관리에서 확인하세요."}}]'::jsonb) WITH ORDINALITY AS t(elem, ord)
  ) merged
)) WHERE content_id IN (SELECT id FROM cms_content WHERE slug = 'admin-guide-25-system-requests') AND metadata::text NOT LIKE '%b-manual-25-a%';
UPDATE cms_content SET metadata = jsonb_set(metadata, '{blocks}', (
  SELECT jsonb_agg(elem ORDER BY ord) FROM (
    SELECT elem, (CASE WHEN elem->>'type' = 'CTA' THEN 1000000 ELSE ord END) AS ord
    FROM jsonb_array_elements(metadata->'blocks') WITH ORDINALITY AS t(elem, ord)
    UNION ALL
    SELECT elem, 500000 + ord FROM jsonb_array_elements('[{"id": "b-manual-26-a", "type": "HEADING", "data": {"text": "화면 구성", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-26-b", "type": "TABLE", "data": {"caption": "권한 관리 화면 구성", "rows": "영역 | 설명\n메뉴 목록 | 그룹·메뉴·경로·match 방식·리소스 코드를 전체 메뉴 기준으로 보여 줍니다.\n역할별 권한 | AUTHOR·EDITOR·REVIEWER·SUPER_ADMIN·VIEWER 역할별 접근 여부를 정합니다.\nAction 제어 | 메뉴 안에서 허용할 액션을 세부 조정합니다.\n메뉴 정보 | 메뉴 설명과 진입 조건을 확인합니다."}}, {"id": "b-manual-26-c", "type": "HEADING", "data": {"text": "작업 절차", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-26-d", "type": "LIST", "data": {"style": "number", "items": "메뉴를 골라 역할별 접근 권한을 부여하거나 회수합니다.\nAction 제어에서 조회만 허용할지 등록·수정·삭제까지 허용할지 정합니다.\n변경 후 해당 역할 계정으로 로그인해 메뉴 노출과 직접 URL 접근이 함께 막히는지 확인합니다.\n통계·템플릿처럼 실무자가 쓰는 메뉴는 역할에 맞게 열어 두는 것을 기본으로 합니다."}}, {"id": "b-manual-26-e", "type": "HEADING", "data": {"text": "자주 묻는 질문", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-26-f", "type": "ACCORDION", "data": {"items": "메뉴를 숨겼는데 URL로 들어갑니다. | 권한은 메뉴·라우트·버튼·API가 같은 DB 권한으로 묶여 있어 접근 권한을 회수하면 직접 URL과 API도 함께 막힙니다.\n권한을 바꿨는데 바로 반영이 안 됩니다. | 사용자가 다시 로그인하면 새 권한이 적용됩니다. 급하면 세션을 만료시키세요."}}]'::jsonb) WITH ORDINALITY AS t(elem, ord)
  ) merged
)) WHERE slug = 'admin-guide-26-system-rbac-menus' AND metadata::text NOT LIKE '%b-manual-26-a%';
UPDATE cms_content_revision SET metadata = jsonb_set(metadata, '{blocks}', (
  SELECT jsonb_agg(elem ORDER BY ord) FROM (
    SELECT elem, (CASE WHEN elem->>'type' = 'CTA' THEN 1000000 ELSE ord END) AS ord
    FROM jsonb_array_elements(metadata->'blocks') WITH ORDINALITY AS t(elem, ord)
    UNION ALL
    SELECT elem, 500000 + ord FROM jsonb_array_elements('[{"id": "b-manual-26-a", "type": "HEADING", "data": {"text": "화면 구성", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-26-b", "type": "TABLE", "data": {"caption": "권한 관리 화면 구성", "rows": "영역 | 설명\n메뉴 목록 | 그룹·메뉴·경로·match 방식·리소스 코드를 전체 메뉴 기준으로 보여 줍니다.\n역할별 권한 | AUTHOR·EDITOR·REVIEWER·SUPER_ADMIN·VIEWER 역할별 접근 여부를 정합니다.\nAction 제어 | 메뉴 안에서 허용할 액션을 세부 조정합니다.\n메뉴 정보 | 메뉴 설명과 진입 조건을 확인합니다."}}, {"id": "b-manual-26-c", "type": "HEADING", "data": {"text": "작업 절차", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-26-d", "type": "LIST", "data": {"style": "number", "items": "메뉴를 골라 역할별 접근 권한을 부여하거나 회수합니다.\nAction 제어에서 조회만 허용할지 등록·수정·삭제까지 허용할지 정합니다.\n변경 후 해당 역할 계정으로 로그인해 메뉴 노출과 직접 URL 접근이 함께 막히는지 확인합니다.\n통계·템플릿처럼 실무자가 쓰는 메뉴는 역할에 맞게 열어 두는 것을 기본으로 합니다."}}, {"id": "b-manual-26-e", "type": "HEADING", "data": {"text": "자주 묻는 질문", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-26-f", "type": "ACCORDION", "data": {"items": "메뉴를 숨겼는데 URL로 들어갑니다. | 권한은 메뉴·라우트·버튼·API가 같은 DB 권한으로 묶여 있어 접근 권한을 회수하면 직접 URL과 API도 함께 막힙니다.\n권한을 바꿨는데 바로 반영이 안 됩니다. | 사용자가 다시 로그인하면 새 권한이 적용됩니다. 급하면 세션을 만료시키세요."}}]'::jsonb) WITH ORDINALITY AS t(elem, ord)
  ) merged
)) WHERE content_id IN (SELECT id FROM cms_content WHERE slug = 'admin-guide-26-system-rbac-menus') AND metadata::text NOT LIKE '%b-manual-26-a%';
UPDATE cms_content SET metadata = jsonb_set(metadata, '{blocks}', (
  SELECT jsonb_agg(elem ORDER BY ord) FROM (
    SELECT elem, (CASE WHEN elem->>'type' = 'CTA' THEN 1000000 ELSE ord END) AS ord
    FROM jsonb_array_elements(metadata->'blocks') WITH ORDINALITY AS t(elem, ord)
    UNION ALL
    SELECT elem, 500000 + ord FROM jsonb_array_elements('[{"id": "b-manual-27-a", "type": "HEADING", "data": {"text": "화면 구성", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-27-b", "type": "TABLE", "data": {"caption": "공통코드 관리 화면 구성", "rows": "영역 | 설명\n그룹 | 공통코드 그룹 키·이름·상태를 관리하고 순서를 저장합니다.\n코드 | 그룹을 선택하면 하위 코드 항목을 등록·수정합니다.\n검색 | 그룹 키·이름으로 목록을 좁힙니다."}}, {"id": "b-manual-27-c", "type": "HEADING", "data": {"text": "작업 절차", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-27-d", "type": "LIST", "data": {"style": "number", "items": "그룹을 선택해 코드 항목을 확인합니다.\n새 코드가 필요하면 그룹을 먼저 만들고 항목을 등록합니다.\n순서를 바꿨으면 순서 저장을 눌러 반영합니다.\n쓰지 않는 그룹·코드는 상태를 사용 중지로 바꿉니다."}}, {"id": "b-manual-27-e", "type": "HEADING", "data": {"text": "자주 묻는 질문", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-27-f", "type": "ACCORDION", "data": {"items": "코드 키를 바꿔도 되나요? | 키는 연동 기준이라 운영 중 변경은 피하세요. 새 코드를 추가하고 기존 코드는 중지하세요.\n코드를 지우면 참조 데이터는요? | 참조 중인 데이터가 있으면 삭제보다 중지가 안전합니다."}}]'::jsonb) WITH ORDINALITY AS t(elem, ord)
  ) merged
)) WHERE slug = 'admin-guide-27-system-code' AND metadata::text NOT LIKE '%b-manual-27-a%';
UPDATE cms_content_revision SET metadata = jsonb_set(metadata, '{blocks}', (
  SELECT jsonb_agg(elem ORDER BY ord) FROM (
    SELECT elem, (CASE WHEN elem->>'type' = 'CTA' THEN 1000000 ELSE ord END) AS ord
    FROM jsonb_array_elements(metadata->'blocks') WITH ORDINALITY AS t(elem, ord)
    UNION ALL
    SELECT elem, 500000 + ord FROM jsonb_array_elements('[{"id": "b-manual-27-a", "type": "HEADING", "data": {"text": "화면 구성", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-27-b", "type": "TABLE", "data": {"caption": "공통코드 관리 화면 구성", "rows": "영역 | 설명\n그룹 | 공통코드 그룹 키·이름·상태를 관리하고 순서를 저장합니다.\n코드 | 그룹을 선택하면 하위 코드 항목을 등록·수정합니다.\n검색 | 그룹 키·이름으로 목록을 좁힙니다."}}, {"id": "b-manual-27-c", "type": "HEADING", "data": {"text": "작업 절차", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-27-d", "type": "LIST", "data": {"style": "number", "items": "그룹을 선택해 코드 항목을 확인합니다.\n새 코드가 필요하면 그룹을 먼저 만들고 항목을 등록합니다.\n순서를 바꿨으면 순서 저장을 눌러 반영합니다.\n쓰지 않는 그룹·코드는 상태를 사용 중지로 바꿉니다."}}, {"id": "b-manual-27-e", "type": "HEADING", "data": {"text": "자주 묻는 질문", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-27-f", "type": "ACCORDION", "data": {"items": "코드 키를 바꿔도 되나요? | 키는 연동 기준이라 운영 중 변경은 피하세요. 새 코드를 추가하고 기존 코드는 중지하세요.\n코드를 지우면 참조 데이터는요? | 참조 중인 데이터가 있으면 삭제보다 중지가 안전합니다."}}]'::jsonb) WITH ORDINALITY AS t(elem, ord)
  ) merged
)) WHERE content_id IN (SELECT id FROM cms_content WHERE slug = 'admin-guide-27-system-code') AND metadata::text NOT LIKE '%b-manual-27-a%';
UPDATE cms_content SET metadata = jsonb_set(metadata, '{blocks}', (
  SELECT jsonb_agg(elem ORDER BY ord) FROM (
    SELECT elem, (CASE WHEN elem->>'type' = 'CTA' THEN 1000000 ELSE ord END) AS ord
    FROM jsonb_array_elements(metadata->'blocks') WITH ORDINALITY AS t(elem, ord)
    UNION ALL
    SELECT elem, 500000 + ord FROM jsonb_array_elements('[{"id": "b-manual-28-a", "type": "HEADING", "data": {"text": "화면 구성", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-28-b", "type": "TABLE", "data": {"caption": "인박스 템플릿 관리 화면 구성", "rows": "영역 | 설명\n템플릿 목록 | 템플릿 코드·템플릿 명·제목 템플릿·생성/수정자와 시각을 보여 줍니다.\n템플릿 생성 | 인박스용 제목·본문과 별도로 메일 전용 템플릿을 둘 수 있습니다. 비우면 메일도 인앱과 같은 치환 결과로 발송됩니다.\n치환 변수 | ${key} 형식 치환을 제목·본문에 씁니다."}}, {"id": "b-manual-28-c", "type": "HEADING", "data": {"text": "작업 절차", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-28-d", "type": "LIST", "data": {"style": "number", "items": "템플릿을 골라 제목·본문 문구를 조직 말투에 맞게 다듬습니다.\n치환 변수가 실제 값으로 바뀌는지 테스트 알림으로 확인합니다.\n메일 전용 문구가 필요하면 메일 템플릿을 따로 채웁니다.\n쓰지 않는 템플릿은 삭제 전에 해당 이벤트가 발생하는지 확인합니다."}}, {"id": "b-manual-28-e", "type": "HEADING", "data": {"text": "자주 묻는 질문", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-28-f", "type": "ACCORDION", "data": {"items": "치환 변수가 그대로 보입니다. | 변수 이름이 제공되는 키와 같은지 확인하세요. 없는 키는 치환되지 않습니다.\n메일만 문구를 다르게 하고 싶습니다. | 메일 전용 템플릿을 채우면 인박스와 메일 문구를 분리할 수 있습니다."}}]'::jsonb) WITH ORDINALITY AS t(elem, ord)
  ) merged
)) WHERE slug = 'admin-guide-28-system-templates' AND metadata::text NOT LIKE '%b-manual-28-a%';
UPDATE cms_content_revision SET metadata = jsonb_set(metadata, '{blocks}', (
  SELECT jsonb_agg(elem ORDER BY ord) FROM (
    SELECT elem, (CASE WHEN elem->>'type' = 'CTA' THEN 1000000 ELSE ord END) AS ord
    FROM jsonb_array_elements(metadata->'blocks') WITH ORDINALITY AS t(elem, ord)
    UNION ALL
    SELECT elem, 500000 + ord FROM jsonb_array_elements('[{"id": "b-manual-28-a", "type": "HEADING", "data": {"text": "화면 구성", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-28-b", "type": "TABLE", "data": {"caption": "인박스 템플릿 관리 화면 구성", "rows": "영역 | 설명\n템플릿 목록 | 템플릿 코드·템플릿 명·제목 템플릿·생성/수정자와 시각을 보여 줍니다.\n템플릿 생성 | 인박스용 제목·본문과 별도로 메일 전용 템플릿을 둘 수 있습니다. 비우면 메일도 인앱과 같은 치환 결과로 발송됩니다.\n치환 변수 | ${key} 형식 치환을 제목·본문에 씁니다."}}, {"id": "b-manual-28-c", "type": "HEADING", "data": {"text": "작업 절차", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-28-d", "type": "LIST", "data": {"style": "number", "items": "템플릿을 골라 제목·본문 문구를 조직 말투에 맞게 다듬습니다.\n치환 변수가 실제 값으로 바뀌는지 테스트 알림으로 확인합니다.\n메일 전용 문구가 필요하면 메일 템플릿을 따로 채웁니다.\n쓰지 않는 템플릿은 삭제 전에 해당 이벤트가 발생하는지 확인합니다."}}, {"id": "b-manual-28-e", "type": "HEADING", "data": {"text": "자주 묻는 질문", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-28-f", "type": "ACCORDION", "data": {"items": "치환 변수가 그대로 보입니다. | 변수 이름이 제공되는 키와 같은지 확인하세요. 없는 키는 치환되지 않습니다.\n메일만 문구를 다르게 하고 싶습니다. | 메일 전용 템플릿을 채우면 인박스와 메일 문구를 분리할 수 있습니다."}}]'::jsonb) WITH ORDINALITY AS t(elem, ord)
  ) merged
)) WHERE content_id IN (SELECT id FROM cms_content WHERE slug = 'admin-guide-28-system-templates') AND metadata::text NOT LIKE '%b-manual-28-a%';
UPDATE cms_content SET metadata = jsonb_set(metadata, '{blocks}', (
  SELECT jsonb_agg(elem ORDER BY ord) FROM (
    SELECT elem, (CASE WHEN elem->>'type' = 'CTA' THEN 1000000 ELSE ord END) AS ord
    FROM jsonb_array_elements(metadata->'blocks') WITH ORDINALITY AS t(elem, ord)
    UNION ALL
    SELECT elem, 500000 + ord FROM jsonb_array_elements('[{"id": "b-manual-29-a", "type": "HEADING", "data": {"text": "화면 구성", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-29-b", "type": "TABLE", "data": {"caption": "그룹(테넌트) 관리 화면 구성", "rows": "영역 | 설명\n검색 조건 | 그룹 코드·이름 등 조건으로 목록을 좁힙니다.\n그룹 목록 | 그룹 코드·그룹명·사용 여부·정렬·소속 사용자 수·자산 수·그룹 권한 수·등록/수정 시각을 보여 줍니다.\n그룹 등록 | 새 그룹을 만들고 정렬과 사용 여부를 정합니다."}}, {"id": "b-manual-29-c", "type": "HEADING", "data": {"text": "작업 절차", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-29-d", "type": "LIST", "data": {"style": "number", "items": "그룹 등록으로 코드·이름·정렬을 정해 그룹을 만듭니다.\n사용자 관리에서 사용자를 그룹에 소속시키고 자산 저장소가 나뉘는지 확인합니다.\n소속 사용자와 자산 수를 보고 비어 있는 그룹을 정리합니다.\n삭제 전에는 소속 사용자와 자산이 없는지 반드시 확인합니다."}}, {"id": "b-manual-29-e", "type": "HEADING", "data": {"text": "자주 묻는 질문", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-29-f", "type": "ACCORDION", "data": {"items": "그룹을 지우면 소속 사용자는요? | 소속이 있는 그룹은 삭제 전에 사용자를 다른 그룹으로 옮기세요.\n그룹이 많으면 운영이 복잡해지나요? | 조직·저장소 분리 목적이 분명할 때만 나누세요. 기본 그룹만으로도 운영할 수 있습니다."}}]'::jsonb) WITH ORDINALITY AS t(elem, ord)
  ) merged
)) WHERE slug = 'admin-guide-29-system-groups' AND metadata::text NOT LIKE '%b-manual-29-a%';
UPDATE cms_content_revision SET metadata = jsonb_set(metadata, '{blocks}', (
  SELECT jsonb_agg(elem ORDER BY ord) FROM (
    SELECT elem, (CASE WHEN elem->>'type' = 'CTA' THEN 1000000 ELSE ord END) AS ord
    FROM jsonb_array_elements(metadata->'blocks') WITH ORDINALITY AS t(elem, ord)
    UNION ALL
    SELECT elem, 500000 + ord FROM jsonb_array_elements('[{"id": "b-manual-29-a", "type": "HEADING", "data": {"text": "화면 구성", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-29-b", "type": "TABLE", "data": {"caption": "그룹(테넌트) 관리 화면 구성", "rows": "영역 | 설명\n검색 조건 | 그룹 코드·이름 등 조건으로 목록을 좁힙니다.\n그룹 목록 | 그룹 코드·그룹명·사용 여부·정렬·소속 사용자 수·자산 수·그룹 권한 수·등록/수정 시각을 보여 줍니다.\n그룹 등록 | 새 그룹을 만들고 정렬과 사용 여부를 정합니다."}}, {"id": "b-manual-29-c", "type": "HEADING", "data": {"text": "작업 절차", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-29-d", "type": "LIST", "data": {"style": "number", "items": "그룹 등록으로 코드·이름·정렬을 정해 그룹을 만듭니다.\n사용자 관리에서 사용자를 그룹에 소속시키고 자산 저장소가 나뉘는지 확인합니다.\n소속 사용자와 자산 수를 보고 비어 있는 그룹을 정리합니다.\n삭제 전에는 소속 사용자와 자산이 없는지 반드시 확인합니다."}}, {"id": "b-manual-29-e", "type": "HEADING", "data": {"text": "자주 묻는 질문", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-29-f", "type": "ACCORDION", "data": {"items": "그룹을 지우면 소속 사용자는요? | 소속이 있는 그룹은 삭제 전에 사용자를 다른 그룹으로 옮기세요.\n그룹이 많으면 운영이 복잡해지나요? | 조직·저장소 분리 목적이 분명할 때만 나누세요. 기본 그룹만으로도 운영할 수 있습니다."}}]'::jsonb) WITH ORDINALITY AS t(elem, ord)
  ) merged
)) WHERE content_id IN (SELECT id FROM cms_content WHERE slug = 'admin-guide-29-system-groups') AND metadata::text NOT LIKE '%b-manual-29-a%';
UPDATE cms_content SET metadata = jsonb_set(metadata, '{blocks}', (
  SELECT jsonb_agg(elem ORDER BY ord) FROM (
    SELECT elem, (CASE WHEN elem->>'type' = 'CTA' THEN 1000000 ELSE ord END) AS ord
    FROM jsonb_array_elements(metadata->'blocks') WITH ORDINALITY AS t(elem, ord)
    UNION ALL
    SELECT elem, 500000 + ord FROM jsonb_array_elements('[{"id": "b-manual-30-a", "type": "HEADING", "data": {"text": "화면 구성", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-30-b", "type": "TABLE", "data": {"caption": "접근 로그 조회 화면 구성", "rows": "영역 | 설명\n검색 조건 | 기간·사용자·성공 여부 등 조건으로 로그를 좁힙니다.\n로그 목록 | 접근 유형·사용자·역할·작업 유형·리소스·요청 URI·메서드·클라이언트 IP·User-Agent·성공 여부·응답/에러 코드·추적 ID·소요 시간을 보여 줍니다.\n다운로드 | 조회 결과를 파일로 내려받습니다."}}, {"id": "b-manual-30-c", "type": "HEADING", "data": {"text": "작업 절차", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-30-d", "type": "LIST", "data": {"style": "number", "items": "문제가 된 시간대와 사용자로 조건을 좁혀 조회합니다.\n실패 응답의 에러 코드·메시지와 추적 ID로 원인을 좁힙니다.\n필요하면 다운로드해 보안 점검 자료로 남깁니다."}}, {"id": "b-manual-30-e", "type": "HEADING", "data": {"text": "자주 묻는 질문", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-30-f", "type": "ACCORDION", "data": {"items": "로그가 비어 보입니다. | 검색 기간과 성공 여부 필터를 확인하세요. 접근 로그는 기록 대상 요청부터 쌓입니다.\n개인정보가 로그에 남나요? | IP·User-Agent 같은 접속 정보가 포함되므로 다운로드 파일은 보안 규정에 따라 보관하세요."}}]'::jsonb) WITH ORDINALITY AS t(elem, ord)
  ) merged
)) WHERE slug = 'admin-guide-30-logs-access' AND metadata::text NOT LIKE '%b-manual-30-a%';
UPDATE cms_content_revision SET metadata = jsonb_set(metadata, '{blocks}', (
  SELECT jsonb_agg(elem ORDER BY ord) FROM (
    SELECT elem, (CASE WHEN elem->>'type' = 'CTA' THEN 1000000 ELSE ord END) AS ord
    FROM jsonb_array_elements(metadata->'blocks') WITH ORDINALITY AS t(elem, ord)
    UNION ALL
    SELECT elem, 500000 + ord FROM jsonb_array_elements('[{"id": "b-manual-30-a", "type": "HEADING", "data": {"text": "화면 구성", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-30-b", "type": "TABLE", "data": {"caption": "접근 로그 조회 화면 구성", "rows": "영역 | 설명\n검색 조건 | 기간·사용자·성공 여부 등 조건으로 로그를 좁힙니다.\n로그 목록 | 접근 유형·사용자·역할·작업 유형·리소스·요청 URI·메서드·클라이언트 IP·User-Agent·성공 여부·응답/에러 코드·추적 ID·소요 시간을 보여 줍니다.\n다운로드 | 조회 결과를 파일로 내려받습니다."}}, {"id": "b-manual-30-c", "type": "HEADING", "data": {"text": "작업 절차", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-30-d", "type": "LIST", "data": {"style": "number", "items": "문제가 된 시간대와 사용자로 조건을 좁혀 조회합니다.\n실패 응답의 에러 코드·메시지와 추적 ID로 원인을 좁힙니다.\n필요하면 다운로드해 보안 점검 자료로 남깁니다."}}, {"id": "b-manual-30-e", "type": "HEADING", "data": {"text": "자주 묻는 질문", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-30-f", "type": "ACCORDION", "data": {"items": "로그가 비어 보입니다. | 검색 기간과 성공 여부 필터를 확인하세요. 접근 로그는 기록 대상 요청부터 쌓입니다.\n개인정보가 로그에 남나요? | IP·User-Agent 같은 접속 정보가 포함되므로 다운로드 파일은 보안 규정에 따라 보관하세요."}}]'::jsonb) WITH ORDINALITY AS t(elem, ord)
  ) merged
)) WHERE content_id IN (SELECT id FROM cms_content WHERE slug = 'admin-guide-30-logs-access') AND metadata::text NOT LIKE '%b-manual-30-a%';
UPDATE cms_content SET metadata = jsonb_set(metadata, '{blocks}', (
  SELECT jsonb_agg(elem ORDER BY ord) FROM (
    SELECT elem, (CASE WHEN elem->>'type' = 'CTA' THEN 1000000 ELSE ord END) AS ord
    FROM jsonb_array_elements(metadata->'blocks') WITH ORDINALITY AS t(elem, ord)
    UNION ALL
    SELECT elem, 500000 + ord FROM jsonb_array_elements('[{"id": "b-manual-31-a", "type": "HEADING", "data": {"text": "화면 구성", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-31-b", "type": "TABLE", "data": {"caption": "작업 로그 조회 화면 구성", "rows": "영역 | 설명\n검색 조건 | 기간·사용자·작업 유형 등 조건으로 이력을 좁힙니다.\n로그 목록 | 사용자·역할·작업 유형·리소스·요청 URI·메서드·IP·성공 여부·응답/에러 코드·요청/응답·추적 ID·소요 시간·기록 시각을 보여 줍니다.\n다운로드 | 조회 결과를 파일로 내려받습니다."}}, {"id": "b-manual-31-c", "type": "HEADING", "data": {"text": "작업 절차", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-31-d", "type": "LIST", "data": {"style": "number", "items": "변경이 의심되는 리소스와 시간대로 조건을 좁힙니다.\n요청/응답 내용으로 어떤 값이 바뀌었는지 확인합니다.\n추적 ID로 접근 로그와 연결해 전체 흐름을 봅니다."}}, {"id": "b-manual-31-e", "type": "HEADING", "data": {"text": "자주 묻는 질문", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-31-f", "type": "ACCORDION", "data": {"items": "삭제한 작업도 남나요? | 작업 로그는 삭제 행위 자체를 기록하므로 사후 추적이 가능합니다.\n로그를 지울 수 있나요? | 감사 목적상 임의 삭제는 막혀 있습니다. 보관 기간 정책은 운영 정책 문서를 따르세요."}}]'::jsonb) WITH ORDINALITY AS t(elem, ord)
  ) merged
)) WHERE slug = 'admin-guide-31-logs-audit-logs' AND metadata::text NOT LIKE '%b-manual-31-a%';
UPDATE cms_content_revision SET metadata = jsonb_set(metadata, '{blocks}', (
  SELECT jsonb_agg(elem ORDER BY ord) FROM (
    SELECT elem, (CASE WHEN elem->>'type' = 'CTA' THEN 1000000 ELSE ord END) AS ord
    FROM jsonb_array_elements(metadata->'blocks') WITH ORDINALITY AS t(elem, ord)
    UNION ALL
    SELECT elem, 500000 + ord FROM jsonb_array_elements('[{"id": "b-manual-31-a", "type": "HEADING", "data": {"text": "화면 구성", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-31-b", "type": "TABLE", "data": {"caption": "작업 로그 조회 화면 구성", "rows": "영역 | 설명\n검색 조건 | 기간·사용자·작업 유형 등 조건으로 이력을 좁힙니다.\n로그 목록 | 사용자·역할·작업 유형·리소스·요청 URI·메서드·IP·성공 여부·응답/에러 코드·요청/응답·추적 ID·소요 시간·기록 시각을 보여 줍니다.\n다운로드 | 조회 결과를 파일로 내려받습니다."}}, {"id": "b-manual-31-c", "type": "HEADING", "data": {"text": "작업 절차", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-31-d", "type": "LIST", "data": {"style": "number", "items": "변경이 의심되는 리소스와 시간대로 조건을 좁힙니다.\n요청/응답 내용으로 어떤 값이 바뀌었는지 확인합니다.\n추적 ID로 접근 로그와 연결해 전체 흐름을 봅니다."}}, {"id": "b-manual-31-e", "type": "HEADING", "data": {"text": "자주 묻는 질문", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-31-f", "type": "ACCORDION", "data": {"items": "삭제한 작업도 남나요? | 작업 로그는 삭제 행위 자체를 기록하므로 사후 추적이 가능합니다.\n로그를 지울 수 있나요? | 감사 목적상 임의 삭제는 막혀 있습니다. 보관 기간 정책은 운영 정책 문서를 따르세요."}}]'::jsonb) WITH ORDINALITY AS t(elem, ord)
  ) merged
)) WHERE content_id IN (SELECT id FROM cms_content WHERE slug = 'admin-guide-31-logs-audit-logs') AND metadata::text NOT LIKE '%b-manual-31-a%';
UPDATE cms_content SET metadata = jsonb_set(metadata, '{blocks}', (
  SELECT jsonb_agg(elem ORDER BY ord) FROM (
    SELECT elem, (CASE WHEN elem->>'type' = 'CTA' THEN 1000000 ELSE ord END) AS ord
    FROM jsonb_array_elements(metadata->'blocks') WITH ORDINALITY AS t(elem, ord)
    UNION ALL
    SELECT elem, 500000 + ord FROM jsonb_array_elements('[{"id": "b-manual-32-a", "type": "HEADING", "data": {"text": "화면 구성", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-32-b", "type": "TABLE", "data": {"caption": "다운로드 사유 관리 화면 구성", "rows": "영역 | 설명\n검색 조건 | 기간·사용자·성공 여부 등 조건으로 이력을 좁힙니다.\n이력 목록 | 유형·모드·포맷·건수·임계값·사용자·역할·성공·소요 시간·실행 시각·사유·필터 스냅샷을 보여 줍니다."}}, {"id": "b-manual-32-c", "type": "HEADING", "data": {"text": "작업 절차", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-32-d", "type": "LIST", "data": {"style": "number", "items": "대량 다운로드가 있었는지 기간과 건수로 확인합니다.\n사유와 필터 스냅샷으로 어떤 조건의 자료가 나갔는지 봅니다.\n이상한 내보내기가 있으면 사용자 계정과 권한을 점검합니다."}}, {"id": "b-manual-32-e", "type": "HEADING", "data": {"text": "자주 묻는 질문", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-32-f", "type": "ACCORDION", "data": {"items": "다운로드할 때 사유를 왜 적나요? | 개인정보·운영 자료 반출을 추적하기 위해서입니다. 사유는 이 화면에 그대로 남습니다.\n실패한 다운로드도 남나요? | 성공 여부와 함께 기록되므로 실패 시도도 추적할 수 있습니다."}}]'::jsonb) WITH ORDINALITY AS t(elem, ord)
  ) merged
)) WHERE slug = 'admin-guide-32-logs-export-download-logs' AND metadata::text NOT LIKE '%b-manual-32-a%';
UPDATE cms_content_revision SET metadata = jsonb_set(metadata, '{blocks}', (
  SELECT jsonb_agg(elem ORDER BY ord) FROM (
    SELECT elem, (CASE WHEN elem->>'type' = 'CTA' THEN 1000000 ELSE ord END) AS ord
    FROM jsonb_array_elements(metadata->'blocks') WITH ORDINALITY AS t(elem, ord)
    UNION ALL
    SELECT elem, 500000 + ord FROM jsonb_array_elements('[{"id": "b-manual-32-a", "type": "HEADING", "data": {"text": "화면 구성", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-32-b", "type": "TABLE", "data": {"caption": "다운로드 사유 관리 화면 구성", "rows": "영역 | 설명\n검색 조건 | 기간·사용자·성공 여부 등 조건으로 이력을 좁힙니다.\n이력 목록 | 유형·모드·포맷·건수·임계값·사용자·역할·성공·소요 시간·실행 시각·사유·필터 스냅샷을 보여 줍니다."}}, {"id": "b-manual-32-c", "type": "HEADING", "data": {"text": "작업 절차", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-32-d", "type": "LIST", "data": {"style": "number", "items": "대량 다운로드가 있었는지 기간과 건수로 확인합니다.\n사유와 필터 스냅샷으로 어떤 조건의 자료가 나갔는지 봅니다.\n이상한 내보내기가 있으면 사용자 계정과 권한을 점검합니다."}}, {"id": "b-manual-32-e", "type": "HEADING", "data": {"text": "자주 묻는 질문", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-32-f", "type": "ACCORDION", "data": {"items": "다운로드할 때 사유를 왜 적나요? | 개인정보·운영 자료 반출을 추적하기 위해서입니다. 사유는 이 화면에 그대로 남습니다.\n실패한 다운로드도 남나요? | 성공 여부와 함께 기록되므로 실패 시도도 추적할 수 있습니다."}}]'::jsonb) WITH ORDINALITY AS t(elem, ord)
  ) merged
)) WHERE content_id IN (SELECT id FROM cms_content WHERE slug = 'admin-guide-32-logs-export-download-logs') AND metadata::text NOT LIKE '%b-manual-32-a%';
UPDATE cms_content SET metadata = jsonb_set(metadata, '{blocks}', (
  SELECT jsonb_agg(elem ORDER BY ord) FROM (
    SELECT elem, (CASE WHEN elem->>'type' = 'CTA' THEN 1000000 ELSE ord END) AS ord
    FROM jsonb_array_elements(metadata->'blocks') WITH ORDINALITY AS t(elem, ord)
    UNION ALL
    SELECT elem, 500000 + ord FROM jsonb_array_elements('[{"id": "b-manual-33-a", "type": "HEADING", "data": {"text": "화면 구성", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-33-b", "type": "TABLE", "data": {"caption": "인박스 조회 화면 구성", "rows": "영역 | 설명\n검색 조건 | 구분·상태 등 조건으로 알림을 좁힙니다.\n알림 목록 | 구분·상태·제목·발신자·발신시간을 표로 보여 줍니다.\n다운로드 | 알림 목록을 파일로 내려받습니다."}}, {"id": "b-manual-33-c", "type": "HEADING", "data": {"text": "작업 절차", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-33-d", "type": "LIST", "data": {"style": "number", "items": "읽지 않은 알림부터 확인해 결재·신청 처리로 이동합니다.\n처리한 알림은 상태가 바뀌었는지 확인합니다.\n알림이 오지 않으면 인박스 템플릿과 발송 설정을 점검합니다."}}, {"id": "b-manual-33-e", "type": "HEADING", "data": {"text": "자주 묻는 질문", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-33-f", "type": "ACCORDION", "data": {"items": "알림이 쌓여만 갑니다. | 구분·상태 필터로 처리 대상만 골라 보고, 오래된 알림은 보관 정책에 따라 정리하세요.\n메일 알림과 인박스는 같은가요? | 같은 이벤트로 발송되며 문구는 인박스 템플릿 관리에서 분리할 수 있습니다."}}]'::jsonb) WITH ORDINALITY AS t(elem, ord)
  ) merged
)) WHERE slug = 'admin-guide-33-notifications' AND metadata::text NOT LIKE '%b-manual-33-a%';
UPDATE cms_content_revision SET metadata = jsonb_set(metadata, '{blocks}', (
  SELECT jsonb_agg(elem ORDER BY ord) FROM (
    SELECT elem, (CASE WHEN elem->>'type' = 'CTA' THEN 1000000 ELSE ord END) AS ord
    FROM jsonb_array_elements(metadata->'blocks') WITH ORDINALITY AS t(elem, ord)
    UNION ALL
    SELECT elem, 500000 + ord FROM jsonb_array_elements('[{"id": "b-manual-33-a", "type": "HEADING", "data": {"text": "화면 구성", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-33-b", "type": "TABLE", "data": {"caption": "인박스 조회 화면 구성", "rows": "영역 | 설명\n검색 조건 | 구분·상태 등 조건으로 알림을 좁힙니다.\n알림 목록 | 구분·상태·제목·발신자·발신시간을 표로 보여 줍니다.\n다운로드 | 알림 목록을 파일로 내려받습니다."}}, {"id": "b-manual-33-c", "type": "HEADING", "data": {"text": "작업 절차", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-33-d", "type": "LIST", "data": {"style": "number", "items": "읽지 않은 알림부터 확인해 결재·신청 처리로 이동합니다.\n처리한 알림은 상태가 바뀌었는지 확인합니다.\n알림이 오지 않으면 인박스 템플릿과 발송 설정을 점검합니다."}}, {"id": "b-manual-33-e", "type": "HEADING", "data": {"text": "자주 묻는 질문", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-33-f", "type": "ACCORDION", "data": {"items": "알림이 쌓여만 갑니다. | 구분·상태 필터로 처리 대상만 골라 보고, 오래된 알림은 보관 정책에 따라 정리하세요.\n메일 알림과 인박스는 같은가요? | 같은 이벤트로 발송되며 문구는 인박스 템플릿 관리에서 분리할 수 있습니다."}}]'::jsonb) WITH ORDINALITY AS t(elem, ord)
  ) merged
)) WHERE content_id IN (SELECT id FROM cms_content WHERE slug = 'admin-guide-33-notifications') AND metadata::text NOT LIKE '%b-manual-33-a%';
UPDATE cms_content SET metadata = jsonb_set(metadata, '{blocks}', (
  SELECT jsonb_agg(elem ORDER BY ord) FROM (
    SELECT elem, (CASE WHEN elem->>'type' = 'CTA' THEN 1000000 ELSE ord END) AS ord
    FROM jsonb_array_elements(metadata->'blocks') WITH ORDINALITY AS t(elem, ord)
    UNION ALL
    SELECT elem, 500000 + ord FROM jsonb_array_elements('[{"id": "b-manual-34-a", "type": "HEADING", "data": {"text": "화면 구성", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-34-b", "type": "TABLE", "data": {"caption": "CSS 테마 화면 구성", "rows": "영역 | 설명\n현재 적용 현황 | 범위별로 적용된 테마를 보여 줍니다. 적용된 테마가 없으면 기본 디자인이 표시됩니다.\n테마 갤러리 | 샘플 7종(기본·딥 네이비 기업형·웜 페이퍼 매거진형·모노크롬 미니멀형·하이 콘트라스트 접근성형·프리미엄 금융 포털형·디지털 뱅킹형)과 등록 테마를 검색·정렬해 보여 줍니다.\n미리보기 | 적용 전후를 나란히 비교하고 범위를 골라 실제 적용될 모습을 확인합니다.\n다운로드·복사해 편집 | 샘플 CSS를 내려받아 수정하거나 복사본을 만들어 편집합니다.\n새 테마 업로드 | 작성 가이드와 키 목록을 참고해 만든 CSS 파일을 업로드합니다."}}, {"id": "b-manual-34-c", "type": "HEADING", "data": {"text": "작업 절차", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-34-d", "type": "LIST", "data": {"style": "number", "items": "테마 갤러리에서 샘플을 골라 미리보기로 적용 전후를 비교합니다. 같은 콘텐츠가 레이아웃·여백·타이포까지 다른 사이트처럼 바뀌는지 확인하세요.\n프리미엄 금융 포털형은 흰 배경·짙은 블루와 골드·촘촘한 메뉴와 표로 대형 금융 포털 느낌을, 디지털 뱅킹형은 연한 블루그레이 배경·큰 둥근 카드·알약 버튼으로 앱 같은 느낌을 냅니다.\n적용 범위를 전체·메인·메뉴·게시물 중에서 고릅니다. 좁은 범위가 우선합니다.\n적용 후 공개 화면에서 헤더·메뉴·히어로·빠른 메뉴·지표 카드·공지 목록·표가 의도대로 바뀌었는지 확인합니다.\n직접 만든 테마는 샘플을 내려받아 토큰(--sunset-*)과 영역·블록 키만 수정해 업로드하는 방식을 권장합니다. 버전 이력에서 이전 본문으로 롤백할 수 있습니다."}}, {"id": "b-manual-34-e", "type": "HEADING", "data": {"text": "자주 묻는 질문", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-34-f", "type": "ACCORDION", "data": {"items": "테마를 적용했는데 일부만 바뀝니다. | 범위 우선순위를 확인하세요. 게시물·메뉴 범위가 전체 범위보다 우선해 그 화면만 다른 테마가 적용될 수 있습니다.\nCSS 업로드가 거부됩니다. | 외부 @import나 스크립트 URL, 허용되지 않은 선택자가 있으면 차단됩니다. 키 목록 복사로 허용 키를 확인하세요.\n원래 디자인으로 되돌리고 싶습니다. | 적용을 해제하면 기본 디자인이 표시되고, 버전 이력에서 이전 테마 본문으로 롤백할 수도 있습니다."}}]'::jsonb) WITH ORDINALITY AS t(elem, ord)
  ) merged
)) WHERE slug = 'admin-guide-34-site-css-themes' AND metadata::text NOT LIKE '%b-manual-34-a%';
UPDATE cms_content_revision SET metadata = jsonb_set(metadata, '{blocks}', (
  SELECT jsonb_agg(elem ORDER BY ord) FROM (
    SELECT elem, (CASE WHEN elem->>'type' = 'CTA' THEN 1000000 ELSE ord END) AS ord
    FROM jsonb_array_elements(metadata->'blocks') WITH ORDINALITY AS t(elem, ord)
    UNION ALL
    SELECT elem, 500000 + ord FROM jsonb_array_elements('[{"id": "b-manual-34-a", "type": "HEADING", "data": {"text": "화면 구성", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-34-b", "type": "TABLE", "data": {"caption": "CSS 테마 화면 구성", "rows": "영역 | 설명\n현재 적용 현황 | 범위별로 적용된 테마를 보여 줍니다. 적용된 테마가 없으면 기본 디자인이 표시됩니다.\n테마 갤러리 | 샘플 7종(기본·딥 네이비 기업형·웜 페이퍼 매거진형·모노크롬 미니멀형·하이 콘트라스트 접근성형·프리미엄 금융 포털형·디지털 뱅킹형)과 등록 테마를 검색·정렬해 보여 줍니다.\n미리보기 | 적용 전후를 나란히 비교하고 범위를 골라 실제 적용될 모습을 확인합니다.\n다운로드·복사해 편집 | 샘플 CSS를 내려받아 수정하거나 복사본을 만들어 편집합니다.\n새 테마 업로드 | 작성 가이드와 키 목록을 참고해 만든 CSS 파일을 업로드합니다."}}, {"id": "b-manual-34-c", "type": "HEADING", "data": {"text": "작업 절차", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-34-d", "type": "LIST", "data": {"style": "number", "items": "테마 갤러리에서 샘플을 골라 미리보기로 적용 전후를 비교합니다. 같은 콘텐츠가 레이아웃·여백·타이포까지 다른 사이트처럼 바뀌는지 확인하세요.\n프리미엄 금융 포털형은 흰 배경·짙은 블루와 골드·촘촘한 메뉴와 표로 대형 금융 포털 느낌을, 디지털 뱅킹형은 연한 블루그레이 배경·큰 둥근 카드·알약 버튼으로 앱 같은 느낌을 냅니다.\n적용 범위를 전체·메인·메뉴·게시물 중에서 고릅니다. 좁은 범위가 우선합니다.\n적용 후 공개 화면에서 헤더·메뉴·히어로·빠른 메뉴·지표 카드·공지 목록·표가 의도대로 바뀌었는지 확인합니다.\n직접 만든 테마는 샘플을 내려받아 토큰(--sunset-*)과 영역·블록 키만 수정해 업로드하는 방식을 권장합니다. 버전 이력에서 이전 본문으로 롤백할 수 있습니다."}}, {"id": "b-manual-34-e", "type": "HEADING", "data": {"text": "자주 묻는 질문", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-manual-34-f", "type": "ACCORDION", "data": {"items": "테마를 적용했는데 일부만 바뀝니다. | 범위 우선순위를 확인하세요. 게시물·메뉴 범위가 전체 범위보다 우선해 그 화면만 다른 테마가 적용될 수 있습니다.\nCSS 업로드가 거부됩니다. | 외부 @import나 스크립트 URL, 허용되지 않은 선택자가 있으면 차단됩니다. 키 목록 복사로 허용 키를 확인하세요.\n원래 디자인으로 되돌리고 싶습니다. | 적용을 해제하면 기본 디자인이 표시되고, 버전 이력에서 이전 테마 본문으로 롤백할 수도 있습니다."}}]'::jsonb) WITH ORDINALITY AS t(elem, ord)
  ) merged
)) WHERE content_id IN (SELECT id FROM cms_content WHERE slug = 'admin-guide-34-site-css-themes') AND metadata::text NOT LIKE '%b-manual-34-a%';

-- 브랜드명 일반화: 블록 가이드 메타데이터의 동영상 공유 서비스 명칭을 일반 표현으로 바꾼다.
UPDATE cms_content SET metadata = replace(replace(metadata::text, 'YouTube', '동영상 공유 서비스'), 'Vimeo', '동영상 공유 서비스')::jsonb
WHERE metadata::text LIKE '%YouTube%' OR metadata::text LIKE '%Vimeo%';
UPDATE cms_content_revision SET metadata = replace(replace(metadata::text, 'YouTube', '동영상 공유 서비스'), 'Vimeo', '동영상 공유 서비스')::jsonb
WHERE metadata::text LIKE '%YouTube%' OR metadata::text LIKE '%Vimeo%';

-- 게시물 시드: 그룹 5종 x 2건. 제목 기준 가드로 기존 DB에서도 안전하게 적용된다.
INSERT INTO cms_post (group_id, title, body_html, status, active, created_by, updated_by)
SELECT g.id, 'SUNSET CMS를 소개합니다', '<p>SUNSET CMS는 콘텐츠 작성·결재·발행·검색·통계를 한 화면 흐름으로 잇는 범용 CMS입니다. 기본 사이트 자체가 제품 소개와 사용설명서 역할을 하도록 구성되어 있어, 설치 직후 공개 홈에서 소개를 읽고 관리자 메뉴별 가이드로 운영 방법을 익힐 수 있습니다. 이 게시물은 소개 그룹의 첫 글입니다.</p>', 'PUBLISHED', TRUE, NULL, NULL FROM cms_post_group g WHERE g.group_code = 'INTRO' AND NOT EXISTS (SELECT 1 FROM cms_post WHERE title = 'SUNSET CMS를 소개합니다')
;
INSERT INTO cms_post (group_id, title, body_html, status, active, created_by, updated_by)
SELECT g.id, '기본 콘텐츠로 시작하는 운영 순서', '<p>처음 운영을 시작할 때는 소개·공지사항·가이드·FAQ·자료실 그룹의 기본 게시물을 조직 내용으로 교체하고, 배너와 팝업의 사용 여부를 확인한 뒤, CSS 테마 샘플 7종 중 조직 성격에 맞는 테마를 적용하세요. 콘텐츠는 메뉴 노드별로 작성해 결재를 거쳐 발행하고, 게시물은 그룹 단위로 빠르게 운영합니다.</p>', 'PUBLISHED', TRUE, NULL, NULL FROM cms_post_group g WHERE g.group_code = 'INTRO' AND NOT EXISTS (SELECT 1 FROM cms_post WHERE title = '기본 콘텐츠로 시작하는 운영 순서')
;
INSERT INTO cms_post (group_id, title, body_html, status, active, created_by, updated_by)
SELECT g.id, '점검 안내 게시 방법', '<p>정기 점검이나 장애 공지는 공지사항 그룹 게시물로 등록하고, 중요한 공지는 팝업 관리에서 대상 경로와 다시보지않기 정책을 정해 함께 노출하세요. 점검이 끝나면 팝업 사용 여부를 끄고 공지 게시물 상태를 정리합니다.</p>', 'PUBLISHED', TRUE, NULL, NULL FROM cms_post_group g WHERE g.group_code = 'NOTICE' AND NOT EXISTS (SELECT 1 FROM cms_post WHERE title = '점검 안내 게시 방법')
;
INSERT INTO cms_post (group_id, title, body_html, status, active, created_by, updated_by)
SELECT g.id, '콘텐츠 발행 정책 안내', '<p>모든 콘텐츠는 작성 후 결재를 거쳐 발행됩니다. 자기 승인 방지 정책이 켜진 조직에서는 작성자 본인이 승인할 수 없으니 결재라인에 두 번째 결재자를 지정하세요. 예약 발행은 신청 목록의 예약 시각에서 확인합니다.</p>', 'PUBLISHED', TRUE, NULL, NULL FROM cms_post_group g WHERE g.group_code = 'NOTICE' AND NOT EXISTS (SELECT 1 FROM cms_post WHERE title = '콘텐츠 발행 정책 안내')
;
INSERT INTO cms_post (group_id, title, body_html, status, active, created_by, updated_by)
SELECT g.id, '블록 20종으로 페이지 구성하기', '<p>본문은 제목·본문·이미지·표·목록·인용·구분선·버튼·히어로·카드·갤러리·동영상·첨부파일·아코디언·탭·배너·CTA·빠른 메뉴·지표 카드·공지 목록, 총 20종 블록으로 구성합니다. 금융 포털형 화면은 빠른 메뉴·지표 카드·공지 목록 블록을 함께 쓸 때 가장 잘 살아납니다.</p>', 'PUBLISHED', TRUE, NULL, NULL FROM cms_post_group g WHERE g.group_code = 'GUIDE' AND NOT EXISTS (SELECT 1 FROM cms_post WHERE title = '블록 20종으로 페이지 구성하기')
;
INSERT INTO cms_post (group_id, title, body_html, status, active, created_by, updated_by)
SELECT g.id, 'CSS 테마만 바꿔 사이트 분위기 바꾸기', '<p>같은 콘텐츠라도 CSS 테마를 바꾸면 레이아웃·여백·타이포가 달라져 전혀 다른 사이트처럼 보입니다. 프리미엄 금융 포털형은 흰 배경과 촘촘한 메뉴·표로, 디지털 뱅킹형은 큰 둥근 카드와 알약 버튼으로 분위기를 만듭니다. 적용 전 미리보기에서 전후를 비교하세요.</p>', 'PUBLISHED', TRUE, NULL, NULL FROM cms_post_group g WHERE g.group_code = 'GUIDE' AND NOT EXISTS (SELECT 1 FROM cms_post WHERE title = 'CSS 테마만 바꿔 사이트 분위기 바꾸기')
;
INSERT INTO cms_post (group_id, title, body_html, status, active, created_by, updated_by)
SELECT g.id, '발행했는데 공개 화면이 옛 내용입니다', '<p>먼저 콘텐츠 발행·취소 관리에서 신청이 완료 상태인지 확인하세요. 완료인데도 옛 내용이면 캐시 운영에서 콘텐츠 범위 무효화를 실행하고, 검색에 안 나오면 검색 운영에서 빠른 재색인을 실행합니다.</p>', 'PUBLISHED', TRUE, NULL, NULL FROM cms_post_group g WHERE g.group_code = 'FAQ' AND NOT EXISTS (SELECT 1 FROM cms_post WHERE title = '발행했는데 공개 화면이 옛 내용입니다')
;
INSERT INTO cms_post (group_id, title, body_html, status, active, created_by, updated_by)
SELECT g.id, '권한을 바꿨는데 메뉴가 그대로입니다', '<p>권한은 메뉴·라우트·버튼·API가 같은 DB 권한으로 묶여 있습니다. 변경 후 해당 사용자는 다시 로그인해야 새 권한이 적용됩니다. 급하면 세션을 만료시키고 다시 로그인하게 하세요.</p>', 'PUBLISHED', TRUE, NULL, NULL FROM cms_post_group g WHERE g.group_code = 'FAQ' AND NOT EXISTS (SELECT 1 FROM cms_post WHERE title = '권한을 바꿨는데 메뉴가 그대로입니다')
;
INSERT INTO cms_post (group_id, title, body_html, status, active, created_by, updated_by)
SELECT g.id, '운영 점검 체크리스트 자료', '<p>월간 운영 점검에서는 대시보드 발행률, 결재중·실패 건수, 장기 미사용 계정, 자산 총 용량, 다운로드 이력, GEO 점수 하락 콘텐츠를 순서대로 확인하세요. 각 항목의 확인 화면은 관리자 메뉴 가이드에 정리되어 있습니다.</p>', 'PUBLISHED', TRUE, NULL, NULL FROM cms_post_group g WHERE g.group_code = 'RESOURCE' AND NOT EXISTS (SELECT 1 FROM cms_post WHERE title = '운영 점검 체크리스트 자료')
;
INSERT INTO cms_post (group_id, title, body_html, status, active, created_by, updated_by)
SELECT g.id, '테마 제작 키 목록 자료', '<p>직접 테마를 만들 때는 CSS 테마 화면에서 샘플을 내려받아 토큰(--sunset-*)과 영역·블록 키만 수정하세요. 키 목록 복사로 허용 키 전체를 확인할 수 있고, 외부 @import나 스크립트 URL은 업로드 시 차단됩니다.</p>', 'PUBLISHED', TRUE, NULL, NULL FROM cms_post_group g WHERE g.group_code = 'RESOURCE' AND NOT EXISTS (SELECT 1 FROM cms_post WHERE title = '테마 제작 키 목록 자료')
;

-- 게시물-태그 연결: 태그 값으로 연결한다. 없는 태그는 건너뛴다.

INSERT INTO cms_post_tag_map (post_id, tag_id, created_by)
SELECT p.id, t.id, NULL FROM cms_post p, cms_tag t WHERE p.title = 'SUNSET CMS를 소개합니다' AND t.keyword = 'CMS'
ON CONFLICT DO NOTHING;
INSERT INTO cms_post_tag_map (post_id, tag_id, created_by)
SELECT p.id, t.id, NULL FROM cms_post p, cms_tag t WHERE p.title = 'SUNSET CMS를 소개합니다' AND t.keyword = '콘텐츠관리'
ON CONFLICT DO NOTHING;
INSERT INTO cms_post_tag_map (post_id, tag_id, created_by)
SELECT p.id, t.id, NULL FROM cms_post p, cms_tag t WHERE p.title = '기본 콘텐츠로 시작하는 운영 순서' AND t.keyword = 'CMS'
ON CONFLICT DO NOTHING;
INSERT INTO cms_post_tag_map (post_id, tag_id, created_by)
SELECT p.id, t.id, NULL FROM cms_post p, cms_tag t WHERE p.title = '기본 콘텐츠로 시작하는 운영 순서' AND t.keyword = '가이드'
ON CONFLICT DO NOTHING;
INSERT INTO cms_post_tag_map (post_id, tag_id, created_by)
SELECT p.id, t.id, NULL FROM cms_post p, cms_tag t WHERE p.title = '점검 안내 게시 방법' AND t.keyword = '공지'
ON CONFLICT DO NOTHING;
INSERT INTO cms_post_tag_map (post_id, tag_id, created_by)
SELECT p.id, t.id, NULL FROM cms_post p, cms_tag t WHERE p.title = '점검 안내 게시 방법' AND t.keyword = '운영'
ON CONFLICT DO NOTHING;
INSERT INTO cms_post_tag_map (post_id, tag_id, created_by)
SELECT p.id, t.id, NULL FROM cms_post p, cms_tag t WHERE p.title = '콘텐츠 발행 정책 안내' AND t.keyword = '공지'
ON CONFLICT DO NOTHING;
INSERT INTO cms_post_tag_map (post_id, tag_id, created_by)
SELECT p.id, t.id, NULL FROM cms_post p, cms_tag t WHERE p.title = '콘텐츠 발행 정책 안내' AND t.keyword = '결재'
ON CONFLICT DO NOTHING;
INSERT INTO cms_post_tag_map (post_id, tag_id, created_by)
SELECT p.id, t.id, NULL FROM cms_post p, cms_tag t WHERE p.title = '블록 20종으로 페이지 구성하기' AND t.keyword = '가이드'
ON CONFLICT DO NOTHING;
INSERT INTO cms_post_tag_map (post_id, tag_id, created_by)
SELECT p.id, t.id, NULL FROM cms_post p, cms_tag t WHERE p.title = '블록 20종으로 페이지 구성하기' AND t.keyword = '블록'
ON CONFLICT DO NOTHING;
INSERT INTO cms_post_tag_map (post_id, tag_id, created_by)
SELECT p.id, t.id, NULL FROM cms_post p, cms_tag t WHERE p.title = 'CSS 테마만 바꿔 사이트 분위기 바꾸기' AND t.keyword = '가이드'
ON CONFLICT DO NOTHING;
INSERT INTO cms_post_tag_map (post_id, tag_id, created_by)
SELECT p.id, t.id, NULL FROM cms_post p, cms_tag t WHERE p.title = 'CSS 테마만 바꿔 사이트 분위기 바꾸기' AND t.keyword = 'CSS테마'
ON CONFLICT DO NOTHING;
INSERT INTO cms_post_tag_map (post_id, tag_id, created_by)
SELECT p.id, t.id, NULL FROM cms_post p, cms_tag t WHERE p.title = '발행했는데 공개 화면이 옛 내용입니다' AND t.keyword = 'FAQ'
ON CONFLICT DO NOTHING;
INSERT INTO cms_post_tag_map (post_id, tag_id, created_by)
SELECT p.id, t.id, NULL FROM cms_post p, cms_tag t WHERE p.title = '발행했는데 공개 화면이 옛 내용입니다' AND t.keyword = '발행'
ON CONFLICT DO NOTHING;
INSERT INTO cms_post_tag_map (post_id, tag_id, created_by)
SELECT p.id, t.id, NULL FROM cms_post p, cms_tag t WHERE p.title = '권한을 바꿨는데 메뉴가 그대로입니다' AND t.keyword = 'FAQ'
ON CONFLICT DO NOTHING;
INSERT INTO cms_post_tag_map (post_id, tag_id, created_by)
SELECT p.id, t.id, NULL FROM cms_post p, cms_tag t WHERE p.title = '권한을 바꿨는데 메뉴가 그대로입니다' AND t.keyword = '권한'
ON CONFLICT DO NOTHING;
INSERT INTO cms_post_tag_map (post_id, tag_id, created_by)
SELECT p.id, t.id, NULL FROM cms_post p, cms_tag t WHERE p.title = '운영 점검 체크리스트 자료' AND t.keyword = '자료실'
ON CONFLICT DO NOTHING;
INSERT INTO cms_post_tag_map (post_id, tag_id, created_by)
SELECT p.id, t.id, NULL FROM cms_post p, cms_tag t WHERE p.title = '운영 점검 체크리스트 자료' AND t.keyword = '운영'
ON CONFLICT DO NOTHING;
INSERT INTO cms_post_tag_map (post_id, tag_id, created_by)
SELECT p.id, t.id, NULL FROM cms_post p, cms_tag t WHERE p.title = '테마 제작 키 목록 자료' AND t.keyword = '자료실'
ON CONFLICT DO NOTHING;
INSERT INTO cms_post_tag_map (post_id, tag_id, created_by)
SELECT p.id, t.id, NULL FROM cms_post p, cms_tag t WHERE p.title = '테마 제작 키 목록 자료' AND t.keyword = 'CSS테마'
ON CONFLICT DO NOTHING;

-- 게시물-작성자 연결: 기본 작성자 프로필(sunset)을 연결한다.
INSERT INTO cms_post_author_map (post_id, author_id, created_by)
SELECT p.id, a.id, NULL FROM cms_post p, cms_author_profile a
WHERE a.display_name = 'sunset' AND p.created_by IS NULL
ON CONFLICT DO NOTHING;

