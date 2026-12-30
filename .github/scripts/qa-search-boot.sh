#!/usr/bin/env bash
# 기동 직후 기본 콘텐츠 검색 실측: DB 시드로 들어간 발행 콘텐츠가
# 수동 재색인 없이 공개 검색 API에서 바로 찾아지는지 확인한다.
# 가짜 통과 방지: HTTP 200만 보지 않고 total과 결과 제목을 확인한다.
set -u

PUBLISH="${PUBLISH_URL:-http://127.0.0.1:8082}"
FAILURES=0
CHECKS=0

pass() { CHECKS=$((CHECKS + 1)); echo "PASS[$CHECKS]: $1"; }
fail() { CHECKS=$((CHECKS + 1)); FAILURES=$((FAILURES + 1)); echo "FAIL[$CHECKS]: $1"; }

# <검색어> <기대 제목 일부>
check_search() {
  local query="$1" want_title="$2" out code body total titles
  out=$(curl -s --max-time 30 -G "$PUBLISH/api/search" \
    --data-urlencode "q=$query" --data-urlencode "page=0" --data-urlencode "size=20" \
    -w $'\n%{http_code}' 2>/dev/null) || out=$'\n000'
  code="${out##*$'\n'}"
  body="${out%$'\n'*}"
  if [ "$code" != "200" ]; then
    fail "검색 '$query' HTTP $code body=$(echo "$body" | head -c 300)"
    return
  fi
  total=$(echo "$body" | jq -r '.data.total // 0')
  titles=$(echo "$body" | jq -r '[.data.items[]?.title // empty] | join(" | ")')
  echo "search q='$query' total=$total titles=$titles"
  if [ "$total" -ge 1 ] 2>/dev/null; then
    pass "검색 '$query' 결과 $total건"
  else
    fail "검색 '$query' 결과 없음 (total=$total)"
  fi
  case "$titles" in
    *"$want_title"*) pass "검색 '$query' 결과에 '$want_title' 포함" ;;
    *) fail "검색 '$query' 결과에 '$want_title' 없음 (titles=$titles)" ;;
  esac
}

check_search "SUNSET" "SUNSET CMS 소개"
check_search "소개" "SUNSET CMS 소개"
check_search "가이드" "가이드"

echo "qa-search-boot checks=$CHECKS failures=$FAILURES"
[ "$FAILURES" -eq 0 ]
