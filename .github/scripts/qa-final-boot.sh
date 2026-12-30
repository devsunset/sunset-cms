#!/usr/bin/env bash
# 최종 기동 검증: install과 동일한 compose 스택이 빈 DB에서 기동된 직후,
# 관리자 로그인(강제 변경 전 상태 확인)과 공개 기본 사이트(홈·메뉴·목록·상세)
# 렌더링, JSON-LD 삽입을 한 번에 확인한다. 고객 여정(qa-customer-journey)
# 전에 실행하며 비밀번호를 변경하지 않는다. 비밀값은 출력하지 않는다.
#
# 가짜 통과 방지: HTTP 200만 보지 않고 메뉴명·글 제목이 실제로 있고
# 오류 문구가 없는지까지 확인한다.
set -u

AUTHOR="${AUTHOR_URL:-http://127.0.0.1:8081}"
PUBLISH="${PUBLISH_URL:-http://127.0.0.1:8082}"
FE_AUTHOR="${FE_AUTHOR_URL:-http://localhost:3001}"
FE_PUBLISH="${FE_PUBLISH_URL:-http://localhost:3000}"
ADMIN_ID="${CMS_BOOTSTRAP_ADMIN_USERID:-admin}"
BOOT_PW="${CMS_BOOTSTRAP_ADMIN_PASSWORD:-}"
FAILURES=0
CHECKS=0

JAR="$(mktemp /tmp/qa-final-boot.XXXXXX.jar)"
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
# 공개 화면 공통 오류 문구가 하나라도 있으면 실패로 본다.
expect_no_error_text() {
  local desc="$1" phrase
  for phrase in "일시적인 오류가 발생했습니다" "불러올 수 없습니다" "연결 실패" \
                "서버에 연결할 수 없습니다" "콘텐츠를 찾을 수 없습니다"; do
    case "$BODY" in
      *"$phrase"*) fail "$desc (오류 문구 '$phrase' 노출)"; return ;;
    esac
  done
  pass "$desc (오류 문구 없음)"
}

# 1) 헬스체크: liveness + readiness + 프론트 헬스
for url in "$AUTHOR/actuator/health/liveness" "$AUTHOR/actuator/health/readiness" \
           "$PUBLISH/actuator/health/liveness" "$PUBLISH/actuator/health/readiness" \
           "$FE_AUTHOR/api/health" "$FE_PUBLISH/api/health"; do
  req GET "$url" - -
  expect_code "헬스체크 $url" "200"
done

# 2) compose 스택 상태: 인프라·워커 포함 전 서비스가 떠 있어야 한다.
#    QA_COMPOSE_FILE/QA_COMPOSE_ENV_FILE이 주어진 경우에만 검사한다(CI).
if [ -n "${QA_COMPOSE_FILE:-}" ]; then
  COMPOSE_BIN=""
  if command -v podman >/dev/null 2>&1; then COMPOSE_BIN="podman";
  elif command -v docker >/dev/null 2>&1; then COMPOSE_BIN="docker"; fi
  if [ -z "$COMPOSE_BIN" ]; then
    fail "compose 상태 검사 도구(podman/docker) 없음"
  else
    COMPOSE_ARGS=(compose -f "$QA_COMPOSE_FILE")
    [ -n "${QA_COMPOSE_ENV_FILE:-}" ] && COMPOSE_ARGS+=(--env-file "$QA_COMPOSE_ENV_FILE")
    PS_OUT="$("$COMPOSE_BIN" "${COMPOSE_ARGS[@]}" ps 2>/dev/null)"
    echo "$PS_OUT"
    for svc in postgres redis elasticsearch minio api-author api-publish worker fe-author fe-publish publish-proxy; do
      line="$(echo "$PS_OUT" | grep -E "(^|[-_])${svc}([-_ ]|$)" | head -1)"
      if [ -z "$line" ]; then
        fail "compose 서비스 $svc 없음"
      elif echo "$line" | grep -qiE "unhealthy|exited|dead|restarting"; then
        fail "compose 서비스 $svc 비정상: $line"
      elif echo "$line" | grep -qiE "healthy|up|running"; then
        pass "compose 서비스 $svc 정상"
      else
        fail "compose 서비스 $svc 상태 판정 불가: $line"
      fi
    done
  fi
fi

# 3) 부트스트랩 관리자 로그인 + 강제 변경 상태 (변경은 고객 여정에서)
req POST "$AUTHOR/api/auth/login" "$JAR" \
  "$(jq -n --arg u "$ADMIN_ID" --arg p "$BOOT_PW" '{userId:$u,password:$p,force:true}')"
expect_code "부트스트랩 관리자 로그인" "200"
if [ "$(echo "$BODY" | jq -r '.data.mustChangePassword // empty')" = "true" ]; then
  pass "최초 로그인 비밀번호 강제 변경 상태"
else
  fail "mustChangePassword가 true가 아님"
fi
req POST "$AUTHOR/api/auth/logout" "$JAR" -
expect_code "로그아웃" "200 204"

# 4) 공개 홈 렌더링: 기본 메뉴 이름 표시, MENU1~5 잔재 없음, 빈 화면 아님
req GET "$FE_PUBLISH/" - -
expect_code "공개 홈 렌더링" "200"
for name in 소개 공지사항 가이드 FAQ 자료실; do
  expect_contains "공개 홈에 기본 메뉴 '$name'" "$name"
done
expect_absent "공개 홈 MENU1 잔재 없음" "MENU1"
expect_no_error_text "공개 홈"
if [ "${#BODY}" -gt 2000 ]; then
  pass "공개 홈 본문 길이 ${#BODY}자 (빈 화면 아님)"
else
  fail "공개 홈 본문이 너무 짧음 (${#BODY}자)"
fi

# 5) 공개 목록: 메뉴명과 기본 페이지 제목이 실제로 보이고 빈 목록이 아니다
check_list() { # <path> <메뉴명> <기본 페이지 제목>
  req GET "$FE_PUBLISH/$1" - -
  expect_code "공개 목록 화면 /$1 렌더링" "200"
  expect_contains "공개 목록 /$1 메뉴명 '$2'" "$2"
  expect_contains "공개 목록 /$1 기본 페이지 '$3'" "$3"
  expect_absent "공개 목록 /$1 빈 목록 아님" "아직 게시된 콘텐츠가 없습니다"
  expect_no_error_text "공개 목록 /$1"
}
check_list menu1 소개 "SUNSET CMS 소개"
check_list menu2 공지사항 "SUNSET CMS 공개 사이트 오픈 안내"
check_list menu3 가이드 "처음 시작하기"
check_list menu4 FAQ "자주 묻는 질문"
check_list menu5 자료실 "자료실 이용 안내"

# 6) 기본 콘텐츠 11건 상세(전체 메뉴 하위 노드): 제목·게시일 표시, 게시됨 칩 없음, 오류 없음
check_detail() { # <path> <제목 일부>
  req GET "$FE_PUBLISH/$1" - -
  expect_code "공개 상세 화면 /$1 렌더링" "200"
  expect_contains "공개 상세 /$1 제목 '$2'" "$2"
  expect_contains "공개 상세 /$1 게시일 표시" "게시일"
  expect_absent "공개 상세 /$1 게시됨 칩 없음" ">게시됨<"
  expect_no_error_text "공개 상세 /$1"
}
check_detail menu1/overview "SUNSET CMS 소개"
check_detail menu1/principles "운영 원칙"
check_detail menu2/opening "공개 사이트 오픈 안내"
check_detail menu2/guidelines "콘텐츠 작성·발행 운영 기준"
check_detail menu3/start "처음 시작하기"
check_detail menu3/templates "기본 템플릿으로 글쓰기"
check_detail menu3/blocks "블록 컴포넌트 사용 가이드"
check_detail menu3/operations "메뉴별 사용 가이드"
check_detail menu3/operations/admin-guide-01-dashboard "관리자 메뉴 가이드 — 대시보드"
check_detail menu4/faq "자주 묻는 질문"
check_detail menu5/library "자료실 이용 안내"
check_detail menu5/brand "브랜드 자산과 디자인 기준"
# 소개 페이지는 블록 17종 실사용 흔적(카드·아코디언·코드·파일)이 보여야 한다
req GET "$FE_PUBLISH/menu1/overview" - -
for phrase in "컴포넌트로 직접 확인하기" "블록 컴포넌트 가이드" "소개 페이지는 어떤 블록으로 구성되나요" "install.sh" "sunset-cms-brand-guide.md"; do
  expect_contains "소개 페이지 블록 표시 '$phrase'" "$phrase"
done
expect_absent "소개 페이지 빈 목록 아님" "아직 게시된 콘텐츠가 없습니다"

# 7) 상세 JSON-LD 파싱: @graph가 있으면 비어 있지 않고, headline이 있어야 한다
req GET "$FE_PUBLISH/menu3/start" - -
expect_contains "공개 상세 HTML에 JSON-LD" "application/ld+json"
if echo "$BODY" | python3 -c '
import json, re, sys
html = sys.stdin.read()
scripts = re.findall(r"<script[^>]*type=\"application/ld\+json\"[^>]*>(.*?)</script>", html, re.S)
assert scripts, "JSON-LD 스크립트 없음"
nodes = []
for raw in scripts:
    data = json.loads(raw)
    graph = data.get("@graph") if isinstance(data, dict) else None
    if graph is not None:
        assert isinstance(graph, list) and len(graph) > 0, "@graph 비어 있음"
        nodes.extend(graph)
    else:
        nodes.append(data)
assert any(isinstance(n, dict) and (str(n.get("headline", "")).strip() or str(n.get("name", "")).strip()) for n in nodes), "headline/name 없음"
print(f"JSON-LD 노드 {len(nodes)}개, headline 확인")
'; then
  pass "공개 상세 JSON-LD 파싱·headline 확인"
else
  fail "공개 상세 JSON-LD 파싱·headline 확인"
fi
expect_absent "공개 상세 MENU3 잔재 없음" ">MENU3<"

# 8) 전체 콘텐츠·검색 화면
req GET "$FE_PUBLISH/contents" - -
expect_code "전체 콘텐츠 화면 렌더링" "200"
expect_contains "전체 콘텐츠에 기본 페이지" "SUNSET CMS 소개"
expect_no_error_text "전체 콘텐츠"
req GET "$FE_PUBLISH/search" - -
expect_code "통합검색 화면 렌더링" "200"
expect_contains "통합검색 안내 문구" "통합검색"
expect_absent "통합검색 금융 잔재 문구 없음" "상품명"
expect_no_error_text "통합검색"

# 8-1) 관리 데이터 연동 실측: 배너·팝업·태그·작성자·게시물 관리 데이터가
#      기본 콘텐츠 게시물과 공개 화면에 실제로 닿는지 확인한다.
req GET "$PUBLISH/api/site/banners?placement=HOME_TOP" - -
expect_code "공개 배너 API" "200"
expect_contains "기본 배너가 공개 API에 노출" "SUNSET CMS 환영 배너"
req GET "$PUBLISH/api/site/popups?channel=WEB&path=%2F" - -
expect_code "공개 팝업 API" "200"
req GET "$FE_PUBLISH/menu1/overview" - -
expect_contains "소개 게시물 하단 작성자 컴포넌트" "작성자"
expect_contains "소개 게시물 작성자 sunset" "sunset"
expect_contains "소개 게시물 태그 표시" "#SUNSET CMS"
req POST "$AUTHOR/api/auth/login" "$JAR" \
  "$(jq -n --arg u "$ADMIN_ID" --arg p "$BOOT_PW" '{userId:$u,password:$p,force:true}')"
expect_code "관리 데이터 확인용 재로그인" "200"
req GET "$AUTHOR/api/admin/site/banners" "$JAR" -
expect_code "배너 관리 목록" "200"
expect_contains "배너 관리에 기본 배너" "SUNSET CMS 환영 배너"
req GET "$AUTHOR/api/admin/site/popups" "$JAR" -
expect_code "팝업 관리 목록" "200"
req GET "$AUTHOR/api/admin/site/tags" "$JAR" -
expect_code "태그 관리 목록" "200"
expect_contains "태그 관리에 기본 태그" "SUNSET CMS"
req GET "$AUTHOR/api/admin/site/authors" "$JAR" -
expect_code "작성자 관리 목록" "200"
expect_contains "작성자 관리에 sunset" "sunset"
req POST "$AUTHOR/api/auth/logout" "$JAR" -
expect_code "관리 데이터 확인 후 로그아웃" "200 204"

# 9) 관리자 포털 로그인 화면
req GET "$FE_AUTHOR/login" - -
expect_code "관리자 포털 로그인 화면 렌더링" "200"
expect_contains "로그인 화면 문구" "로그인"

echo "qa-final-boot checks=$CHECKS failures=$FAILURES"
[ "$FAILURES" -eq 0 ]
