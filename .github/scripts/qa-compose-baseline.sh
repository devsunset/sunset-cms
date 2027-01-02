#!/usr/bin/env bash
# compose 스택 기준선 검사: 고객 여정(qa-customer-journey) 뒤에 실행해
# 기본 템플릿 5종·기본 페이지 14건·GEO 점수·JSON-LD 유효성이 여정 이후에도
# 유지되는지 확인한다. 기존 qa-baseline.sh는 런타임 통합 잡(호스트 psql)
# 전용이라, compose 잡에서는 컨테이너 exec로 DB를 읽는 이 스크립트를 쓴다.
#
# 전제: compose 스택 기동 + 고객 여정 완료(관리자 비밀번호 변경됨).
# QA_PG_CONTAINER(postgres 컨테이너 이름) 필수. 비밀값은 출력하지 않는다.
set -u

AUTHOR="${AUTHOR_URL:-http://127.0.0.1:8081}"
PUBLISH="${PUBLISH_URL:-http://127.0.0.1:8082}"
ADMIN_ID="${CMS_BOOTSTRAP_ADMIN_USERID:-admin}"
# 고객 여정이 변경한 테스트 전용 비밀번호(qa-customer-journey.sh와 동일 값).
ADMIN_PW="${QA_ADMIN_PASSWORD:-Journey!Passw0rd1}"
FAILURES=0
CHECKS=0

JAR="$(mktemp /tmp/qa-compose-baseline.XXXXXX.jar)"
trap 'rm -f "$JAR"' EXIT

pass() { CHECKS=$((CHECKS + 1)); echo "PASS[$CHECKS]: $1"; }
fail() { CHECKS=$((CHECKS + 1)); FAILURES=$((FAILURES + 1)); echo "FAIL[$CHECKS]: $1"; }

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
  podman exec "$QA_PG_CONTAINER" psql -U "${QA_DB_USER:-cms_user}" \
    -d "${QA_DB_NAME:-sunset-cms}" -tAc "$1" 2>/dev/null | tr -d '[:space:]'
}
expect_db() { # <설명> <SQL> <기대값>
  local got
  got="$(db "$2")"
  if [ "$got" = "$3" ]; then pass "$1 ($got)"; else fail "$1 (기대 $3, 실제 $got)"; fi
}

if [ -z "${QA_PG_CONTAINER:-}" ]; then
  fail "QA_PG_CONTAINER 미지정: DB 기준선 검사를 실행할 수 없음"
  echo "qa-compose-baseline checks=$CHECKS failures=$FAILURES"
  exit 1
fi

# 1) DB 기준선: 템플릿 5종 ACTIVE, 기본 페이지 14건 발행 유지
expect_db "기본 템플릿 5종 ACTIVE" \
  "SELECT count(*) FROM cms_content_type WHERE status = 'ACTIVE' AND code IN ('tpl-article','tpl-page','tpl-notice','tpl-faq','tpl-guide')" "5"
expect_db "기본 페이지 14건 발행·활성 리비전 연결" \
  "SELECT count(*) FROM cms_content WHERE service_status = 'PUBLISHED' AND active_revision_id IS NOT NULL AND slug IN ('about-sunset-cms','architecture','implementation-technology','product-features','operating-principles','service-opening','content-guidelines','getting-started','writing-with-templates','block-components-guide','menu-guide','installation-guide','component-development-guide','faq')" "14"
expect_db "영어 기본 콘텐츠 4건 발행·활성 리비전 연결" \
  "SELECT count(*) FROM cms_content WHERE service_status = 'PUBLISHED' AND active_revision_id IS NOT NULL AND slug IN ('about-sunset-cms-en','service-opening-en','getting-started-en','faq-en')" "4"

# 2) 관리자 로그인(여정에서 변경한 비밀번호) 후 템플릿 API
req POST "$AUTHOR/api/auth/login" "$JAR" \
  "$(jq -n --arg u "$ADMIN_ID" --arg p "$ADMIN_PW" '{userId:$u,password:$p,force:true}')"
if [ "$CODE" = "200" ]; then
  pass "관리자 재로그인 (HTTP 200)"
else
  fail "관리자 재로그인 (HTTP $CODE)"
fi
req GET "$AUTHOR/api/content/types?activeOnly=true" "$JAR" -
if [ "$CODE" = "200" ] && [ "$(echo "$BODY" | jq '[.data[] | select(.code | startswith("tpl-"))] | length' 2>/dev/null)" = "5" ]; then
  pass "템플릿 API 기본 5종 노출"
else
  fail "템플릿 API 기본 5종 노출 (HTTP $CODE)"
fi

# 3) 공개 메뉴·기본 페이지 resolve
req GET "$PUBLISH/api/content/contents/modules/top-level" - -
if [ "$CODE" = "200" ] && echo "$BODY" | jq -e '[.data[].name] | contains(["제품 소개","공지사항","사용설명서","FAQ"])' >/dev/null 2>&1; then
  pass "공개 헤더 메뉴 기본형 표시"
else
  fail "공개 헤더 메뉴 기본형 표시 (HTTP $CODE)"
fi
# 기대값은 현재 기본 콘텐츠 시드의 실제 메뉴 구조와 같아야 한다.
# qa-baseline.sh(런타임 잡)와 같은 목록을 유지한다. 기본 콘텐츠 구조를 바꾸는
# 마이그레이션이 들어오면 두 스크립트를 함께 현행화한다.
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
    pass "기본 페이지 resolve /$pair_path"
  else
    fail "기본 페이지 resolve /$pair_path (HTTP $CODE, slug=$slug)"
  fi
done

# 4) GEO 점수·JSON-LD 유효성 (기본 페이지 대표)
content_id="$(db "SELECT id FROM cms_content WHERE slug = 'getting-started'")"
if [ -n "$content_id" ]; then
  req GET "$AUTHOR/api/admin/geo/contents/$content_id/jsonld" "$JAR" -
  if [ "$CODE" = "200" ] && [ "$(echo "$BODY" | jq -r '.data.valid // empty' 2>/dev/null)" = "true" ]; then
    pass "기본 페이지 JSON-LD 유효"
  else
    fail "기본 페이지 JSON-LD 유효 (HTTP $CODE)"
  fi
  req POST "$AUTHOR/api/admin/geo/contents/$content_id/score/evaluate" "$JAR" '{}'
  score="$(echo "$BODY" | jq -r '.data.totalScore // empty' 2>/dev/null)"
  if [ "$CODE" = "200" ] && [ "${score:-0}" -ge 70 ] 2>/dev/null; then
    pass "기본 페이지 GEO 점수 ${score}점 (70 이상)"
  else
    fail "기본 페이지 GEO 점수 (HTTP $CODE, score=$score)"
  fi
else
  fail "getting-started 콘텐츠 ID 없음"
fi

echo "qa-compose-baseline checks=$CHECKS failures=$FAILURES"
[ "$FAILURES" -eq 0 ]
