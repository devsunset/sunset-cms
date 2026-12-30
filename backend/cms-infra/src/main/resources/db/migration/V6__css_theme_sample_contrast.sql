-- 샘플 테마 대비 보정: 딥 네이비 히어로 안쪽 글자(최신 소식·지표)를 흰색으로,
-- 웜 페이퍼 히어로 오른쪽 목록은 왼쪽 정렬로 맞춘다. 이미 고친 테마는 건드리지 않는다.
UPDATE cms_css_theme
SET css_body = css_body || E'\n.sunset-region-hero :is(h1, h2, p, li, span) { color: hsl(0 0% 100%); }\n',
    version = version + 1,
    updated_at = now()
WHERE name = '딥 네이비 기업형'
  AND position('.sunset-region-hero :is(h1, h2, p, li, span)' in css_body) = 0;

UPDATE cms_css_theme
SET css_body = css_body || E'\n.sunset-region-hero aside { text-align: left; }\n',
    version = version + 1,
    updated_at = now()
WHERE name = '웜 페이퍼 매거진형'
  AND position('.sunset-region-hero aside' in css_body) = 0;

UPDATE cms_css_theme
SET content_hash = encode(sha256(convert_to(css_body, 'UTF8')), 'hex')
WHERE name IN ('딥 네이비 기업형', '웜 페이퍼 매거진형');

INSERT INTO cms_css_theme_version (theme_id, version, css_body, content_hash, note)
SELECT id, version, css_body, content_hash, '샘플 테마 대비 보정'
FROM cms_css_theme
WHERE name IN ('딥 네이비 기업형', '웜 페이퍼 매거진형')
ON CONFLICT (theme_id, version) DO NOTHING;
