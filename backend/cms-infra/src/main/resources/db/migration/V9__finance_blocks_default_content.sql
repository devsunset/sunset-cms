-- 금융 사이트형 블록·샘플 기본 콘텐츠 보강.
--
-- 빠른 메뉴·지표 카드·공지 목록 블록을 소개 페이지와 블록 가이드에
-- 실제로 사용해 보여 주고, CSS 테마 가이드에 금융형 샘플 2종을 안내한다.
-- 이미 덧붙은 콘텐츠(운영 중 수정 포함)는 덮어쓰지 않는다.

-- 소개 페이지에 금융 사이트형 블록 3종을 덧붙인다(없을 때만).
UPDATE cms_content
SET metadata = jsonb_set(metadata, '{blocks}', (metadata -> 'blocks') || '[{"id": "b-fin-about-heading", "type": "HEADING", "data": {"text": "금융 사이트형 컴포넌트", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-fin-about-rich", "type": "RICH_TEXT", "data": {"html": "<p>빠른 메뉴, 지표 카드, 공지 목록 블록을 쓰면 대형 금융 사이트에서 흔히 보는 화면 구성을 게시물 authoring만으로 만들 수 있습니다. 여기에 <strong>프리미엄 금융 포털형</strong>이나 <strong>디지털 뱅킹형</strong> 샘플 CSS 테마를 적용하면 같은 HTML이 금융 포털 느낌으로 바뀝니다. 샘플을 내려받아 고친 뒤 다시 올려도 같은 방식으로 적용됩니다.</p>"}}, {"id": "b-fin-about-quick", "type": "QUICK_LINKS", "data": {"title": "자주 찾는 메뉴", "items": "계좌 조회 | 잔액과 거래 내역 확인 | /menu3/start\n이체 | 다른 계좌로 송금 | /menu3/templates\n카드 관리 | 이용 내역과 한도 확인 | /menu3/blocks\n고객센터 | 자주 묻는 질문과 상담 | /menu4/faq"}}, {"id": "b-fin-about-stats", "type": "STATS", "data": {"title": "한눈에 보는 지표", "items": "총자산 | 1,240억 원 | 전년 대비 +8.2%\n고객 수 | 320만 명 | 개인·기업 고객\n지점·ATM | 480곳 | 전국 주요 도시\n모바일 이용률 | 87% | 전체 거래 기준"}}, {"id": "b-fin-about-notice", "type": "NOTICE_LIST", "data": {"title": "공지사항", "items": "시스템 점검 안내 | 2026-12-30 | /menu2/opening\n서비스 이용 약관 개정 안내 | 2026-12-20 | /menu2/guidelines\n새 샘플 CSS 테마 안내 | 2026-12-15 | /menu3/operations/admin-guide-34-site-css-themes"}}]'::jsonb)
WHERE slug = 'about-sunset-cms'
  AND jsonb_typeof(metadata -> 'blocks') = 'array'
  AND metadata::text NOT LIKE '%b-fin-about-quick%';

UPDATE cms_content_revision r
SET metadata = jsonb_set(r.metadata, '{blocks}', (r.metadata -> 'blocks') || '[{"id": "b-fin-about-heading", "type": "HEADING", "data": {"text": "금융 사이트형 컴포넌트", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-fin-about-rich", "type": "RICH_TEXT", "data": {"html": "<p>빠른 메뉴, 지표 카드, 공지 목록 블록을 쓰면 대형 금융 사이트에서 흔히 보는 화면 구성을 게시물 authoring만으로 만들 수 있습니다. 여기에 <strong>프리미엄 금융 포털형</strong>이나 <strong>디지털 뱅킹형</strong> 샘플 CSS 테마를 적용하면 같은 HTML이 금융 포털 느낌으로 바뀝니다. 샘플을 내려받아 고친 뒤 다시 올려도 같은 방식으로 적용됩니다.</p>"}}, {"id": "b-fin-about-quick", "type": "QUICK_LINKS", "data": {"title": "자주 찾는 메뉴", "items": "계좌 조회 | 잔액과 거래 내역 확인 | /menu3/start\n이체 | 다른 계좌로 송금 | /menu3/templates\n카드 관리 | 이용 내역과 한도 확인 | /menu3/blocks\n고객센터 | 자주 묻는 질문과 상담 | /menu4/faq"}}, {"id": "b-fin-about-stats", "type": "STATS", "data": {"title": "한눈에 보는 지표", "items": "총자산 | 1,240억 원 | 전년 대비 +8.2%\n고객 수 | 320만 명 | 개인·기업 고객\n지점·ATM | 480곳 | 전국 주요 도시\n모바일 이용률 | 87% | 전체 거래 기준"}}, {"id": "b-fin-about-notice", "type": "NOTICE_LIST", "data": {"title": "공지사항", "items": "시스템 점검 안내 | 2026-12-30 | /menu2/opening\n서비스 이용 약관 개정 안내 | 2026-12-20 | /menu2/guidelines\n새 샘플 CSS 테마 안내 | 2026-12-15 | /menu3/operations/admin-guide-34-site-css-themes"}}]'::jsonb)
FROM cms_content c
WHERE r.content_id = c.id
  AND c.slug = 'about-sunset-cms'
  AND r.workflow_status = 'MERGED'
  AND jsonb_typeof(r.metadata -> 'blocks') = 'array'
  AND r.metadata::text NOT LIKE '%b-fin-about-quick%';

-- 블록 가이드에 금융 사이트형 블록 3종 설명과 예시를 덧붙인다(없을 때만).
UPDATE cms_content
SET metadata = jsonb_set(metadata, '{blocks}', (metadata -> 'blocks') || '[{"id": "b-fin-guide-heading", "type": "HEADING", "data": {"text": "금융 사이트형 블록 3종", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-fin-guide-rich", "type": "RICH_TEXT", "data": {"html": "<p><strong>빠른 메뉴</strong>는 자주 찾는 메뉴를 타일 격자로, <strong>지표 카드</strong>는 큰 숫자를 카드 격자로, <strong>공지 목록</strong>은 제목과 날짜를 목록 행으로 보여 줍니다. 세 블록 모두 한 줄에 항목 하나씩 입력하는 방식이라 실무자가 바로 쓸 수 있고, CSS 테마 키(<code>.sunset-block-quick-links</code>, <code>.sunset-block-stats</code>, <code>.sunset-block-notice-list</code>)로 테마마다 다르게 꾸밀 수 있습니다.</p>"}}, {"id": "b-fin-guide-quick", "type": "QUICK_LINKS", "data": {"title": "빠른 메뉴 예시", "items": "예금 | 금리와 상품 안내 | /menu3/start\n대출 | 한도와 금리 조회 | /menu3/templates\n외환 | 환율과 해외 송금 | /menu3/blocks\n상담 | 전화·채팅 상담 | /menu4/faq"}}, {"id": "b-fin-guide-stats", "type": "STATS", "data": {"title": "지표 카드 예시", "items": "예금 금리 | 연 3.20% | 12개월 기준\n대출 금리 | 연 4.10% | 신용등급별 차등\n환율 | 1,320원 | 달러 기준"}}, {"id": "b-fin-guide-notice", "type": "NOTICE_LIST", "data": {"title": "공지 목록 예시", "items": "금리 변경 안내 | 2026-12-28 | /menu2/opening\n연말 영업 시간 안내 | 2026-12-24 | /menu2/guidelines"}}]'::jsonb)
WHERE slug = 'block-components-guide'
  AND jsonb_typeof(metadata -> 'blocks') = 'array'
  AND metadata::text NOT LIKE '%b-fin-guide-quick%';

UPDATE cms_content_revision r
SET metadata = jsonb_set(r.metadata, '{blocks}', (r.metadata -> 'blocks') || '[{"id": "b-fin-guide-heading", "type": "HEADING", "data": {"text": "금융 사이트형 블록 3종", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-fin-guide-rich", "type": "RICH_TEXT", "data": {"html": "<p><strong>빠른 메뉴</strong>는 자주 찾는 메뉴를 타일 격자로, <strong>지표 카드</strong>는 큰 숫자를 카드 격자로, <strong>공지 목록</strong>은 제목과 날짜를 목록 행으로 보여 줍니다. 세 블록 모두 한 줄에 항목 하나씩 입력하는 방식이라 실무자가 바로 쓸 수 있고, CSS 테마 키(<code>.sunset-block-quick-links</code>, <code>.sunset-block-stats</code>, <code>.sunset-block-notice-list</code>)로 테마마다 다르게 꾸밀 수 있습니다.</p>"}}, {"id": "b-fin-guide-quick", "type": "QUICK_LINKS", "data": {"title": "빠른 메뉴 예시", "items": "예금 | 금리와 상품 안내 | /menu3/start\n대출 | 한도와 금리 조회 | /menu3/templates\n외환 | 환율과 해외 송금 | /menu3/blocks\n상담 | 전화·채팅 상담 | /menu4/faq"}}, {"id": "b-fin-guide-stats", "type": "STATS", "data": {"title": "지표 카드 예시", "items": "예금 금리 | 연 3.20% | 12개월 기준\n대출 금리 | 연 4.10% | 신용등급별 차등\n환율 | 1,320원 | 달러 기준"}}, {"id": "b-fin-guide-notice", "type": "NOTICE_LIST", "data": {"title": "공지 목록 예시", "items": "금리 변경 안내 | 2026-12-28 | /menu2/opening\n연말 영업 시간 안내 | 2026-12-24 | /menu2/guidelines"}}]'::jsonb)
FROM cms_content c
WHERE r.content_id = c.id
  AND c.slug = 'block-components-guide'
  AND r.workflow_status = 'MERGED'
  AND jsonb_typeof(r.metadata -> 'blocks') = 'array'
  AND r.metadata::text NOT LIKE '%b-fin-guide-quick%';

-- CSS 테마 가이드에 금융형 샘플 안내를 덧붙인다(없을 때만).
UPDATE cms_content
SET metadata = jsonb_set(metadata, '{blocks}', (metadata -> 'blocks') || '[{"id": "b-fin-css-guide", "type": "RICH_TEXT", "data": {"html": "<p>샘플 테마는 7종입니다. 이 중 <strong>프리미엄 금융 포털형</strong>과 <strong>디지털 뱅킹형</strong>은 대형 금융 사이트 수준의 레이아웃을 CSS만으로 재현한 샘플로, 빠른 메뉴·지표 카드·공지 목록 블록까지 함께 바뀝니다. 샘플을 내려받아 수정한 뒤 <code>.css</code> 파일로 다시 올려도 미리보기와 적용이 같은 방식으로 동작합니다.</p>"}}]'::jsonb)
WHERE slug = 'admin-guide-34-site-css-themes'
  AND jsonb_typeof(metadata -> 'blocks') = 'array'
  AND metadata::text NOT LIKE '%b-fin-css-guide%';

UPDATE cms_content_revision r
SET metadata = jsonb_set(r.metadata, '{blocks}', (r.metadata -> 'blocks') || '[{"id": "b-fin-css-guide", "type": "RICH_TEXT", "data": {"html": "<p>샘플 테마는 7종입니다. 이 중 <strong>프리미엄 금융 포털형</strong>과 <strong>디지털 뱅킹형</strong>은 대형 금융 사이트 수준의 레이아웃을 CSS만으로 재현한 샘플로, 빠른 메뉴·지표 카드·공지 목록 블록까지 함께 바뀝니다. 샘플을 내려받아 수정한 뒤 <code>.css</code> 파일로 다시 올려도 미리보기와 적용이 같은 방식으로 동작합니다.</p>"}}]'::jsonb)
FROM cms_content c
WHERE r.content_id = c.id
  AND c.slug = 'admin-guide-34-site-css-themes'
  AND r.workflow_status = 'MERGED'
  AND jsonb_typeof(r.metadata -> 'blocks') = 'array'
  AND r.metadata::text NOT LIKE '%b-fin-css-guide%';

-- 기존 안내 문구의 샘플 수·블록 수를 현재 기준으로 맞춘다.
UPDATE cms_content
SET metadata = replace(replace(metadata::text, '샘플 테마 5종', '샘플 테마 7종'), '블록 17종', '블록 20종')::jsonb
WHERE slug IN ('admin-guide-34-site-css-themes', 'block-components-guide', 'about-sunset-cms')
  AND (metadata::text LIKE '%샘플 테마 5종%' OR metadata::text LIKE '%블록 17종%');

UPDATE cms_content_revision r
SET metadata = replace(replace(r.metadata::text, '샘플 테마 5종', '샘플 테마 7종'), '블록 17종', '블록 20종')::jsonb
FROM cms_content c
WHERE r.content_id = c.id
  AND r.workflow_status = 'MERGED'
  AND c.slug IN ('admin-guide-34-site-css-themes', 'block-components-guide', 'about-sunset-cms')
  AND (r.metadata::text LIKE '%샘플 테마 5종%' OR r.metadata::text LIKE '%블록 17종%');

UPDATE cms_content
SET metadata = replace(metadata::text, 'the five samples', 'the seven samples')::jsonb
WHERE slug = 'getting-started-en' AND metadata::text LIKE '%the five samples%';

UPDATE cms_content_revision r
SET metadata = replace(r.metadata::text, 'the five samples', 'the seven samples')::jsonb
FROM cms_content c
WHERE r.content_id = c.id
  AND r.workflow_status = 'MERGED'
  AND c.slug = 'getting-started-en'
  AND r.metadata::text LIKE '%the five samples%';

-- 소개 페이지에 샘플 비교표와 적용 순서를 덧붙인다(없을 때만).
UPDATE cms_content
SET metadata = jsonb_set(metadata, '{blocks}', (metadata -> 'blocks') || '[{"id": "b-fin-compare-heading", "type": "HEADING", "data": {"text": "같은 콘텐츠, CSS만 바꿔 비교하기", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-fin-compare-rich", "type": "RICH_TEXT", "data": {"html": "<p>위 빠른 메뉴·지표 카드·공지 목록은 콘텐츠를 고치지 않고 CSS 테마만 바꿔도 전혀 다른 사이트처럼 보입니다. 아래 표로 기본 디자인과 금융형 샘플 2종을 비교해 보세요. 다른 사람에게 보여 줄 때는 샘플을 적용한 화면과 기본 화면을 번갈아 보여 주면 차이가 바로 드러납니다.</p>"}}, {"id": "b-fin-compare-table", "type": "TABLE", "data": {"title": "샘플 CSS 테마 비교", "rows": "구분 | 기본 | 프리미엄 금융 포털형 | 디지털 뱅킹형\n분위기 | 흰 배경·앰버 1색 | 짙은 블루·골드, 밀도 높은 포털 | 연한 블루그레이, 앱처럼 부드러움\n헤더·메뉴 | 밝은 헤더, 밑줄 활성 표시 | 네이비 헤더, 촘촘한 전체 메뉴 | 밝은 헤더, 알약형 활성 표시\n카드·버튼 | 얇은 경계, 작은 반경 | 각진 카드, 골드 포인트 | 큰 둥근 모서리, 알약 버튼\n빠른 메뉴·지표·공지 | 기본 타일·숫자·목록 | 포털형 타일, 큰 지표 숫자, 촘촘한 공지 행 | 둥근 타일, 부드러운 지표 카드, 여백 있는 공지 행\n어울리는 사이트 | 일반 기업·기관 | 대형 금융·공공 포털 | 모바일 중심 금융·서비스"}}, {"id": "b-fin-compare-steps", "type": "LIST", "data": {"style": "number", "items": "관리자 사이트 관리 > CSS 테마에서 샘플을 미리보기로 비교합니다\n마음에 드는 샘플을 내려받아 색과 여백을 사이트에 맞게 고칩니다\n수정한 .css 파일을 올려 새 테마로 등록합니다\n전체·메인·메뉴·게시물 중 적용 범위를 골라 할당합니다\n공개 화면에서 같은 콘텐츠가 어떻게 달라졌는지 확인합니다"}}]'::jsonb)
WHERE slug = 'about-sunset-cms'
  AND jsonb_typeof(metadata -> 'blocks') = 'array'
  AND metadata::text NOT LIKE '%b-fin-compare-table%';

UPDATE cms_content_revision r
SET metadata = jsonb_set(r.metadata, '{blocks}', (r.metadata -> 'blocks') || '[{"id": "b-fin-compare-heading", "type": "HEADING", "data": {"text": "같은 콘텐츠, CSS만 바꿔 비교하기", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-fin-compare-rich", "type": "RICH_TEXT", "data": {"html": "<p>위 빠른 메뉴·지표 카드·공지 목록은 콘텐츠를 고치지 않고 CSS 테마만 바꿔도 전혀 다른 사이트처럼 보입니다. 아래 표로 기본 디자인과 금융형 샘플 2종을 비교해 보세요. 다른 사람에게 보여 줄 때는 샘플을 적용한 화면과 기본 화면을 번갈아 보여 주면 차이가 바로 드러납니다.</p>"}}, {"id": "b-fin-compare-table", "type": "TABLE", "data": {"title": "샘플 CSS 테마 비교", "rows": "구분 | 기본 | 프리미엄 금융 포털형 | 디지털 뱅킹형\n분위기 | 흰 배경·앰버 1색 | 짙은 블루·골드, 밀도 높은 포털 | 연한 블루그레이, 앱처럼 부드러움\n헤더·메뉴 | 밝은 헤더, 밑줄 활성 표시 | 네이비 헤더, 촘촘한 전체 메뉴 | 밝은 헤더, 알약형 활성 표시\n카드·버튼 | 얇은 경계, 작은 반경 | 각진 카드, 골드 포인트 | 큰 둥근 모서리, 알약 버튼\n빠른 메뉴·지표·공지 | 기본 타일·숫자·목록 | 포털형 타일, 큰 지표 숫자, 촘촘한 공지 행 | 둥근 타일, 부드러운 지표 카드, 여백 있는 공지 행\n어울리는 사이트 | 일반 기업·기관 | 대형 금융·공공 포털 | 모바일 중심 금융·서비스"}}, {"id": "b-fin-compare-steps", "type": "LIST", "data": {"style": "number", "items": "관리자 사이트 관리 > CSS 테마에서 샘플을 미리보기로 비교합니다\n마음에 드는 샘플을 내려받아 색과 여백을 사이트에 맞게 고칩니다\n수정한 .css 파일을 올려 새 테마로 등록합니다\n전체·메인·메뉴·게시물 중 적용 범위를 골라 할당합니다\n공개 화면에서 같은 콘텐츠가 어떻게 달라졌는지 확인합니다"}}]'::jsonb)
FROM cms_content c
WHERE r.content_id = c.id
  AND c.slug = 'about-sunset-cms'
  AND r.workflow_status = 'MERGED'
  AND jsonb_typeof(r.metadata -> 'blocks') = 'array'
  AND r.metadata::text NOT LIKE '%b-fin-compare-table%';

-- CSS 테마 가이드에 금융형 샘플 비교표와 적용 순서를 덧붙인다(없을 때만).
UPDATE cms_content
SET metadata = jsonb_set(metadata, '{blocks}', (metadata -> 'blocks') || '[{"id": "b-fin-compare-guide-heading", "type": "HEADING", "data": {"text": "금융형 샘플 비교와 적용 순서", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-fin-compare-guide-table", "type": "TABLE", "data": {"title": "샘플 CSS 테마 비교", "rows": "구분 | 기본 | 프리미엄 금융 포털형 | 디지털 뱅킹형\n분위기 | 흰 배경·앰버 1색 | 짙은 블루·골드, 밀도 높은 포털 | 연한 블루그레이, 앱처럼 부드러움\n헤더·메뉴 | 밝은 헤더, 밑줄 활성 표시 | 네이비 헤더, 촘촘한 전체 메뉴 | 밝은 헤더, 알약형 활성 표시\n카드·버튼 | 얇은 경계, 작은 반경 | 각진 카드, 골드 포인트 | 큰 둥근 모서리, 알약 버튼\n빠른 메뉴·지표·공지 | 기본 타일·숫자·목록 | 포털형 타일, 큰 지표 숫자, 촘촘한 공지 행 | 둥근 타일, 부드러운 지표 카드, 여백 있는 공지 행\n어울리는 사이트 | 일반 기업·기관 | 대형 금융·공공 포털 | 모바일 중심 금융·서비스"}}, {"id": "b-fin-compare-guide-steps", "type": "LIST", "data": {"style": "number", "items": "관리자 사이트 관리 > CSS 테마에서 샘플을 미리보기로 비교합니다\n마음에 드는 샘플을 내려받아 색과 여백을 사이트에 맞게 고칩니다\n수정한 .css 파일을 올려 새 테마로 등록합니다\n전체·메인·메뉴·게시물 중 적용 범위를 골라 할당합니다\n공개 화면에서 같은 콘텐츠가 어떻게 달라졌는지 확인합니다"}}, {"id": "b-fin-compare-guide-cta", "type": "CTA", "data": {"title": "소개 페이지에서 먼저 확인해 보세요", "text": "소개 페이지의 빠른 메뉴·지표 카드·공지 목록에 금융형 샘플을 적용하면 같은 콘텐츠가 어떻게 달라지는지 바로 비교할 수 있습니다.", "label": "소개 페이지 열기", "href": "/menu1/overview"}}]'::jsonb)
WHERE slug = 'admin-guide-34-site-css-themes'
  AND jsonb_typeof(metadata -> 'blocks') = 'array'
  AND metadata::text NOT LIKE '%b-fin-compare-guide-table%';

UPDATE cms_content_revision r
SET metadata = jsonb_set(r.metadata, '{blocks}', (r.metadata -> 'blocks') || '[{"id": "b-fin-compare-guide-heading", "type": "HEADING", "data": {"text": "금융형 샘플 비교와 적용 순서", "level": 2, "align": "left", "variant": "accent"}}, {"id": "b-fin-compare-guide-table", "type": "TABLE", "data": {"title": "샘플 CSS 테마 비교", "rows": "구분 | 기본 | 프리미엄 금융 포털형 | 디지털 뱅킹형\n분위기 | 흰 배경·앰버 1색 | 짙은 블루·골드, 밀도 높은 포털 | 연한 블루그레이, 앱처럼 부드러움\n헤더·메뉴 | 밝은 헤더, 밑줄 활성 표시 | 네이비 헤더, 촘촘한 전체 메뉴 | 밝은 헤더, 알약형 활성 표시\n카드·버튼 | 얇은 경계, 작은 반경 | 각진 카드, 골드 포인트 | 큰 둥근 모서리, 알약 버튼\n빠른 메뉴·지표·공지 | 기본 타일·숫자·목록 | 포털형 타일, 큰 지표 숫자, 촘촘한 공지 행 | 둥근 타일, 부드러운 지표 카드, 여백 있는 공지 행\n어울리는 사이트 | 일반 기업·기관 | 대형 금융·공공 포털 | 모바일 중심 금융·서비스"}}, {"id": "b-fin-compare-guide-steps", "type": "LIST", "data": {"style": "number", "items": "관리자 사이트 관리 > CSS 테마에서 샘플을 미리보기로 비교합니다\n마음에 드는 샘플을 내려받아 색과 여백을 사이트에 맞게 고칩니다\n수정한 .css 파일을 올려 새 테마로 등록합니다\n전체·메인·메뉴·게시물 중 적용 범위를 골라 할당합니다\n공개 화면에서 같은 콘텐츠가 어떻게 달라졌는지 확인합니다"}}, {"id": "b-fin-compare-guide-cta", "type": "CTA", "data": {"title": "소개 페이지에서 먼저 확인해 보세요", "text": "소개 페이지의 빠른 메뉴·지표 카드·공지 목록에 금융형 샘플을 적용하면 같은 콘텐츠가 어떻게 달라지는지 바로 비교할 수 있습니다.", "label": "소개 페이지 열기", "href": "/menu1/overview"}}]'::jsonb)
FROM cms_content c
WHERE r.content_id = c.id
  AND c.slug = 'admin-guide-34-site-css-themes'
  AND r.workflow_status = 'MERGED'
  AND jsonb_typeof(r.metadata -> 'blocks') = 'array'
  AND r.metadata::text NOT LIKE '%b-fin-compare-guide-table%';
