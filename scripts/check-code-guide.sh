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

# 2. Row 타입의 API 응답 노출
hits=$(grep_in_files 'ApiResponse<[^>]*\b[A-Za-z]+Row\b' "${JAVA_MAIN[@]}" || true)
[ -n "$hits" ] && { echo "$hits"; report "Row가 API 응답에 직접 노출됩니다"; }
hits=$(grep -HnE '^\s+List<[A-Za-z]+Row> [a-z]+[,)]' backend/cms-api-author/src/main/java/com/sunset/cms/author/system/rbac/dto/response/*.java backend/cms-api-author/src/main/java/com/sunset/cms/author/system/group/dto/response/*.java 2>/dev/null || true)
[ -n "$hits" ] && { echo "$hits"; report "Response 내부에 Row가 중첩 노출됩니다"; }

# 3. 매퍼의 Response 반환
hits=$(grep_in_files '^\s+(List<[A-Za-z]+Response>|[A-Za-z]+Response) [a-z][A-Za-z]*\(' "${MAPPERS[@]}" || true)
[ -n "$hits" ] && { echo "$hits"; report "매퍼가 Response를 직접 반환합니다"; }

# 4. 서비스·컨트롤러의 Map 반환 (예외: 검증 오류 핸들러, 검색 문서 빌더)
hits=$(grep_in_files 'public (Map<String, (Object|String)>|SearchResult<Map)' "${JAVA_MAIN[@]}" \
  | grep -vE 'GlobalExceptionHandler|AuditPreControllerExceptionAdvice|ElasticsearchIndexService|ContentElasticsearchIndexService|JsonbTypeHandler|ContentSlugCacheSupport' || true)
[ -n "$hits" ] && { echo "$hits"; report "서비스·컨트롤러가 Map을 반환합니다"; }
hits=$(grep_in_files 'ApiResponse<(Map|SearchResult<Map)' "${JAVA_MAIN[@]}" \
  | grep -vE 'GlobalExceptionHandler|AuditPreControllerExceptionAdvice' || true)
[ -n "$hits" ] && { echo "$hits"; report "API 응답이 Map입니다"; }

# 5. var 선언
hits=$(grep_in_files '^\s+var [a-z]' "${JAVA_MAIN[@]}" || true)
[ -n "$hits" ] && { echo "$hits"; report "var 선언이 있습니다"; }

# 6. dto/query, dto/entity 패키지와 Query/Entity/VO/Dto 접미사
hits=$(find backend -path '*/src/main/java/*' \( -path '*/dto/query/*' -o -path '*/dto/entity/*' \) -name '*.java')
[ -n "$hits" ] && { echo "$hits"; report "dto/query 또는 dto/entity 패키지가 있습니다"; }
hits=$(find backend -path '*/src/main/java/*' \( -name '*Query.java' -o -name '*Entity.java' -o -name '*VO.java' -o -name '*Dto.java' -o -name '*Rows.java' -o -name '*Requests.java' -o -name '*Responses.java' \))
[ -n "$hits" ] && { echo "$hits"; report "금지 접미사 클래스가 있습니다"; }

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

if [ "$fail" -ne 0 ]; then
  echo "[code-guide] 위반이 있습니다. docs/dev/code-guide.md를 확인하세요."
  exit 1
fi
echo "[code-guide] OK"
