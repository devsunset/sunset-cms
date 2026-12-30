#!/usr/bin/env bash
# 고객 여정 검증: install과 동일한 compose 스택(프론트 포함)에 붙어
# 빈 설치 고객이 처음 쓰는 순서 그대로 실행한다.
#
# 전제: compose 스택이 떠 있고(3000/3001/8081/8082), DB가 비어 있어
#       부트스트랩 관리자가 방금 생성된 상태. CMS_BOOTSTRAP_ADMIN_PASSWORD는
#       install 자동 생성과 같은 길이(20자)여야 한다.
# 비밀값은 환경 변수로만 받으며 출력하지 않는다.
#
# 기존 qa-e2e(core)와의 차이: 프론트 화면 실제 렌더링, 강제 변경 후
# 로그아웃/구 비밀번호 거부/재로그인, 공개 HTML 안 JSON-LD·메타 삽입,
# GEO 점수 값 검증, ES 가동 상태 검색, sitemap 반영까지 확인한다.
# 자기 승인 방지 기본 ON이라 단일 관리자는 발행할 수 없다. 본인뿐인 기본
# 라인의 신청 거부 안내를 확인한 뒤 두 번째 승인자(qa-approver, 관리자 해시
# 복사 CI 전용 시드)를 결재 라인에 지정해 승인하는 실제 고객 순서로 진행한다.
set -u

AUTHOR="${AUTHOR_URL:-http://127.0.0.1:8081}"
PUBLISH="${PUBLISH_URL:-http://127.0.0.1:8082}"
FE_AUTHOR="${FE_AUTHOR_URL:-http://localhost:3001}"
FE_PUBLISH="${FE_PUBLISH_URL:-http://localhost:3000}"
ADMIN_ID="${CMS_BOOTSTRAP_ADMIN_USERID:-admin}"
BOOT_PW="${CMS_BOOTSTRAP_ADMIN_PASSWORD:-}"
NEW_PW='Journey!Passw0rd1'
FAILURES=0
CHECKS=0

pass() { CHECKS=$((CHECKS + 1)); echo "PASS[$CHECKS]: $1"; }
fail() { CHECKS=$((CHECKS + 1)); FAILURES=$((FAILURES + 1)); echo "FAIL[$CHECKS]: $1"; }

req() { # <method> <url> <jar|-> <body|->
  local method="$1" url="$2" jar="$3" body="$4" out
  local args=(-s --max-time 60 -X "$method" -H 'Content-Type: application/json')
  [ "$jar" != "-" ] && args+=(-b "$jar" -c "$jar")
  [ "$body" != "-" ] && args+=(--data "$body")
  out=$(curl "${args[@]}" -w $'\n%{http_code}' "$url" 2>/dev/null) || out=$'\n000'
  CODE="${out##*$'\n'}"
  BODY="${out%$'\n'*}"
}
expect_code() { # <설명> <기대코드들>
  local desc="$1" want=" $2 "
  if [[ "$want" == *" $CODE "* ]]; then pass "$desc (HTTP $CODE)"; else
    fail "$desc (기대 $2, 실제 $CODE) body=$(echo "$BODY" | head -c 300)"
  fi
}
expect_contains() { # <설명> <문자열>
  case "$BODY" in *"$2"*) pass "$1" ;; *) fail "$1 (본문에 '$2' 없음, 앞부분: $(echo "$BODY" | head -c 200))" ;; esac
}
login() { # <jar> <pw>
  req POST "$AUTHOR/api/auth/login" "$1" \
    "$(jq -n --arg u "$ADMIN_ID" --arg p "$2" '{userId:$u,password:$p,force:true}')"
}
login_as() { # <jar> <userId> <pw>
  req POST "$AUTHOR/api/auth/login" "$1" \
    "$(jq -n --arg u "$2" --arg p "$3" '{userId:$u,password:$p,force:true}')"
}
APPROVER_ID='qa-approver'
APPROVER_JAR=/tmp/qa-journey-approver.jar
# 두 번째 승인자 시드(관리자 해시 복사, CI 전용). compose 스택은 podman exec,
# 로컬 스택은 psql로 접근한다. 관리자 비밀번호 변경 뒤에 호출해야 해시가 맞는다.
seed_second_approver() {
  local sql="INSERT INTO cms_user (userid, username, password, account_status, must_change_password, role_id, group_id, created_by, updated_by)
SELECT '$APPROVER_ID', 'QA 승인자', password, 'ACTIVE', false, 'SUPER_ADMIN',
       (SELECT i.id FROM cms_common_code_item i
          JOIN cms_common_code_group g ON g.id = i.group_id
         WHERE g.group_key = 'TENANT_GROUP' AND i.code = 'ALPHA'),
       userid, userid FROM cms_user WHERE userid = '$ADMIN_ID'
ON CONFLICT (userid) DO UPDATE SET password = EXCLUDED.password,
  account_status = 'ACTIVE', must_change_password = false, role_id = 'SUPER_ADMIN',
  group_id = COALESCE(cms_user.group_id, EXCLUDED.group_id);"
  if [ -n "${QA_PG_CONTAINER:-}" ] && command -v podman >/dev/null 2>&1; then
    podman exec "$QA_PG_CONTAINER" psql -U "${QA_DB_USER:-cms_user}" -d "${QA_DB_NAME:-sunset-cms}" \
      -v ON_ERROR_STOP=1 -q -c "$sql"
  elif command -v psql >/dev/null 2>&1; then
    PGPASSWORD="${SPRING_DATASOURCE_PASSWORD:-}" psql -h localhost \
      -U "${SPRING_DATASOURCE_USERNAME:-cms_user}" -d "${QA_DB_NAME:-sunset-cms}" \
      -v ON_ERROR_STOP=1 -q -c "$sql"
  else
    echo "FAIL: 두 번째 승인자 시드 수단 없음(QA_PG_CONTAINER 또는 psql 필요)"
    return 1
  fi
}

JAR=/tmp/qa-journey.jar
rm -f "$JAR"
SLUG="journey-$(date +%s)-$RANDOM"
TITLE="고객 여정 검증 콘텐츠"
SEO_TITLE="고객 여정 설치 가이드"

# 1) 고객이 처음 여는 화면들
req GET "$FE_AUTHOR/login" - -
expect_code "관리자 포털 로그인 화면 렌더링" "200"
expect_contains "로그인 화면에 로그인 문구" "로그인"
req GET "$FE_PUBLISH/" - -
expect_code "공개 사이트 홈 렌더링" "200"

# 2) 잘못된 비밀번호 거부
login "$JAR" "Wrong!Passw0rd99"
expect_code "잘못된 비밀번호 로그인 거부" "401 403"

# 3) 부트스트랩 로그인 -> 강제 변경 -> 변경 전 차단
login "$JAR" "$BOOT_PW"
expect_code "부트스트랩 관리자 로그인" "200"
if [ "$(echo "$BODY" | jq -r '.data.mustChangePassword // empty')" = "true" ]; then
  pass "mustChangePassword=true"
else
  fail "mustChangePassword가 true가 아님"
fi
req GET "$AUTHOR/api/content/contents" "$JAR" -
expect_code "비밀번호 변경 전 일반 API 차단" "403"
req POST "$AUTHOR/api/auth/change-password" "$JAR" \
  "$(jq -n --arg c "$BOOT_PW" --arg n "$NEW_PW" '{currentPassword:$c,newPassword:$n}')"
expect_code "비밀번호 강제 변경" "200"

# 4) 로그아웃 -> 구 비밀번호 거부 -> 새 비밀번호 재로그인
req POST "$AUTHOR/api/auth/logout" "$JAR" -
expect_code "로그아웃" "200 204"
rm -f "$JAR"
login "$JAR" "$BOOT_PW"
expect_code "변경 전 비밀번호 재로그인 거부" "401 403"
rm -f "$JAR"
login "$JAR" "$NEW_PW"
expect_code "새 비밀번호 재로그인" "200"
MCP="$(echo "$BODY" | jq -r '.data.mustChangePassword')"
if [ "$MCP" = "false" ]; then
  pass "재로그인 시 mustChangePassword=false"
else
  fail "재로그인 mustChangePassword=$MCP (기대 false)"
fi
req GET "$AUTHOR/api/content/contents" "$JAR" -
expect_code "재로그인 후 일반 API 허용" "200"

# 4-1) 기본 관리 데이터 연동: 배너·팝업·태그·작성자 관리 목록에 기본값이
#      실제로 들어 있어야 한다(비밀번호 변경 전에는 차단되므로 여기서 확인).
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

# 5) 결재 라인: 수동 설정 없이 기본 라인(본인뿐)이 있어야 한다(빈 설치 고객 여정)
req GET "$AUTHOR/api/admin/content/approval-lines/me" "$JAR" -
expect_code "내 결재 라인 조회" "200"
STAGES="$(echo "$BODY" | jq -r '.data.stages | length' 2>/dev/null)"
if [ "${STAGES:-0}" -ge 1 ] 2>/dev/null; then
  pass "기본 결재 라인 존재(단계 $STAGES개, 수동 설정 없음)"
else
  fail "기본 결재 라인 없음(stages=$STAGES) — 첫 발행이 막힌다"
fi

# 6) 콘텐츠 작성
META="$(jq -n --arg seo "$SEO_TITLE" '{
  schemaVersion: 1,
  page: {
    meta: {contentType:"ARTICLE", category:"가이드", tags:["설치","사용법"], language:"ko-KR"},
    seo: {title:$seo, description:"고객 여정 검증용 콘텐츠입니다. 설치와 사용법을 정리했습니다.",
          keywords:["설치","사용법"]},
    geo: {aiSummary:"설치 절차와 기본 사용법을 단계별로 안내합니다. 요구 사항을 먼저 확인하세요.",
          faqSchema:[{question:"설치 요구 사항은 무엇인가요?", answer:"지원 운영체제와 최소 사양을 확인하세요."}],
          llm:{aiKeyPoints:["설치 절차","기본 사용법"], aiEntities:["SUNSET CMS"]}},
    source: {name:"SUNSET CMS 공식 문서", url:"https://example.com/docs"}
  },
  blocks: [
    {id:"b1", type:"HEADING", data:{text:"제품 설치 안내"}},
    {id:"b2", type:"RICH_TEXT", data:{text:"본문입니다. 설치 절차와 사용법을 비교합니다."}}
  ]
}')"
req POST "$AUTHOR/api/content/contents" "$JAR" \
  "$(jq -n --arg t "$TITLE" --arg slug "$SLUG" --argjson meta "$META" '{title:$t,slug:$slug,metadata:$meta}')"
expect_code "콘텐츠 작성" "200 201"
CONTENT_ID="$(echo "$BODY" | jq -r '.data.id // empty')"
if [ -n "$CONTENT_ID" ]; then
  pass "콘텐츠 ID 발급($CONTENT_ID)"
else
  fail "콘텐츠 ID 없음"
  echo "qa-customer-journey checks=$CHECKS failures=$FAILURES"
  exit 1
fi

# 7) 배포 전 검사 -> 본인뿐인 라인 신청 거부 안내 -> 두 번째 승인자 지정
#    -> 승인 요청 -> 본인 승인 거부 -> 승인자 승인 -> 워커 게시
req POST "$AUTHOR/api/admin/content/deploy/check" "$JAR" \
  "$(jq -n --argjson id "$CONTENT_ID" '{contentIds:[$id]}')"
expect_code "배포 전 검사" "200"
req POST "$AUTHOR/api/admin/content/deploy" "$JAR" \
  "$(jq -n --argjson id "$CONTENT_ID" '{requestType:"DEPLOY",priority:"NORMAL",message:"고객 여정 본인뿐인 라인",contentIds:[$id]}')"
expect_code "본인뿐인 결재 라인 배포 신청 거부" "403"
expect_contains "본인뿐인 라인 거부 안내(AUTH-008)" "AUTH-008"
expect_contains "본인뿐인 라인 해결 방법 안내" "CMS_APPROVAL_PREVENT_SELF_APPROVAL"
if seed_second_approver; then
  pass "두 번째 승인자 시드($APPROVER_ID)"
else
  fail "두 번째 승인자 시드 실패"
fi
req PUT "$AUTHOR/api/admin/content/approval-lines/me" "$JAR" \
  "$(jq -n --arg a "$APPROVER_ID" '{stages:[{stageNo:1, rule:"ANY", approverUserIds:[$a]}]}')"
expect_code "결재 라인에 두 번째 승인자 지정" "200"
rm -f "$APPROVER_JAR"
login_as "$APPROVER_JAR" "$APPROVER_ID" "$NEW_PW"
expect_code "두 번째 승인자 로그인" "200"
req POST "$AUTHOR/api/admin/content/deploy" "$JAR" \
  "$(jq -n --argjson id "$CONTENT_ID" '{requestType:"DEPLOY",priority:"NORMAL",message:"고객 여정 발행",contentIds:[$id]}')"
expect_code "승인 요청(배포 신청)" "200 201"
DEPLOY_ID="$(echo "$BODY" | jq -r '.data.id // empty')"
req POST "$AUTHOR/api/admin/content/deploy/$DEPLOY_ID/approve" "$JAR" '{"comment":"고객 여정 자기 승인 시도"}'
expect_code "요청자 본인 승인 거부(자기 승인 방지)" "403"
expect_contains "자기 승인 거부 코드 AUTH-008" "AUTH-008"
req POST "$AUTHOR/api/admin/content/deploy/$DEPLOY_ID/approve" "$APPROVER_JAR" '{"comment":"고객 여정 승인"}'
expect_code "승인(두 번째 승인자 결재)" "200"

WAITED=0
while [ "$WAITED" -lt 180 ]; do
  req GET "$PUBLISH/api/content/contents/by-slug/$SLUG" - -
  [ "$CODE" = "200" ] && break
  sleep 5; WAITED=$((WAITED + 5))
done
expect_code "워커 게시 후 공개 API 조회 (${WAITED}s)" "200"
if [ "$(echo "$BODY" | jq -r '.data.title // empty')" = "$TITLE" ]; then
  pass "공개 API 제목 일치"
else
  fail "공개 API 제목 불일치"
fi

# 8) 공개 화면 실제 렌더링 + JSON-LD/메타 삽입
req GET "$FE_PUBLISH/contents/$SLUG" - -
expect_code "공개 콘텐츠 화면 렌더링" "200"
expect_contains "공개 화면에 본문 제목" "제품 설치 안내"
expect_contains "공개 HTML에 JSON-LD 스크립트" "application/ld+json"
expect_contains "JSON-LD에 SEO 제목(headline)" "$SEO_TITLE"
expect_contains "공개 HTML에 meta description" "고객 여정 검증용 콘텐츠입니다"

# 9) GEO 점수/JSON-LD 값 검증 (200만이 아니라 내용)
req GET "$AUTHOR/api/admin/geo/contents/$CONTENT_ID/score" "$JAR" -
expect_code "GEO 점수 조회" "200"
TOTAL="$(echo "$BODY" | jq -r '.data.totalScore // empty')"
MAXS="$(echo "$BODY" | jq -r '.data.maxScore // empty')"
ITEMS="$(echo "$BODY" | jq -r '.data.items | length' 2>/dev/null)"
if [ -n "$TOTAL" ] && [ "$TOTAL" -gt 0 ] 2>/dev/null && [ "$TOTAL" -le 100 ] 2>/dev/null; then
  pass "GEO 총점 $TOTAL/${MAXS:-?} (항목 $ITEMS개)"
else
  fail "GEO 총점 이상(total=$TOTAL max=$MAXS items=$ITEMS)"
fi
req GET "$AUTHOR/api/admin/geo/contents/$CONTENT_ID/jsonld" "$JAR" -
expect_code "JSON-LD API 조회" "200"
if [ "$(echo "$BODY" | jq -r '.data.valid // empty')" = "true" ]; then
  pass "JSON-LD valid=true"
else
  fail "JSON-LD valid가 true가 아님 body=$(echo "$BODY" | head -c 200)"
fi
JTYPE="$(echo "$BODY" | jq -r '.data.jsonLd."@type" // .data.schemaType // empty')"
if [ -n "$JTYPE" ]; then
  pass "JSON-LD @type=$JTYPE"
else
  fail "JSON-LD @type 없음"
fi

# 10) ES 가동 상태 검색 (compose 스택에는 ES가 있다)
WAITED=0
while [ "$WAITED" -lt 120 ]; do
  req GET "$PUBLISH/api/search?q=%EC%84%A4%EC%B9%98" - -
  case "$BODY" in *"$SLUG"*) break ;; esac
  sleep 5; WAITED=$((WAITED + 5))
done
expect_code "공개 검색 응답 (${WAITED}s)" "200"
expect_contains "검색 결과에 발행 콘텐츠 slug" "$SLUG"

# 11) sitemap 반영 (XML로 출력되는지 Content-Type까지 확인)
SITEMAP_HEADERS=$(curl -s --max-time 60 -o /dev/null -D - "$FE_PUBLISH/sitemap.xml" 2>/dev/null | tr -d '\r')
case "$SITEMAP_HEADERS" in *[Cc]ontent-[Tt]ype:*xml*) pass "sitemap.xml Content-Type XML" ;;
  *) fail "sitemap.xml Content-Type XML 아님: $(echo "$SITEMAP_HEADERS" | grep -i '^content-type' || echo '헤더 없음')" ;; esac
req GET "$FE_PUBLISH/sitemap.xml" - -
expect_code "sitemap.xml 응답" "200"
expect_contains "sitemap.xml XML 선언" '<?xml'
case "$BODY" in *sitemapindex*)
  req GET "$FE_PUBLISH/sitemap.xml?part=1" - -
  expect_code "sitemap part=1 응답" "200" ;;
esac
expect_contains "sitemap에 발행 콘텐츠 URL" "$SLUG"

# 12) DB 반영 (컨테이너 지정 시)
if [ -n "${QA_PG_CONTAINER:-}" ] && command -v podman >/dev/null 2>&1; then
  MC="$(podman exec "$QA_PG_CONTAINER" psql -U cms_user -d sunset-cms -tAc \
    "SELECT must_change_password FROM cms_user WHERE userid='$ADMIN_ID';" 2>/dev/null | tr -d '[:space:]')"
  if [ "$MC" = "f" ]; then
    pass "DB: must_change_password=false 반영"
  else
    fail "DB must_change_password=$MC"
  fi
  LINES="$(podman exec "$QA_PG_CONTAINER" psql -U cms_user -d sunset-cms -tAc \
    "SELECT COUNT(*) FROM cms_approval_line WHERE owner_user_id='$ADMIN_ID';" 2>/dev/null | tr -d '[:space:]')"
  if [ "${LINES:-0}" -ge 1 ] 2>/dev/null; then
    pass "DB: 결재 라인 $LINES건"
  else
    fail "DB 결재 라인 없음"
  fi
else
  echo "SKIP: QA_PG_CONTAINER 미지정으로 DB 반영 확인 생략(미검증)"
fi

echo "qa-customer-journey checks=$CHECKS failures=$FAILURES"
[ "$FAILURES" -eq 0 ]
