-- 금융 샘플 테마 화면 검수 보정.
--
-- 실제 캡쳐 검수에서 확인한 결함을 고친다.
-- - 히어로 최신 소식 링크가 inline-flex로 바뀌어 제목·분류·날짜가 한 줄로 붙던 문제
-- - 헤더 검색 입력이 알약 컨테이너 안에 또 하나의 상자로 보이던 문제
-- - 디지털 뱅킹형 히어로 주 버튼 글자가 흰 배경에 흰색으로 보이던 문제
-- - 디지털 뱅킹형 지표 숫자가 단위에서 줄바꿈되던 문제
-- 이미 고친 테마(운영 중 수정 포함)는 건드리지 않는다.

UPDATE cms_css_theme
SET css_body = css_body || E'\n.sunset-region-hero aside a { display: block; }
.sunset-region-hero aside a:hover { text-decoration: underline; text-underline-offset: 3px; }
.sunset-region-header input { background: transparent; border: 0; box-shadow: none; }
.sunset-region-hero a.bg-foreground { color: hsl(var(--sunset-ink)); }\n',
    version = version + 1,
    updated_at = now()
WHERE name = '프리미엄 금융 포털형'
  AND position('.sunset-region-hero aside a { display: block; }' in css_body) = 0;

UPDATE cms_css_theme
SET css_body = css_body || E'\n.sunset-region-hero aside a { display: block; }
.sunset-region-hero aside a:hover { text-decoration: underline; text-underline-offset: 3px; }
.sunset-region-hero a.bg-foreground { color: hsl(205 85% 30%); }
.sunset-region-header input { background: transparent; border: 0; box-shadow: none; }
.sunset-block-stats li > span:nth-of-type(2), .sunset-block-stats :is(strong, b, dd) { font-size: 1.75rem; letter-spacing: -0.04em; }\n',
    version = version + 1,
    updated_at = now()
WHERE name = '디지털 뱅킹형'
  AND position('.sunset-region-hero aside a { display: block; }' in css_body) = 0;

UPDATE cms_css_theme
SET content_hash = encode(sha256(convert_to(css_body, 'UTF8')), 'hex')
WHERE name IN ('프리미엄 금융 포털형', '디지털 뱅킹형');

INSERT INTO cms_css_theme_version (theme_id, version, css_body, content_hash, note)
SELECT id, version, css_body, content_hash, '금융 샘플 테마 화면 검수 보정'
FROM cms_css_theme
WHERE name IN ('프리미엄 금융 포털형', '디지털 뱅킹형')
ON CONFLICT (theme_id, version) DO NOTHING;
