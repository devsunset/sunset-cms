#!/usr/bin/env bash
# 코드 가이드(docs/dev/code-guide.md) 기계 검사. 위반 시 종료 코드 1.
set -u
cd "$(dirname "$0")/.." || exit 1
fail=0
report() { echo "[code-guide] $1"; fail=1; }

# 500줄 초과 허용 목록 없음. 전 파일이 상한을 지킨다.
ALLOW_LARGE=""

mapfile -t JAVA_MAIN < <(find backend -path '*/src/main/java/*' -name '*.java' | sort)
CONTROLLERS=()
MAPPERS=()
for f in "${JAVA_MAIN[@]}"; do
  case "$f" in
    *Controller.java) CONTROLLERS+=("$f") ;;
  esac
  case "$f" in
    */mapper/*) MAPPERS+=("$f") ;;
  esac
done

# 파일 목록이 비면 grep이 표준 입력을 읽지 않도록 빈 결과를 돌려준다.
grep_in_files() { # <패턴> <파일...>
  local pattern="$1"
  shift
  if [ "$#" -eq 0 ]; then
    return 0
  fi
  grep -HnE "$pattern" "$@"
}

# 1. 컨트롤러의 매퍼 직접 주입
hits=$(grep_in_files 'private final [A-Za-z]+Mapper ' "${CONTROLLERS[@]}" | grep -v ObjectMapper || true)
[ -n "$hits" ] && { echo "$hits"; report "컨트롤러가 매퍼를 직접 주입합니다"; }

# 2. InternalResponse 타입의 API 응답 노출
hits=$(grep_in_files 'ApiResponse<[^>]*\b[A-Za-z]+InternalResponse\b' "${JAVA_MAIN[@]}" || true)
[ -n "$hits" ] && { echo "$hits"; report "InternalResponse가 API 응답에 직접 노출됩니다"; }

# 3. 매퍼의 API Response 반환 (InternalResponse만 허용)
hits=$(grep_in_files '^\s+(List<[A-Za-z]+Response>|[A-Za-z]+Response) [a-z][A-Za-z]*\(' "${MAPPERS[@]}" | grep -v 'InternalResponse' || true)
[ -n "$hits" ] && { echo "$hits"; report "매퍼가 API Response를 직접 반환합니다"; }

# 4. 서비스·컨트롤러의 Map 반환 (예외: 검증 오류 핸들러, 검색 문서 빌더)
hits=$(grep_in_files 'public (Map<String, (Object|String)>|SearchResultResponse<Map)' "${JAVA_MAIN[@]}" \
  | grep -vE 'GlobalExceptionHandler|AuditPreControllerExceptionAdvice|ElasticsearchIndexService|ContentElasticsearchIndexService|JsonbTypeHandler|ContentSlugCacheSupport' || true)
[ -n "$hits" ] && { echo "$hits"; report "서비스·컨트롤러가 Map을 반환합니다"; }
hits=$(grep_in_files 'ApiResponse<(Map|SearchResultResponse<Map)' "${JAVA_MAIN[@]}" \
  | grep -vE 'GlobalExceptionHandler|AuditPreControllerExceptionAdvice' || true)
[ -n "$hits" ] && { echo "$hits"; report "API 응답이 Map입니다"; }

# 5. var 선언
hits=$(grep_in_files '^\s+var [a-z]' "${JAVA_MAIN[@]}" || true)
[ -n "$hits" ] && { echo "$hits"; report "var 선언이 있습니다"; }

# 6. dto는 request/response 두 패키지만, 파일명은 *Request/*Response만
hits=$(find backend -path '*/src/main/java/*' \( -path '*/dto/row/*' -o -path '*/dto/params/*' -o -path '*/dto/query/*' -o -path '*/dto/entity/*' -o -path '*/dto/model/*' -o -path '*/dto/vo/*' \) -name '*.java')
[ -n "$hits" ] && { echo "$hits"; report "dto에 request/response 외 패키지가 있습니다"; }
hits=$(find backend -path '*/src/main/java/*' \( -name '*Row.java' -o -name '*Params.java' -o -name '*Query.java' -o -name '*Entity.java' -o -name '*VO.java' -o -name '*Dto.java' -o -name '*Rows.java' -o -name '*Requests.java' -o -name '*Responses.java' -o -name '*Config.java' \))
[ -n "$hits" ] && { echo "$hits"; report "금지 접미사 클래스가 있습니다(Row/Params/Query/Entity/VO/Dto/Config)"; }
while IFS= read -r dto_dir; do
  for sub in request response; do
    [ -d "$dto_dir/$sub" ] || report "dto에 $sub 폴더가 없습니다: $dto_dir"
  done
  for sub_dir in "$dto_dir"/*/; do
    case "$sub_dir" in
      */request/|*/response/) ;;
      *) report "dto에 허용되지 않은 하위 폴더가 있습니다: $sub_dir" ;;
    esac
  done
  hits=$(find "$dto_dir" -maxdepth 1 -name '*.java')
  [ -n "$hits" ] && { echo "$hits"; report "dto 바로 아래에 클래스가 있습니다"; }
done < <(find backend -path '*/src/main/java/*' -type d -name dto | sort)
hits=$(find backend -path '*/src/main/java/*/dto/request/*' -name '*.java' ! -name '*Request.java')
[ -n "$hits" ] && { echo "$hits"; report "dto/request 파일은 *Request.java만 허용합니다"; }
hits=$(find backend -path '*/src/main/java/*/dto/response/*' -name '*.java' ! -name '*Response.java')
[ -n "$hits" ] && { echo "$hits"; report "dto/response 파일은 *Response.java만 허용합니다"; }

# 6-1. 계층 파일명: controller/*Controller, service/*Service, mapper/*Mapper
hits=$(find backend -path '*/src/main/java/*/controller/*' -name '*.java' ! -name '*Controller.java')
[ -n "$hits" ] && { echo "$hits"; report "controller 파일은 *Controller.java만 허용합니다"; }
hits=$(find backend -path '*/src/main/java/*/service/*' -maxdepth 1 -name '*.java' ! -name '*Service.java' 2>/dev/null; find backend -path '*/src/main/java/*' -type d -name service -exec sh -c 'find "$1" -maxdepth 1 -name "*.java" ! -name "*Service.java"' _ {} \;)
[ -n "$hits" ] && { echo "$hits"; report "service 파일은 *Service.java만 허용합니다(지원 클래스는 service/support/)"; }
hits=$(find backend -path '*/src/main/java/*/mapper/*' -name '*.java' ! -name '*Mapper.java')
[ -n "$hits" ] && { echo "$hits"; report "mapper 파일은 *Mapper.java만 허용합니다"; }

# 6-2. 패키지명: 소문자 한 단어, 붙여쓰기·impl·model 금지
hits=$(find backend -path '*/src/main/java/*' -type d \( -name apiblock -o -name contentusage -o -name hitrollup -o -name impl -o -name model -o -name row -o -name params \) | grep -v '/build/')
[ -n "$hits" ] && { echo "$hits"; report "금지 패키지명이 있습니다(apiblock/contentusage/hitrollup/impl/model/row/params)"; }
hits=$(find backend -path '*/src/main/java/com/sunset/cms/*' -type d | grep -v '/build/' | grep -E '/[A-Z_][^/]*$' || true)
[ -n "$hits" ] && { echo "$hits"; report "패키지명은 소문자로 통일합니다"; }

# 6-3. 매퍼 XML 경로는 인터페이스 패키지를 미러링한다
while IFS= read -r xml; do
  ns=$(grep -oE '<mapper namespace="[^"]+"' "$xml" | head -1 | sed 's/.*namespace="//; s/"//')
  [ -z "$ns" ] && continue
  [ "$ns" = "com.sunset.cms.infra.audit.AuditLogMapper" ] && continue
  pkg_path=$(echo "${ns%.*}" | tr '.' '/')
  case "$xml" in
    *"/src/main/resources/mapper/$pkg_path/"*.xml) ;;
    *) report "매퍼 XML 경로가 인터페이스 패키지와 다릅니다: $xml (namespace=$ns)" ;;
  esac
done < <(find backend -path '*/src/main/resources/mapper/*' -name '*.xml' | sort)

# 6-4. 메뉴 그룹핑: 메뉴 단위는 그룹/단위 2단계로 통일한다
for unit in asset/asset asset/category content/approval content/content content/deploy content/taxonomy content/type home/dashboard inbox/notification log/audit log/export site/author site/banner site/cache site/css site/geo site/popup site/post site/search site/seo site/tag stat/asset stat/content stat/usage system/code system/group system/license system/rbac system/request system/template system/user; do
  [ -d "backend/cms-api-author/src/main/java/com/sunset/cms/author/$unit/dto" ] || report "메뉴 단위 패키지가 없습니다: author/$unit"
done
for bad in asset/controller asset/service asset/mapper asset/dto geo dashboard notification stat/content/usage; do
  [ -d "backend/cms-api-author/src/main/java/com/sunset/cms/author/$bad" ] && report "메뉴 그룹핑과 어긋난 패키지 단계입니다: author/$bad"
done
[ -d "backend/cms-worker/src/main/java/com/sunset/cms/worker/processing/hit/rollup" ] && report "worker 단위는 processing 아래 형제로 둡니다: processing/hit/rollup"

# 7. 파일당 공개 타입 2개 이상
for f in "${JAVA_MAIN[@]}"; do
  n=$(grep -cE '^public (final )?(class|record|interface|enum) ' "$f")
  [ "$n" -gt 1 ] && report "공개 타입이 2개 이상입니다: $f"
done

# 8. 플레이스홀더 도메인 링크 (테스트 픽스처·QA 스크립트·Helm/설치 문서 예시 제외)
hits=$(git grep -n 'sunset\.com' -- ':!docs' ':!scripts/check-code-guide.sh' 2>/dev/null || true)
[ -n "$hits" ] && { echo "$hits"; report "sunset.com 플레이스홀더 링크가 있습니다"; }
hits=$(git grep -n 'example\.com' -- frontend backend ':!*/src/test/*' ':!*.test.ts' ':!*.test.tsx' ':!frontend/tests/*' 2>/dev/null || true)
[ -n "$hits" ] && { echo "$hits"; report "화면·기본값에 example.com 플레이스홀더가 있습니다"; }

# 9. 500줄 초과 자바 파일 (허용 목록 제외)
for f in "${JAVA_MAIN[@]}"; do
  lines=$(wc -l < "$f")
  if [ "$lines" -gt 500 ]; then
    case "$ALLOW_LARGE" in
      *"$f"*) ;;
      *) report "500줄 초과 파일입니다($lines줄): $f" ;;
    esac
  fi
done

# 10. 프론트엔드: Next 고정 파일 외 default export 금지 (named export 통일)
hits=$(grep -rnE '^export default' frontend/apps frontend/packages --include='*.tsx' \
  | grep -v node_modules | grep -v '/.next' \
  | grep -vE '/(page|layout|loading|error|not-found|template|global-error)\.tsx:' || true)
[ -n "$hits" ] && { echo "$hits"; report "Next 고정 파일 외 default export가 있습니다"; }

# 11. 프론트엔드: 보라 그라데이션·글래스모피즘 금지 (디자인 벤치마크 가이드)
hits=$(grep -rnE 'violet|backdrop-blur' frontend/apps frontend/packages --include='*.tsx' \
  | grep -v node_modules | grep -v '/.next' \
  | grep -vE 'ModalShell|PopupModal|DatetimeLocalPopoverField' || true)
[ -n "$hits" ] && { echo "$hits"; report "보라/글래스모피즘 표현이 있습니다"; }

# 12. 동작 없는 버튼 금지 (빈 onClick, href="#")
hits=$(grep -rnE 'onClick=\{\(\) => (\{\}|undefined)\}|href="#"' frontend/apps frontend/packages --include='*.tsx' \
  | grep -v node_modules | grep -v '/.next' || true)
[ -n "$hits" ] && { echo "$hits"; report "동작 없는 버튼/링크가 있습니다"; }

# 13. 프론트엔드 기능 단위 구조: components/hooks/lib/services/types 전부 존재
FE_UNITS="
frontend/apps/cms-author/src/features/admin-layout
frontend/apps/cms-author/src/features/assets/asset
frontend/apps/cms-author/src/features/assets/categories
frontend/apps/cms-author/src/features/auth
frontend/apps/cms-author/src/features/content/content
frontend/apps/cms-author/src/features/content/deploy
frontend/apps/cms-author/src/features/content/diff
frontend/apps/cms-author/src/features/content/studio
frontend/apps/cms-author/src/features/content/taxonomy
frontend/apps/cms-author/src/features/content/types
frontend/apps/cms-author/src/features/home/dashboard
frontend/apps/cms-author/src/features/site/geo
frontend/apps/cms-author/src/features/logs/audit
frontend/apps/cms-author/src/features/inbox/notifications
frontend/apps/cms-author/src/features/site/authors
frontend/apps/cms-author/src/features/site/banners
frontend/apps/cms-author/src/features/site/popups
frontend/apps/cms-author/src/features/site/posts
frontend/apps/cms-author/src/features/site/tags
frontend/apps/cms-author/src/features/stats/assets
frontend/apps/cms-author/src/features/stats/content
frontend/apps/cms-author/src/features/stats/content-usage
frontend/apps/cms-author/src/features/stats/shared
frontend/apps/cms-author/src/features/system/code
frontend/apps/cms-author/src/features/system/groups
frontend/apps/cms-author/src/features/system/rbac
frontend/apps/cms-author/src/features/system/request
frontend/apps/cms-author/src/features/system/user
frontend/apps/cms-publish/src/features/content
frontend/apps/cms-publish/src/features/search
frontend/apps/cms-publish/src/features/site
"
for unit in $FE_UNITS; do
  for sub in components hooks lib services types; do
    [ -d "$unit/$sub" ] || report "프론트엔드 단위에 $sub 폴더가 없습니다: $unit"
  done
  hits=$(find "$unit" -maxdepth 1 \( -name '*.ts' -o -name '*.tsx' \) ! -name 'index.ts')
  [ -n "$hits" ] && { echo "$hits"; report "프론트엔드 단위 루트에 파일이 있습니다(배럴 index.ts 제외)"; }
done

# 14. 프론트엔드 파일명: 컴포넌트 TSX PascalCase, 훅 useXxx, 그 외 TS kebab-case
while IFS= read -r f; do
  base=$(basename "$f")
  case "$base" in
    page.tsx|layout.tsx|loading.tsx|error.tsx|not-found.tsx|template.tsx|global-error.tsx|route.ts|providers.tsx|sitemap.ts|robots.ts|manifest.ts) continue ;;
    next.config.ts|tailwind.config.ts|vitest.config.ts|vitest.setup.ts|playwright.config.ts|playwright.verify-b.config.ts|next-env.d.ts|instrumentation.node.ts|instrumentation.ts|proxy.ts|auth.ts) continue ;;
    *.d.ts) continue ;;
  esac
  stem=${base%.*}
  case "$base" in
    *.tsx)
      echo "$stem" | grep -qE '^[A-Z][A-Za-z0-9]*(\.test)?$' && continue
      echo "$stem" | grep -qE '^use[A-Z][A-Za-z0-9]*(\.test)?$' && continue
      report "컴포넌트 TSX 파일명은 PascalCase여야 합니다: $f" ;;
    *.ts)
      echo "$stem" | grep -qE '^[a-z0-9]+(-[a-z0-9]+)*(\.test|\.spec)?$' && continue
      echo "$stem" | grep -qE '^use[A-Z][A-Za-z0-9]*(\.test)?$' && continue
      report "TS 파일명은 kebab-case여야 합니다(훅은 useXxx): $f" ;;
  esac
done < <(find frontend/apps frontend/packages frontend/tests -name node_modules -prune -o -name .next -prune -o \( -name '*.ts' -o -name '*.tsx' \) -print | sort; ls frontend/*.ts 2>/dev/null)

# 15. 프론트엔드 폴더명 kebab-case (Next 라우트 규약 제외)
hits=$(find frontend/apps frontend/packages frontend/tests -name node_modules -prune -o -name .next -prune -o \( -name '*.ts' -o -name '*.tsx' \) -print | sed 's|/[^/]*$||' | tr '/' '\n' | sort -u | grep -vE '^[a-z0-9]+(-[a-z0-9]+)*$' | grep -vE '^\[.*\]$|^\(.*\)$|^(ai|llm|robots)\.txt$|^sitemap\.xml$' || true)
[ -n "$hits" ] && { echo "$hits"; report "프론트엔드 폴더명은 kebab-case여야 합니다"; }

# 16. 프론트엔드 데이터 타입명: *Dto 금지
hits=$(grep -rnE '(type|interface) [A-Z][A-Za-z0-9]*Dto\b' frontend/apps frontend/packages --include='*.ts' --include='*.tsx' | grep -v node_modules | grep -v '/.next' || true)
[ -n "$hits" ] && { echo "$hits"; report "프론트엔드 데이터 타입은 *Request/*Response로 통일합니다(*Dto 금지)"; }


if [ "$fail" -ne 0 ]; then
  echo "[code-guide] 위반이 있습니다. docs/dev/code-guide.md를 확인하세요."
  exit 1
fi
echo "[code-guide] OK"
