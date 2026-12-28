#!/usr/bin/env bash
# 최종 기동 검증: full-setup과 동일한 compose 스택이 빈 DB에서 기동된 직후,
# 관리자 로그인(강제 변경 전 상태 확인)과 공개 기본 사이트(홈·메뉴·목록·상세)
# 렌더링, JSON-LD 삽입을 한 번에 확인한다. 고객 여정(qa-customer-journey)
# 전에 실행하며 비밀번호를 변경하지 않는다. 비밀값은 출력하지 않는다.
set -u

AUTHOR="${AUTHOR_URL:-http://127.0.0.1:8081}"
PUBLISH="${PUBLISH_URL:-http://127.0.0.1:8082}"
FE_AUTHOR="${FE_AUTHOR_URL:-http://localhost:3001}"
FE_PUBLISH="${FE_PUBLISH_URL:-http://localhost:3000}"
ADMIN_ID="${CMS_BOOTSTRAP_ADMIN_USERID:-admin}"
BOOT_PW="${CMS_BOOTSTRAP_ADMIN_PASSWORD:-}"
FAILURES=0
CHECKS=0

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
expect_code() {
  local desc="$1" want=" $2 "
  if [[ "$want" == *" $CODE "* ]]; then pass "$desc (HTTP $CODE)"; else
    fail "$desc (기대 $2, 실제 $CODE) body=$(echo "$BODY" | head -c 300)"
  fi
}
expect_contains() {
  case "$BODY" in *"$2"*) pass "$1" ;; *) fail "$1 (본문에 '$2' 없음)" ;; esac
}
expect_absent() {
  case "$BODY" in *"$2"*) fail "$1 (본문에 '$2' 잔재)" ;; *) pass "$1" ;; esac
}

# 1) 헬스체크 4종
for url in "$AUTHOR/actuator/health/liveness" "$PUBLISH/actuator/health/liveness" \
           "$FE_AUTHOR/api/health" "$FE_PUBLISH/api/health"; do
  req GET "$url" - -
  expect_code "헬스체크 $url" "200"
done

# 2) 부트스트랩 관리자 로그인 + 강제 변경 상태 (변경은 고객 여정에서)
JAR=/tmp/qa-final-boot.jar
rm -f "$JAR"
req POST "$AUTHOR/api/auth/login" "$JAR" \
  "$(jq -n --arg u "$ADMIN_ID" --arg p "$BOOT_PW" '{userId:$u,password:$p,force:true}')"
expect_code "부트스트랩 관리자 로그인" "200"
[ "$(echo "$BODY" | jq -r '.data.mustChangePassword // empty')" = "true" ] \
  && pass "최초 로그인 비밀번호 강제 변경 상태" || fail "mustChangePassword가 true가 아님"
req POST "$AUTHOR/api/auth/logout" "$JAR" -
expect_code "로그아웃" "200 204"

# 3) 공개 홈 렌더링: 기본 메뉴 이름 표시, MENU1~5 잔재 없음, 빈 화면 아님
req GET "$FE_PUBLISH/" - -
expect_code "공개 홈 렌더링" "200"
for name in 소개 공지사항 가이드 FAQ 자료실; do
  expect_contains "공개 홈에 기본 메뉴 '$name'" "$name"
done
expect_absent "공개 홈 MENU1 잔재 없음" "MENU1"
[ "${#BODY}" -gt 2000 ] && pass "공개 홈 본문 길이 ${#BODY}자 (빈 화면 아님)" \
  || fail "공개 홈 본문이 너무 짧음 (${#BODY}자)"

# 4) 공개 목록·상세 프론트 렌더링
for path in menu1 menu2 menu3 menu4 menu5; do
  req GET "$FE_PUBLISH/$path" - -
  expect_code "공개 목록 화면 /$path 렌더링" "200"
done
req GET "$FE_PUBLISH/menu3/getting-started" - -
expect_code "공개 상세 화면 /menu3/getting-started 렌더링" "200"
expect_contains "공개 상세 HTML에 JSON-LD" "application/ld+json"
expect_absent "공개 상세 MENU3 잔재 없음" ">MENU3<"

# 5) 관리자 포털 로그인 화면
req GET "$FE_AUTHOR/login" - -
expect_code "관리자 포털 로그인 화면 렌더링" "200"
expect_contains "로그인 화면 문구" "로그인"

echo "qa-final-boot checks=$CHECKS failures=$FAILURES"
[ "$FAILURES" -eq 0 ]
