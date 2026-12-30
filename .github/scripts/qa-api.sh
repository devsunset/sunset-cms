#!/usr/bin/env bash
# 8단계 QA: 백엔드 엔드포인트 전수 검증.
#
# 전제: CI integration 잡에서 qa-e2e.sh core 다음에 실행된다.
#   author(8081)/publish(8082)/worker(8093) 기동, PostgreSQL/Redis 가동, ES 없음.
#   core가 관리자 비밀번호를 NEW_PW로 바꾸고 qa-viewer/qa-author를 시드하며
#   발행 콘텐츠 slug/id를 /tmp/qa-e2e-{slug,content-id}에 남긴다.
#   단독 실행 시에는 bootstrap 비밀번호로 로그인해 변경하고 VIEWER를 시드한다.
# 비밀값은 환경 변수로만 받으며 출력하지 않는다. CI 전용 더미 값만 사용한다.
#
# 검증: 미인증 401/403, VIEWER 권한 부족 403, 관리자 정상 조회, 빈 본문/깨진 JSON/
#   타입 불일치/필수 누락/너무 긴 값/스크립트 주입 거부(500이면 실패),
#   생성->조회->삭제 큐레이션. 알려진 미구현/외부 의존은 KNOWN으로 명시한다.
set -u

AUTHOR="${AUTHOR_URL:-http://localhost:8081}"
PUBLISH="${PUBLISH_URL:-http://localhost:8082}"
ADMIN_ID="${CMS_BOOTSTRAP_ADMIN_USERID:-admin}"
BOOT_PW="${CMS_BOOTSTRAP_ADMIN_PASSWORD:-}"
NEW_PW='CiE2e!Passw0rd'
SUF="$(date +%s)$RANDOM"
LETTERS="$(echo "$(date +%s)$RANDOM" | tr '0-9' 'ABCDEFGHIJ')"
PASS_N=0; FAIL_N=0; KNOWN_N=0
FAIL_LIST=""

pass() { PASS_N=$((PASS_N + 1)); }
known() { KNOWN_N=$((KNOWN_N + 1)); echo "KNOWN: $1"; }
fail() {
  FAIL_N=$((FAIL_N + 1))
  FAIL_LIST="${FAIL_LIST}
FAIL: $1"
  echo "FAIL: $1"
}

# req <method> <url> <jar|-> <body|-> [content-type]
req() {
  local method="$1" url="$2" jar="$3" body="$4" ctype="${5:-application/json}"
  local args=(-s --max-time 30 -X "$method" -H "Content-Type: $ctype" -o /tmp/qa-api-body)
  [ "$jar" != "-" ] && args+=(-b "$jar" -c "$jar")
  [ "$body" != "-" ] && args+=(--data-binary "$body")
  CODE=$(curl "${args[@]}" </dev/null -w '%{http_code}' "$url" 2>/dev/null) || CODE=000
  BODY=$(head -c 2000 /tmp/qa-api-body 2>/dev/null | tr -d '\000')
}

# expect <설명> <기대코드들>
expect() {
  local desc="$1" want=" $2 "
  if [[ "$want" == *" $CODE "* ]]; then pass; else
    fail "$desc (기대 $2, 실제 $CODE) body=$(echo "$BODY" | head -c 200)"
  fi
}
# expect_not <설명> <금지코드들>
expect_not() {
  local desc="$1" bad=" $2 "
  if [[ "$bad" == *" $CODE "* ]]; then
    fail "$desc (금지 $2, 실제 $CODE) body=$(echo "$BODY" | head -c 200)"
  else pass; fi
}

login() { # <jar> <userId> <password>
  req POST "$AUTHOR/api/auth/login" "$1" \
    "$(jq -n --arg u "$2" --arg p "$3" '{userId:$u,password:$p,force:true}')"
}
data_id() { echo "$BODY" | jq -r '.data.id // empty' 2>/dev/null; }
# 생성 응답이 Boolean인 API(태그/배너/팝업/저자/게시물 그룹/게시물)는 목록에서 고유값으로 ID를 찾는다.
lookup_id() { # <목록URL> <필드> <값>
  req GET "$1" "$AJAR" -
  # BODY는 2000자로 잘려 있어 기본 시드 목록처럼 긴 응답은 JSON 파싱이 깨진다. 원본 파일로 조회한다.
  jq -r --arg f "$2" --arg v "$3" \
    '[((.data // []) | if type == "array" then . else (.items // []) end)[] | select(.[$f] == $v) | .id][0] // empty' /tmp/qa-api-body 2>/dev/null
}

AJAR=/tmp/qa-api-admin.jar; VJAR=/tmp/qa-api-viewer.jar; AUJAR=/tmp/qa-api-author.jar
# 자기 승인 방지 기본 ON: 자산 심의 승인은 두 번째 승인자(qa-approver)가 한다.
APJAR=/tmp/qa-api-approver.jar
rm -f "$AJAR" "$VJAR" "$AUJAR" "$APJAR"
login "$AJAR" "$ADMIN_ID" "$NEW_PW"
if [ "$CODE" != "200" ]; then
  login "$AJAR" "$ADMIN_ID" "$BOOT_PW"
  expect "bootstrap 관리자 로그인(단독 실행)" "200"
  req POST "$AUTHOR/api/auth/change-password" "$AJAR" \
    "$(jq -n --arg c "$BOOT_PW" --arg n "$NEW_PW" '{currentPassword:$c,newPassword:$n}')"
  expect "관리자 비밀번호 변경(단독 실행)" "200"
fi
# VIEWER는 테넌트 그룹(cms_user.group_id, TENANT_GROUP/ALPHA)이 있어야 자산·대시보드
# 조회가 허용된다(그룹 없으면 서비스가 403). core 시드가 그룹 없이 만든 계정도 보정한다.
if command -v psql >/dev/null 2>&1; then
  PGPASSWORD="${SPRING_DATASOURCE_PASSWORD:-}" psql -h localhost \
    -U "${SPRING_DATASOURCE_USERNAME:-cms_user}" -d "${QA_DB_NAME:-sunset-cms}" \
    -v ON_ERROR_STOP=1 -q <<SQL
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
INSERT INTO cms_user (userid, username, password, account_status, must_change_password, role_id, group_id, created_by, updated_by)
SELECT 'qa-approver', 'QA 승인자', password, 'ACTIVE', false, 'SUPER_ADMIN',
       (SELECT i.id FROM cms_common_code_item i
          JOIN cms_common_code_group g ON g.id = i.group_id
         WHERE g.group_key = 'TENANT_GROUP' AND i.code = 'ALPHA'),
       userid, userid FROM cms_user WHERE userid = '$ADMIN_ID'
ON CONFLICT (userid) DO UPDATE SET password = EXCLUDED.password,
  account_status = 'ACTIVE', must_change_password = false, role_id = 'SUPER_ADMIN',
  group_id = COALESCE(cms_user.group_id, EXCLUDED.group_id);
SQL
fi
login "$VJAR" qa-viewer "$NEW_PW"
expect "VIEWER 로그인" "200"
login "$AUJAR" qa-author "$NEW_PW"
expect "AUTHOR 로그인" "200"
login "$APJAR" qa-approver "$NEW_PW"
expect "두 번째 승인자 로그인" "200"

# ---------------------------------------------------------------------------
# 큐레이션 정상 쓰기: 생성 -> 조회 -> (삭제는 전수 루프 뒤 정리 단계)
# ---------------------------------------------------------------------------
echo "== curated create/read =="
# 분류(텍사너미) 그룹/노드
req POST "$AUTHOR/api/admin/content/taxonomies/groups" "$AJAR" \
  "$(jq -n --arg c "QA_API_$SUF" '{code:$c,name:"QA API 그룹",enabled:true}')"
expect "분류 그룹 생성" "200 201"; TG_ID=$(data_id)
req POST "$AUTHOR/api/admin/content/taxonomies/nodes" "$AJAR" \
  "$(jq -n --argjson g "${TG_ID:-0}" --arg c "QA_NODE_$LETTERS" '{groupId:$g,code:$c,name:"QA 노드",enabled:true}')"
expect "분류 노드 생성" "200 201"; TN_ID=$(data_id)
req GET "$AUTHOR/api/admin/content/taxonomies/$TG_ID/root" "$AJAR" -
expect "분류 루트 조회(행 매핑)" "200"
req GET "$AUTHOR/api/admin/content/taxonomies/$TG_ID/search?q=QA" "$AJAR" -
expect "분류 검색 조회(TaxonomySearchResponse 매핑)" "200"
req GET "$AUTHOR/api/admin/content/taxonomies/$TG_ID/nodes/code-availability?code=QA_NODE_$LETTERS" "$AJAR" -
expect "노드 코드 중복 확인" "200"
req PATCH "$AUTHOR/api/admin/content/taxonomies/$TG_ID/move" "$AJAR" \
  "$(jq -n --argjson id "${TN_ID:-0}" '{id:$id,parentId:null,sortOrder:1}')"
expect "분류 노드 이동" "200"
req GET "$AUTHOR/api/admin/content/taxonomies/$TG_ID/$TN_ID/contents" "$AJAR" -
expect "분류별 콘텐츠 조회" "200"

# 공통 코드 그룹/아이템
req POST "$AUTHOR/api/admin/system/code/groups" "$AJAR" \
  "$(jq -n --arg k "QA_API_$LETTERS" '{groupKey:$k,groupName:"QA API 코드",description:"qa",enabled:true}')"
expect "공통코드 그룹 생성" "200 201"; CG_ID=$(data_id)
req POST "$AUTHOR/api/admin/system/code/items" "$AJAR" \
  "$(jq -n --argjson g "${CG_ID:-0}" '{groupId:$g,code:"QA_ITEM",name:"QA 항목",description:"qa",enabled:true}')"
expect "공통코드 아이템 생성" "200 201"; CI_ID=$(data_id)
req GET "$AUTHOR/api/admin/system/code/groups/$CG_ID/items" "$AJAR" -
expect "공통코드 아이템 목록(행 매핑)" "200"
req GET "$AUTHOR/api/admin/system/code/groups/$CG_ID/tree" "$AJAR" -
expect "공통코드 트리 조회" "200"
req GET "$AUTHOR/api/admin/system/code/groups/by-key/QA_API_$LETTERS" "$AJAR" -
expect "공통코드 그룹 키 조회" "200"

# 태그/배너/팝업/저자/게시물
req POST "$AUTHOR/api/admin/site/tags" "$AJAR" \
  "$(jq -n --arg k "qa-api-$SUF" '{keyword:$k,displayLabel:"QA API",active:true}')"
expect "태그 생성" "200 201"; TAG_ID=$(lookup_id "$AUTHOR/api/admin/site/tags" keyword "qa-api-$SUF")
req POST "$AUTHOR/api/admin/site/tags" "$AJAR" \
  "$(jq -n --arg k "qa-api2-$SUF" '{keyword:$k,active:true}')"
expect "태그2 생성" "200 201"; TAG2_ID=$(lookup_id "$AUTHOR/api/admin/site/tags" keyword "qa-api2-$SUF")
req POST "$AUTHOR/api/admin/site/banners" "$AJAR" \
  "$(jq -n --arg t "QA API 배너 $SUF" --arg pc "COMMON_BOTTOM" '{title:$t,placementCode:$pc,targetWindow:"SELF",active:false}')"
expect "배너 생성" "200 201"; BANNER_ID=$(lookup_id "$AUTHOR/api/admin/site/banners" title "QA API 배너 $SUF")
req POST "$AUTHOR/api/admin/site/popups" "$AJAR" \
  "$(jq -n --arg t "QA API 팝업 $SUF" '{title:$t,channel:"WEB",contentType:"HTML",bodyHtml:"<p>qa</p>",dismissPolicy:"NONE",active:false}')"
expect "팝업 생성" "200 201"; POPUP_ID=$(lookup_id "$AUTHOR/api/admin/site/popups" title "QA API 팝업 $SUF")
req POST "$AUTHOR/api/admin/site/authors" "$AJAR" \
  "$(jq -n --arg n "QA API 저자 $SUF" '{displayName:$n,active:true}')"
expect "저자 생성" "200 201"; SITE_AUTHOR_ID=$(lookup_id "$AUTHOR/api/admin/site/authors" displayName "QA API 저자 $SUF")
req POST "$AUTHOR/api/admin/site/posts/groups" "$AJAR" \
  "$(jq -n --arg c "QAAPI$LETTERS" '{groupCode:$c,groupName:"QA API 게시물",active:true}')"
expect "게시물 그룹 생성" "200 201"; PG_ID=$(lookup_id "$AUTHOR/api/admin/site/posts/groups" groupCode "QAAPI$LETTERS")
[ -n "$PG_ID" ] || fail "게시물 그룹 ID 조회 실패(Boolean 응답 목록 조회)"
req POST "$AUTHOR/api/admin/site/posts" "$AJAR" \
  "$(jq -n --argjson g "${PG_ID:-0}" --arg t "QA API 게시물 $SUF" '{groupId:$g,title:$t,bodyHtml:"<p>qa</p>",status:"DRAFT",active:true}')"
expect "게시물 생성" "200 201"; POST_ID=$(lookup_id "$AUTHOR/api/admin/site/posts" title "QA API 게시물 $SUF")
req PATCH "$AUTHOR/api/admin/site/posts/$POST_ID/view-count" "$AJAR" -
expect "게시물 조회수 증가" "200"
req GET "$AUTHOR/api/admin/site/authors/$SITE_AUTHOR_ID/posts" "$AJAR" -
expect "저자 매핑 게시물 조회" "200"

# 콘텐츠 타입/사이트 노드
req POST "$AUTHOR/api/content/types" "$AJAR" \
  "$(jq -n --arg n "QA API 타입 $SUF" '{name:$n,status:"DRAFT",blocks:[{sortOrder:1,blockType:"HEADING",blockData:{}}]}')"
expect "콘텐츠 타입 생성" "200 201"; CT_ID=$(data_id)
req GET "$AUTHOR/api/content/types/$CT_ID" "$AJAR" -
expect "콘텐츠 타입 조회" "200"
req GET "$AUTHOR/api/content/site-nodes/tree" "$AJAR" -
ROOT_NODE_ID=$(jq -r '(.data[] | select(.parentId == null) | .id) // empty' /tmp/qa-api-body 2>/dev/null || echo "")
req POST "$AUTHOR/api/content/site-nodes" "$AJAR" \
  "$(jq -n --arg s "qa-api-$SUF" --argjson pid "${ROOT_NODE_ID:-1}" '{name:"QA API 노드",slugSegment:$s,status:"ACTIVE",parentId:$pid}')"
expect "사이트 노드 생성" "200 201"; SN_ID=$(data_id)
req GET "$AUTHOR/api/content/site-nodes/tree" "$AJAR" -
expect "사이트 노드 트리 조회" "200"
req GET "$AUTHOR/api/content/site-nodes/$SN_ID/delete-check" "$AJAR" -
expect "사이트 노드 삭제 가능 확인" "200"

# 콘텐츠 생성 -> 분류 매핑 -> GEO(생성자 매핑 회귀) -> 히트 일별
CONTENT_ID=$(cat /tmp/qa-e2e-content-id 2>/dev/null || echo "")
req POST "$AUTHOR/api/content/contents" "$AJAR" \
  "$(jq -n --arg slug "qa-api-$SUF" --arg asof "$(date -d yesterday +%F 2>/dev/null || date +%F)" '{title:"QA API 콘텐츠",slug:$slug,metadata:{schemaVersion:1,page:{meta:{contentType:"ARTICLE",category:"가이드",tags:["설치"],language:"ko-KR"},seo:{title:"QA API 콘텐츠",description:"QA API 전수 검증용 콘텐츠입니다. 설치 방법을 정리했습니다.",keywords:["설치"]},geo:{aiSummary:"설치 방법 요약입니다. 자세한 내용은 본문을 확인하세요.",faqSchema:[{question:"설치 요구 사항은 무엇인가요?",answer:"지원 환경을 확인하세요."}],llm:{aiKeyPoints:["설치 절차"],aiEntities:["SUNSET CMS"]}},source:{name:"SUNSET CMS 공식 문서",url:"https://example.com/docs"}},blocks:[{id:"b1",type:"HEADING",data:{text:"QA API"}},{id:"b2",type:"RICH_TEXT",data:{text:"본문입니다."}}]}}')"
expect "콘텐츠 생성" "200 201"; QA_CONTENT_ID=$(data_id)
[ -n "$CONTENT_ID" ] || CONTENT_ID="$QA_CONTENT_ID"
req PUT "$AUTHOR/api/content/contents/$QA_CONTENT_ID/taxonomies" "$AJAR" \
  "$(jq -n --argjson id "${TN_ID:-0}" '{taxonomyIds:[$id]}')"
expect "콘텐츠 분류 매핑" "200"
req GET "$AUTHOR/api/content/contents/$QA_CONTENT_ID/taxonomies" "$AJAR" -
expect "콘텐츠 분류 조회" "200"
req GET "$AUTHOR/api/content/contents/$QA_CONTENT_ID/diff" "$AJAR" -
expect "콘텐츠 diff 조회" "200 404"
req POST "$AUTHOR/api/admin/geo/contents/$QA_CONTENT_ID/score/evaluate" "$AJAR" -
expect "GEO 점수 평가(GeoContentInternalResponse 매핑)" "200"
req GET "$AUTHOR/api/admin/geo/contents/$QA_CONTENT_ID/score" "$AJAR" -
expect "GEO 점수 조회" "200"
req GET "$AUTHOR/api/admin/geo/contents/$QA_CONTENT_ID/score/history" "$AJAR" -
expect "GEO 점수 이력(ScoreHistoryInternalResponse 매핑)" "200"
req GET "$AUTHOR/api/admin/geo/scores" "$AJAR" -
expect "GEO 점수 목록(ScoreSummaryInternalResponse 매핑)" "200"
req GET "$AUTHOR/api/admin/geo/contents/$QA_CONTENT_ID/jsonld" "$AJAR" -
expect "JSON-LD 조회" "200"
req GET "$AUTHOR/api/admin/geo/contents/$QA_CONTENT_ID/publish-readiness" "$AJAR" -
expect "배포 준비 상태 조회" "200"
# 히트 일별: 요약 행을 심어 ContentHitDailyStatResponse 생성자 매핑을 실행 검증한다.
if command -v psql >/dev/null 2>&1 && [ -n "$QA_CONTENT_ID" ]; then
  PGPASSWORD="${SPRING_DATASOURCE_PASSWORD:-}" psql -h localhost \
    -U "${SPRING_DATASOURCE_USERNAME:-cms_user}" -d "${QA_DB_NAME:-sunset-cms}" \
    -v ON_ERROR_STOP=1 -q -c \
    "INSERT INTO cms_content_hit_day_hour_summary (stat_date, content_id, hour_of_day, view_count)
     VALUES (CURRENT_DATE - 1, $QA_CONTENT_ID, 0, 7)
     ON CONFLICT DO NOTHING;" || fail "히트 요약 시드 실패"
fi
FROM_D=$(date -d '2 days ago' +%F 2>/dev/null || date +%F); TO_D=$(date +%F)
req GET "$AUTHOR/api/content-hit-stats/contents/$QA_CONTENT_ID/daily?from=$FROM_D&to=$TO_D" "$AJAR" -
expect "히트 일별 통계(ContentHitDailyStatResponse 매핑)" "200"

# GEO 인용 질의/기록/대시보드/CSV
req POST "$AUTHOR/api/admin/geo/citation-queries" "$AJAR" \
  "$(jq -n --argjson c "${QA_CONTENT_ID:-0}" '{engine:"OTHER",queryText:"QA API 인용 질의",contentId:$c,active:true}')"
expect "인용 질의 생성(CitationQueryInternalResponse 매핑)" "200 201"; CQ_ID=$(data_id)
req POST "$AUTHOR/api/admin/geo/citations" "$AJAR" \
  "$(jq -n --argjson c "${QA_CONTENT_ID:-0}" --argjson q "${CQ_ID:-0}" \
     '{engine:"OTHER",queryText:"QA API 인용 질의",contentId:$c,cited:true,citationQueryId:$q,note:"qa"}')"
expect "인용 기록 생성(CitationRecordInternalResponse 매핑)" "200 201"; CR_ID=$(data_id)
req GET "$AUTHOR/api/admin/geo/citations/dashboard?days=30" "$AJAR" -
expect "인용 대시보드(엔진/일자 통계 행 매핑)" "200"
req POST "$AUTHOR/api/admin/geo/citations/import" "$AJAR" \
  "engine,queryText,contentId,cited,citedUrl,checkedAt,note
OTHER,QA API CSV 질의,$QA_CONTENT_ID,true,,," "text/csv"
expect "인용 CSV 가져오기" "200"
req GET "$AUTHOR/api/admin/geo/ai/status" "$AJAR" -
expect "AI 제공자 상태 조회" "200"
req POST "$AUTHOR/api/admin/geo/ai/generate" "$AJAR" \
  "$(jq -n --argjson c "${QA_CONTENT_ID:-0}" '{contentId:$c,task:"SUMMARY",prompt:"요약해 주세요"}')"
if [ "$CODE" = "200" ] || [ "$CODE" = "201" ]; then pass; else
  known "AI 생성은 제공자 미설정 거부(GEO-AI-001)가 기대값, 실제 HTTP $CODE"
  expect_not "AI 생성 거부 시 500 아님" "500"
fi
req GET "$AUTHOR/api/admin/geo/ai/generations" "$AJAR" -
expect "AI 생성 이력 조회(AiGenerationInternalResponse 매핑, 행 없으면 빈 목록)" "200"

# 자산 메타데이터 스키마/필드
req POST "$AUTHOR/api/assets/metadata-schemas" "$AJAR" \
  "$(jq -n --arg k "qa-api-$SUF" '{schemaKey:$k,title:"QA API 스키마",enabled:true,version:1}')"
expect "자산 메타데이터 스키마 생성" "200 201"; MS_ID=$(data_id)
req POST "$AUTHOR/api/assets/metadata-schemas/$MS_ID/fields" "$AJAR" \
  "$(jq -n '{tabKey:"BASIC",fieldKey:"qaField",label:"QA 필드",fieldType:"TEXT",required:false,readOnly:false,sortOrder:1}')"
expect "자산 메타데이터 필드 생성" "200 201"; MF_ID=$(data_id)
req GET "$AUTHOR/api/assets/metadata-schemas/$MS_ID" "$AJAR" -
expect "자산 메타데이터 스키마 조회" "200"
req GET "$AUTHOR/api/assets/metadata-schemas/resolve?mimeType=text/plain" "$AJAR" -
expect "자산 메타데이터 스키마 해석" "200 404"

# 자산 업로드(서명 URL) -> 등록 -> 조회/심의/휴지통
req POST "$AUTHOR/api/storage/upload-url?filename=qa-api.txt&contentType=text/plain" "$AJAR" -
expect "업로드 URL 발급" "200"
UPLOAD_URL=$(echo "$BODY" | jq -r '.data.uploadUrl // empty'); FILE_KEY=$(echo "$BODY" | jq -r '.data.fileKey // empty')
UPLOAD_GROUP=$(echo "$BODY" | jq -r '.data.groupCode // empty')
if [ -n "$UPLOAD_URL" ] && [ -n "$FILE_KEY" ]; then
  CODE=$(curl -s --max-time 30 -X PUT -H 'Content-Type: text/plain' \
    --data-binary 'qa-api-asset-body' -o /tmp/qa-api-body -w '%{http_code}' "$UPLOAD_URL" 2>/dev/null) || CODE=000
  BODY=$(head -c 500 /tmp/qa-api-body 2>/dev/null | tr -d '\000')
  expect "서명 URL 바이트 업로드" "200 204"
  req POST "$AUTHOR/api/assets" "$AJAR" \
    "$(jq -n --arg fk "$FILE_KEY" --arg gc "$UPLOAD_GROUP" '{fileKey:$fk,groupCode:$gc,originalName:"qa-api.txt",title:"QA API 자산",mimeType:"text/plain",fileSize:17,altText:"QA API 자산",tags:["qa-api"]}')"
  expect "자산 등록" "200 201"; ASSET_ID=$(data_id)
  req GET "$AUTHOR/api/assets/$ASSET_ID" "$AJAR" -
  expect "자산 조회(AssetResponse 매핑)" "200"
  req GET "$AUTHOR/api/assets/$ASSET_ID/versions" "$AJAR" -
  expect "자산 버전 목록(AssetVersionInternalResponse 매핑)" "200"
  req PATCH "$AUTHOR/api/assets/$ASSET_ID" "$AJAR" \
    "$(jq -n '{altText:"QA API 자산 수정",title:"QA API 자산2"}')"
  expect "자산 수정" "200"
  req POST "$AUTHOR/api/assets/$ASSET_ID/workflow/submit" "$AJAR" -
  expect "자산 심의 상신" "200"
  # 자기 승인 방지 기본 ON: 상신자 본인 승인은 AUTH-008로 거부돼야 한다.
  req POST "$AUTHOR/api/assets/$ASSET_ID/workflow/approve" "$AJAR" -
  expect "자산 심의 자기 승인 거부" "403"
  case "$BODY" in
    *AUTH-008*) pass ;;
    *) fail "자산 심의 자기 승인 거부 코드가 AUTH-008이 아님 body=$(echo "$BODY" | head -c 200)" ;;
  esac
  req POST "$AUTHOR/api/assets/$ASSET_ID/workflow/approve" "$APJAR" -
  expect "자산 심의 승인(두 번째 승인자)" "200"
  req GET "$AUTHOR/api/assets/$ASSET_ID/workflow/logs" "$AJAR" -
  expect "자산 심의 로그(AssetApprovalLogInternalResponse 매핑)" "200"
  req GET "$AUTHOR/api/assets/export" "$AJAR" -
  expect "자산 엑셀 내보내기" "200"
  req GET "$AUTHOR/api/storage/download-url?fileKey=$(jq -rn --arg v "$FILE_KEY" '$v|@uri')" "$AJAR" -
  expect "다운로드 URL 발급" "200"
  DL_URL=$(echo "$BODY" | jq -r '.data.downloadUrl // .data.url // empty')
  if [ -n "$DL_URL" ]; then
    CODE=$(curl -s --max-time 30 -o /tmp/qa-api-body -w '%{http_code}' "$DL_URL" 2>/dev/null) || CODE=000
    BODY=$(head -c 200 /tmp/qa-api-body 2>/dev/null | tr -d '\000')
    expect "서명 URL 다운로드" "200"
  else known "다운로드 URL 응답 필드 없음(형식 확인 필요)"; fi
else
  fail "업로드 URL/fileKey 없음 body=$(echo "$BODY" | head -c 200)"
  ASSET_ID=""
fi

# 알림 템플릿/사용자/계정 신청/RBAC 조회 행 매핑
req POST "$AUTHOR/api/admin/system/templates/QA-API-$SUF" "$AJAR" \
  "$(jq -n '{templateName:"QA API 템플릿",titleTpl:"제목",bodyTpl:"본문"}')"
expect "알림 템플릿 생성" "200 201"
req GET "$AUTHOR/api/admin/system/templates/QA-API-$SUF" "$AJAR" -
expect "알림 템플릿 조회" "200"
req POST "$AUTHOR/api/admin/system/users" "$AJAR" \
  "$(jq -n --arg u "qa-api-$SUF" --arg e "qa-api-$SUF@example.invalid" \
     '{userId:$u,email:$e,accountStatus:"ACTIVE",roleId:"VIEWER",username:"QA API 사용자",password:"QaApi!Passw0rd"}')"
expect "사용자 생성" "200 201"
req GET "$AUTHOR/api/admin/system/users/qa-api-$SUF" "$AJAR" -
expect "사용자 조회" "200"
req PATCH "$AUTHOR/api/admin/system/users/qa-api-$SUF" "$AJAR" \
  "$(jq -n '{username:"QA API 사용자2"}')"
expect "사용자 수정" "200"
req GET "$AUTHOR/api/admin/system/users/qa-viewer" "$VJAR" -
expect "VIEWER 본인 조회(canAccessUser)" "200"
req GET "$AUTHOR/api/admin/system/users/$ADMIN_ID" "$VJAR" -
expect "VIEWER 타인 조회 거부" "403"
req POST "$AUTHOR/api/public/account-requests" - \
  "$(jq -n --arg u "qa-req-$SUF" --arg e "qa-req-$SUF@example.invalid" \
     '{requestedUserid:$u,username:"QA 신청자",email:$e,phone:"010-0000-0000",reason:"QA API 검증",roleId:"VIEWER",validFrom:"2026-01-01T00:00:00+09:00",validUntil:"2027-01-01T00:00:00+09:00"}')"
expect "계정 신청(공개)" "200 201"; AR_ID=$(data_id)
req GET "$AUTHOR/api/admin/system/rbac/menus" "$AJAR" -
expect "RBAC 메뉴 조회(CmsMenuInternalResponse 매핑)" "200"
req GET "$AUTHOR/api/admin/system/rbac/matrix" "$AJAR" -
expect "RBAC 매트릭스 조회(RoleMenu 행 매핑)" "200"
req GET "$AUTHOR/api/admin/content/approval-lines/me" "$AJAR" -
expect "결재 라인 조회(ApprovalLineStageApproverFlatInternalResponse 매핑)" "200"
req GET "$AUTHOR/api/admin/content/deploy" "$AJAR" -
expect "배포 신청 목록(DeployListInternalResponse 매핑)" "200"
DEPLOY_ID=$(echo "$BODY" | jq -r '.data.items[0].id // .data[0].id // empty' 2>/dev/null)
if [ -n "$DEPLOY_ID" ]; then
  req GET "$AUTHOR/api/admin/content/deploy/$DEPLOY_ID" "$AJAR" -
  expect "배포 신청 상세(DeployDetail 행 매핑)" "200"
else known "배포 신청 행 없음: 상세 행 매핑 미검증(core 선행 시 검증됨)"; fi
req GET "$AUTHOR/api/admin/content/deploy/queue" "$AJAR" -
expect "배포 큐 조회" "200"
req GET "$AUTHOR/api/admin/content/deploy/queue/summary" "$AJAR" -
expect "배포 큐 요약(DeployStatusCountInternalResponse 매핑)" "200"
req GET "$AUTHOR/api/admin/dashboard/overview" "$AJAR" -
expect "대시보드 조회(생성자 매핑 포함)" "200"
SLUG=$(cat /tmp/qa-e2e-slug 2>/dev/null || echo "")
if [ -n "$SLUG" ]; then
  req GET "$PUBLISH/api/content/contents/by-slug/$SLUG" - -
  expect "공개 콘텐츠 조회" "200"
else known "발행 slug 없음: 공개 조회는 core에서 검증"; fi
known "publish SUPER_ADMIN 3개 정상 호출 미검증(publish 로그인 없음), 미인증 거부만 검증"
known "재색인 실행 정상 호출 미검증(CI에 ES 없음), 거부만 검증"
known "워커 ActiveQueryInternalResponse 매핑은 정적 수정+활성 질의 생성까지만 검증(스케줄 실행 미보장)"

# VIEWER 유효 본문 권한 거부(403 정확히)
echo "== viewer forbidden with valid body =="
req POST "$AUTHOR/api/admin/content/taxonomies/groups" "$VJAR" \
  "$(jq -n --arg c "QA_V_$LETTERS" '{code:$c,name:"QA"}')"
expect "VIEWER 분류 그룹 생성 거부" "403"
req POST "$AUTHOR/api/admin/site/tags" "$VJAR" "$(jq -n --arg k "qa-v-$SUF" '{keyword:$k}')"
expect "VIEWER 태그 생성 거부" "403"
req POST "$AUTHOR/api/admin/geo/citation-queries" "$VJAR" \
  "$(jq -n '{engine:"OTHER",queryText:"qa",active:true}')"
expect "VIEWER 인용 질의 생성 거부" "403"
req POST "$AUTHOR/api/admin/system/users" "$VJAR" \
  "$(jq -n --arg u "qa-v-$SUF" '{userId:$u,email:"qa-v@example.invalid",accountStatus:"ACTIVE",roleId:"VIEWER",username:"QA"}')"
expect "VIEWER 사용자 생성 거부" "403"
req PATCH "$AUTHOR/api/admin/system/rbac/matrix/access" "$VJAR" \
  "$(jq -n '{roleId:"VIEWER",menuId:1,allowed:true}')"
expect "VIEWER RBAC 매트릭스 수정 거부" "403"
req POST "$AUTHOR/api/assets" "$VJAR" \
  "$(jq -n '{fileKey:"qa/x.txt",originalName:"x.txt",mimeType:"text/plain",fileSize:1,altText:"qa"}')"
expect "VIEWER 자산 등록 거부" "403"

# 전용 권한 코드 정렬: 실무 역할은 통계·템플릿을 쓸 수 있고, 권한 없는 역할은 거부된다.
echo "== dedicated permission codes (practitioner allow / no-permission deny) =="
for STATS_PATH in /api/admin/stats/content/overview /api/admin/stats/content-usage/overview /api/admin/stats/assets/overview; do
  req GET "$AUTHOR$STATS_PATH" "$VJAR" -
  expect "VIEWER 통계 조회 허용(STATS:READ 기본 시드) $STATS_PATH" "200"
  req GET "$AUTHOR$STATS_PATH" "$AUJAR" -
  expect "AUTHOR 통계 조회 허용 $STATS_PATH" "200"
  req GET "$AUTHOR$STATS_PATH" "$AJAR" -
  expect "관리자 통계 조회 $STATS_PATH" "200"
done
req GET "$AUTHOR/api/content-hit-stats/contents/${QA_CONTENT_ID:-1}/daily?from=2026-01-01&to=2026-01-07" "$VJAR" -
expect "VIEWER 콘텐츠 조회수 통계 허용" "200"
req GET "$AUTHOR/api/content-hit-stats/contents/${QA_CONTENT_ID:-1}/daily?from=2026-01-01&to=2026-01-07" "$AUJAR" -
expect "AUTHOR 콘텐츠 조회수 통계 허용" "200"
# 공통코드는 기본 최고 관리자만(위임 가능): 실무 역할 거부
req GET "$AUTHOR/api/admin/system/code/groups" "$VJAR" -
expect "VIEWER 공통코드 조회 거부" "403"
req POST "$AUTHOR/api/admin/system/code/groups" "$VJAR" \
  "$(jq -n --arg k "QA_V_$LETTERS" '{groupKey:$k,groupName:"QA",description:"qa",enabled:true}')"
expect "VIEWER 공통코드 그룹 생성 거부" "403"
req GET "$AUTHOR/api/admin/system/code/groups" "$AJAR" -
expect "관리자 공통코드 조회" "200"
# 콘텐츠 템플릿: VIEWER 조회만, AUTHOR 생성·수정·삭제 성공
req DELETE "$AUTHOR/api/content/types/1" "$VJAR" -
expect "VIEWER 콘텐츠 템플릿 삭제 거부" "403"
req GET "$AUTHOR/api/content/types?activeOnly=true" "$VJAR" -
expect "VIEWER 콘텐츠 템플릿 조회 허용(CONTENT_TEMPLATE:READ)" "200"
req POST "$AUTHOR/api/content/types" "$AUJAR" \
  "$(jq -n --arg n "QA AUTHOR 타입 $SUF" '{name:$n,status:"DRAFT",blocks:[{sortOrder:1,blockType:"HEADING",blockData:{}}]}')"
expect "AUTHOR 콘텐츠 템플릿 생성 허용" "200 201"; AU_CT_ID=$(data_id)
req PUT "$AUTHOR/api/content/types/$AU_CT_ID" "$AUJAR" \
  "$(jq -n --arg n "QA AUTHOR 타입 수정 $SUF" '{name:$n,status:"DRAFT",blocks:[{sortOrder:1,blockType:"HEADING",blockData:{}}]}')"
expect "AUTHOR 콘텐츠 템플릿 수정 허용" "200"
req DELETE "$AUTHOR/api/content/types/$AU_CT_ID" "$AUJAR" -
expect "AUTHOR 콘텐츠 템플릿 삭제 허용" "200"
# 게시물 등 실무 메뉴: VIEWER 조회 허용, 쓰기 거부 / AUTHOR 등록 허용
req GET "$AUTHOR/api/admin/site/posts" "$VJAR" -
expect "VIEWER 게시물 조회 허용(SITE_POST:READ)" "200"
req POST "$AUTHOR/api/admin/site/posts" "$VJAR" \
  "$(jq -n --argjson g "${PG_ID:-0}" '{groupId:$g,title:"QA VIEWER 게시물",bodyHtml:"<p>qa</p>",status:"DRAFT",active:true}')"
expect "VIEWER 게시물 생성 거부" "403"
req GET "$AUTHOR/api/assets/categories" "$VJAR" -
expect "VIEWER 자산 분류 조회 허용(자산 목록 필터, ASSET_LIST)" "200"

# 잘못된 입력 큐레이션: 너무 긴 값/주입/형식
echo "== invalid input curated =="
LONG=$(printf 'a%.0s' $(seq 1 5000))
req POST "$AUTHOR/api/admin/site/tags" "$AJAR" "$(jq -n --arg k "$LONG" '{keyword:$k}')"
expect "너무 긴 태그 거부" "400"
req POST "$AUTHOR/api/content/contents" "$AJAR" \
  "$(jq -n --arg t "$LONG" --arg s "qa-long-$SUF" '{title:$t,slug:$s,metadata:{schemaVersion:1,page:{},blocks:[]}}')"
expect "너무 긴 콘텐츠 제목 거부" "400 409"
req POST "$AUTHOR/api/admin/site/tags" "$AJAR" \
  "$(jq -n '{keyword:"<script>alert(1)</script>"}')"
expect_not "스크립트 주입 태그 500 아님" "500"
req GET "$AUTHOR/api/content/contents/slug-availability?slug=%3Cscript%3E" "$AJAR" -
expect_not "스크립트 주입 slug 500 아님" "500"
req GET "$AUTHOR/api/content/contents?page=abc" "$AJAR" -
expect "쿼리 타입 불일치 거부" "400"
req GET "$AUTHOR/api/content/contents/slug-availability" "$AJAR" -
expect "필수 쿼리 누락 거부" "400"
req GET "$PUBLISH/api/search" - -
expect "검색어 누락 거부" "400"
req GET "$PUBLISH/api/search?q=%20" - -
expect "공백 검색어 거부" "400"
req GET "$AUTHOR/api/qa-nonexistent-path" "$AJAR" -
expect "없는 경로 404" "404"
req DELETE "$AUTHOR/api/admin/dashboard/overview" "$AJAR" -
expect "지원하지 않는 메서드 405" "405"
req POST "$AUTHOR/api/auth/login" - '{"userId":"qa-nonexistent","password":"wrong-password"}'
expect "잘못된 로그인 거부" "401 403 429"
req POST "$AUTHOR/api/admin/geo/citations/import" "$AJAR" 'not-a-csv' "text/csv"
expect_not "깨진 CSV 가져오기 500 아님" "500"

# ---------------------------------------------------------------------------
# 전수 루프: app method path auth viewer body
# ---------------------------------------------------------------------------
echo "== exhaustive loops (246 endpoints) =="
placeholder() {
  echo "$1" | sed -e 's/{versionNo}/999/g' \
    -e 's/{slug}/qa-nonexistent-slug/g' -e 's/{templateCode}/QA-NONEXISTENT/g' \
    -e 's/{userId}/qa-nonexistent/g' -e 's/{groupKey}/QA_NONEXISTENT/g' \
    -e 's/{storageUuid}/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa/g' -e 's/{resourcePath}/qa.txt/g' \
    -e 's/{variant:.\+}/qa.webp/g' -E -e 's/\{[^}]+\}/999999999/g'
}
query_suffix() {
  case "$1" in
    */slug-availability) echo "?slug=qa-api-check-$SUF" ;;
    */code-availability) echo "?code=QA_API_CHECK" ;;
    /api/storage/download-url) echo "?fileKey=ALPHA%2Fnonexistent.txt" ;;
    /api/storage/content) echo "?token=invalid-token" ;;
    /api/search) echo "?q=qa-api" ;;
    */daily) echo "?from=$FROM_D&to=$TO_D" ;;
    *) echo "" ;;
  esac
}
base_url() { [ "$1" = "publish" ] && echo "$PUBLISH" || echo "$AUTHOR"; }
is_export() { case "$1" in */export) return 0 ;; *) return 1 ;; esac; }

while IFS=$'\t' read -r APP METHOD PATH_ AUTH VIEWER HAS_BODY; do
  [ -n "$APP" ] || continue
  URL="$(base_url "$APP")$(placeholder "$PATH_")$(query_suffix "$PATH_")"
  BODY_ARG="-"; [ "$HAS_BODY" = "1" ] && BODY_ARG='{}'

  # (b) 미인증
  req "$METHOD" "$URL" - "$BODY_ARG"
  case "$AUTH" in
    protected|adminfilter) expect "미인증 $METHOD $PATH_" "401 403" ;;
    token) expect "토큰 오류 $METHOD $PATH_" "400 401 403" ;;
    public)
      case "$PATH_" in
        /api/search) known "ES 부재 시 검색 명시적 실패가 기대값(실제 HTTP $CODE)"
                     expect_not "공개 검색 인증 거부 아님" "401 403" ;;
        /api/auth/logout) expect "공개 $METHOD $PATH_" "200" ;;
        /api/auth/login|/api/auth/login/probe|/api/public/account-requests|/api/content/contents/hits)
          expect "공개 빈 본문 $METHOD $PATH_" "400" ;;
        *) expect "공개 조회 $METHOD $PATH_" "200 404" ;;
      esac ;;
  esac

  # (b) VIEWER 권한
  if [ "$AUTH" = "protected" ]; then
    if [ "$PATH_" = "/api/admin/geo/citations/import" ]; then
      req "$METHOD" "$URL" "$VJAR" 'engine,queryText,contentId,cited
OTHER,qa,1,true' "text/csv"
    else
      req "$METHOD" "$URL" "$VJAR" "$BODY_ARG"
    fi
    if [ "$VIEWER" = "deny" ]; then
      if [ "$METHOD" = "GET" ]; then expect "VIEWER 거부 $METHOD $PATH_" "403"
      else expect "VIEWER 거부(검증 선행 가능) $METHOD $PATH_" "400 403"; fi
    else
      expect_not "VIEWER 허용 $METHOD $PATH_" "401 403 500"
    fi
  fi

  # (a) 관리자 정상 조회
  if [ "$METHOD" = "GET" ] && [ "$AUTH" != "adminfilter" ]; then
    req GET "$URL" "$AJAR" -
    case "$PATH_" in
      /api/search) expect_not "관리자 검색 인증 거부 아님" "401 403" ;;
      /api/storage/content) expect "관리자 토큰 오류 $PATH_" "400 401 403" ;;
      /api/storage/download-url|/api/content/contents/resolve|/api/content/contents/by-path-prefix)
        expect "관리자 조회 $PATH_" "200 404" ;;
      *'{'*) expect "관리자 단건 조회 $PATH_" "200 400 404 409" ;;
      *) expect "관리자 목록 조회 $PATH_" "200" ;;
    esac
  fi

  # (c) 잘못된 입력: 빈 본문 + 깨진 JSON
  if [ "$HAS_BODY" = "1" ] && [ "$PATH_" != "/api/auth/logout" ]; then
    IJAR="$AJAR"; [ "$AUTH" = "public" ] && IJAR="-"
    if is_export "$PATH_"; then
      req "$METHOD" "$URL" "$AJAR" '{"mode":"FILTERED_ALL","reason":"QA API 전수 검증"}'
      expect "내보내기 유효 본문(mode/reason) $METHOD $PATH_" "200"
    else
      req "$METHOD" "$URL" "$IJAR" '{}'
    fi
    if is_export "$PATH_"; then :
    elif [ "$PATH_" = "/api/admin/site/search/reindex-all" ]; then
      known "재색인 실행은 ES 부재로 정상/거부 판정 제외(실제 HTTP $CODE)"
    elif [ "$PATH_" = "/api/admin/geo/citations/import" ]; then
      expect "CSV 가져오기 잘못된 본문" "400 415"
    else expect "빈 본문 거부 $METHOD $PATH_" "400 404 409 422"; fi
    if [ "$PATH_" != "/api/admin/geo/citations/import" ]; then
      req "$METHOD" "$URL" "$IJAR" '{broken-json'
      expect "깨진 JSON 거부 $METHOD $PATH_" "400"
    fi
  fi

  # (c) 숫자 경로변수 타입 불일치
  case "$PATH_" in
    *'{id}'*|*'{groupId}'*|*'{parentId}'*|*'{taxonomyId}'*|*'{contentId}'*|*'{schemaId}'*|*'{fieldId}'*|*'{versionNo}'*)
      BAD_PATH=$(echo "$PATH_" | sed -E 's/\{(id|groupId|parentId|taxonomyId|contentId|schemaId|fieldId|versionNo)\}/abc/')
      req "$METHOD" "$(base_url "$APP")$(placeholder "$BAD_PATH")$(query_suffix "$PATH_")" "$AJAR" "$BODY_ARG"
      expect "경로변수 타입 불일치 $METHOD $PATH_" "400" ;;
  esac
done <<'ENDPOINTS'
author	GET	/api/assets/accessible-groups	protected	allow	0
author	GET	/api/assets/folders	protected	allow	0
author	GET	/api/assets/metadata-schemas/resolve	protected	allow	0
author	GET	/api/assets/{id}/versions	protected	allow	0
author	GET	/api/assets/{id}/versions/{versionNo}	protected	allow	0
author	GET	/api/assets/{id}/versions/{versionNo}/original	protected	allow	0
author	GET	/api/assets/by-storage/{storageUuid}/{resourcePath}	protected	allow	0
author	POST	/api/assets/{id}/versions/upload-url	protected	deny	0
author	POST	/api/assets/{id}/versions/complete	protected	deny	1
author	POST	/api/assets/{id}/versions/{versionNo}/make-current	protected	deny	1
author	GET	/api/assets/metadata-schemas	protected	deny	0
author	GET	/api/assets/metadata-schemas/{id}	protected	deny	0
author	POST	/api/assets/metadata-schemas	protected	deny	1
author	PATCH	/api/assets/metadata-schemas/{id}	protected	deny	1
author	DELETE	/api/assets/metadata-schemas/{id}	protected	deny	0
author	POST	/api/assets/metadata-schemas/{schemaId}/fields	protected	deny	1
author	PATCH	/api/assets/metadata-schemas/{schemaId}/fields/{fieldId}	protected	deny	1
author	DELETE	/api/assets/metadata-schemas/{schemaId}/fields/{fieldId}	protected	deny	0
author	GET	/api/assets	protected	allow	0
author	GET	/api/assets/facets	protected	allow	0
author	POST	/api/assets	protected	deny	1
author	GET	/api/assets/{id}	protected	allow	0
author	GET	/api/assets/{id}/original	protected	allow	0
author	POST	/api/assets/{id}/resize	protected	deny	1
author	GET	/api/assets/{id}/renditions/{variant:.+}	protected	allow	0
author	PATCH	/api/assets/{id}	protected	deny	1
author	POST	/api/assets/{id}/workflow/submit	protected	deny	0
author	POST	/api/assets/{id}/workflow/approve	protected	deny	0
author	POST	/api/assets/{id}/workflow/reject	protected	deny	1
author	POST	/api/assets/{id}/workflow/withdraw	protected	deny	0
author	GET	/api/assets/{id}/workflow/logs	protected	allow	0
author	GET	/api/assets/export	protected	deny	0
author	DELETE	/api/assets/{id}	protected	deny	0
author	GET	/api/assets/trash	protected	deny	0
author	POST	/api/assets/{id}/restore	protected	deny	0
author	POST	/api/assets/bulk/delete	protected	deny	1
author	POST	/api/assets/bulk/restore	protected	deny	1
author	POST	/api/assets/bulk/purge	protected	deny	1
author	POST	/api/assets/bulk/tags/add	protected	deny	1
author	POST	/api/assets/bulk/tags/remove	protected	deny	1
author	DELETE	/api/assets/{id}/purge	protected	deny	0
author	POST	/api/assets/{id}/renditions/reprocess	protected	deny	0
author	POST	/api/storage/upload-url	protected	deny	0
author	PUT	/api/storage/content	token	na	0
author	GET	/api/storage/content	token	na	0
author	GET	/api/storage/download-url	protected	allow	0
author	POST	/api/auth/login	public	na	1
author	POST	/api/auth/login/probe	public	na	1
author	POST	/api/auth/logout	public	na	0
author	POST	/api/auth/change-password	protected	allow	1
author	GET	/api/admin/content/approval-lines/me	protected	allow	0
author	PUT	/api/admin/content/approval-lines/me	protected	deny	1
author	GET	/api/content/contents/slug-availability	protected	allow	0
author	POST	/api/content/contents	protected	deny	1
author	GET	/api/content/contents/{id}	protected	allow	0
author	GET	/api/content/contents/{id}/live	protected	allow	0
author	GET	/api/content/contents/{id}/revision	protected	allow	0
author	GET	/api/content/contents/by-slug/{slug}	protected	allow	0
author	GET	/api/content/contents/by-slug/{slug}/live	protected	allow	0
author	GET	/api/content/contents/by-slug/{slug}/revision	protected	allow	0
author	GET	/api/content/contents	protected	allow	0
author	GET	/api/content/contents/workflow/pending	protected	allow	0
author	PUT	/api/content/contents/{id}	protected	deny	1
author	DELETE	/api/content/contents/{id}	protected	deny	0
author	POST	/api/content/contents/{id}/publish	protected	deny	0
author	POST	/api/content/contents/{id}/archive	protected	deny	0
author	POST	/api/content/contents/{id}/workflow/submit	protected	deny	0
author	POST	/api/content/contents/{id}/workflow/reject	protected	deny	0
author	POST	/api/content/contents/{id}/workflow/approve	protected	deny	0
author	GET	/api/content/contents/{id}/diff	protected	allow	0
author	GET	/api/content/site-nodes/tree	protected	allow	0
author	GET	/api/content/site-nodes/{id}	protected	allow	0
author	POST	/api/content/site-nodes	protected	deny	1
author	PUT	/api/content/site-nodes/{id}	protected	deny	1
author	DELETE	/api/content/site-nodes/{id}	protected	deny	0
author	GET	/api/content/site-nodes/{id}/delete-check	protected	deny	0
author	POST	/api/admin/content/deploy/check	protected	deny	1
author	POST	/api/admin/content/deploy/requests/by-content	protected	allow	1
author	POST	/api/admin/content/deploy	protected	deny	1
author	GET	/api/admin/content/deploy	protected	allow	0
author	GET	/api/admin/content/deploy/queue/summary	protected	deny	0
author	GET	/api/admin/content/deploy/queue	protected	deny	0
author	POST	/api/admin/content/deploy/{id}/cancel	protected	deny	1
author	GET	/api/admin/content/deploy/{id:\\d+}	protected	deny	0
author	POST	/api/admin/content/deploy/{id:\\d+}/approve	protected	deny	1
author	POST	/api/admin/content/deploy/{id:\\d+}/reject	protected	deny	1
author	GET	/api/content/contents/{contentId}/taxonomies	protected	allow	0
author	PUT	/api/content/contents/{contentId}/taxonomies	protected	deny	1
author	GET	/api/admin/content/taxonomies/groups	protected	deny	0
author	POST	/api/admin/content/taxonomies/groups	protected	deny	1
author	PUT	/api/admin/content/taxonomies/groups/{id}	protected	deny	1
author	DELETE	/api/admin/content/taxonomies/groups/{id}	protected	deny	0
author	GET	/api/admin/content/taxonomies/{groupId}/root	protected	deny	0
author	GET	/api/admin/content/taxonomies/{groupId}/{parentId}/children	protected	deny	0
author	GET	/api/admin/content/taxonomies/{groupId}/nodes/code-availability	protected	deny	0
author	POST	/api/admin/content/taxonomies/nodes	protected	deny	1
author	PUT	/api/admin/content/taxonomies/nodes/{id}	protected	deny	1
author	PATCH	/api/admin/content/taxonomies/{groupId}/move	protected	deny	1
author	DELETE	/api/admin/content/taxonomies/{groupId}/nodes/{id}	protected	deny	0
author	GET	/api/admin/content/taxonomies/{groupId}/nodes/{id}/delete-check	protected	deny	0
author	GET	/api/admin/content/taxonomies/{groupId}/{taxonomyId}/contents	protected	deny	0
author	GET	/api/admin/content/taxonomies/{groupId}/search	protected	deny	0
author	GET	/api/content/types	protected	allow	0
author	GET	/api/content/types/{id}	protected	allow	0
author	POST	/api/content/types	protected	deny	1
author	PUT	/api/content/types/{id}	protected	deny	1
author	DELETE	/api/content/types/{id}	protected	deny	0
author	GET	/api/admin/dashboard/overview	protected	allow	0
author	GET	/api/admin/geo/ai/status	protected	deny	0
author	POST	/api/admin/geo/ai/generate	protected	deny	1
author	POST	/api/admin/geo/ai/generations/{id}/approve	protected	deny	0
author	POST	/api/admin/geo/ai/generations/{id}/reject	protected	deny	0
author	GET	/api/admin/geo/ai/generations	protected	deny	0
author	GET	/api/admin/geo/citation-queries	protected	allow	0
author	POST	/api/admin/geo/citation-queries	protected	deny	1
author	PUT	/api/admin/geo/citation-queries/{id}	protected	deny	1
author	DELETE	/api/admin/geo/citation-queries/{id}	protected	deny	0
author	GET	/api/admin/geo/citations	protected	allow	0
author	POST	/api/admin/geo/citations	protected	deny	1
author	DELETE	/api/admin/geo/citations/{id}	protected	deny	0
author	POST	/api/admin/geo/citations/import	protected	deny	1
author	GET	/api/admin/geo/citations/dashboard	protected	allow	0
author	GET	/api/admin/geo/contents/{id}/jsonld	protected	allow	0
author	GET	/api/admin/geo/contents/{id}/score	protected	allow	0
author	POST	/api/admin/geo/contents/{id}/score/evaluate	protected	deny	0
author	GET	/api/admin/geo/contents/{id}/score/history	protected	allow	0
author	GET	/api/admin/geo/scores	protected	allow	0
author	GET	/api/admin/geo/contents/{id}/publish-readiness	protected	allow	0
author	GET	/api/logs/audit-logs/{id}	protected	deny	0
author	GET	/api/logs/audit-logs	protected	deny	0
author	POST	/api/admin/system/requests/export	protected	deny	1
author	POST	/api/admin/system/users/export	protected	deny	1
author	POST	/api/logs/audit-logs/export	protected	deny	1
author	GET	/api/admin/logs/export-download-logs	protected	deny	0
author	POST	/api/admin/logs/export-download-logs/export	protected	deny	1
author	POST	/api/admin/notifications/export	protected	allow	1
author	POST	/api/admin/system/templates/export	protected	deny	1
author	GET	/api/admin/notifications	protected	allow	0
author	GET	/api/admin/notifications/{id}	protected	allow	0
author	POST	/api/admin/notifications/{id}/read	protected	allow	0
author	POST	/api/admin/notifications/read-all	protected	allow	0
author	GET	/api/admin/notifications/unread-count	protected	allow	0
author	GET	/api/admin/notifications/sent	protected	allow	0
author	GET	/api/admin/notifications/{id}/recipients	protected	allow	0
author	GET	/api/admin/site/authors	protected	allow	0
author	GET	/api/admin/site/authors/{id}	protected	allow	0
author	POST	/api/admin/site/authors	protected	deny	1
author	PUT	/api/admin/site/authors/{id}	protected	deny	1
author	DELETE	/api/admin/site/authors/{id}	protected	deny	0
author	GET	/api/admin/site/authors/{id}/posts	protected	allow	0
author	GET	/api/admin/site/banners	protected	allow	0
author	GET	/api/admin/site/banners/{id}	protected	allow	0
author	POST	/api/admin/site/banners	protected	deny	1
author	PUT	/api/admin/site/banners/{id}	protected	deny	1
author	DELETE	/api/admin/site/banners/{id}	protected	deny	0
author	GET	/api/admin/site/cache/publish/status	protected	deny	0
author	GET	/api/admin/site/cache/publish/history	protected	deny	0
author	POST	/api/admin/site/cache/publish/flush	protected	deny	1
author	GET	/api/admin/site/popups	protected	allow	0
author	GET	/api/admin/site/popups/{id}	protected	allow	0
author	POST	/api/admin/site/popups	protected	deny	1
author	PUT	/api/admin/site/popups/{id}	protected	deny	1
author	DELETE	/api/admin/site/popups/{id}	protected	deny	0
author	GET	/api/admin/site/posts/groups	protected	allow	0
author	POST	/api/admin/site/posts/groups	protected	deny	1
author	PUT	/api/admin/site/posts/groups/{id}	protected	deny	1
author	DELETE	/api/admin/site/posts/groups/{id}	protected	deny	0
author	GET	/api/admin/site/posts	protected	allow	0
author	GET	/api/admin/site/posts/{id}	protected	allow	0
author	POST	/api/admin/site/posts	protected	deny	1
author	PUT	/api/admin/site/posts/{id}	protected	deny	1
author	DELETE	/api/admin/site/posts/{id}	protected	deny	0
author	PATCH	/api/admin/site/posts/{id}/view-count	protected	deny	0
author	POST	/api/admin/site/search/reindex-all	protected	deny	1
author	GET	/api/admin/site/search/reindex-history	protected	deny	0
author	GET	/api/admin/site/seo-geo-settings	protected	deny	0
author	PATCH	/api/admin/site/seo-geo-settings	protected	deny	1
author	GET	/api/admin/site/tags	protected	deny	0
author	GET	/api/admin/site/tags/{id}	protected	deny	0
author	POST	/api/admin/site/tags	protected	deny	1
author	PUT	/api/admin/site/tags/{id}	protected	deny	1
author	DELETE	/api/admin/site/tags/{id}	protected	deny	0
author	POST	/api/admin/site/tags/merge	protected	deny	1
author	GET	/api/admin/stats/assets/overview	protected	allow	0
author	GET	/api/content-hit-stats/contents/{contentId}/daily	protected	allow	0
author	GET	/api/admin/stats/content/overview	protected	allow	0
author	GET	/api/admin/stats/content-usage/overview	protected	allow	0
author	GET	/api/admin/system/code/groups	protected	deny	0
author	GET	/api/admin/system/code/groups/{id}	protected	deny	0
author	GET	/api/admin/system/code/groups/by-key/{groupKey}	protected	deny	0
author	POST	/api/admin/system/code/groups	protected	deny	1
author	PATCH	/api/admin/system/code/groups/{id}	protected	deny	1
author	POST	/api/admin/system/code/groups/reorder	protected	deny	1
author	GET	/api/admin/system/code/groups/{groupId}/items	protected	deny	0
author	GET	/api/admin/system/code/items/{id}	protected	deny	0
author	POST	/api/admin/system/code/items	protected	deny	1
author	PATCH	/api/admin/system/code/items/{id}	protected	deny	1
author	POST	/api/admin/system/code/groups/{groupId}/items/reorder	protected	deny	1
author	GET	/api/admin/system/code/groups/{groupId}/tree	protected	deny	0
author	GET	/api/admin/system/rbac/menus	protected	deny	0
author	GET	/api/admin/system/rbac/matrix	protected	deny	0
author	PATCH	/api/admin/system/rbac/matrix/access	protected	deny	1
author	PATCH	/api/admin/system/rbac/matrix/actions	protected	deny	1
author	PATCH	/api/admin/system/rbac/menus/{id}/description	protected	deny	1
author	PATCH	/api/admin/system/rbac/menus/reorder	protected	deny	1
author	GET	/api/admin/system/rbac/session	protected	allow	0
author	GET	/api/admin/system/requests/meta/roles	protected	deny	0
author	GET	/api/admin/system/requests/meta/departments	protected	deny	0
author	GET	/api/admin/system/requests	protected	deny	0
author	GET	/api/admin/system/requests/{id:\\d+}	protected	deny	0
author	POST	/api/admin/system/requests/{id:\\d+}/approve	protected	deny	1
author	POST	/api/admin/system/requests/{id:\\d+}/reject	protected	deny	1
author	GET	/api/public/account-requests/meta/roles	public	na	0
author	GET	/api/public/account-requests/meta/departments	public	na	0
author	GET	/api/public/account-requests/meta/tenant-groups	public	na	0
author	POST	/api/public/account-requests	public	na	1
author	GET	/api/admin/system/templates	protected	deny	0
author	GET	/api/admin/system/templates/{templateCode}	protected	deny	0
author	POST	/api/admin/system/templates/{templateCode}	protected	deny	1
author	PATCH	/api/admin/system/templates/{templateCode}	protected	deny	1
author	PUT	/api/admin/system/templates/{templateCode}	protected	deny	1
author	DELETE	/api/admin/system/templates/{templateCode}	protected	deny	0
author	GET	/api/admin/system/users/meta/roles	protected	deny	0
author	GET	/api/admin/system/users/meta/departments	protected	allow	0
author	POST	/api/admin/system/users	protected	deny	1
author	GET	/api/admin/system/users/{userId}	protected	deny	0
author	POST	/api/admin/system/users/{userId}/password-reset	protected	deny	0
author	PATCH	/api/admin/system/users/{userId}	protected	deny	1
author	GET	/api/admin/system/users	protected	deny	0
publish	GET	/api/asset/{storageUuid}/{resourcePath}	public	na	0
publish	GET	/api/content/contents/by-slug/{slug}	public	na	0
publish	GET	/api/content/contents	public	na	0
publish	GET	/api/content/contents/by-path-prefix	public	na	0
publish	GET	/api/content/contents/modules/top-level	public	na	0
publish	GET	/api/content/contents/resolve	public	na	0
publish	POST	/api/content/contents/hits	public	na	1
publish	POST	/api/admin/site/search/reindex-all	adminfilter	na	0
publish	GET	/api/admin/site/search/reindex-history	adminfilter	na	0
publish	GET	/api/search	public	na	0
publish	GET	/sitemap.xml	public	na	0
publish	GET	/robots.txt	public	na	0
publish	GET	/ai.txt	public	na	0
publish	GET	/llm.txt	public	na	0
publish	GET	/api/seo/status	adminfilter	na	0
publish	GET	/api/site/banners	public	na	0
publish	GET	/api/site/popups	public	na	0
ENDPOINTS

# ---------------------------------------------------------------------------
# 권한 부여 메뉴 흐름: RBAC 관리 API로 VIEWER의 STATS 권한 회수 -> 메뉴 미노출+API 403,
# 다시 부여 -> 메뉴 노출+API 200. 매트릭스 저장(동기화) 후에도 신규 전용 코드 권한이
# 사라지지 않는지 세션 권한 키로 확인한다. (통계 메뉴 3개가 STATS 코드를 공유하므로
# 회수/부여는 3개 메뉴 모두에 적용해야 한다.)
echo "== rbac matrix delegation (STATS revoke/grant) =="
req GET "$AUTHOR/api/admin/system/rbac/menus" "$AJAR" -
expect "RBAC 메뉴 조회(통계 메뉴 ID 확인)" "200"
# BODY는 2000자로 잘리므로 메뉴 목록·세션처럼 긴 응답은 원본 파일에서 읽는다.
STATS_MENU_IDS=$(jq -r '.data[] | select(.resourceCode == "STATS") | .id' /tmp/qa-api-body 2>/dev/null)
STATS_MENU_COUNT=$(echo "$STATS_MENU_IDS" | grep -c . || true)
if [ "$STATS_MENU_COUNT" = "3" ]; then pass; else fail "STATS 메뉴 3개 기대, 실제 $STATS_MENU_COUNT"; fi
for MID in $STATS_MENU_IDS; do
  req PATCH "$AUTHOR/api/admin/system/rbac/matrix/access" "$AJAR" \
    "$(jq -n --argjson m "$MID" '{roleId:"VIEWER",menuId:$m,allowed:false}')"
  expect "VIEWER 통계 메뉴 접근 회수 menuId=$MID" "200"
done
req GET "$AUTHOR/api/admin/stats/content/overview" "$VJAR" -
expect "STATS 회수 후 VIEWER 통계 API 거부" "403"
req GET "$AUTHOR/api/admin/system/rbac/session" "$VJAR" -
expect "STATS 회수 후 VIEWER 세션 조회" "200"
if jq -e '.data.menus | map(.href) | index("/admin/stats/content") | not' /tmp/qa-api-body >/dev/null 2>&1 \
   && jq -e '.data.permissionKeys | index("STATS:READ") | not' /tmp/qa-api-body >/dev/null 2>&1; then
  pass
else
  fail "STATS 회수 후 통계 메뉴/권한 키가 세션에 남아 있음"
fi
for MID in $STATS_MENU_IDS; do
  req PATCH "$AUTHOR/api/admin/system/rbac/matrix/access" "$AJAR" \
    "$(jq -n --argjson m "$MID" '{roleId:"VIEWER",menuId:$m,allowed:true}')"
  expect "VIEWER 통계 메뉴 접근 부여 menuId=$MID" "200"
  req PATCH "$AUTHOR/api/admin/system/rbac/matrix/actions" "$AJAR" \
    "$(jq -n --argjson m "$MID" '{roleId:"VIEWER",menuId:$m,allowRead:true,allowCreate:false,allowUpdate:false,allowDelete:false,allowExport:false}')"
  expect "VIEWER 통계 조회 액션 부여 menuId=$MID" "200"
done
req GET "$AUTHOR/api/admin/stats/content/overview" "$VJAR" -
expect "STATS 재부여 후 VIEWER 통계 API 허용" "200"
req GET "$AUTHOR/api/admin/system/rbac/session" "$VJAR" -
expect "STATS 재부여 후 VIEWER 세션 조회" "200"
if jq -e '.data.menus | map(.href) | index("/admin/stats/content")' /tmp/qa-api-body >/dev/null 2>&1 \
   && jq -e '.data.permissionKeys | index("STATS:READ") and index("CONTENT_TEMPLATE:READ") and index("SITE_POST:READ")' /tmp/qa-api-body >/dev/null 2>&1; then
  pass
else
  fail "매트릭스 저장 후 통계 메뉴 또는 신규 전용 코드 권한이 세션에 없음"
fi

# 정리: 생성한 자원 삭제(삭제 엔드포인트 정상 호출 겸용)
# ---------------------------------------------------------------------------
echo "== cleanup deletes =="
[ -n "${AR_ID:-}" ] && { req POST "$AUTHOR/api/admin/system/requests/$AR_ID/reject" "$AJAR" '{"rejectReason":"QA API 정리"}'; expect "계정 신청 반려" "200"; }
[ -n "${CR_ID:-}" ] && { req DELETE "$AUTHOR/api/admin/geo/citations/$CR_ID" "$AJAR" -; expect "인용 기록 삭제" "200"; }
[ -n "${CQ_ID:-}" ] && { req DELETE "$AUTHOR/api/admin/geo/citation-queries/$CQ_ID" "$AJAR" -; expect "인용 질의 삭제" "200"; }
[ -n "${ASSET_ID:-}" ] && {
  req DELETE "$AUTHOR/api/assets/$ASSET_ID" "$AJAR" -; expect "자산 휴지통 이동" "200"
  req GET "$AUTHOR/api/assets/trash" "$AJAR" -; expect "자산 휴지통 목록" "200"
  req POST "$AUTHOR/api/assets/$ASSET_ID/restore" "$AJAR" -; expect "자산 복원" "200"
  req DELETE "$AUTHOR/api/assets/$ASSET_ID" "$AJAR" -; expect "자산 재삭제" "200"
  req DELETE "$AUTHOR/api/assets/$ASSET_ID/purge" "$AJAR" -; expect "자산 영구 삭제" "200"
}
[ -n "${MF_ID:-}" ] && { req DELETE "$AUTHOR/api/assets/metadata-schemas/$MS_ID/fields/$MF_ID" "$AJAR" -; expect "메타데이터 필드 삭제" "200"; }
[ -n "${MS_ID:-}" ] && { req DELETE "$AUTHOR/api/assets/metadata-schemas/$MS_ID" "$AJAR" -; expect "메타데이터 스키마 삭제" "200"; }
req DELETE "$AUTHOR/api/admin/system/templates/QA-API-$SUF" "$AJAR" -; expect "알림 템플릿 삭제" "200"
[ -n "${POST_ID:-}" ] && { req DELETE "$AUTHOR/api/admin/site/posts/$POST_ID" "$AJAR" -; expect "게시물 삭제" "200"; }
[ -n "${PG_ID:-}" ] && { req DELETE "$AUTHOR/api/admin/site/posts/groups/$PG_ID" "$AJAR" -; expect "게시물 그룹 삭제" "200"; }
[ -n "${SITE_AUTHOR_ID:-}" ] && { req DELETE "$AUTHOR/api/admin/site/authors/$SITE_AUTHOR_ID" "$AJAR" -; expect "저자 삭제" "200"; }
[ -n "${POPUP_ID:-}" ] && { req DELETE "$AUTHOR/api/admin/site/popups/$POPUP_ID" "$AJAR" -; expect "팝업 삭제" "200"; }
[ -n "${BANNER_ID:-}" ] && { req DELETE "$AUTHOR/api/admin/site/banners/$BANNER_ID" "$AJAR" -; expect "배너 삭제" "200"; }
if [ -n "${TAG_ID:-}" ] && [ -n "${TAG2_ID:-}" ]; then
  req POST "$AUTHOR/api/admin/site/tags/merge" "$AJAR" \
    "$(jq -n --argjson s "$TAG2_ID" --argjson t "$TAG_ID" '{sourceTagId:$s,targetTagId:$t}')"
  expect "태그 병합" "200"
fi
[ -n "${TAG_ID:-}" ] && { req DELETE "$AUTHOR/api/admin/site/tags/$TAG_ID" "$AJAR" -; expect "태그 삭제" "200"; }
# 콘텐츠 삭제는 휴지통 이동이라 분류 매핑이 남는다(복원 시 분류 유지). 분류 물리 삭제 전에 영구 삭제까지 마친다.
[ -n "${QA_CONTENT_ID:-}" ] && {
  req DELETE "$AUTHOR/api/content/contents/$QA_CONTENT_ID" "$AJAR" -; expect "콘텐츠 휴지통 이동" "200"
  req GET "$AUTHOR/api/content/contents/trash" "$AJAR" -; expect "콘텐츠 휴지통 목록" "200"
  req POST "$AUTHOR/api/content/contents/$QA_CONTENT_ID/trash/restore" "$AJAR" -; expect "콘텐츠 휴지통 복원" "200"
  req DELETE "$AUTHOR/api/content/contents/$QA_CONTENT_ID" "$AJAR" -; expect "콘텐츠 재삭제(휴지통 이동)" "200"
  req DELETE "$AUTHOR/api/content/contents/$QA_CONTENT_ID/trash/purge" "$AJAR" -; expect "콘텐츠 영구 삭제" "200"
}
[ -n "${SN_ID:-}" ] && { req DELETE "$AUTHOR/api/content/site-nodes/$SN_ID" "$AJAR" -; expect "사이트 노드 삭제" "200"; }
[ -n "${CT_ID:-}" ] && { req DELETE "$AUTHOR/api/content/types/$CT_ID" "$AJAR" -; expect "콘텐츠 타입 삭제" "200"; }
[ -n "${TN_ID:-}" ] && { req DELETE "$AUTHOR/api/admin/content/taxonomies/$TG_ID/nodes/$TN_ID?hard=true" "$AJAR" -; expect "분류 노드 삭제" "200"; }
[ -n "${TG_ID:-}" ] && { req DELETE "$AUTHOR/api/admin/content/taxonomies/groups/$TG_ID?hard=true" "$AJAR" -; expect "분류 그룹 삭제" "200"; }
# 공통 코드는 삭제 엔드포인트가 없어 비활성화로 정리한다.
[ -n "${CI_ID:-}" ] && { req PATCH "$AUTHOR/api/admin/system/code/items/$CI_ID" "$AJAR" '{"enabled":false}'; expect "공통코드 아이템 비활성화" "200"; }
[ -n "${CG_ID:-}" ] && { req PATCH "$AUTHOR/api/admin/system/code/groups/$CG_ID" "$AJAR" '{"enabled":false}'; expect "공통코드 그룹 비활성화" "200"; }

echo "qa-api: pass=$PASS_N fail=$FAIL_N known=$KNOWN_N total=$((PASS_N + FAIL_N))"
if [ "$FAIL_N" -gt 0 ]; then echo "$FAIL_LIST"; fi
[ "$FAIL_N" -eq 0 ]
