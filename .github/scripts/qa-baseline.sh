#!/usr/bin/env bash
# 최초 등록 기준선 검증: 빈 DB에 V1 단일 기준선 적용 후 기본 템플릿·공개
# 메뉴·기본 페이지가 등록되고, 공개 조회와 JSON-LD/GEO 평가가 동작하는지
# 실제 스택(author/publish/PostgreSQL)에서 실행 검증한다.
#
# 전제: author(8081)/publish(8082) 기동, qa-e2e core가 관리자 비밀번호를
# 변경한 뒤 실행한다(QA_ADMIN_PASSWORD로 덮어쓸 수 있음). 비밀값은 출력하지 않는다.
set -u

AUTHOR="${AUTHOR_URL:-http://localhost:8081}"
PUBLISH="${PUBLISH_URL:-http://localhost:8082}"
ADMIN_ID="${CMS_BOOTSTRAP_ADMIN_USERID:-admin}"
ADMIN_PW="${QA_ADMIN_PASSWORD:-CiE2e!Passw0rd}"
FAILURES=0

pass() { echo "PASS: $1"; }
fail() { echo "FAIL: $1"; FAILURES=$((FAILURES + 1)); }

req() {
  local method="$1" url="$2" jar="$3" body="$4" out
  local args=(-s --max-time 60 -X "$method" -H 'Content-Type: application/json')
  [ "$jar" != "-" ] && args+=(-b "$jar" -c "$jar")
  [ "$body" != "-" ] && args+=(--data "$body")
  out=$(curl "${args[@]}" -w $'\n%{http_code}' "$url" 2>/dev/null) || out=$'\n000'
  CODE="${out##*$'\n'}"
  BODY="${out%$'\n'*}"
}

db() {
  PGPASSWORD="${QA_DB_PASSWORD:-${SPRING_DATASOURCE_PASSWORD:-ci-only-dummy-password}}" psql -h "${QA_DB_HOST:-localhost}" \
    -U "${QA_DB_USER:-${SPRING_DATASOURCE_USERNAME:-cms_user}}" -d "${QA_DB_NAME:-sunset-cms}" -tAc "$1" 2>/dev/null
}

expect_db() { # <설명> <SQL> <기대값>
  local got
  got=$(db "$2")
  if [ "$got" = "$3" ]; then pass "$1 ($got)"; else fail "$1 (기대 $3, 실제 $got)"; fi
}

# 1) 기준선 이력: V1 기준선 + V2 메뉴 연결 보정
expect_db "Flyway 기준선 단일 적용" \
  "SELECT count(*) FROM flyway_schema_history WHERE version = '1' AND success" "1"
expect_db "Flyway V2 마이그레이션 적용" \
  "SELECT count(*) FROM flyway_schema_history WHERE version = '2' AND success" "1"
expect_db "Flyway V4 CSS 테마 마이그레이션 적용" \
  "SELECT count(*) FROM flyway_schema_history WHERE version = '4' AND success" "1"
expect_db "Flyway V5 영어 콘텐츠 보정 적용" \
  "SELECT count(*) FROM flyway_schema_history WHERE version = '5' AND success" "1"
expect_db "영어 기본 콘텐츠 4건 발행·활성 리비전 연결" \
  "SELECT count(*) FROM cms_content WHERE service_status = 'PUBLISHED' AND active_revision_id IS NOT NULL AND slug IN ('about-sunset-cms-en','service-opening-en','getting-started-en','faq-en')" "4"
expect_db "영어 시작 가이드 CSS 테마 안내 포함" \
  "SELECT count(*) FROM cms_content WHERE slug = 'getting-started-en' AND metadata::text LIKE '%b-en-css-theme%'" "1"

# 2) 기본 템플릿 5종 ACTIVE + 블록 존재, IMAGE 블록 없음
expect_db "기본 템플릿 5종 ACTIVE" \
  "SELECT count(*) FROM cms_content_type WHERE status = 'ACTIVE' AND code IN ('tpl-article','tpl-page','tpl-notice','tpl-faq','tpl-guide')" "5"
expect_db "템플릿 IMAGE 블록 없음" \
  "SELECT count(*) FROM cms_content_type_block WHERE block_type = 'IMAGE'" "0"
expect_db "템플릿 블록 등록" \
  "SELECT count(*) > 0 FROM cms_content_type_block" "t"

# 3) 공개 메뉴 이름과 기본 페이지 11건 PUBLISHED + MERGED 리비전 연결
expect_db "공개 메뉴 기본형 이름" \
  "SELECT string_agg(name, ',' ORDER BY sort_order) FROM cms_site_node WHERE parent_id = (SELECT id FROM cms_site_node WHERE parent_id IS NULL)" \
  "제품 소개,공지사항,사용설명서,FAQ"
expect_db "기본 페이지 14건 발행·활성 리비전 연결" \
  "SELECT count(*) FROM cms_content WHERE service_status = 'PUBLISHED' AND active_revision_id IS NOT NULL AND slug IN ('about-sunset-cms','architecture','implementation-technology','product-features','operating-principles','service-opening','content-guidelines','getting-started','writing-with-templates','block-components-guide','menu-guide','installation-guide','component-development-guide','faq')" "14"
expect_db "기본 페이지 GEO 메타 충족" \
  "SELECT count(*) FROM cms_content WHERE slug IN ('about-sunset-cms','architecture','implementation-technology','product-features','operating-principles','service-opening','content-guidelines','getting-started','writing-with-templates','block-components-guide','menu-guide','faq') AND length(metadata->'page'->'geo'->>'aiSummary') >= 80 AND jsonb_array_length(metadata->'page'->'geo'->'faqSchema') >= 3 AND coalesce(metadata->'page'->'source'->>'name','') <> ''" "12"

expect_db "관리자 메뉴별 가이드 게시물 47건" \
  "SELECT count(*) FROM cms_content WHERE service_status = 'PUBLISHED' AND active_revision_id IS NOT NULL AND slug LIKE 'admin-guide-%'" "47"
expect_db "관리자 메뉴 44종" \
  "SELECT count(*) FROM cms_menu" "44"
expect_db "Flyway V37 기본 콘텐츠 재작업 적용" \
  "SELECT count(*) FROM flyway_schema_history WHERE version = '37' AND success" "1"
expect_db "자료실 노드·그룹·게시물 없음" \
  "SELECT (SELECT count(*) FROM cms_site_node WHERE path = 'menu5' OR path LIKE 'menu5/%') + (SELECT count(*) FROM cms_post_group WHERE group_code = 'RESOURCE') + (SELECT count(*) FROM cms_content WHERE slug IN ('resource-library','brand-assets','resources-en'))" "0"
expect_db "관리자 메뉴 가이드 44종 본문 기준(블록 11개 이상)" \
  "SELECT count(*) FROM cms_content c JOIN cms_menu m ON c.title = '관리자 메뉴 가이드 — ' || m.label WHERE jsonb_array_length(c.metadata->'blocks') >= 11 AND length(c.metadata::text) >= 4000" "44"
expect_db "Flyway V38 가이드 목록 순서 보정 적용" \
  "SELECT count(*) FROM flyway_schema_history WHERE version = '38' AND success" "1"
# 공개 목록은 updated_at 내림차순이라 가이드 본문 교체가 updated_at을
# 올리면 대표 페이지가 첫 페이지에서 밀려난다(V38 회귀 방지).
expect_db "사용설명서 목록 첫 페이지에 처음 시작하기" \
  "SELECT count(*) FROM (SELECT c.slug FROM cms_content c JOIN cms_site_node n ON n.id = c.site_node_id WHERE c.service_status = 'PUBLISHED' AND c.deleted_at IS NULL AND (n.path = 'menu3' OR n.path LIKE 'menu3/%') AND split_part(lower(COALESCE(c.metadata->'page'->'meta'->>'language', 'ko')), '-', 1) = 'ko' ORDER BY c.updated_at DESC LIMIT 10) first_page WHERE slug = 'getting-started'" "1"
expect_db "전체 콘텐츠 첫 페이지에 SUNSET CMS 소개" \
  "SELECT count(*) FROM (SELECT slug FROM cms_content WHERE service_status = 'PUBLISHED' AND deleted_at IS NULL AND split_part(lower(COALESCE(metadata->'page'->'meta'->>'language', 'ko')), '-', 1) = 'ko' ORDER BY updated_at DESC LIMIT 20) first_page WHERE slug = 'about-sunset-cms'" "1"
expect_db "CSS 테마 샘플 7종 등록" \
  "SELECT count(*) FROM cms_css_theme WHERE name IN ('기본','딥 네이비 기업형','웜 페이퍼 매거진형','모노크롬 미니멀형','하이 콘트라스트 접근성형','프리미엄 금융 포털형','디지털 뱅킹형') AND source = 'SAMPLE'" "7"
expect_db "Flyway V10 금융 포털 샘플 마이그레이션 적용" \
  "SELECT count(*) FROM flyway_schema_history WHERE version = '10' AND success" "1"
expect_db "Flyway V11 금융 테마 화면 보정 마이그레이션 적용" \
  "SELECT count(*) FROM flyway_schema_history WHERE version = '11' AND success" "1"
expect_db "Flyway V13 금융형 샘플 밝은 디자인 마이그레이션 적용" \
  "SELECT count(*) FROM flyway_schema_history WHERE version = '13' AND success" "1"
expect_db "Flyway V14 금융형 샘플 레이아웃 재배열 마이그레이션 적용" \
  "SELECT count(*) FROM flyway_schema_history WHERE version = '14' AND success" "1"
expect_db "Flyway V15 타이틀 배너 마이그레이션 적용" \
  "SELECT count(*) FROM flyway_schema_history WHERE version = '15' AND success" "1"
expect_db "Flyway V16 CSS 테마 할당 고아 정리 마이그레이션 적용" \
  "SELECT count(*) FROM flyway_schema_history WHERE version = '16' AND success" "1"
expect_db "Flyway V17 금융형 샘플 포털 골격 마이그레이션 적용" \
  "SELECT count(*) FROM flyway_schema_history WHERE version = '17' AND success" "1"
expect_db "Flyway V18 디지털 뱅킹형 네이비 히어로 마이그레이션 적용" \
  "SELECT count(*) FROM flyway_schema_history WHERE version = '18' AND success" "1"
expect_db "CSS 테마 대상 없는 할당 없음" \
  "SELECT count(*) FROM cms_css_theme_assignment a WHERE (a.scope = 'CONTENT' AND NOT EXISTS (SELECT 1 FROM cms_content c WHERE c.id = a.target_id)) OR (a.scope = 'MENU' AND NOT EXISTS (SELECT 1 FROM cms_site_node n WHERE n.id = a.target_id AND n.status != 'DELETED'))" "0"
expect_db "금융형 샘플 2종 포털 골격·타이틀 배너 본문·버전 이력" \
  "SELECT count(*) FROM cms_css_theme t WHERE t.name IN ('프리미엄 금융 포털형','디지털 뱅킹형') AND ((t.name = '프리미엄 금융 포털형' AND t.version = 7) OR (t.name = '디지털 뱅킹형' AND t.version = 8)) AND (t.css_body LIKE '%대형 금융 포털 골격%' OR t.css_body LIKE '%네이비 풀블리드 히어로%') AND t.css_body LIKE '%.sunset-region-megamenu%' AND t.css_body LIKE '%.sunset-region-quick-menu%' AND t.css_body LIKE '%.sunset-block-title-banner%' AND t.css_body LIKE '%.sunset-region-article-header%' AND EXISTS (SELECT 1 FROM cms_css_theme_version v WHERE v.theme_id = t.id AND v.version = t.version)" "2"
expect_db "샘플 테마 7종 타이틀 배너 규칙 등록" \
  "SELECT count(*) FROM cms_css_theme WHERE source = 'SAMPLE' AND css_body LIKE '%.sunset-block-title-banner%'" "7"
expect_db "홈 지표 밴드 기본값 등록" \
  "SELECT count(*) FROM cms_site_node WHERE path = '' AND jsonb_array_length(binding_params -> 'stats') = 4" "1"

# 4) 관리자 로그인 후 템플릿 API 확인
jar=/tmp/qa-baseline.jar
rm -f "$jar"
req POST "$AUTHOR/api/auth/login" "$jar" \
  "$(jq -n --arg u "$ADMIN_ID" --arg p "$ADMIN_PW" '{userId:$u,password:$p,force:true}')"
if [ "$CODE" = "200" ]; then pass "관리자 로그인 (HTTP 200)"; else fail "관리자 로그인 (HTTP $CODE)"; fi
req GET "$AUTHOR/api/content/types?activeOnly=true" "$jar" -
if [ "$CODE" = "200" ] && [ "$(echo "$BODY" | jq '[.data[] | select(.code | startswith("tpl-"))] | length' 2>/dev/null)" = "5" ]; then
  pass "템플릿 API 기본 5종 노출"
else
  fail "템플릿 API 기본 5종 노출 (HTTP $CODE) body=$(echo "$BODY" | head -c 300)"
fi

# 5) 공개 메뉴·목록·상세(resolve) 표시
req GET "$PUBLISH/api/content/contents/modules/top-level" - -
if [ "$CODE" = "200" ] && echo "$BODY" | jq -e '[.data[].name] | contains(["제품 소개","공지사항","사용설명서","FAQ"])' >/dev/null 2>&1; then
  pass "공개 헤더 메뉴 기본형 표시"
else
  fail "공개 헤더 메뉴 기본형 표시 (HTTP $CODE) body=$(echo "$BODY" | head -c 300)"
fi
for path in menu1 menu2 menu3 menu4; do
  req GET "$PUBLISH/api/content/contents/by-path-prefix?path=/$path&page=0&size=30" - -
  total=$(echo "$BODY" | jq -r '.data.total // 0' 2>/dev/null)
  if [ "$CODE" = "200" ] && [ "${total:-0}" -ge 1 ] 2>/dev/null; then
    pass "공개 목록 /$path 기본 페이지 ${total}건"
  else
    fail "공개 목록 /$path (HTTP $CODE, total=$total)"
  fi
done
req GET "$PUBLISH/api/content/contents/resolve?path=%2Fmenu3%2Fstart" - -
if [ "$CODE" = "200" ] && [ "$(echo "$BODY" | jq -r '.data.content.slug // empty' 2>/dev/null)" = "getting-started" ]; then
  pass "공개 상세 resolve /menu3/start"
else
  fail "공개 상세 resolve (HTTP $CODE) body=$(echo "$BODY" | head -c 300)"
fi

# 하위 메뉴 14개(제품 소개 5개·공지 2개·사용설명서 6개·FAQ 1개)가
# 대표 콘텐츠를 열고, 소개 페이지가 블록 21종을 모두 쓴다
expect_db "하위 메뉴 콘텐츠 연결 14건" \
  "SELECT count(*) FROM cms_site_node n JOIN cms_content c ON c.slug = n.binding_ref AND c.site_node_id = n.id WHERE n.binding_type = 'CMS_CONTENT' AND c.service_status = 'PUBLISHED'" "14"
expect_db "소개 페이지 블록 21종 실사용" \
  "SELECT count(*) FROM (VALUES ('HEADING'),('RICH_TEXT'),('IMAGE'),('LAYOUT_ROW'),('QUOTE'),('GALLERY'),('VIDEO'),('TABLE'),('LIST'),('CARD'),('ACCORDION'),('TABS'),('DIVIDER'),('CODE'),('FILE_DOWNLOAD'),('BANNER'),('CTA'),('QUICK_LINKS'),('STATS'),('NOTICE_LIST'),('TITLE_BANNER')) AS t(block_type) WHERE EXISTS (SELECT 1 FROM cms_content c WHERE c.slug = 'about-sunset-cms' AND c.metadata::text LIKE '%\"type\": \"' || t.block_type || '\"%')" "21"
for pair in "menu1/overview about-sunset-cms" "menu1/architecture architecture" \
            "menu1/technology implementation-technology" "menu1/features product-features" \
            "menu1/principles operating-principles" \
            "menu2/opening service-opening" "menu2/guidelines content-guidelines" \
            "menu3/start getting-started" "menu3/templates writing-with-templates" \
            "menu3/blocks block-components-guide" "menu3/operations menu-guide" \
            "menu3/install installation-guide" "menu3/component-dev component-development-guide" \
            "menu4/faq faq"; do
  pair_path="${pair%% *}"
  pair_slug="${pair#* }"
  req GET "$PUBLISH/api/content/contents/resolve?path=%2F${pair_path%/*}%2F${pair_path#*/}" - -
  slug="$(echo "$BODY" | jq -r '.data.content.slug // empty' 2>/dev/null)"
  if [ "$CODE" = "200" ] && [ "$slug" = "$pair_slug" ]; then
    pass "하위 메뉴 resolve /$pair_path"
  else
    fail "하위 메뉴 resolve /$pair_path (HTTP $CODE, slug=$slug)"
  fi
done

# 6) JSON-LD 유효 + GEO 점수
content_id=$(db "SELECT id FROM cms_content WHERE slug = 'getting-started'")
if [ -n "$content_id" ]; then
  req GET "$AUTHOR/api/admin/geo/contents/$content_id/jsonld" "$jar" -
  if [ "$CODE" = "200" ] && [ "$(echo "$BODY" | jq -r '.data.valid // empty' 2>/dev/null)" = "true" ]; then
    pass "기본 페이지 JSON-LD 유효"
  else
    fail "기본 페이지 JSON-LD 유효 (HTTP $CODE) body=$(echo "$BODY" | head -c 300)"
  fi
  req POST "$AUTHOR/api/admin/geo/contents/$content_id/score/evaluate" "$jar" '{}'
  score=$(echo "$BODY" | jq -r '.data.totalScore // empty' 2>/dev/null)
  if [ "$CODE" = "200" ] && [ "${score:-0}" -ge 70 ] 2>/dev/null; then
    pass "기본 페이지 GEO 점수 ${score}점 (70 이상)"
  else
    fail "기본 페이지 GEO 점수 (HTTP $CODE, score=$score) body=$(echo "$BODY" | head -c 300)"
  fi
else
  fail "getting-started 콘텐츠 ID 없음"
fi

if [ "$FAILURES" -gt 0 ]; then
  echo "qa-baseline: $FAILURES failure(s)"
  exit 1
fi
echo "qa-baseline: all checks passed"
