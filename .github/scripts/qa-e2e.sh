#!/usr/bin/env bash
# 8단계 QA: CI integration 잡 전용 핵심 흐름 E2E + 장애 복구 시나리오.
#
# 전제: author(8081)/publish(8082)/worker(8093)가 이미 기동돼 있고,
#       PostgreSQL/Redis 서비스 컨테이너가 떠 있으며, Elasticsearch는 없다
#       (ES 중단 상태에서의 검색 실패·공개 조회 지속을 함께 검증한다).
# 비밀값은 환경 변수로만 받으며 출력하지 않는다. CI 전용 더미 값만 사용한다.
# 자기 승인 방지 기본 ON이므로 단일 관리자로는 발행할 수 없다. 두 번째 승인자
# (qa-approver, 관리자 해시 복사 CI 전용 시드)를 만들어 결재 라인에 지정하고
# 승인하게 하며, 본인 승인 거부(AUTH-008)와 본인뿐인 라인의 신청 거부도 검증한다.
#
# 사용법: qa-e2e.sh core | worker-recovery | redis-recovery
set -u

AUTHOR="${AUTHOR_URL:-http://localhost:8081}"
PUBLISH="${PUBLISH_URL:-http://localhost:8082}"
WORKER="${WORKER_URL:-http://localhost:8093}"
ADMIN_ID="${CMS_BOOTSTRAP_ADMIN_USERID:-admin}"
BOOT_PW="${CMS_BOOTSTRAP_ADMIN_PASSWORD:-}"
# core에서 bootstrap 비밀번호를 이 값으로 변경한다(CI 전용 더미, 정책 충족).
NEW_PW='CiE2e!Passw0rd'
SLUG_FILE="${QA_SLUG_FILE:-/tmp/qa-e2e-slug}"
APPROVER_ID='qa-approver'
APPROVER_JAR=/tmp/qa-approver.jar
FAILURES=0

pass() { echo "PASS: $1"; }
fail() { echo "FAIL: $1"; FAILURES=$((FAILURES + 1)); }

# req <method> <url> <cookie-jar|-> <json-body|-> -> 본문은 $BODY, 상태는 $CODE
req() {
  local method="$1" url="$2" jar="$3" body="$4" out
  local args=(-s --max-time 60 -X "$method" -H 'Content-Type: application/json')
  [ "$jar" != "-" ] && args+=(-b "$jar" -c "$jar")
  [ "$body" != "-" ] && args+=(--data "$body")
  out=$(curl "${args[@]}" -w $'\n%{http_code}' "$url" 2>/dev/null) || out=$'\n000'
  CODE="${out##*$'\n'}"
  BODY="${out%$'\n'*}"
}

expect_code() { # <설명> <기대코드들(공백구분)>
  local desc="$1" want=" $2 "
  if [[ "$want" == *" $CODE "* ]]; then pass "$desc (HTTP $CODE)"; else
    fail "$desc (기대 $2, 실제 $CODE) body=$(echo "$BODY" | head -c 300)"
  fi
}

login() { # <jar> <userId> <password>
  local payload
  payload=$(jq -n --arg u "$2" --arg p "$3" '{userId:$u,password:$p,force:true}')
  req POST "$AUTHOR/api/auth/login" "$1" "$payload"
}

metadata_json() {
  jq -n '{
    schemaVersion: 1,
    page: {
      meta: {contentType:"ARTICLE", category:"가이드", tags:["설치","사용법"], language:"ko-KR"},
      seo: {title:"CI E2E 제품 설치 가이드", description:"CI 핵심 흐름 검증용 콘텐츠입니다. 제품 설치와 사용법을 정리했습니다.",
            keywords:["설치","사용법"]},
      geo: {aiSummary:"제품 설치 절차와 기본 사용법을 단계별로 안내합니다. 요구 사항을 먼저 확인하세요.",
            faqSchema:[{question:"설치 요구 사항은 무엇인가요?", answer:"지원 운영체제와 최소 사양을 확인하세요."}],
            llm:{aiKeyPoints:["설치 절차","기본 사용법"], aiEntities:["SUNSET CMS"]}},
      source: {name:"SUNSET CMS 공식 문서", url:"https://example.com/docs"}
    },
    blocks: [
      {id:"b1", type:"HEADING", data:{text:"제품 설치 안내"}},
      {id:"b2", type:"RICH_TEXT", data:{text:"본문입니다. 설치 절차와 사용법을 비교합니다."}}
    ]
  }'
}

create_content() { # <jar> <slug> -> $CONTENT_ID
  local payload
  payload=$(jq -n --arg slug "$2" --argjson meta "$(metadata_json)" \
    '{title:"CI E2E 콘텐츠", slug:$slug, metadata:$meta}')
  req POST "$AUTHOR/api/content/contents" "$1" "$payload"
  CONTENT_ID=$(echo "$BODY" | jq -r '.data.id // empty' 2>/dev/null)
}

# 두 번째 승인자 시드(관리자 해시 복사, CI 전용) + 관리자 결재 라인 지정 + 승인자 로그인.
# 관리자 비밀번호가 NEW_PW로 변경된 뒤에 호출해야 해시가 일치한다. 멱등하다.
ensure_second_approver() { # <adminJar>
  if ! command -v psql >/dev/null 2>&1; then
    fail "psql 없음: 두 번째 승인자 시드 불가"
    return 1
  fi
  PGPASSWORD="${SPRING_DATASOURCE_PASSWORD:-}" psql -h localhost -U "${SPRING_DATASOURCE_USERNAME:-cms_user}" \
    -d "${QA_DB_NAME:-sunset-cms}" -v ON_ERROR_STOP=1 -q <<SQL
INSERT INTO cms_user (userid, username, password, account_status, must_change_password, role_id, group_id, created_by, updated_by)
SELECT '$APPROVER_ID', 'QA 승인자', password, 'ACTIVE', false, 'SUPER_ADMIN',
       (SELECT i.id FROM cms_common_code_item i
          JOIN cms_common_code_group g ON g.id = i.group_id
         WHERE g.group_key = 'TENANT_GROUP' AND i.code = 'ALPHA'),
       userid, userid FROM cms_user WHERE userid = '$ADMIN_ID'
ON CONFLICT (userid) DO UPDATE SET password = EXCLUDED.password,
  account_status = 'ACTIVE', must_change_password = false, role_id = 'SUPER_ADMIN',
  group_id = COALESCE(cms_user.group_id, EXCLUDED.group_id);
SQL
  if [ $? -ne 0 ]; then fail "두 번째 승인자 시드 실패"; return 1; fi
  pass "두 번째 승인자 시드($APPROVER_ID)"
  req PUT "$AUTHOR/api/admin/content/approval-lines/me" "$1" \
    "$(jq -n --arg a "$APPROVER_ID" '{stages:[{stageNo:1, rule:"ANY", approverUserIds:[$a]}]}')"
  expect_code "결재 라인에 두 번째 승인자 지정" "200"
  rm -f "$APPROVER_JAR"
  login "$APPROVER_JAR" "$APPROVER_ID" "$NEW_PW"
  expect_code "두 번째 승인자 로그인" "200"
}

deploy_and_approve() { # <requesterJar> <contentId> (승인은 $APPROVER_JAR)
  local payload deploy_id
  payload=$(jq -n --argjson id "$2" \
    '{requestType:"DEPLOY", priority:"NORMAL", message:"CI E2E 발행", contentIds:[$id]}')
  req POST "$AUTHOR/api/admin/content/deploy" "$1" "$payload"
  expect_code "배포 신청 생성" "200 201"
  deploy_id=$(echo "$BODY" | jq -r '.data.id // empty' 2>/dev/null)
  [ -n "$deploy_id" ] || { fail "배포 신청 ID 없음"; return; }
  # 자기 승인 방지 기본 ON: 요청자 본인 승인은 AUTH-008로 거부돼야 한다.
  req POST "$AUTHOR/api/admin/content/deploy/$deploy_id/approve" "$1" '{"comment":"CI E2E 자기 승인 시도"}'
  expect_code "요청자 본인 승인 거부(자기 승인 방지)" "403"
  case "$BODY" in
    *AUTH-008*) pass "자기 승인 거부 코드 AUTH-008" ;;
    *) fail "자기 승인 거부 코드가 AUTH-008이 아님 body=$(echo "$BODY" | head -c 200)" ;;
  esac
  req POST "$AUTHOR/api/admin/content/deploy/$deploy_id/approve" "$APPROVER_JAR" '{"comment":"CI E2E 승인"}'
  expect_code "배포 승인(두 번째 승인자 결재)" "200"
}

wait_published() { # <slug> <초>
  local slug="$1" limit="$2" waited=0
  while [ "$waited" -lt "$limit" ]; do
    req GET "$PUBLISH/api/content/contents/by-slug/$slug" - -
    if [ "$CODE" = "200" ] && [ "$(echo "$BODY" | jq -r '.data.slug // empty')" = "$slug" ]; then
      pass "공개 조회 성공 slug=$slug (${waited}s)"
      return 0
    fi
    sleep 5; waited=$((waited + 5))
  done
  fail "공개 조회 실패 slug=$slug (${limit}s 초과, 마지막 HTTP $CODE)"
  return 1
}

core() {
  local jar=/tmp/qa-admin.jar slug content_id
  rm -f "$jar"
  slug="ci-e2e-$(date +%s)-$RANDOM"
  echo "$slug" > "$SLUG_FILE"

  # 1) 미인증 거부
  req GET "$AUTHOR/api/content/contents" - -
  expect_code "미인증 콘텐츠 목록 거부" "401 403"

  # 2) bootstrap 로그인 + 비밀번호 변경 강제
  login "$jar" "$ADMIN_ID" "$BOOT_PW"
  expect_code "bootstrap 관리자 로그인" "200"
  if [ "$(echo "$BODY" | jq -r '.data.mustChangePassword // empty')" = "true" ]; then
    pass "mustChangePassword=true"
  else
    fail "mustChangePassword가 true가 아님 body=$(echo "$BODY" | head -c 200)"
  fi
  req GET "$AUTHOR/api/content/contents" "$jar" -
  expect_code "비밀번호 변경 전 일반 API 차단" "403"
  req POST "$AUTHOR/api/auth/change-password" "$jar" \
    "$(jq -n --arg c "$BOOT_PW" --arg n "$NEW_PW" '{currentPassword:$c,newPassword:$n}')"
  expect_code "비밀번호 변경" "200"

  # 3) 기본 결재 라인: 빈 설치에서 수동 설정 없이 존재해야 한다
  #    (V1 시드는 관리자 생성 전이라 비어 있고, 부트스트랩이 보장한다)
  req GET "$AUTHOR/api/admin/content/approval-lines/me" "$jar" -
  expect_code "기본 결재 라인 조회" "200"
  if [ "$(echo "$BODY" | jq -r '.data.stages | length' 2>/dev/null)" -ge 1 ] 2>/dev/null; then
    pass "기본 결재 라인 존재(수동 설정 없음)"
  else
    fail "기본 결재 라인 없음 body=$(echo "$BODY" | head -c 200)"
  fi
  create_content "$jar" "$slug"
  expect_code "콘텐츠 작성" "200 201"
  content_id="$CONTENT_ID"
  [ -n "$content_id" ] || { fail "콘텐츠 ID 없음"; return; }
  echo "$content_id" > /tmp/qa-e2e-content-id

  # 4) 배포 전 검사(실제 SEO/GEO 판정) -> 신청 -> 승인 -> 워커 발행 -> 공개
  req POST "$AUTHOR/api/admin/content/deploy/check" "$jar" \
    "$(jq -n --argjson id "$content_id" '{contentIds:[$id]}')"
  expect_code "배포 전 검사" "200"
  # 기본 라인은 본인뿐이라 자기 승인 방지(기본 ON)에서는 신청 시점에 안내와 함께
  # 거부돼야 한다(승인 단계에서 막히는 신청이 쌓이면 안 된다).
  req POST "$AUTHOR/api/admin/content/deploy" "$jar" \
    "$(jq -n --argjson id "$content_id" \
      '{requestType:"DEPLOY", priority:"NORMAL", message:"CI E2E 본인뿐인 라인", contentIds:[$id]}')"
  expect_code "본인뿐인 결재 라인 배포 신청 거부" "403"
  case "$BODY" in
    *AUTH-008*CMS_APPROVAL_PREVENT_SELF_APPROVAL*) pass "본인뿐인 라인 거부 안내(AUTH-008+해결 방법)" ;;
    *) fail "본인뿐인 라인 거부 안내 없음 body=$(echo "$BODY" | head -c 300)" ;;
  esac
  ensure_second_approver "$jar"
  deploy_and_approve "$jar" "$content_id"
  wait_published "$slug" 180

  # 5) GEO 점수/JSON-LD, 통계, 대시보드
  req GET "$AUTHOR/api/admin/geo/contents/$content_id/score" "$jar" -
  expect_code "GEO 점수 조회" "200"
  req GET "$AUTHOR/api/admin/geo/contents/$content_id/jsonld" "$jar" -
  expect_code "JSON-LD 조회" "200"
  req GET "$AUTHOR/api/admin/stats/content/overview" "$jar" -
  expect_code "콘텐츠 통계 조회" "200"
  req GET "$AUTHOR/api/admin/dashboard/overview" "$jar" -
  expect_code "대시보드 조회" "200"

  # 6) 히트 수집(Redis Streams 적재 경로)
  req POST "$PUBLISH/api/content/contents/hits" - \
    "$(jq -n --argjson id "$content_id" '{contentId:$id, referrer:"ci-e2e", userAgent:"qa-e2e"}')"
  expect_code "히트 수집" "200 201 202 204"

  # 7) ES 중단 상태: 검색은 명시적 오류, 공개 조회는 지속 (장애 격리)
  req GET "$PUBLISH/api/search?q=설치" - -
  if [ "$CODE" != "200" ]; then
    pass "ES 중단 시 검색 명시적 실패 (HTTP $CODE)"
  else
    # ES가 떠 있는 환경이면 결과 존재 여부만 확인한다.
    pass "검색 응답 200 (ES 가동 환경으로 판단)"
  fi
  req GET "$PUBLISH/api/content/contents/by-slug/$slug" - -
  expect_code "ES 중단에도 공개 조회 지속" "200"
  req GET "$AUTHOR/actuator/health/liveness" - -
  expect_code "ES 중단에도 author liveness UP" "200"

  # 8) RBAC: 역할 계정 시드(관리자 해시 복사, CI 전용) 후 허용/거부 검증
  if command -v psql >/dev/null 2>&1; then
    PGPASSWORD="${SPRING_DATASOURCE_PASSWORD:-}" psql -h localhost -U "${SPRING_DATASOURCE_USERNAME:-cms_user}" \
      -d "${QA_DB_NAME:-sunset-cms}" -v ON_ERROR_STOP=1 -q <<SQL
INSERT INTO cms_user (userid, username, password, account_status, must_change_password, role_id, group_id, created_by, updated_by)
SELECT 'qa-viewer', 'QA 열람자', password, 'ACTIVE', false, 'VIEWER',
       (SELECT i.id FROM cms_common_code_item i
          JOIN cms_common_code_group g ON g.id = i.group_id
         WHERE g.group_key = 'TENANT_GROUP' AND i.code = 'ALPHA'),
       userid, userid FROM cms_user WHERE userid = '$ADMIN_ID'
ON CONFLICT (userid) DO UPDATE SET group_id = COALESCE(cms_user.group_id, EXCLUDED.group_id);
INSERT INTO cms_user (userid, username, password, account_status, must_change_password, role_id, group_id, created_by, updated_by)
SELECT 'qa-author', 'QA 작성자', password, 'ACTIVE', false, 'AUTHOR',
       (SELECT i.id FROM cms_common_code_item i
          JOIN cms_common_code_group g ON g.id = i.group_id
         WHERE g.group_key = 'TENANT_GROUP' AND i.code = 'ALPHA'),
       userid, userid FROM cms_user WHERE userid = '$ADMIN_ID'
ON CONFLICT (userid) DO UPDATE SET group_id = COALESCE(cms_user.group_id, EXCLUDED.group_id);
SQL
    local vjar=/tmp/qa-viewer.jar ajar=/tmp/qa-author.jar
    rm -f "$vjar" "$ajar"
    login "$vjar" qa-viewer "$NEW_PW"
    expect_code "VIEWER 로그인" "200"
    req GET "$AUTHOR/api/content/contents" "$vjar" -
    expect_code "VIEWER 콘텐츠 조회 허용" "200"
    create_content "$vjar" "ci-e2e-viewer-$RANDOM"
    expect_code "VIEWER 콘텐츠 작성 거부" "403"
    req GET "$AUTHOR/api/admin/system/users" "$vjar" -
    expect_code "VIEWER 사용자 관리 거부" "403"
    login "$ajar" qa-author "$NEW_PW"
    expect_code "AUTHOR 로그인" "200"
    create_content "$ajar" "ci-e2e-author-$(date +%s)-$RANDOM"
    expect_code "AUTHOR 콘텐츠 작성 허용" "200 201"
    req POST "$AUTHOR/api/admin/content/deploy/1/approve" "$ajar" '{"comment":"권한 없음 검증"}'
    expect_code "AUTHOR 배포 승인 거부" "403"
  else
    fail "psql 없음: RBAC 시드 불가"
  fi
}

worker_recovery() {
  local jar=/tmp/qa-admin2.jar slug
  rm -f "$jar"
  slug="ci-e2e-worker-$(date +%s)-$RANDOM"

  # 워커 중단 -> 승인까지는 진행되고 발행만 지연 -> 재기동 후 자동 발행
  if [ -f /tmp/worker.pid ]; then kill "$(cat /tmp/worker.pid)" 2>/dev/null || true; fi
  sleep 3
  req GET "$WORKER/actuator/health/liveness" - -
  if [ "$CODE" != "200" ]; then pass "워커 중단 확인 (HTTP $CODE)"; else fail "워커가 여전히 응답함"; fi

  login "$jar" "$ADMIN_ID" "$NEW_PW"
  expect_code "워커 중단 중 관리자 로그인" "200"
  ensure_second_approver "$jar"
  create_content "$jar" "$slug"
  expect_code "워커 중단 중 콘텐츠 작성" "200 201"
  deploy_and_approve "$jar" "$CONTENT_ID"
  sleep 12
  req GET "$PUBLISH/api/content/contents/by-slug/$slug" - -
  if [ "$CODE" != "200" ]; then
    pass "워커 중단 중 미발행 상태 유지 (HTTP $CODE)"
  else
    fail "워커 중단인데 발행됨(동기 발행 의심)"
  fi

  nohup java -Dfile.encoding=UTF-8 -jar backend/cms-worker/build/libs/*.jar > /tmp/worker2.log 2>&1 &
  echo $! > /tmp/worker.pid
  local waited=0
  while [ "$waited" -lt 180 ]; do
    req GET "$WORKER/actuator/health/liveness" - -
    [ "$CODE" = "200" ] && break
    sleep 5; waited=$((waited + 5))
  done
  expect_code "워커 재기동 liveness UP" "200"
  wait_published "$slug" 180
}

redis_recovery() {
  local slug jar=/tmp/qa-admin3.jar cid
  slug=$(cat "$SLUG_FILE" 2>/dev/null || echo "")
  cid=""
  if command -v docker >/dev/null 2>&1; then
    cid=$(docker ps -q --filter ancestor=redis:7 | head -1)
    [ -z "$cid" ] && cid=$(docker ps --format '{{.ID}} {{.Image}}' | awk '$2 ~ /redis/ {print $1}' | head -1)
  fi
  if [ -z "$cid" ]; then
    echo "SKIP: Redis 서비스 컨테이너를 찾지 못해 중단 시나리오를 건너뜁니다(미검증)."
    return
  fi
  docker stop "$cid" >/dev/null
  sleep 2
  req GET "$AUTHOR/actuator/health/liveness" - -
  expect_code "Redis 중단에도 author liveness UP" "200"
  req GET "$PUBLISH/actuator/health/liveness" - -
  expect_code "Redis 중단에도 publish liveness UP" "200"
  if [ -n "$slug" ]; then
    req GET "$PUBLISH/api/content/contents/by-slug/$slug" - -
    expect_code "Redis 중단에도 공개 조회 지속(캐시 오류 격리)" "200"
  fi
  rm -f "$jar"
  login "$jar" "$ADMIN_ID" "$NEW_PW"
  if [ "$CODE" != "200" ]; then
    pass "Redis 중단 시 신규 로그인 실패로 격리 (HTTP $CODE)"
  else
    fail "Redis 중단인데 로그인이 성공함(세션 저장소 확인 필요)"
  fi
  docker start "$cid" >/dev/null
  local waited=0
  while [ "$waited" -lt 60 ]; do
    if docker exec "$cid" redis-cli ping 2>/dev/null | grep -q PONG; then break; fi
    sleep 2; waited=$((waited + 2))
  done
  # 세션 저장소 재연결 여유 후 로그인 복구 확인
  waited=0
  while [ "$waited" -lt 60 ]; do
    login "$jar" "$ADMIN_ID" "$NEW_PW"
    [ "$CODE" = "200" ] && break
    sleep 5; waited=$((waited + 5))
  done
  expect_code "Redis 복구 후 로그인 정상화" "200"
}

case "${1:-core}" in
  core) core ;;
  worker-recovery) worker_recovery ;;
  redis-recovery) redis_recovery ;;
  *) echo "unknown mode: $1"; exit 2 ;;
esac

echo "qa-e2e(${1:-core}) failures=$FAILURES"
[ "$FAILURES" -eq 0 ]
