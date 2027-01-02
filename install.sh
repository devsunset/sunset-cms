#!/usr/bin/env bash
# SUNSET CMS 원클릭 설치 (Linux)
#
#   git clone <저장소 URL> && cd sunset-cms && ./install.sh
#
# 하는 일: Podman 설치 확인/설치 -> 이미지 빌드 -> 기존 데이터 처리 선택
#          -> 비밀값 자동 생성/유지(deploy/compose/.env) -> 전체 스택 기동
#             (author/publish/worker + PostgreSQL/Redis/Elasticsearch/Silo)
#          -> 헬스체크 대기 -> DB 마이그레이션·최초 관리자 확인
#          -> 접속 주소와 관리자 계정 안내
#
# 기존 데이터 처리: 실행 시 Y/N으로 고릅니다(설정파일 값과 같은 개념).
#   Y = 기존 데이터(컨테이너, 볼륨 6개, 비밀값 .env, 최초 관리자 파일)를
#       모두 지우고 전체 설치합니다. .env의 비비밀 설정(포트, IMAGE_TAG 등
#       허용목록)과 고객이 직접 넣은 연동 설정(AI/GEO/라이선스/외부 API
#       키)만 보존하고, install이 생성한 비밀값은 전부 새로 생성합니다.
#   N = 기존 데이터를 유지하고 갱신된 소스만 빌드해 배포합니다. 기존에
#       생성된 것이 없으면(최초 설치, .env·관리자 파일 없음 등) 그 부분은
#       새로 생성합니다.
#   선택은 설치 옵션 파일의 CMS_RESET_EXISTING_DATA=Y|N, 환경변수
#   CMS_RESET_EXISTING_DATA, --reset-data(Y)/--keep-data(N), --yes(Y)로도
#   지정할 수 있습니다. 지정이 없고 기존 데이터가 있으면 실행 중 Y/N을
#   묻습니다(기본값 N=유지 배포). 비대화형 실행에서 지정이 없으면 N으로
#   동작해 데이터를 지우지 않습니다. 이미지 빌드가 실패하면 기존 데이터는
#   그대로입니다.
#
# 옵션:
#   --yes       기존 데이터 처리 Y(삭제 후 전체 설치)로 지정(비대화형 실행용)
#   --reset-data  기존 데이터 처리 Y: 모두 지우고 전체 설치
#   --keep-data   기존 데이터 처리 N: 유지하고 갱신된 소스만 빌드·배포
#   --dry-run   실제 설치/변경 없이 수행할 단계와 삭제 계획만 출력
#   --search-engine=elasticsearch|postgres
#               검색 엔진 선택(기본 elasticsearch). postgres면 Elasticsearch
#               컨테이너를 띄우지 않고 PostgreSQL 직접 검색으로 동작합니다.
#   --redis / --no-redis
#               Redis 사용 여부(기본 사용). 끄면 Redis 컨테이너를 띄우지 않고
#               캐시 없이 동작합니다(세션은 DB, 속도 제한은 인스턴스별).
#   --storage=cloud|server
#               자산 스토리지 선택(기본 cloud=S3 호환 Silo). server면 Silo
#               컨테이너를 띄우지 않고 공유 볼륨의 물리 디렉토리를 씁니다.
#   --nginx / --no-nginx
#               nginx(공개 앞단 캐시·압축) 사용 여부(기본 사용). 끄면
#               fe-publish가 공개 포트를 직접 받습니다.
#   --db-ha / --no-db-ha
#               PostgreSQL 이중화(복제본+자동 전환 프록시) 사용 여부(기본 끔,
#               단일 DB). 켜면 deploy/compose/compose.ha.yaml 을 함께 씁니다.
#   --help      도움말
#   설치 옵션 파일 deploy/compose/install-options.env 에 같은 값을 적어 둘
#   수도 있습니다(예시: install-options.env.example, 브랜딩 포함).
#   환경변수 CMS_RESET_EXISTING_DATA(Y/N) / CMS_SEARCH_ENGINE /
#   CMS_REDIS_ENABLED / CMS_STORAGE_TYPE / CMS_NGINX_ENABLED /
#   CMS_DB_HA_ENABLED 로도
#   같은 선택을 할 수 있고, 대화형 실행에서는 설치 중 물어봅니다.
#
# 종료 코드: 0 성공, 2 사용법 오류, 3 Podman 설치 실패,
#            4 compose 제공자 없음, 5 비밀값/.env 실패,
#            6 빌드/기동 실패, 7 헬스체크 시간 초과, 8 관리자 확인 실패,
#            9 기존 데이터 처리 선택 오류/취소(기존 데이터 유지),
#            10 초기화 실패(볼륨 등 잔존, 새 비밀값 미생성)
set -uo pipefail

DRY_RUN=0
ASSUME_YES=0
SEARCH_ENGINE_OPT="${CMS_SEARCH_ENGINE:-}"
REDIS_OPT="${CMS_REDIS_ENABLED:-}"
DB_HA_OPT="${CMS_DB_HA_ENABLED:-}"
STORAGE_OPT="${CMS_STORAGE_TYPE:-}"
NGINX_OPT="${CMS_NGINX_ENABLED:-}"
RESET_DATA_OPT="${CMS_RESET_EXISTING_DATA:-}"
RESET_DATA_SOURCE=""
[ -n "$RESET_DATA_OPT" ] && RESET_DATA_SOURCE="환경변수"
BRAND_NAME_OPT="${CMS_BRAND_NAME:-}"
BRAND_LOGO_OPT="${CMS_BRAND_LOGO_URL:-}"
BRAND_FAVICON_OPT="${CMS_BRAND_FAVICON_URL:-}"
# 브랜드 빈 값 지정(지우기)을 미지정과 구분한다.
BRAND_NAME_SPECIFIED=0; [ "${CMS_BRAND_NAME+x}" = "x" ] && BRAND_NAME_SPECIFIED=1
BRAND_LOGO_SPECIFIED=0; [ "${CMS_BRAND_LOGO_URL+x}" = "x" ] && BRAND_LOGO_SPECIFIED=1
BRAND_FAVICON_SPECIFIED=0; [ "${CMS_BRAND_FAVICON_URL+x}" = "x" ] && BRAND_FAVICON_SPECIFIED=1
# 설치 옵션 파일은 저장소 루트를 확정한 뒤 그 아래에서 읽는다.
# (다른 폴더에서 /path/to/install.sh 로 실행해도 cwd의 파일을 읽지 않는다.)
ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
INSTALL_OPTIONS_FILE="$ROOT_DIR/deploy/compose/install-options.env"
option_file_get() {
  [ -f "$INSTALL_OPTIONS_FILE" ] || return 0
  sed -n "s/^$1=//p" "$INSTALL_OPTIONS_FILE" | tail -1 | tr -d '\r'
}
option_file_has() {
  [ -f "$INSTALL_OPTIONS_FILE" ] && grep -q "^$1=" "$INSTALL_OPTIONS_FILE"
}
[ -n "$SEARCH_ENGINE_OPT" ] || SEARCH_ENGINE_OPT="$(option_file_get CMS_SEARCH_ENGINE)"
[ -n "$REDIS_OPT" ] || REDIS_OPT="$(option_file_get CMS_REDIS_ENABLED)"
[ -n "$STORAGE_OPT" ] || STORAGE_OPT="$(option_file_get CMS_STORAGE_TYPE)"
[ -n "$NGINX_OPT" ] || NGINX_OPT="$(option_file_get CMS_NGINX_ENABLED)"
if [ -z "$RESET_DATA_OPT" ]; then RESET_DATA_OPT="$(option_file_get CMS_RESET_EXISTING_DATA)"; [ -n "$RESET_DATA_OPT" ] && RESET_DATA_SOURCE="설정파일"; fi
[ -n "$DB_HA_OPT" ] || DB_HA_OPT="$(option_file_get CMS_DB_HA_ENABLED)"
if [ "$BRAND_NAME_SPECIFIED" != "1" ] && option_file_has CMS_BRAND_NAME; then
  BRAND_NAME_OPT="$(option_file_get CMS_BRAND_NAME)"; BRAND_NAME_SPECIFIED=1
fi
if [ "$BRAND_LOGO_SPECIFIED" != "1" ] && option_file_has CMS_BRAND_LOGO_URL; then
  BRAND_LOGO_OPT="$(option_file_get CMS_BRAND_LOGO_URL)"; BRAND_LOGO_SPECIFIED=1
fi
if [ "$BRAND_FAVICON_SPECIFIED" != "1" ] && option_file_has CMS_BRAND_FAVICON_URL; then
  BRAND_FAVICON_OPT="$(option_file_get CMS_BRAND_FAVICON_URL)"; BRAND_FAVICON_SPECIFIED=1
fi
[ "${INSTALL_DRY_RUN:-0}" = "1" ] && DRY_RUN=1
[ "${INSTALL_YES:-0}" = "1" ] && ASSUME_YES=1 && RESET_DATA_OPT="Y" && RESET_DATA_SOURCE="옵션"
for arg in "$@"; do
  case "$arg" in
    --dry-run) DRY_RUN=1 ;;
    --yes) ASSUME_YES=1; RESET_DATA_OPT="Y"; RESET_DATA_SOURCE="옵션" ;;
    --reset-data) RESET_DATA_OPT="Y"; RESET_DATA_SOURCE="옵션" ;;
    --keep-data) RESET_DATA_OPT="N"; RESET_DATA_SOURCE="옵션" ;;
    --search-engine=*) SEARCH_ENGINE_OPT="${arg#--search-engine=}" ;;
    --redis) REDIS_OPT="true" ;;
    --no-redis) REDIS_OPT="false" ;;
    --storage=*) STORAGE_OPT="${arg#--storage=}" ;;
    --brand-name=*) BRAND_NAME_OPT="${arg#--brand-name=}"; BRAND_NAME_SPECIFIED=1 ;;
    --brand-logo=*) BRAND_LOGO_OPT="${arg#--brand-logo=}"; BRAND_LOGO_SPECIFIED=1 ;;
    --brand-favicon=*) BRAND_FAVICON_OPT="${arg#--brand-favicon=}"; BRAND_FAVICON_SPECIFIED=1 ;;
    --nginx) NGINX_OPT="true" ;;
    --no-nginx) NGINX_OPT="false" ;;
    --db-ha) DB_HA_OPT="true" ;;
    --no-db-ha) DB_HA_OPT="false" ;;
    --help|-h)
      awk 'NR==1{next} /^#/{sub(/^# ?/,""); print; next} {exit}' "$0"
      exit 0
      ;;
    *)
      echo "[오류] 알 수 없는 옵션입니다: $arg (사용법: ./install.sh [--yes] [--dry-run])" >&2
      exit 2
      ;;
  esac
done

for brand_value in "$BRAND_NAME_OPT" "$BRAND_LOGO_OPT" "$BRAND_FAVICON_OPT"; do
  case "$brand_value" in
    *$'\n'*|*$'\r'*)
      echo "[오류] 브랜딩 값에 줄바꿈을 넣을 수 없습니다." >&2; exit 2 ;;
  esac
done

# 기존 데이터 처리 선택 정규화: Y=삭제 후 전체 설치, N=유지 배포, 빈 값=실행 중 질문
case "$(printf '%s' "${RESET_DATA_OPT:-}" | tr '[:lower:]' '[:upper:]')" in
  Y|YES|TRUE|1) RESET_DATA="Y" ;;
  N|NO|FALSE|0) RESET_DATA="N" ;;
  "") RESET_DATA="" ;;
  *) echo "[오류] CMS_RESET_EXISTING_DATA 값이 올바르지 않습니다: $RESET_DATA_OPT (Y 또는 N)" >&2; exit 2 ;;
esac

cd "$ROOT_DIR" || exit 2
COMPOSE_FILE="deploy/compose/compose.yaml"
ENV_FILE="deploy/compose/.env"
ADMIN_FILE="deploy/compose/initial-admin.txt"
HEALTH_TIMEOUT="${INSTALL_TIMEOUT:-900}"
VOLUME_BASES="postgres-data postgres-replica-data redis-data es-data minio-data cms-storage"
REQUIRED_KEYS="POSTGRES_PASSWORD REDIS_PASSWORD ES_PASSWORD MINIO_ROOT_USER MINIO_ROOT_PASSWORD CMS_AUTH_PASSWORD_PEPPER CMS_STORAGE_SIGNED_URL_SECRET CMS_PREVIEW_EDIT_SECRET AUTH_SECRET CMS_REVALIDATE_SECRET CMS_BOOTSTRAP_ADMIN_PASSWORD CMS_TEST_ACCOUNT_PASSWORD"
# 초기화해도 보존하는 설정: 비비밀 설정과 고객이 직접 넣은 연동 설정
# (AI/GEO 인용 키, 라이선스, 외부 API 키). install이 생성한 비밀값과
# 그 외 키는 전부 버리고 새로 생성한다.
PRESERVE_KEYS="POSTGRES_USER CMS_BOOTSTRAP_ADMIN_USERID CMS_BOOTSTRAP_ADMIN_EMAIL MINIO_CORS_ALLOW_ORIGIN POSTGRES_PORT REDIS_PORT ES_PORT MINIO_PORT MINIO_CONSOLE_PORT API_AUTHOR_PORT API_PUBLISH_PORT WORKER_PORT FE_AUTHOR_PORT FE_PUBLISH_PORT FE_AUTHOR_BIND FE_PUBLISH_BIND IMAGE_TAG STORAGE_CLOUD_BUCKET STORAGE_CLOUD_PUBLIC_ENDPOINT CORS_ALLOWED_ORIGINS AUTH_URL FE_PUBLISH_TLS_PORT NGINX_TLS_CERT NGINX_TLS_KEY NGINX_TLS_CERT_DIR NGINX_TLS_REDIRECT NGINX_TLS_REDIRECT_PORT NGINX_TRUSTED_PROXIES CMS_TRUSTED_PROXY_HOPS CMS_SECURITY_RATE_LIMIT_TRUSTED_PROXY_HOPS CMS_AI_PROVIDER CMS_AI_BASE_URL CMS_AI_API_KEY CMS_AI_MODEL CMS_AI_MONTHLY_TOKEN_LIMIT CMS_AI_TIMEOUT_SECONDS CMS_GEO_CITATION_CRON CMS_GEO_CITATION_SITE_DOMAIN CMS_GEO_CITATION_CHATGPT_API_KEY CMS_GEO_CITATION_CHATGPT_MODEL CMS_GEO_CITATION_CHATGPT_BASE_URL CMS_GEO_CITATION_PERPLEXITY_API_KEY CMS_GEO_CITATION_PERPLEXITY_MODEL CMS_GEO_CITATION_PERPLEXITY_BASE_URL CMS_GEO_CITATION_GEMINI_API_KEY CMS_GEO_CITATION_GEMINI_MODEL CMS_GEO_CITATION_GEMINI_BASE_URL CMS_GEO_CITATION_CLAUDE_API_KEY CMS_GEO_CITATION_CLAUDE_MODEL CMS_GEO_CITATION_CLAUDE_BASE_URL CMS_LICENSE_DIR CMS_LICENSE_FILE CMS_LICENSE_PUBLIC_KEY CMS_EXTERNAL_API_KEY CMS_AI_ENABLED CMS_AUTHOR_ORIGIN CMS_CDN_ENABLED CMS_CDN_PURGE_URL CMS_CDN_API_TOKEN CMS_CDN_PUBLIC_BASE_URL CMS_SSO_ENCRYPTION_KEY CMS_SSO_OIDC_CLIENT_SECRET CMS_SCIM_TOKEN CMS_DB_FAILOVER_THRESHOLD CMS_DB_FAILOVER_INTERVAL_SECONDS CMS_SEARCH_ENGINE CMS_REDIS_ENABLED CMS_DB_HA_ENABLED CMS_STORAGE_TYPE CMS_NGINX_ENABLED CMS_BRAND_NAME CMS_BRAND_LOGO_URL CMS_BRAND_FAVICON_URL COMPOSE_PROFILES"
NUMERIC_KEYS="CMS_DB_FAILOVER_THRESHOLD CMS_DB_FAILOVER_INTERVAL_SECONDS CMS_TRUSTED_PROXY_HOPS CMS_SECURITY_RATE_LIMIT_TRUSTED_PROXY_HOPS POSTGRES_PORT REDIS_PORT ES_PORT MINIO_PORT MINIO_CONSOLE_PORT API_AUTHOR_PORT API_PUBLISH_PORT WORKER_PORT FE_AUTHOR_PORT FE_PUBLISH_PORT FE_PUBLISH_TLS_PORT NGINX_TLS_REDIRECT_PORT CMS_AI_MONTHLY_TOKEN_LIMIT CMS_AI_TIMEOUT_SECONDS"

step() { printf '\n==> %s\n' "$*"; }
info() { printf '    %s\n' "$*"; }
warn() { printf '[주의] %s\n' "$*" >&2; }
die() { # die <종료코드> <메시지...>
  local code="$1"; shift
  printf '\n[실패] %s\n' "$*" >&2
  exit "$code"
}
run() { # 드라이런이면 실행 대신 출력
  if [ "$DRY_RUN" = "1" ]; then
    printf '    [dry-run] %s\n' "$*"
    return 0
  fi
  "$@"
}
sed_escape_replacement() { # sed s|...|...| 교체 문자열에서 &, |, \ 를 리터럴로
  printf '%s' "$1" | sed 's/[&|\\]/\\&/g'
}
env_get() { # env_get <키> : .env에서 값 출력(없으면 빈 문자열, 인용 해제)
  [ -f "$ENV_FILE" ] || return 0
  local value
  value="$(sed -n "s/^$1=//p" "$ENV_FILE" | tail -1 | tr -d '\r')"
  case "$value" in
    \"*\")
      value="${value:1:${#value}-2}"
      value="${value//\\\"/\"}"
      value="${value//\$\$/$}"
      value="${value//\\\\/\\}"
      ;;
    \'*\') value="${value:1:${#value}-2}" ;;
  esac
  printf '%s' "$value"
}
env_format_value() { # .env 기록 형태: 공백·#·$·따옴표가 있으면 인용한다
  # 인용하지 않으면 # 뒤가 주석으로 잘리고 $가 변수로 확장된다.
  case "$1" in
    *' '*|*'#'*|*'$'*|*'"'*|*"'"*|*\\*)
      local escaped="$1"
      escaped="${escaped//\\/\\\\}"
      escaped="${escaped//\"/\\\"}"
      escaped="${escaped//\$/\$\$}"
      printf '"%s"' "$escaped"
      ;;
    *) printf '%s' "$1" ;;
  esac
}

if [ ! -f "$COMPOSE_FILE" ]; then
  die 2 "저장소 루트에서 실행해야 합니다($COMPOSE_FILE 를 찾을 수 없음). git clone 한 폴더에서 ./install.sh 를 실행하세요."
fi
if [ "$(uname -s)" != "Linux" ]; then
  die 2 "이 스크립트는 Linux 전용입니다. Windows는 install.bat, macOS는 docs/install/development-podman.md 를 보세요."
fi

printf '\n'
printf '%s\n' '  ███████╗██╗   ██╗███╗   ██╗███████╗███████╗████████╗'
printf '%s\n' '  ██╔════╝██║   ██║████╗  ██║██╔════╝██╔════╝╚══██╔══╝'
printf '%s\n' '  ███████╗██║   ██║██╔██╗ ██║███████╗█████╗     ██║   '
printf '%s\n' '  ╚════██║██║   ██║██║╚██╗██║╚════██║██╔══╝     ██║   '
printf '%s\n' '  ███████║╚██████╔╝██║ ╚████║███████║███████╗   ██║   '
printf '%s\n' '  ╚══════╝ ╚═════╝ ╚═╝  ╚═══╝╚══════╝╚══════╝   ╚═╝   '
printf '%s\n' '       ───────────────  C · M · S  ───────────────'
printf '%s\n' '              콘텐츠 관리 시스템 원클릭 설치'
printf '\n============================================================\n'
printf '  설치 설정 선택\n'
printf '============================================================\n'
printf '  설치를 시작하기 전에, 아래 7가지 설정을 차례로 고릅니다.\n'
printf '  각 항목의 설명을 보고 번호 또는 Y/N을 입력하세요.\n'
printf '  그냥 Enter를 누르면 [기본값]으로 진행합니다.\n'
printf '\n'
printf '  미리 정해 두고 싶으면 이 파일을 복사해 값을 고친 뒤 실행하세요:\n'
printf '    deploy/compose/install-options.env.example\n'
printf '      -> deploy/compose/install-options.env\n'
printf '  파일이 없어도 됩니다. 아래 질문에 답하면 됩니다.\n'
if [ -n "$RESET_DATA" ]; then
  printf '  기존 데이터 처리 선택: %s (%s에서 지정됨)\n' "$RESET_DATA" "$RESET_DATA_SOURCE"
fi
printf '============================================================\n'
# 설정파일·환경변수로 Y가 지정된 경우 이중 확인: 배너 직후 삭제 경고를
# 명시하고 confirm을 받은 뒤에만 진행한다. --yes/--reset-data로 직접
# 지정한 경우와 N인 경우에는 이 확인을 묻지 않는다.
if [ "$RESET_DATA" = "Y" ] && [ "$RESET_DATA_SOURCE" != "옵션" ]; then
  printf '\n!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!\n'
  printf '[주의] %s에 CMS_RESET_EXISTING_DATA=Y 로 설정되어 있습니다.\n' "$RESET_DATA_SOURCE"
  printf '       진행하면 기존 SUNSET CMS 데이터가 모두 삭제됩니다.\n'
  printf '       삭제 대상: 컨테이너, 볼륨 6개(DB·복제본·Redis·검색·스토리지·자산),\n'
  printf '       비밀값 %s, 최초 관리자 파일. 삭제하면 복구할 수 없습니다.\n' "$ENV_FILE"
  printf '!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!\n'
  if [ "$DRY_RUN" = "1" ]; then
    info "[dry-run] 실제 실행에서는 위 삭제 경고를 확인(confirm)받은 뒤 진행합니다."
  elif [ -t 0 ]; then
    printf '기존 데이터를 모두 삭제하고 전체 설치를 진행하시겠습니까? [y/N] '
    read -r confirm_answer || confirm_answer=""
    case "$(printf '%s' "$confirm_answer" | tr '[:upper:]' '[:lower:]')" in
      y|yes) info "삭제 확인 완료. 전체 설치를 진행합니다." ;;
      *) die 9 "사용자가 삭제 확인을 취소했습니다. 기존 데이터는 그대로입니다. 유지 배포하려면 CMS_RESET_EXISTING_DATA=N 으로 바꾸거나 --keep-data 로 다시 실행하세요." ;;
    esac
  else
    die 9 "CMS_RESET_EXISTING_DATA=Y 이지만 비대화형 실행이라 삭제 확인을 받을 수 없습니다. 기존 데이터는 그대로입니다. 삭제를 확정하려면 --yes 로 다시 실행하세요."
  fi
fi
printf '[안내] 설치 설정은 지금 처음에 모두 고릅니다. (설치 단계는 전체 9단계입니다)\n'
[ "$DRY_RUN" = "1" ] && printf '  (드라이런이라 지금은 질문하지 않고 기본값으로 계획만 보여 줍니다.)\n'

# 잘못 입력하면 기본값으로 진행하지 않고 다시 묻는다. 결과는 ASK_RESULT에 담는다.
ask_1_or_2() { # ask_1_or_2 [기본값 1|2]
  local default_answer="${1:-1}"
  while true; do
    if [ "$default_answer" = "2" ]; then printf '  입력 [1/2, 기본값 2] : '; else printf '  입력 [1/2] : '; fi
    read -r answer || answer=""
    case "$answer" in
      "") ASK_RESULT="$default_answer"; return 0 ;;
      1) ASK_RESULT="1"; return 0 ;;
      2) ASK_RESULT="2"; return 0 ;;
      *) printf '  [주의] 1 또는 2로 입력해 주세요. (입력값: %s)\n' "$answer" ;;
    esac
  done
}
ask_y_or_n() { # ask_y_or_n <기본값 Y|N> : ASK_RESULT=Y|N
  local default_answer="$1"
  while true; do
    if [ "$default_answer" = "Y" ]; then printf '  입력 [Y/n] : '; else printf '  입력 [y/N] : '; fi
    read -r answer || answer=""
    case "$answer" in
      "") ASK_RESULT="$default_answer"; return 0 ;;
      y|Y|yes|YES|Yes) ASK_RESULT="Y"; return 0 ;;
      n|N|no|NO|No) ASK_RESULT="N"; return 0 ;;
      *) printf '  [주의] Y 또는 N으로 입력해 주세요. (입력값: %s)\n' "$answer" ;;
    esac
  done
}
# 설정 선택은 Podman 확인보다 먼저, 배너 직후에 전부 묻는다.
# 명령행·환경변수·설정파일로 명시한 값만 다시 묻지 않는다.
# 기존 .env 값은 질문을 건너뛰는 근거가 아니다: Y(모두 지우고 새로 설치)면
# 표준 기본값으로, N(유지)이면 기존값을 기본값으로 삼아 2~7번을 전부 다시 묻는다.
if [ "$DRY_RUN" != "1" ] && [ "$ASSUME_YES" != "1" ] && [ -t 0 ]; then
  # 항목마다 제목·선택지 설명·입력란을 나눠 보여 주고, 고른 값을 바로 확인시킨다.
  if [ -z "$RESET_DATA" ]; then
    printf '\n[설정 1/7] 기존 데이터는 어떻게 할까요?\n'
    printf '  Y  모두 지우고 처음부터 새로 설치합니다.\n'
    printf '     기존 콘텐츠·계정·파일이 삭제되며 복구할 수 없습니다.\n'
    printf '  N  기존 데이터를 그대로 두고, 바뀐 프로그램만 새로 배포합니다. [기본값]\n'
    printf '     처음 설치라면 없는 항목만 새로 만듭니다.\n'
    ask_y_or_n N
    RESET_DATA="$ASK_RESULT"
    if [ "$RESET_DATA" = "Y" ]; then
      printf '  -> 선택: Y (모두 지우고 새로 설치)\n'
    else
      printf '  -> 선택: N (기존 데이터 유지)\n'
    fi
  fi
  # 기본값: Y면 표준 기본값, N이면 기존 .env 값(없으면 표준 기본값)
  if [ "$RESET_DATA" = "Y" ]; then
    SEARCH_DEFAULT=1; REDIS_DEFAULT=Y; STORAGE_DEFAULT=1; NGINX_DEFAULT=Y; DB_HA_DEFAULT=N; BRAND_DEFAULT=""
  else
    case "$(env_get CMS_SEARCH_ENGINE)" in postgres|postgresql) SEARCH_DEFAULT=2 ;; *) SEARCH_DEFAULT=1 ;; esac
    case "$(env_get CMS_REDIS_ENABLED)" in false|0|no|NO) REDIS_DEFAULT=N ;; *) REDIS_DEFAULT=Y ;; esac
    case "$(env_get CMS_STORAGE_TYPE)" in server) STORAGE_DEFAULT=2 ;; *) STORAGE_DEFAULT=1 ;; esac
    case "$(env_get CMS_NGINX_ENABLED)" in false|0|no|NO) NGINX_DEFAULT=N ;; *) NGINX_DEFAULT=Y ;; esac
    case "$(env_get CMS_DB_HA_ENABLED)" in true|1|yes|YES) DB_HA_DEFAULT=Y ;; *) DB_HA_DEFAULT=N ;; esac
    BRAND_DEFAULT="$(env_get CMS_BRAND_NAME)"
  fi
  if [ -z "$SEARCH_ENGINE_OPT" ]; then
    printf '\n[설정 2/7] 검색은 어떤 방식으로 할까요?\n'
    printf '  1  Elasticsearch — 검색 전용 서버를 함께 실행합니다. [기본값·권장]\n'
    printf '     검색이 빠르고 정확합니다. 메모리를 조금 더 씁니다.\n'
    printf '  2  PostgreSQL — 별도 서버 없이 데이터베이스로 검색합니다.\n'
    printf '     가볍게 시작할 때 좋고, 콘텐츠가 많아지면 1번이 유리합니다.\n'
    ask_1_or_2 "$SEARCH_DEFAULT"
    case "$ASK_RESULT" in 2) SEARCH_ENGINE_OPT="postgres" ;; *) SEARCH_ENGINE_OPT="elasticsearch" ;; esac
    printf '  -> 선택: %s\n' "$([ "$SEARCH_ENGINE_OPT" = "postgres" ] && echo '2 PostgreSQL' || echo '1 Elasticsearch')"
  fi
  if [ -z "$REDIS_OPT" ]; then
    printf '\n[설정 3/7] Redis 캐시를 사용할까요?\n'
    printf '  Y  사용합니다. 공개 페이지가 더 빠르게 열립니다. [기본값·권장]\n'
    printf '  N  사용하지 않습니다. 메모리를 아낄 수 있지만 페이지가 느려질 수 있습니다.\n'
    ask_y_or_n "$REDIS_DEFAULT"
    case "$ASK_RESULT" in N) REDIS_OPT="false" ;; *) REDIS_OPT="true" ;; esac
    printf '  -> 선택: %s\n' "$([ "$REDIS_OPT" = "true" ] && echo 'Y 사용' || echo 'N 사용 안 함')"
  fi
  if [ -z "$STORAGE_OPT" ]; then
    printf '\n[설정 4/7] 이미지·첨부 파일은 어디에 저장할까요?\n'
    printf '  1  S3 호환 스토리지 — 파일 전용 저장 서버를 함께 실행합니다. [기본값·권장]\n'
    printf '  2  서버 폴더 — 이 서버의 폴더(공유 볼륨)에 저장합니다. 구성이 단순합니다.\n'
    ask_1_or_2 "$STORAGE_DEFAULT"
    case "$ASK_RESULT" in 2) STORAGE_OPT="server" ;; *) STORAGE_OPT="cloud" ;; esac
    printf '  -> 선택: %s\n' "$([ "$STORAGE_OPT" = "server" ] && echo '2 서버 폴더' || echo '1 S3 호환 스토리지')"
  fi
  if [ -z "$NGINX_OPT" ]; then
    printf '\n[설정 5/7] 공개 사이트 앞단에 nginx를 둘까요?\n'
    printf '  Y  둡니다. 페이지 캐시와 압축으로 방문자에게 더 빠르게 보여 줍니다. [기본값·권장]\n'
    printf '  N  두지 않습니다. 공개 사이트가 직접 응답합니다.\n'
    ask_y_or_n "$NGINX_DEFAULT"
    case "$ASK_RESULT" in N) NGINX_OPT="false" ;; *) NGINX_OPT="true" ;; esac
    printf '  -> 선택: %s\n' "$([ "$NGINX_OPT" = "true" ] && echo 'Y 사용' || echo 'N 사용 안 함')"
  fi
  if [ -z "$DB_HA_OPT" ]; then
    printf '\n[설정 6/7] 데이터베이스를 이중화할까요?\n'
    printf '  N  하지 않습니다. 데이터베이스 1대로 운영합니다. [기본값]\n'
    printf '     대부분의 사이트는 이 선택이면 충분합니다.\n'
    printf '  Y  합니다. 복제본을 두고 장애 시 자동으로 전환합니다.\n'
    printf '     방문자가 아주 많은 대용량 사이트용입니다.\n'
    ask_y_or_n "$DB_HA_DEFAULT"
    case "$ASK_RESULT" in Y) DB_HA_OPT="true" ;; *) DB_HA_OPT="false" ;; esac
    printf '  -> 선택: %s\n' "$([ "$DB_HA_OPT" = "true" ] && echo 'Y 이중화' || echo 'N 단일 데이터베이스')"
  fi
  # 브랜딩은 명칭을 바꿀 때만 로고·파비콘까지 이어서 묻는다.
  # 기본 명칭을 그대로 쓰면 기본 마크를 쓰므로 더 묻지 않는다.
  if [ "$BRAND_NAME_SPECIFIED" != "1" ]; then
    printf '\n[설정 7/7] 공개 화면에 어떤 이름을 보여 줄까요?\n'
    printf '  Enter만 누르면 %s 로 표시합니다. [기본값]\n' "${BRAND_DEFAULT:-SUNSET CMS}"
    printf '  다른 이름을 쓰려면 그대로 입력하세요. (예: 우리 회사 CMS)\n'
    printf '  설치 후에도 관리자 > 사이트 관리 > 브랜딩에서 바꿀 수 있습니다.\n'
    printf '  이름 입력 [%s] : ' "${BRAND_DEFAULT:-SUNSET CMS}"
    read -r answer || answer=""
    if [ -n "$answer" ]; then
      BRAND_NAME_OPT="$answer"; BRAND_NAME_SPECIFIED=1
      printf '  -> 선택: %s\n' "$BRAND_NAME_OPT"
      if [ "$BRAND_LOGO_SPECIFIED" != "1" ]; then
        printf '\n  [7-1] 로고 이미지 주소가 있나요?\n'
        printf '    https 주소 또는 /로 시작하는 경로를 입력하세요.\n'
        printf '    없으면 Enter만 누르세요. 기본 로고를 씁니다.\n'
        printf '    로고 주소 입력 : '
        read -r answer || answer=""
        if [ -n "$answer" ]; then BRAND_LOGO_OPT="$answer"; BRAND_LOGO_SPECIFIED=1; printf '    -> 선택: %s\n' "$BRAND_LOGO_OPT"; else printf '    -> 선택: 기본 로고\n'; fi
      fi
      if [ "$BRAND_FAVICON_SPECIFIED" != "1" ]; then
        printf '\n  [7-2] 파비콘(브라우저 탭 아이콘) 주소가 있나요?\n'
        printf '    없으면 Enter만 누르세요. 기본 아이콘을 씁니다.\n'
        printf '    파비콘 주소 입력 : '
        read -r answer || answer=""
        if [ -n "$answer" ]; then BRAND_FAVICON_OPT="$answer"; BRAND_FAVICON_SPECIFIED=1; printf '    -> 선택: %s\n' "$BRAND_FAVICON_OPT"; else printf '    -> 선택: 기본 아이콘\n'; fi
      fi
    else
      # Enter: N이면 기존 이름 유지, Y면 기본 이름으로 새로 시작(기존 로고·파비콘도 버린다)
      BRAND_NAME_OPT="${BRAND_DEFAULT:-SUNSET CMS}"; BRAND_NAME_SPECIFIED=1
      if [ "$RESET_DATA" = "Y" ]; then
        BRAND_LOGO_OPT=""; BRAND_LOGO_SPECIFIED=1
        BRAND_FAVICON_OPT=""; BRAND_FAVICON_SPECIFIED=1
      fi
      printf '  -> 선택: %s\n' "${BRAND_DEFAULT:-SUNSET CMS (기본 이름·기본 로고)}"
    fi
  fi
  printf '\n============================================================\n'
  printf '  설정 선택이 끝났습니다. 위 선택대로 설치를 시작합니다.\n'
  printf '============================================================\n'
  info "이제 Podman 확인부터 설치를 진행합니다."
fi

# 건너뛴 항목(이미 지정된 값·기존 .env·기본값)까지 현재 선택을 한 번에 보여 준다.
print_install_selection_summary() {
  local reset_label search_label redis_label storage_label nginx_label dbha_label brand_label
  case "${RESET_DATA:-N}" in
    Y) reset_label="Y (모두 지우고 새로 설치)" ;;
    *) reset_label="N (기존 데이터 유지)" ;;
  esac
  case "${SEARCH_ENGINE_OPT:-$(env_get CMS_SEARCH_ENGINE)}" in
    postgres|postgresql) search_label="PostgreSQL" ;;
    *) search_label="Elasticsearch" ;;
  esac
  case "${REDIS_OPT:-$(env_get CMS_REDIS_ENABLED)}" in
    false|0|no|NO) redis_label="사용 안 함" ;;
    *) redis_label="사용" ;;
  esac
  case "${STORAGE_OPT:-$(env_get CMS_STORAGE_TYPE)}" in
    server) storage_label="서버 폴더" ;;
    *) storage_label="S3 호환 스토리지" ;;
  esac
  case "${NGINX_OPT:-$(env_get CMS_NGINX_ENABLED)}" in
    false|0|no|NO) nginx_label="사용 안 함" ;;
    *) nginx_label="사용" ;;
  esac
  case "${DB_HA_OPT:-$(env_get CMS_DB_HA_ENABLED)}" in
    true|1|yes|YES) dbha_label="이중화" ;;
    *) dbha_label="단일 데이터베이스" ;;
  esac
  brand_label="${BRAND_NAME_OPT:-$(env_get CMS_BRAND_NAME)}"
  [ -n "$brand_label" ] || brand_label="SUNSET CMS (기본)"
  printf '\n============================================================\n'
  printf '  설치 선택 요약\n'
  printf '============================================================\n'
  printf '  기존 데이터 처리 : %s\n' "$reset_label"
  printf '  검색 방식        : %s\n' "$search_label"
  printf '  Redis 캐시       : %s\n' "$redis_label"
  printf '  파일 저장 위치   : %s\n' "$storage_label"
  printf '  nginx 앞단       : %s\n' "$nginx_label"
  printf '  데이터베이스     : %s\n' "$dbha_label"
  printf '  공개 화면 이름   : %s\n' "$brand_label"
  printf '============================================================\n'
}
print_install_selection_summary
[ "$DRY_RUN" = "1" ] && info "드라이런 모드: 실제 설치/변경 없이 단계와 삭제 계획만 출력합니다."

# ---------------------------------------------------------------- Podman 설치
detect_pm() {
  local pm
  for pm in apt-get dnf yum pacman zypper; do
    if command -v "$pm" >/dev/null 2>&1; then echo "$pm"; return 0; fi
  done
  return 1
}

SUDO=""
if [ "$(id -u)" -ne 0 ]; then
  if command -v sudo >/dev/null 2>&1; then
    SUDO="sudo"
  fi
fi

pkg_install() { # pkg_install <패키지 관리자> <패키지...>
  local pm="$1"; shift
  if [ -z "$SUDO" ] && [ "$(id -u)" -ne 0 ]; then
    die 3 "패키지 설치에는 관리자 권한이 필요합니다. sudo를 설치하거나 root로 실행하세요. 수동 설치: $pm 로 $* 설치 후 다시 실행"
  fi
  [ -n "$SUDO" ] && info "관리자 비밀번호를 물어볼 수 있습니다(sudo)."
  case "$pm" in
    apt-get) run $SUDO apt-get update && run $SUDO apt-get install -y "$@" ;;
    dnf)     run $SUDO dnf install -y "$@" ;;
    yum)     run $SUDO yum install -y "$@" ;;
    pacman)  run $SUDO pacman -Sy --noconfirm "$@" ;;
    zypper)  run $SUDO zypper --non-interactive install "$@" ;;
    *)       return 1 ;;
  esac
}

step "1/9 Podman 확인"
PM="$(detect_pm || true)"
if command -v podman >/dev/null 2>&1; then
  info "Podman 이미 설치됨: $(podman --version 2>/dev/null || echo 버전 확인 불가)"
else
  if [ -z "$PM" ]; then
    die 3 "지원하는 패키지 관리자(apt/dnf/yum/pacman/zypper)를 찾지 못했습니다. 배포판 안내에 따라 Podman 4 이상을 직접 설치한 뒤 다시 실행하세요: https://podman.io/docs/installation"
  fi
  info "Podman이 없어 $PM 로 설치합니다."
  if ! pkg_install "$PM" podman; then
    die 3 "Podman 설치에 실패했습니다. 위 패키지 관리자 오류를 확인하고, 네트워크/저장소 설정을 고친 뒤 다시 실행하세요."
  fi
  if [ "$DRY_RUN" != "1" ] && ! command -v podman >/dev/null 2>&1; then
    die 3 "설치 후에도 podman 명령을 찾을 수 없습니다. 새 터미널을 열어 PATH를 확인한 뒤 다시 실행하세요."
  fi
fi

# ------------------------------------------------------- compose 제공자 확인
step "2/9 compose 제공자 확인"
COMPOSE=()
if [ "$DRY_RUN" = "1" ] && ! command -v podman >/dev/null 2>&1; then
  info "[dry-run] podman compose 또는 podman-compose 사용 가능 여부를 확인합니다."
  COMPOSE=(podman compose)
elif podman compose version >/dev/null 2>&1; then
  COMPOSE=(podman compose)
  info "podman compose 사용: $(podman compose version 2>/dev/null | head -1)"
elif command -v podman-compose >/dev/null 2>&1; then
  COMPOSE=(podman-compose)
  info "podman-compose 사용: $(podman-compose --version 2>/dev/null | head -1)"
else
  info "compose 제공자가 없어 podman-compose 설치를 시도합니다."
  installed=0
  if [ -n "$PM" ] && pkg_install "$PM" podman-compose; then
    installed=1
  fi
  if [ "$DRY_RUN" = "1" ]; then
    COMPOSE=(podman compose)
  elif [ "$installed" = "1" ] && command -v podman-compose >/dev/null 2>&1; then
    COMPOSE=(podman-compose)
  elif podman compose version >/dev/null 2>&1; then
    COMPOSE=(podman compose)
  else
    die 4 "compose 제공자를 준비하지 못했습니다. 다음 중 하나를 설치한 뒤 다시 실행하세요: (1) 배포판 패키지 podman-compose, (2) pipx install podman-compose, (3) docker-compose 바이너리. 'podman compose version' 이 동작하면 됩니다."
  fi
fi
# podman compose는 외부 docker-compose를 실행하고, 그쪽은 Podman의 Docker
# API 소켓(podman.sock)으로 접속한다. 소켓이 꺼져 있으면 버전 확인은
# 통과하는데 pull/up에서야 "failed to connect to the docker API at
# unix://.../podman.sock"으로 실패한다. 빌드 전에 소켓을 켜고
# DOCKER_HOST를 명시해, 긴 빌드 뒤에 실패하지 않게 한다.
podman_socket_ready() { # podman_socket_ready <소켓 경로>
  [ -S "$1" ]
}
wait_podman_socket() { # wait_podman_socket <소켓 경로> : 최대 약 5초 대기
  local tries=0
  while [ "$tries" -lt 10 ]; do
    podman_socket_ready "$1" && return 0
    tries=$((tries + 1))
    sleep 0.5
  done
  podman_socket_ready "$1"
}
ensure_compose_socket() {
  [ "${COMPOSE[*]}" = "podman compose" ] || return 0
  local sock=""
  case "${DOCKER_HOST:-}" in
    unix://*) sock="${DOCKER_HOST#unix://}" ;;
    "")
      if [ "$(id -u)" -eq 0 ]; then
        sock="/run/podman/podman.sock"
      else
        sock="${XDG_RUNTIME_DIR:-/run/user/$(id -u)}/podman/podman.sock"
      fi
      ;;
    *) return 0 ;; # tcp:// 등 사용자가 지정한 연결은 그대로 둔다
  esac
  if podman_socket_ready "$sock"; then
    export DOCKER_HOST="unix://$sock"
    return 0
  fi
  if [ "$DRY_RUN" = "1" ]; then
    info "[dry-run] Podman API 소켓($sock)이 없으면 켜고 DOCKER_HOST를 지정합니다."
    return 0
  fi
  info "Podman API 소켓이 꺼져 있어 켭니다: $sock (compose 제공자가 이 소켓으로 접속합니다)"
  if command -v systemctl >/dev/null 2>&1; then
    if [ "$(id -u)" -eq 0 ]; then
      systemctl enable --now podman.socket >/dev/null 2>&1 || true
    else
      systemctl --user enable --now podman.socket >/dev/null 2>&1 || true
    fi
  fi
  if ! wait_podman_socket "$sock"; then
    # systemd가 없는 환경(WSL 등)에서는 API 서비스를 직접 띄운다.
    mkdir -p "$(dirname "$sock")" 2>/dev/null || true
    nohup podman system service --time=0 "unix://$sock" >/dev/null 2>&1 &
    wait_podman_socket "$sock" || true
  fi
  if podman_socket_ready "$sock"; then
    export DOCKER_HOST="unix://$sock"
    info "Podman API 소켓 준비 완료: $sock"
    return 0
  fi
  if command -v podman-compose >/dev/null 2>&1; then
    warn "Podman API 소켓을 켜지 못해 소켓이 필요 없는 podman-compose로 바꿉니다."
    COMPOSE=(podman-compose)
    info "podman-compose 사용: $(podman-compose --version 2>/dev/null | head -1)"
    return 0
  fi
  die 4 "Podman API 소켓($sock)을 켜지 못해 compose 제공자가 접속할 수 없습니다. 기존 데이터는 삭제하지 않았습니다. 다음을 실행한 뒤 다시 설치하세요: systemctl --user enable --now podman.socket (root 실행이면 systemctl enable --now podman.socket). 또는 podman-compose를 설치하세요."
}
ensure_compose_socket
COMPOSE_CMD=("${COMPOSE[@]}" -f "$COMPOSE_FILE" --env-file "$ENV_FILE")

# Elasticsearch용 커널 설정 (Linux 호스트 직접 실행 시). PostgreSQL 검색을
# 명시한 설치에서는 건너뛴다.
if [ "${SEARCH_ENGINE_OPT:-}" != "postgres" ] && [ "${SEARCH_ENGINE_OPT:-}" != "postgresql" ] && [ -r /proc/sys/vm/max_map_count ]; then
  MMC="$(cat /proc/sys/vm/max_map_count)"
  if [ "$MMC" -lt 262144 ] 2>/dev/null; then
    info "vm.max_map_count=$MMC (Elasticsearch는 262144 이상 필요). 설정을 시도합니다."
    if [ -n "$SUDO" ] || [ "$(id -u)" -eq 0 ]; then
      run $SUDO sysctl -w vm.max_map_count=262144 >/dev/null 2>&1 \
        || warn "sysctl 설정에 실패했습니다. 수동 실행: sudo sysctl -w vm.max_map_count=262144 (영구 적용은 /etc/sysctl.d/ 에 추가)"
    else
      warn "관리자 권한이 없어 vm.max_map_count를 바꾸지 못했습니다. 수동 실행: sudo sysctl -w vm.max_map_count=262144"
    fi
  fi
fi

# ----------------------------------------------------------- 기존 상태 감지
volume_desc() {
  case "$1" in
    postgres-data) echo "PostgreSQL 데이터" ;;
    redis-data)    echo "Redis 데이터" ;;
    es-data)       echo "Elasticsearch 데이터" ;;
    minio-data)    echo "파일 스토리지(Silo) 데이터" ;;
    postgres-replica-data) echo "PostgreSQL 복제본 데이터" ;;
    cms-storage)   echo "물리 디렉토리 자산 스토리지" ;;
    *)             echo "데이터" ;;
  esac
}
existing_volume_names() { # 존재하는 볼륨 이름 목록(줄 단위)
  command -v podman >/dev/null 2>&1 || return 0
  local base name
  for base in $VOLUME_BASES; do
    for name in "sunset-cms_$base" "sunset-cms-$base"; do
      if podman volume exists "$name" >/dev/null 2>&1; then
        echo "$name"
      fi
    done
  done
}
existing_container_names() {
  command -v podman >/dev/null 2>&1 || return 0
  podman ps -a --format '{{.Names}}' 2>/dev/null | grep -E '^sunset-cms[-_]' || true
}

HAS_EXISTING=0
EXISTING_ITEMS=""
detect_existing() {
  HAS_EXISTING=0
  EXISTING_ITEMS=""
  local name base
  while IFS= read -r name; do
    [ -n "$name" ] || continue
    HAS_EXISTING=1
    EXISTING_ITEMS="${EXISTING_ITEMS}컨테이너: $name
"
  done <<EOF
$(existing_container_names)
EOF
  while IFS= read -r name; do
    [ -n "$name" ] || continue
    HAS_EXISTING=1
    base="${name#sunset-cms_}"; base="${base#sunset-cms-}"
    EXISTING_ITEMS="${EXISTING_ITEMS}볼륨: $name ($(volume_desc "$base"))
"
  done <<EOF
$(existing_volume_names)
EOF
  if [ -f "$ENV_FILE" ]; then
    HAS_EXISTING=1
    EXISTING_ITEMS="${EXISTING_ITEMS}비밀값 파일: $ENV_FILE
"
  fi
  if [ -f "$ADMIN_FILE" ]; then
    HAS_EXISTING=1
    EXISTING_ITEMS="${EXISTING_ITEMS}최초 관리자 파일: $ADMIN_FILE
"
  fi
}
print_existing_items() {
  printf '%s' "$EXISTING_ITEMS" | while IFS= read -r line; do
    [ -n "$line" ] && info "- $line"
  done
}
detect_existing
if [ "$HAS_EXISTING" = "1" ]; then
  info "기존 SUNSET CMS 상태를 발견했습니다:"
  print_existing_items
else
  info "기존 SUNSET CMS 상태가 없습니다(최초 설치). Y/N과 무관하게 새로 생성합니다."
fi
# 기존 데이터 처리 확정: 지정이 없으면 대화형에서 Y/N을 묻고(기본 N),
# 비대화형이면 데이터를 지우지 않는 N으로 동작한다.
if [ -z "$RESET_DATA" ]; then
  if [ "$HAS_EXISTING" = "1" ] && [ "$DRY_RUN" != "1" ] && [ -t 0 ]; then
    printf '\n기존 데이터를 지우고 전체 설치하시겠습니까?\n'
    printf '  Y = 위 항목을 모두 삭제하고 전체 설치 (복구 불가)\n'
    printf '  N = 기존 데이터 유지, 갱신된 소스만 빌드·배포 (기본값)\n'
    ask_y_or_n N
    RESET_DATA="$ASK_RESULT"
  else
    RESET_DATA="N"
  fi
fi
if [ "$HAS_EXISTING" = "1" ] && [ "$RESET_DATA" = "Y" ]; then
  info "기존 데이터 처리: Y (모두 삭제하고 전체 설치)"
elif [ "$HAS_EXISTING" = "1" ]; then
  info "기존 데이터 처리: N (유지하고 갱신된 소스만 빌드·배포, 없는 것만 생성)"
fi

# ------------------------------------------------- 빌드용 env (기존 값 보존)
# compose는 빌드/종료 시에도 필수 변수 보간을 요구한다. 기존 .env가
# 완전하면 그대로 쓰고, 없거나 비어 있으면 빌드 전용 임시 파일에
# 자리표시자 값을 넣어 쓴다. 비밀값은 이미지에 들어가지 않으므로 안전하고,
# 빌드가 실패해도 기존 .env와 볼륨 쌍은 깨지지 않는다.
declare -A PRESERVED=()
collect_preserved() {
  PRESERVED=()
  local key value
  for key in $PRESERVE_KEYS; do
    value="$(env_get "$key")"
    [ -n "$value" ] || continue
    # 관리자 아이디는 새 .env와 빌드용 env에 그대로 기록되므로, 기록 전에
    # 서식을 검증한다. 잘못된 값(공백·따옴표·# 등)은 .env 파싱과 관리자
    # 확인을 깨뜨릴 수 있어, 기존 데이터를 건드리지 않고 중단한다.
    if [ "$key" = "CMS_BOOTSTRAP_ADMIN_USERID" ] \
       && ! [[ "$value" =~ ^[A-Za-z0-9._@-]{1,50}$ ]]; then
      die 5 "관리자 아이디(CMS_BOOTSTRAP_ADMIN_USERID) 서식이 올바르지 않습니다: $value (영문·숫자·.·_·@·- 만으로 1~50자). $ENV_FILE 의 값을 고친 뒤 다시 실행하세요. 기존 데이터는 삭제하지 않았습니다."
    fi
    case " $NUMERIC_KEYS " in
      *" $key "*)
        case "$value" in
          *[!0-9]*)
            warn "$key 값이 숫자가 아니라 보존하지 않습니다: $value"
            continue
            ;;
        esac
        ;;
    esac
    PRESERVED["$key"]="$value"
  done
}
collect_preserved

# ------------------------------------------- 검색 엔진·Redis·DB 이중화 선택
# 우선순위: 명령행 옵션/환경변수 > 기존 .env 보존값 > 대화형 질문 > 기본값
# (검색 Elasticsearch, Redis 사용, DB 단일).
SEARCH_ENGINE="${SEARCH_ENGINE_OPT:-${PRESERVED[CMS_SEARCH_ENGINE]:-}}"
REDIS_ENABLED="${REDIS_OPT:-${PRESERVED[CMS_REDIS_ENABLED]:-}}"
DB_HA_ENABLED="${DB_HA_OPT:-${PRESERVED[CMS_DB_HA_ENABLED]:-}}"
STORAGE_TYPE="${STORAGE_OPT:-${PRESERVED[CMS_STORAGE_TYPE]:-}}"
NGINX_ENABLED="${NGINX_OPT:-${PRESERVED[CMS_NGINX_ENABLED]:-}}"
if [ "$DRY_RUN" != "1" ] && [ "$ASSUME_YES" != "1" ] && [ -t 0 ]; then
  if [ -z "$SEARCH_ENGINE" ]; then
    printf '\n[설정] 검색 방식\n  1  Elasticsearch [기본값·권장]\n  2  PostgreSQL (가볍게 시작)\n'
    ask_1_or_2
    case "$ASK_RESULT" in 2) SEARCH_ENGINE="postgres" ;; *) SEARCH_ENGINE="elasticsearch" ;; esac
  fi
  if [ -z "$REDIS_ENABLED" ]; then
    printf '\n[설정] Redis 캐시\n  Y  사용 [기본값·권장]\n  N  사용 안 함\n'
    ask_y_or_n Y
    case "$ASK_RESULT" in N) REDIS_ENABLED="false" ;; *) REDIS_ENABLED="true" ;; esac
  fi
  if [ -z "$STORAGE_TYPE" ]; then
    printf '\n[설정] 이미지·첨부 파일 저장 위치\n  1  S3 호환 스토리지 [기본값·권장]\n  2  서버 폴더\n'
    ask_1_or_2
    case "$ASK_RESULT" in 2) STORAGE_TYPE="server" ;; *) STORAGE_TYPE="cloud" ;; esac
  fi
  if [ -z "$NGINX_ENABLED" ]; then
    printf '\n[설정] 공개 사이트 앞단 nginx\n  Y  사용 [기본값·권장]\n  N  사용 안 함\n'
    ask_y_or_n Y
    case "$ASK_RESULT" in N) NGINX_ENABLED="false" ;; *) NGINX_ENABLED="true" ;; esac
  fi
  if [ -z "$DB_HA_ENABLED" ]; then
    printf '\n[설정] 데이터베이스 이중화\n  N  단일 데이터베이스 [기본값]\n  Y  이중화 (대용량 사이트용)\n'
    ask_y_or_n N
    case "$ASK_RESULT" in Y) DB_HA_ENABLED="true" ;; *) DB_HA_ENABLED="false" ;; esac
  fi
fi
case "$(printf '%s' "${SEARCH_ENGINE:-elasticsearch}" | tr '[:upper:]' '[:lower:]')" in
  elasticsearch|es) SEARCH_ENGINE="elasticsearch" ;;
  postgres|postgresql) SEARCH_ENGINE="postgres" ;;
  *) die 2 "검색 엔진 값이 올바르지 않습니다: $SEARCH_ENGINE (elasticsearch 또는 postgres)" ;;
esac
case "$(printf '%s' "${REDIS_ENABLED:-true}" | tr '[:upper:]' '[:lower:]')" in
  true|1|yes) REDIS_ENABLED="true" ;;
  false|0|no) REDIS_ENABLED="false" ;;
  *) die 2 "Redis 사용 여부 값이 올바르지 않습니다: $REDIS_ENABLED (true 또는 false)" ;;
esac
case "$(printf '%s' "${DB_HA_ENABLED:-false}" | tr '[:upper:]' '[:lower:]')" in
  true|1|yes) DB_HA_ENABLED="true" ;;
  false|0|no) DB_HA_ENABLED="false" ;;
  *) die 2 "DB 이중화 여부 값이 올바르지 않습니다: $DB_HA_ENABLED (true 또는 false)" ;;
esac
case "$(printf '%s' "${STORAGE_TYPE:-cloud}" | tr '[:upper:]' '[:lower:]')" in
  cloud|s3|minio|silo) STORAGE_TYPE="cloud" ;;
  server|directory|local|disk) STORAGE_TYPE="server" ;;
  *) die 2 "스토리지 값이 올바르지 않습니다: $STORAGE_TYPE (cloud 또는 server)" ;;
esac
case "$(printf '%s' "${NGINX_ENABLED:-true}" | tr '[:upper:]' '[:lower:]')" in
  true|1|yes) NGINX_ENABLED="true" ;;
  false|0|no) NGINX_ENABLED="false" ;;
  *) die 2 "nginx 사용 여부 값이 올바르지 않습니다: $NGINX_ENABLED (true 또는 false)" ;;
esac
COMPOSE_PROFILES=""
[ "$REDIS_ENABLED" = "true" ] && COMPOSE_PROFILES="redis"
[ "$SEARCH_ENGINE" = "elasticsearch" ] && COMPOSE_PROFILES="${COMPOSE_PROFILES:+$COMPOSE_PROFILES,}search"
[ "$STORAGE_TYPE" = "cloud" ] && COMPOSE_PROFILES="${COMPOSE_PROFILES:+$COMPOSE_PROFILES,}storage"
[ "$NGINX_ENABLED" = "true" ] && COMPOSE_PROFILES="${COMPOSE_PROFILES:+$COMPOSE_PROFILES,}nginx"
export COMPOSE_PROFILES
# podman-compose는 COMPOSE_PROFILES 환경변수를 읽지 않으므로 --profile로도 켠다.
COMPOSE_PROFILE_ARGS=()
for profile in ${COMPOSE_PROFILES//,/ }; do
  COMPOSE_PROFILE_ARGS+=(--profile "$profile")
done
PRESERVED[CMS_SEARCH_ENGINE]="$SEARCH_ENGINE"
PRESERVED[CMS_REDIS_ENABLED]="$REDIS_ENABLED"
PRESERVED[CMS_DB_HA_ENABLED]="$DB_HA_ENABLED"
if [ "$BRAND_NAME_SPECIFIED" = "1" ]; then
  PRESERVED[CMS_BRAND_NAME]="$BRAND_NAME_OPT"
elif [ -z "${PRESERVED[CMS_BRAND_NAME]:-}" ]; then
  PRESERVED[CMS_BRAND_NAME]="SUNSET CMS"
fi
[ "$BRAND_LOGO_SPECIFIED" = "1" ] && PRESERVED[CMS_BRAND_LOGO_URL]="$BRAND_LOGO_OPT"
[ "$BRAND_FAVICON_SPECIFIED" = "1" ] && PRESERVED[CMS_BRAND_FAVICON_URL]="$BRAND_FAVICON_OPT"
info "브랜딩: ${PRESERVED[CMS_BRAND_NAME]:-SUNSET CMS(기본)} (공개 화면 헤더·푸터·제목·파비콘에만 적용)"
PRESERVED[CMS_STORAGE_TYPE]="$STORAGE_TYPE"
PRESERVED[CMS_NGINX_ENABLED]="$NGINX_ENABLED"
PRESERVED[COMPOSE_PROFILES]="$COMPOSE_PROFILES"
info "설치 구성: 검색 엔진=$SEARCH_ENGINE, Redis=$REDIS_ENABLED, 스토리지=$STORAGE_TYPE, nginx=$NGINX_ENABLED, DB 이중화=$DB_HA_ENABLED (compose 프로파일: ${COMPOSE_PROFILES:-없음})"
if [ "$SEARCH_ENGINE" = "postgres" ]; then
  info "Elasticsearch 컨테이너를 띄우지 않고 PostgreSQL 직접 검색으로 동작합니다."
fi
if [ "$REDIS_ENABLED" = "false" ]; then
  info "Redis 컨테이너를 띄우지 않고 캐시 없이 동작합니다(세션은 DB 저장)."
fi
if [ "$STORAGE_TYPE" = "server" ]; then
  info "Silo 컨테이너를 띄우지 않고 공유 볼륨의 물리 디렉토리를 자산 저장소로 씁니다."
fi
if [ "$NGINX_ENABLED" = "false" ]; then
  info "nginx 컨테이너를 띄우지 않고 fe-publish가 공개 포트를 직접 받습니다."
fi

env_is_complete() {
  [ -f "$ENV_FILE" ] || return 1
  local key
  for key in $REQUIRED_KEYS; do
    [ -n "$(env_get "$key")" ] || return 1
  done
  return 0
}
BUILD_ENV_FILE="$ENV_FILE"
BUILD_ENV_TMP=""
trap 'if [ -n "$BUILD_ENV_TMP" ]; then rm -f "$BUILD_ENV_TMP"; fi' EXIT
if ! env_is_complete; then
  if [ "$DRY_RUN" = "1" ]; then
    info "[dry-run] 기존 $ENV_FILE 가 없거나 비어 있어 빌드 전용 임시 env(자리표시자 값)를 사용합니다."
  else
    BUILD_ENV_TMP="$(mktemp)" || die 5 "빌드용 임시 env 파일을 만들지 못했습니다."
    chmod 600 "$BUILD_ENV_TMP" || true
    {
      for key in $REQUIRED_KEYS; do
        echo "$key=install-build-placeholder"
      done
      for key in "${!PRESERVED[@]}"; do
        echo "$key=$(env_format_value "${PRESERVED[$key]}")"
      done
    } > "$BUILD_ENV_TMP" || die 5 "빌드용 임시 env 파일을 쓰지 못했습니다."
    BUILD_ENV_FILE="$BUILD_ENV_TMP"
  fi
fi
COMPOSE_BUILD_CMD=("${COMPOSE[@]}" -f "$COMPOSE_FILE" --env-file "$BUILD_ENV_FILE")
COMPOSE_OVERRIDE_FILES=()
[ "$DB_HA_ENABLED" = "true" ] && COMPOSE_OVERRIDE_FILES+=(-f "deploy/compose/compose.ha.yaml")
[ "$STORAGE_TYPE" = "server" ] && COMPOSE_OVERRIDE_FILES+=(-f "deploy/compose/compose.storage-server.yaml")
[ "$NGINX_ENABLED" = "false" ] && COMPOSE_OVERRIDE_FILES+=(-f "deploy/compose/compose.no-nginx.yaml")
if [ "${#COMPOSE_OVERRIDE_FILES[@]}" -gt 0 ]; then
  COMPOSE_BUILD_CMD+=("${COMPOSE_OVERRIDE_FILES[@]}")
  COMPOSE_CMD=("${COMPOSE[@]}" -f "$COMPOSE_FILE" "${COMPOSE_OVERRIDE_FILES[@]}" --env-file "$ENV_FILE")
  info "추가 compose 구성: ${COMPOSE_OVERRIDE_FILES[*]}"
fi
COMPOSE_CMD+=("${COMPOSE_PROFILE_ARGS[@]}")
COMPOSE_BUILD_CMD+=("${COMPOSE_PROFILE_ARGS[@]}")

# ------------------------------------------------------------ 사전점검
# 삭제·빌드 전에 자원 부족을 먼저 알린다(삭제 후 실패 방지).
step "3/9 사전점검 (디스크·메모리·포트)"
avail_kb="$(df -Pk . 2>/dev/null | awk 'NR==2{print $4}')"
if [ -n "$avail_kb" ] && [ "$avail_kb" -lt 10485760 ]; then
  die 6 "디스크 여유 공간이 10GB 미만입니다(현재 약 $((avail_kb / 1048576))GB). 공간을 확보한 뒤 다시 실행하세요. 기존 데이터는 삭제하지 않았습니다."
fi
mem_kb="$(awk '/MemTotal/{print $2}' /proc/meminfo 2>/dev/null)"
if [ "$SEARCH_ENGINE" = "elasticsearch" ] && [ -n "$mem_kb" ] && [ "$mem_kb" -lt 8388608 ]; then
  warn "메모리가 8GB 미만입니다(약 $((mem_kb / 1048576))GB). Elasticsearch 포함 스택이 느리거나 기동에 실패할 수 있습니다. 가벼운 설치는 --search-engine=postgres 를 쓰세요."
fi
for port_key in FE_PUBLISH_PORT FE_AUTHOR_PORT API_AUTHOR_PORT API_PUBLISH_PORT; do
  case "$port_key" in
    FE_PUBLISH_PORT) default_port=3000 ;; FE_AUTHOR_PORT) default_port=3001 ;;
    API_AUTHOR_PORT) default_port=8081 ;; *) default_port=8082 ;;
  esac
  check_port="${PRESERVED[$port_key]:-$default_port}"
  if command -v ss >/dev/null 2>&1 && grep -q ":$check_port " < <(ss -ltn 2>/dev/null); then
    if [ "$HAS_EXISTING" != "1" ]; then
      warn "포트 $check_port 가 이미 사용 중입니다. 다른 프로그램이 쓰고 있으면 기동이 실패합니다($port_key 변경 또는 해당 프로그램 종료)."
    fi
  fi
done
# Elasticsearch vm.max_map_count: 현재 값 설정 + 재부팅 후에도 유지 시도
if [ "$SEARCH_ENGINE" = "elasticsearch" ] && [ "$DRY_RUN" != "1" ] && [ -r /proc/sys/vm/max_map_count ]; then
  current_map="$(cat /proc/sys/vm/max_map_count)"
  if [ "$current_map" -lt 262144 ]; then
    if sysctl -w vm.max_map_count=262144 >/dev/null 2>&1 || sudo -n sysctl -w vm.max_map_count=262144 >/dev/null 2>&1; then
      info "vm.max_map_count를 262144로 설정했습니다."
      if [ -w /etc/sysctl.d ] || sudo -n true 2>/dev/null; then
        if echo 'vm.max_map_count=262144' | sudo -n tee /etc/sysctl.d/99-sunset-cms.conf >/dev/null 2>&1; then
          info "재부팅 후에도 유지되도록 /etc/sysctl.d/99-sunset-cms.conf 에 기록했습니다."
        else
          warn "vm.max_map_count 영구 기록에 실패했습니다. 재부팅 후에는 sudo sysctl -w vm.max_map_count=262144 를 다시 실행하세요."
        fi
      else
        warn "재부팅 후에는 vm.max_map_count가 초기화됩니다. 영구 적용: echo 'vm.max_map_count=262144' | sudo tee /etc/sysctl.d/99-sunset-cms.conf"
      fi
    else
      warn "vm.max_map_count($current_map)가 낮아 Elasticsearch 기동이 실패할 수 있습니다. 실행: sudo sysctl -w vm.max_map_count=262144"
    fi
  fi
fi

# ------------------------------------------------------------ 이미지 빌드
step "4/9 이미지 빌드 (기존 데이터는 아직 삭제하지 않습니다)"
SERVICE_LIST="postgres"
[ "$REDIS_ENABLED" = "true" ] && SERVICE_LIST="$SERVICE_LIST, redis"
[ "$SEARCH_ENGINE" = "elasticsearch" ] && SERVICE_LIST="$SERVICE_LIST, elasticsearch"
[ "$DB_HA_ENABLED" = "true" ] && SERVICE_LIST="$SERVICE_LIST, postgres-replica, db-proxy"
[ "$STORAGE_TYPE" = "cloud" ] && SERVICE_LIST="$SERVICE_LIST, minio(Silo)"
SERVICE_LIST="$SERVICE_LIST, api-author, api-publish, worker, fe-author, fe-publish"
[ "$NGINX_ENABLED" = "true" ] && SERVICE_LIST="$SERVICE_LIST, publish-proxy(nginx)"
info "서비스: $SERVICE_LIST"
# 이미지 빌드는 compose 제공자에 맡기지 않고 podman build로 직접 한다.
# podman-compose 일부 버전은 compose.yaml의 build.dockerfile 경로를
# 해석하지 못해 "no Containerfile or Dockerfile specified"로 실패한다.
IMAGE_TAG="${PRESERVED[IMAGE_TAG]:-latest}"
build_image() {
  local file="$1" tag="$2"; shift 2
  info "이미지 빌드: $tag"
  local args=(build -f "$file" -t "$tag")
  local a
  for a in "$@"; do args+=(--build-arg "$a"); done
  args+=(.)
  if ! run podman "${args[@]}"; then
    die 6 "이미지 빌드에 실패했습니다($tag). 기존 데이터는 삭제하지 않았습니다. 위 오류를 확인하고 다시 실행하세요."
  fi
}
build_image deploy/container/Containerfile.backend "localhost/sunset-cms-api-author:$IMAGE_TAG" MODULE=cms-api-author PORT=8081
build_image deploy/container/Containerfile.backend "localhost/sunset-cms-api-publish:$IMAGE_TAG" MODULE=cms-api-publish PORT=8082
build_image deploy/container/Containerfile.backend "localhost/sunset-cms-worker:$IMAGE_TAG" MODULE=cms-worker PORT=8093
build_image deploy/container/Containerfile.frontend "localhost/sunset-cms-fe-author:$IMAGE_TAG" APP=cms-author PORT=3001
build_image deploy/container/Containerfile.frontend "localhost/sunset-cms-fe-publish:$IMAGE_TAG" APP=cms-publish PORT=3000
if [ "$NGINX_ENABLED" = "true" ]; then
  build_image deploy/container/Containerfile.nginx "localhost/sunset-cms-publish-proxy:$IMAGE_TAG"
fi
PULL_SERVICES=(postgres)
[ "$STORAGE_TYPE" = "cloud" ] && PULL_SERVICES+=(minio)
[ "$REDIS_ENABLED" = "true" ] && PULL_SERVICES+=(redis)
[ "$SEARCH_ENGINE" = "elasticsearch" ] && PULL_SERVICES+=(elasticsearch)
[ "$DB_HA_ENABLED" = "true" ] && PULL_SERVICES+=(postgres-replica db-proxy)
if ! run "${COMPOSE_BUILD_CMD[@]}" pull "${PULL_SERVICES[@]}"; then
  die 6 "인프라 이미지 준비(pull)에 실패했습니다. 기존 데이터는 삭제하지 않았습니다. 위 오류에서 네트워크 문제인지 Podman API 소켓(podman.sock) 접속 문제인지 확인하고 다시 실행하세요. 소켓 문제면 systemctl --user enable --now podman.socket 실행 후 다시 시도하세요."
fi

# ---------------------------------------------------------- 기존 데이터 처리
step "5/9 기존 데이터 처리 (선택: $RESET_DATA)"
if [ "$HAS_EXISTING" != "1" ]; then
  info "기존 데이터가 없습니다. Y/N과 무관하게 새로 생성합니다."
elif [ "$RESET_DATA" = "N" ]; then
  if [ "$DRY_RUN" = "1" ]; then
    info "[dry-run] N: 기존 데이터를 유지합니다. 삭제 계획 없음:"
    print_existing_items
    info "[dry-run] 갱신된 소스 이미지를 빌드해 배포하고, 없는 것만 생성합니다."
    info "[dry-run] $ENV_FILE 가 없거나 비어 있는 키만 새로 채우고, 기존 비밀값은 유지합니다."
  else
    info "N: 기존 데이터를 유지하고 갱신된 소스만 배포합니다:"
    print_existing_items
  fi
elif [ "$DRY_RUN" = "1" ]; then
  info "[dry-run] Y: 삭제 계획(실제로는 아무것도 지우지 않음):"
  print_existing_items
  info "[dry-run] ${COMPOSE[*]} -f $COMPOSE_FILE down -v --remove-orphans 로 컨테이너·볼륨 삭제"
  info "[dry-run] 남은 컨테이너/볼륨이 있으면 개별 삭제하고, 그래도 남으면 새 비밀값 생성 전에 중단"
  info "[dry-run] $ENV_FILE 와 $ADMIN_FILE 삭제 후 비밀값 전부 재생성"
  if [ "${#PRESERVED[@]}" -gt 0 ]; then
    info "[dry-run] 보존되는 설정: ${!PRESERVED[*]}"
  fi
else
  info "Y: 아래 항목을 모두 삭제하고 전체 설치합니다:"
  print_existing_items
  if ! "${COMPOSE_BUILD_CMD[@]}" down -v --remove-orphans; then
    # rootless netns 권한 오류 등으로 down이 실패해도 수동 정리를 요구하지 않는다.
    # 컨테이너 강제 제거 -> 프로젝트 네트워크 정리 -> 볼륨 개별 삭제 -> down 재시도 순으로 자동 복구한다.
    warn "기존 스택 종료(down)에 실패했습니다. 컨테이너·네트워크·볼륨을 직접 정리해 자동 복구합니다."
    while IFS= read -r name; do
      [ -n "$name" ] || continue
      info "컨테이너 강제 제거: $name"
      podman rm -f "$name" >/dev/null 2>&1 || true
    done <<EOF2
$(existing_container_names)
EOF2
    if command -v podman >/dev/null 2>&1; then
      for net in $(podman network ls --format '{{.Name}}' 2>/dev/null | grep -E '^sunset-cms[-_]' || true); do
        info "네트워크 정리: $net"
        podman network rm -f "$net" >/dev/null 2>&1 || podman network rm "$net" >/dev/null 2>&1 || true
      done
      podman network prune -f >/dev/null 2>&1 || true
    fi
    while IFS= read -r name; do
      [ -n "$name" ] || continue
      info "볼륨 개별 삭제: $name"
      podman volume rm -f "$name" >/dev/null 2>&1 || podman volume rm "$name" >/dev/null 2>&1 || true
    done <<EOF2
$(existing_volume_names)
EOF2
    if ! "${COMPOSE_BUILD_CMD[@]}" down -v --remove-orphans; then
      warn "down 재시도도 실패했습니다. 남은 항목을 아래에서 확인해 계속 진행할 수 있는지 판단합니다."
    fi
  fi
  # down -v 후에도 남은 프로젝트 컨테이너/볼륨은 개별 삭제한다.
  while IFS= read -r name; do
    [ -n "$name" ] || continue
    info "남은 컨테이너 삭제: $name"
    podman rm -f "$name" >/dev/null 2>&1 || true
  done <<EOF
$(existing_container_names)
EOF
  while IFS= read -r name; do
    [ -n "$name" ] || continue
    info "남은 볼륨 삭제: $name"
    podman volume rm "$name" >/dev/null 2>&1 || true
  done <<EOF
$(existing_volume_names)
EOF
  remaining_containers="$(existing_container_names)"
  remaining_volumes="$(existing_volume_names)"
  if [ -n "$remaining_containers" ] || [ -n "$remaining_volumes" ]; then
    [ -n "$remaining_containers" ] && warn "삭제되지 않은 컨테이너: $(printf '%s' "$remaining_containers" | tr '\n' ' ')"
    [ -n "$remaining_volumes" ] && warn "삭제되지 않은 볼륨: $(printf '%s' "$remaining_volumes" | tr '\n' ' ')"
    die 10 "자동 복구 후에도 기존 컨테이너/볼륨이 남아 있어 새 비밀값을 만들지 않고 중단합니다. $ENV_FILE 는 삭제하지 않았습니다. 원인: rootless 네트워크 네임스페이스 권한 문제로 컨테이너를 종료하지 못한 상태일 수 있습니다. 다음 행동: 로그아웃 후 다시 로그인하거나 재부팅한 뒤 install.sh를 다시 실행하세요. 그래도 같으면 위 경고에 적힌 컨테이너 이름을 포함해 문의하세요."
  fi
  rm -f "$ENV_FILE" "$ADMIN_FILE"
  if [ -f "$ENV_FILE" ] || [ -f "$ADMIN_FILE" ]; then
    die 10 "$ENV_FILE 또는 $ADMIN_FILE 를 삭제하지 못했습니다. 폴더 쓰기 권한을 확인하고 다시 실행하세요."
  fi
  info "기존 컨테이너·볼륨·비밀값 파일을 모두 삭제했습니다."
  if [ "${#PRESERVED[@]}" -gt 0 ]; then
    info "보존되는 설정: ${!PRESERVED[*]}"
  fi
fi

# ------------------------------------------------------------- 비밀값 / .env
step "6/9 비밀값과 $ENV_FILE 준비 (Y=전부 재생성, N=기존 유지·없는 것만 생성)"
if [ -f .gitignore ]; then
  if ! grep -qE '^\.env\*\r?$' .gitignore && ! grep -qE '^deploy/compose/\.env\r?$' .gitignore; then
    warn ".gitignore에 .env 차단 규칙이 없어 추가합니다."
    [ "$DRY_RUN" = "1" ] || printf '\n# install generated secrets\n.env*\n!.env.example\n!**/.env.example\n' >> .gitignore
  fi
  if ! grep -qE '^deploy/compose/initial-admin\.txt\r?$' .gitignore; then
    [ "$DRY_RUN" = "1" ] || printf 'deploy/compose/initial-admin.txt\n' >> .gitignore
  fi
fi

gen_hex() { # gen_hex <바이트 수>
  if command -v openssl >/dev/null 2>&1; then
    openssl rand -hex "$1"
  else
    head -c "$1" /dev/urandom | od -An -tx1 | tr -d ' \n'
    echo
  fi
}
gen_admin_password() {
  # 비밀번호 정책(12자 이상, 대/소문자·숫자·특수문자 포함) 충족 20자.
  # 특수문자는 .env 파싱에 안전한 '!'만 쓴다.
  local upper='ABCDEFGHJKLMNPQRSTUVWXYZ' lower='abcdefghijkmnpqrstuvwxyz'
  local digit='23456789' all='ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789'
  local pw="" n s
  for s in "$upper" "$lower" "$digit"; do
    n="$(od -An -tu1 -N1 /dev/urandom | tr -d ' ')"
    pw="$pw${s:$((n % ${#s})):1}"
  done
  pw="${pw}!"
  for _ in $(seq 1 16); do
    n="$(od -An -tu1 -N1 /dev/urandom | tr -d ' ')"
    pw="$pw${all:$((n % ${#all})):1}"
  done
  printf '%s\n' "$pw"
}
port_of() { # port_of <키> <기본값> : 보존값 또는 새 .env 값 또는 기본값
  local value="${PRESERVED[$1]:-}"
  [ -n "$value" ] || value="$(env_get "$1")"
  [ -n "$value" ] || value="$2"
  printf '%s' "$value"
}

NEW_ADMIN_PASSWORD=""
NEW_TEST_ACCOUNT_PASSWORD=""
ADMIN_USERID="${PRESERVED[CMS_BOOTSTRAP_ADMIN_USERID]:-admin}"
FE_AUTHOR_PORT="$(port_of FE_AUTHOR_PORT 3001)"
FE_PUBLISH_PORT="$(port_of FE_PUBLISH_PORT 3000)"
API_AUTHOR_PORT="$(port_of API_AUTHOR_PORT 8081)"
API_PUBLISH_PORT="$(port_of API_PUBLISH_PORT 8082)"
WORKER_PORT="$(port_of WORKER_PORT 8093)"
# N(유지 배포)인데 기존 .env가 있으면 비밀값을 유지하고, 선택한 설치
# 구성 키만 갱신하며, 비어 있는 필수 키와 관리자 파일만 새로 만든다.
KEEP_SECRETS=0
if [ "$RESET_DATA" = "N" ] && [ -f "$ENV_FILE" ]; then
  KEEP_SECRETS=1
fi
if [ "$DRY_RUN" = "1" ]; then
  if [ "$KEEP_SECRETS" = "1" ]; then
    info "[dry-run] N: 기존 $ENV_FILE 비밀값을 유지하고 설치 구성 키만 갱신합니다."
    info "[dry-run] 비어 있는 필수 키와 $ADMIN_FILE 가 없으면 그 부분만 새로 생성합니다."
  else
    info "[dry-run] $ENV_FILE 를 새로 만들고 비밀값 11키를 전부 자동 생성합니다(권한 600)."
    info "[dry-run] 최초 관리자 비밀번호도 새로 생성해 1회 표시하고 $ADMIN_FILE 에 저장합니다."
  fi
elif [ "$KEEP_SECRETS" = "1" ]; then
  umask 077
  # 설치 구성 선택값을 기존 .env에 반영한다(같은 키는 교체, 없으면 추가).
  for key in CMS_SEARCH_ENGINE CMS_REDIS_ENABLED CMS_DB_HA_ENABLED CMS_STORAGE_TYPE CMS_NGINX_ENABLED CMS_BRAND_NAME CMS_BRAND_LOGO_URL CMS_BRAND_FAVICON_URL COMPOSE_PROFILES; do
    # 빈 값도 기록한다: 전부 끈 구성의 COMPOSE_PROFILES= 와 브랜드
    # 지우기가 옛 값을 남기면 다음 기동에서 되살아난다.
    [ -n "${PRESERVED[$key]+x}" ] || continue
    value="${PRESERVED[$key]}"
    case "$value" in
      *$'\n'*|*$'\r'*) die 5 "$key 값에 줄바꿈이 있어 .env에 기록할 수 없습니다." ;;
    esac
    formatted="$(env_format_value "$value")"
    if grep -q "^$key=" "$ENV_FILE"; then
      # 브랜드명 등에 &, |, \ 가 있어도 sed 교체가 깨지지 않게 이스케이프한다.
      sed -i.bak "s|^$key=.*|$key=$(sed_escape_replacement "$formatted")|" "$ENV_FILE" && rm -f "$ENV_FILE.bak"
    else
      printf '%s=%s\n' "$key" "$formatted" >> "$ENV_FILE"
    fi
  done
  grep -q '^SPRING_PROFILES_ACTIVE=' "$ENV_FILE" || echo "SPRING_PROFILES_ACTIVE=local" >> "$ENV_FILE"
  grep -q '^CMS_TEST_ACCOUNTS_ENABLED=' "$ENV_FILE" || echo "CMS_TEST_ACCOUNTS_ENABLED=true" >> "$ENV_FILE"
  grep -q '^POSTGRES_USER=' "$ENV_FILE" || echo "POSTGRES_USER=cms_user" >> "$ENV_FILE"
  grep -q '^CMS_BOOTSTRAP_ADMIN_USERID=' "$ENV_FILE" || echo "CMS_BOOTSTRAP_ADMIN_USERID=$ADMIN_USERID" >> "$ENV_FILE"
  for key in $REQUIRED_KEYS; do
    [ -n "$(env_get "$key")" ] && continue
    case "$key" in
      MINIO_ROOT_USER) value="sunsetadmin" ;;
      CMS_BOOTSTRAP_ADMIN_PASSWORD|CMS_TEST_ACCOUNT_PASSWORD) value="$(gen_admin_password)" ;;
      *) value="$(gen_hex 32)" ;;
    esac
    [ -n "$value" ] || die 5 "비밀값 생성에 실패했습니다($key). openssl 설치 여부를 확인하세요."
    printf '%s=%s\n' "$key" "$value" >> "$ENV_FILE" || die 5 "$ENV_FILE 에 비밀값을 쓰지 못했습니다."
    warn "$key 가 비어 있어 새로 생성했습니다. 기존 볼륨이 있으면 해당 서비스 비밀번호와 다를 수 있습니다."
  done
  chmod 600 "$ENV_FILE" || warn "$ENV_FILE 권한을 600으로 바꾸지 못했습니다. 수동 실행: chmod 600 $ENV_FILE"
  NEW_ADMIN_PASSWORD="$(env_get CMS_BOOTSTRAP_ADMIN_PASSWORD)"
  NEW_TEST_ACCOUNT_PASSWORD="$(env_get CMS_TEST_ACCOUNT_PASSWORD)"
  if [ ! -f "$ADMIN_FILE" ]; then
    {
      echo "SUNSET CMS 최초 관리자 계정 (install 유지 배포에서 재생성)"
      echo "관리자 포털: http://localhost:$FE_AUTHOR_PORT"
      echo "공개 사이트: http://localhost:$FE_PUBLISH_PORT"
      echo "아이디: $ADMIN_USERID"
      echo "비밀번호: $NEW_ADMIN_PASSWORD"
      echo "주의: 기존 DB의 관리자 비밀번호를 이미 바꿨다면 위 값은 최초 비밀번호입니다."
      echo ""
      echo "권한별 테스트 계정 (로컬 설치 전용, 공통 비밀번호)"
      echo "아이디: test-super-admin(SUPER_ADMIN) test-editor(EDITOR) test-reviewer(REVIEWER)"
      echo "        test-author(AUTHOR) test-viewer(VIEWER)"
      echo "비밀번호: $NEW_TEST_ACCOUNT_PASSWORD"
    } > "$ADMIN_FILE" || die 5 "$ADMIN_FILE 를 만들지 못했습니다."
    chmod 600 "$ADMIN_FILE" || true
    info "$ADMIN_FILE 가 없어 기존 .env 값으로 새로 만들었습니다."
  else
    info "기존 $ENV_FILE 와 $ADMIN_FILE 를 유지합니다."
  fi
else
  umask 077
  {
    echo "# SUNSET CMS install 자동 생성 파일. 커밋 금지, 외부 공유 금지."
    for key in $PRESERVE_KEYS; do
      if [ -n "${PRESERVED[$key]+x}" ]; then
        echo "$key=$(env_format_value "${PRESERVED[$key]}")"
      fi
    done
    [ -n "${PRESERVED[POSTGRES_USER]:-}" ] || echo "POSTGRES_USER=cms_user"
    [ -n "${PRESERVED[CMS_BOOTSTRAP_ADMIN_USERID]:-}" ] || echo "CMS_BOOTSTRAP_ADMIN_USERID=admin"
    # install은 로컬 설치용이다. compose 기본값(prod)과 무관하게 명시한다.
    echo "SPRING_PROFILES_ACTIVE=local"
    # 권한별 테스트 계정: 로컬 설치에서만 켠다(운영 기본값은 비활성).
    echo "CMS_TEST_ACCOUNTS_ENABLED=true"
  } > "$ENV_FILE" || die 5 "$ENV_FILE 를 만들지 못했습니다. 폴더 쓰기 권한을 확인하세요."
  for key in $REQUIRED_KEYS; do
    case "$key" in
      MINIO_ROOT_USER)            value="sunsetadmin" ;;
      CMS_BOOTSTRAP_ADMIN_PASSWORD)
        value="$(gen_admin_password)"
        NEW_ADMIN_PASSWORD="$value"
        ;;
      CMS_TEST_ACCOUNT_PASSWORD)
        value="$(gen_admin_password)"
        NEW_TEST_ACCOUNT_PASSWORD="$value"
        ;;
      *)                          value="$(gen_hex 32)" ;;
    esac
    if [ -z "$value" ]; then
      die 5 "비밀값 생성에 실패했습니다($key). openssl 설치 여부를 확인하세요."
    fi
    printf '%s=%s\n' "$key" "$value" >> "$ENV_FILE" \
      || die 5 "$ENV_FILE 에 비밀값을 쓰지 못했습니다."
    info "$key 자동 생성"
  done
  chmod 600 "$ENV_FILE" || warn "$ENV_FILE 권한을 600으로 바꾸지 못했습니다. 수동 실행: chmod 600 $ENV_FILE"
  {
    echo "SUNSET CMS 최초 관리자 계정 (install 자동 생성)"
    echo "관리자 포털: http://localhost:$FE_AUTHOR_PORT"
    echo "공개 사이트: http://localhost:$FE_PUBLISH_PORT"
    echo "아이디: $ADMIN_USERID"
    echo "비밀번호: $NEW_ADMIN_PASSWORD"
    echo "주의: 첫 로그인 시 비밀번호 변경이 강제됩니다. 변경 후 이 파일과"
    echo "      $ENV_FILE 의 CMS_BOOTSTRAP_ADMIN_PASSWORD 를 삭제하세요."
    echo ""
    echo "권한별 테스트 계정 (로컬 설치 전용, 공통 비밀번호)"
    echo "아이디: test-super-admin(SUPER_ADMIN) test-editor(EDITOR) test-reviewer(REVIEWER)"
    echo "        test-author(AUTHOR) test-viewer(VIEWER)"
    echo "비밀번호: $NEW_TEST_ACCOUNT_PASSWORD"
    echo "주의: 운영 환경에서는 사용자 관리에서 비활성·삭제하고 $ENV_FILE 의"
    echo "      CMS_TEST_ACCOUNTS_ENABLED 와 CMS_TEST_ACCOUNT_PASSWORD 를 제거하세요."
  } > "$ADMIN_FILE" || die 5 "$ADMIN_FILE 를 만들지 못했습니다."
  chmod 600 "$ADMIN_FILE" || true
fi

# ------------------------------------------------- DB 이중화 사전 준비
# 기존 볼륨에 HA를 켜면 init-replication.sh(최초 초기화 전용)가 다시
# 돌지 않아 pg_hba 복제 규칙이 없고, 복제본 베이스 백업이 거부된다.
# 앱을 띄우기 전에 주 DB만 먼저 올려 규칙을 적용·검증하고, 안 되면
# 명확히 중단한다(반쯤 켜진 HA로 완료 보고하지 않는다).
if [ "$DB_HA_ENABLED" = "true" ]; then
  if [ "$DRY_RUN" = "1" ]; then
    info "[dry-run] DB 이중화: 주 DB를 먼저 기동해 pg_hba 복제 규칙을 적용하고 wal_level·복제 슬롯 설정을 검증한 뒤 전체 기동합니다. 완료 조건에 복제본 스트리밍 확인이 포함됩니다."
  else
    info "DB 이중화 사전 준비: 주 DB 기동 후 복제 규칙 적용·검증"
    if ! "${COMPOSE_CMD[@]}" up -d --no-deps --force-recreate postgres; then
      die 6 "DB 이중화 사전 준비에서 주 DB 기동에 실패했습니다. 앱은 기동하지 않았습니다. 로그 확인: ${COMPOSE[*]} -f $COMPOSE_FILE --env-file $ENV_FILE logs postgres --tail 100"
    fi
    ha_waited=0
    until "${COMPOSE_CMD[@]}" exec -T postgres pg_isready -U "$(env_get POSTGRES_USER)" -d sunset-cms >/dev/null 2>&1; do
      ha_waited=$((ha_waited + 5))
      if [ "$ha_waited" -ge 180 ]; then
        die 6 "주 DB가 180초 안에 응답하지 않아 DB 이중화를 켤 수 없습니다. 앱은 기동하지 않았습니다."
      fi
      sleep 5
    done
    # shellcheck disable=SC2016 # 컨테이너 안 셸에서 확장할 값이다.
    if ! "${COMPOSE_CMD[@]}" exec -T postgres sh -c '
      HBA="${PGDATA:-/var/lib/postgresql/data}/pg_hba.conf"
      if ! grep -qE "^[[:space:]]*host[[:space:]]+replication[[:space:]]" "$HBA"; then
        echo "host replication ${POSTGRES_USER:-cms_user} all scram-sha-256" >> "$HBA"
      fi'; then
      die 6 "pg_hba 복제 규칙 적용에 실패했습니다. 기존 볼륨 권한을 확인하세요. 앱은 기동하지 않았습니다."
    fi
    ha_check="$("${COMPOSE_CMD[@]}" exec -T postgres psql -U "$(env_get POSTGRES_USER)" -d sunset-cms -tAc \
      "SELECT pg_reload_conf(); SELECT current_setting('wal_level') || '|' || current_setting('max_wal_senders') || '|' || current_setting('max_replication_slots') || '|' || (SELECT COUNT(*) FROM pg_hba_file_rules WHERE type = 'host' AND database @> ARRAY['replication'] AND error IS NULL)" 2>/dev/null | tail -1)"
    case "$ha_check" in
      replica\|*[1-9]*\|*[1-9]*\|*[1-9]*) info "복제 규칙·설정 검증 완료: $ha_check" ;;
      *) die 6 "복제 설정 검증에 실패했습니다(wal_level|max_wal_senders|max_replication_slots|복제 규칙 수 = ${ha_check:-조회 불가}). 앱은 기동하지 않았습니다. 기존 볼륨이 다른 설정으로 초기화됐는지 확인하세요." ;;
    esac
  fi
fi

# ---------------------------------------------------------------- 전체 기동
step "7/9 전체 스택 기동 (처음에는 수 분 걸릴 수 있습니다)"
if ! run "${COMPOSE_CMD[@]}" up -d --force-recreate --remove-orphans; then
  warn "기동에 실패했습니다. 10초 후 한 번 더 시도합니다."
  sleep 10
  if ! run "${COMPOSE_CMD[@]}" up -d --force-recreate --remove-orphans; then
    if [ "$DRY_RUN" != "1" ]; then
      warn "최근 로그(자동 출력):"
      "${COMPOSE_CMD[@]}" logs --tail 50 >&2 || true
    fi
    die 6 "기동에 실패했습니다. 위 로그를 확인하세요. (포트 $FE_PUBLISH_PORT/$FE_AUTHOR_PORT/$API_AUTHOR_PORT/$API_PUBLISH_PORT 가 이미 사용 중인지도 확인하세요)"
  fi
fi

# ---------------------------------------------------------------- 헬스체크
step "8/9 헬스체크 대기 (최대 ${HEALTH_TIMEOUT}초)"
http_ok() {
  if command -v curl >/dev/null 2>&1; then
    curl -sf --max-time 5 "$1" >/dev/null 2>&1
  elif command -v wget >/dev/null 2>&1; then
    wget -qO- --timeout=5 "$1" >/dev/null 2>&1
  else
    return 2
  fi
}
if [ "$DRY_RUN" = "1" ]; then
  info "[dry-run] http://127.0.0.1:$API_AUTHOR_PORT, $API_PUBLISH_PORT, $WORKER_PORT (백엔드·worker), http://localhost:$FE_AUTHOR_PORT, $FE_PUBLISH_PORT (프론트) 헬스체크를 기다립니다."
elif ! command -v curl >/dev/null 2>&1 && ! command -v wget >/dev/null 2>&1; then
  warn "curl/wget이 없어 헬스체크를 건너뜁니다. 브라우저에서 http://localhost:$FE_AUTHOR_PORT 접속으로 확인하세요."
else
  deadline=$(( $(date +%s) + HEALTH_TIMEOUT ))
  health_start=$(date +%s)
  # localhost는 IPv6(::1)로 먼저 풀려 포트 포워딩에 닿지 못할 수 있어
  # 헬스체크는 전부 127.0.0.1로 한다.
  for url in \
    "http://127.0.0.1:$API_AUTHOR_PORT/actuator/health/liveness" \
    "http://127.0.0.1:$API_PUBLISH_PORT/actuator/health/liveness" \
    "http://127.0.0.1:$WORKER_PORT/actuator/health/liveness" \
    "http://127.0.0.1:$FE_AUTHOR_PORT/api/health" \
    "http://127.0.0.1:$FE_PUBLISH_PORT/api/health"; do
    attempts=0
    until http_ok "$url"; do
      if [ "$(date +%s)" -ge "$deadline" ]; then
        warn "헬스체크 시간 초과. 최근 로그(자동 출력):"
        "${COMPOSE_CMD[@]}" ps >&2 || true
        "${COMPOSE_CMD[@]}" logs --tail 50 >&2 || true
        die 7 "헬스체크 시간 초과: $url 이 응답하지 않습니다. 메모리 부족(Elasticsearch 포함 최소 8GB 권장)과 vm.max_map_count(262144 이상), 구성(검색=$SEARCH_ENGINE, Redis=$REDIS_ENABLED, 스토리지=$STORAGE_TYPE, nginx=$NGINX_ENABLED, DB 이중화=$DB_HA_ENABLED)을 확인하세요."
      fi
      attempts=$((attempts + 1))
      # 컨테이너가 이미 종료됐으면 시간 초과까지 기다리지 않고 바로 알린다.
      if [ $((attempts % 6)) -eq 0 ]; then
        # pipefail에서 grep -q 조기 종료로 인한 SIGPIPE 경합(SC2337)을
        # 피하려고 출력을 받아 awk 한 번으로 판정한다.
        ps_state="$("${COMPOSE_CMD[@]}" ps 2>/dev/null || true)"
        if awk 'tolower($0) ~ /sunset-cms[-_](fe-author|fe-publish|publish-proxy|api-author|api-publish|worker)[-_]1/ && tolower($0) ~ /(^|[^a-z])(exited|dead)([^a-z]|$)/ { found = 1 } END { exit(found ? 0 : 1) }' <<<"$ps_state"; then
          warn "컨테이너가 종료됐습니다. 최근 로그(자동 출력):"
          "${COMPOSE_CMD[@]}" ps >&2 || true
          "${COMPOSE_CMD[@]}" logs --tail 50 >&2 || true
          die 7 "헬스체크 실패: 컨테이너가 종료되어 $url 이 응답할 수 없습니다. 위 로그를 확인하세요."
        fi
      fi
      # 멈춘 것처럼 보이지 않게 15초마다 진행 상황을 알린다.
      if [ $((attempts % 3)) -eq 0 ]; then
        info "대기 중: $url (경과 $(( $(date +%s) - health_start ))초 / 최대 ${HEALTH_TIMEOUT}초)"
      fi
      sleep 5
    done
    info "정상: $url"
  done
  # DB 이중화 완료 조건: 복제본이 스탠바이로 스트리밍 중이어야 한다.
  # 앱 헬스만으로 완료라고 하지 않는다.
  if [ "$DB_HA_ENABLED" = "true" ]; then
    replica_ok=0
    while [ "$(date +%s)" -lt "$deadline" ]; do
      in_recovery="$("${COMPOSE_CMD[@]}" exec -T postgres-replica psql -U "$(env_get POSTGRES_USER)" -d sunset-cms -tAc 'SELECT pg_is_in_recovery()' 2>/dev/null | tr -d '[:space:]')"
      streaming="$("${COMPOSE_CMD[@]}" exec -T postgres psql -U "$(env_get POSTGRES_USER)" -d sunset-cms -tAc "SELECT COUNT(*) FROM pg_stat_replication WHERE state = 'streaming'" 2>/dev/null | tr -d '[:space:]')"
      if [ "$in_recovery" = "t" ] && [ "${streaming:-0}" -ge 1 ] 2>/dev/null; then
        replica_ok=1
        break
      fi
      info "대기 중: 복제본 스트리밍 (in_recovery=${in_recovery:-확인 불가}, streaming=${streaming:-0})"
      sleep 5
    done
    if [ "$replica_ok" != "1" ]; then
      "${COMPOSE_CMD[@]}" ps >&2 || true
      "${COMPOSE_CMD[@]}" logs postgres-replica --tail 50 >&2 || true
      die 7 "복제본이 스트리밍 상태가 되지 않아 DB 이중화 완료 조건을 충족하지 못했습니다. 위 로그와 docs/operations/database-ha.md 를 확인하세요."
    fi
    info "정상: 복제본 스트리밍 확인"
  fi
fi

# ------------------------------------------- 마이그레이션·최초 관리자 확인
step "9/9 DB 마이그레이션과 최초 관리자 확인"
if [ "$DRY_RUN" = "1" ]; then
  info "[dry-run] Flyway 이력과 관리자 계정($ADMIN_USERID) 존재를 DB에서 확인합니다."
else
  PG_USER="$(env_get POSTGRES_USER)"; [ -n "$PG_USER" ] || PG_USER="cms_user"
  psql_q() {
    "${COMPOSE_CMD[@]}" exec -T postgres psql -U "$PG_USER" -d sunset-cms -tAc "$1" 2>/dev/null | tr -d '[:space:]'
  }
  failed="$(psql_q "SELECT COUNT(*) FROM flyway_schema_history WHERE success = false;")"
  if [ "$failed" != "0" ]; then
    die 8 "Flyway 마이그레이션 실패 이력이 있거나 DB 조회에 실패했습니다(실패 건수: ${failed:-조회 불가}). 로그 확인: ${COMPOSE[*]} -f $COMPOSE_FILE --env-file $ENV_FILE logs api-author --tail 100"
  fi
  info "Flyway 마이그레이션 정상(실패 0건)"
  # 보존된 .env 값이라 작은따옴표가 섞일 수 있어 SQL 문자열 이스케이프한다.
  admin_userid_sql="${ADMIN_USERID//\'/\'\'}"
  admins="$(psql_q "SELECT COUNT(*) FROM cms_user WHERE userid = '$admin_userid_sql' AND role_id = 'SUPER_ADMIN';")"
  if [ "$admins" != "1" ]; then
    die 8 "최초 관리자 계정($ADMIN_USERID)을 확인하지 못했습니다(조회 결과: ${admins:-조회 불가}). 로그 확인: ${COMPOSE[*]} -f $COMPOSE_FILE --env-file $ENV_FILE logs api-author --tail 100"
  fi
  info "최초 관리자 계정 확인: $ADMIN_USERID (SUPER_ADMIN)"
fi

# 빌드할 때마다 쌓이는 dangling 이미지(<none>:<none>)만 정리한다.
# 사용 중 이미지는 건드리지 않으며(-a 사용 금지), 실패해도 설치는 성공이다.
if [ "$DRY_RUN" = "1" ]; then
  info "[dry-run] podman image prune -f 로 dangling 이미지만 정리합니다."
elif command -v podman >/dev/null 2>&1; then
  info "dangling 이미지 정리 중 (podman image prune -f)"
  podman image prune -f >/dev/null 2>&1 || true
  # prune만으로 남는 <none> 이미지(중지 컨테이너 참조 등)를, 어떤 컨테이너도
  # 쓰지 않는 것만 골라 명시적으로 지운다. 사용 중 이미지는 건드리지 않는다.
  for img in $(podman images -f dangling=true -q 2>/dev/null); do
    if [ -z "$(podman ps -a --filter "ancestor=$img" -q 2>/dev/null)" ]; then
      podman rmi -f "$img" >/dev/null 2>&1 || true
    fi
  done
fi

# -------------------------------------------------------------------- 완료
printf '\n============================================================\n'
printf 'SUNSET CMS 셋업 완료 (기존 데이터 처리: %s)\n' "$RESET_DATA"
printf '  공개 사이트 (publish): http://localhost:%s\n' "$FE_PUBLISH_PORT"
printf '  관리자 포털 (author) : http://localhost:%s\n' "$FE_AUTHOR_PORT"
# LAN IP 접속: compose가 0.0.0.0에 바인딩하므로 같은 네트워크의 다른
# 기기에서도 접속할 수 있다. 호스트 방화벽이 막으면 아래 허용이 필요하다.
LAN_IP="$(hostname -I 2>/dev/null | awk '{print $1}')"
if [ -z "$LAN_IP" ] && command -v ip >/dev/null 2>&1; then
  LAN_IP="$(ip -4 route get 1.1.1.1 2>/dev/null | awk '{for (i = 1; i <= NF; i++) if ($i == "src") print $(i + 1)}')"
fi
if [ -n "$LAN_IP" ]; then
  printf '  LAN 접속 (publish)   : http://%s:%s\n' "$LAN_IP" "$FE_PUBLISH_PORT"
  printf '  LAN 접속 (author)    : http://%s:%s\n' "$LAN_IP" "$FE_AUTHOR_PORT"
  printf '  LAN 접속이 안 되면 호스트 방화벽에서 %s/%s 포트를 허용하세요.\n' "$FE_PUBLISH_PORT" "$FE_AUTHOR_PORT"
  printf '    ufw:       sudo ufw allow %s/tcp && sudo ufw allow %s/tcp\n' "$FE_PUBLISH_PORT" "$FE_AUTHOR_PORT"
  printf '    firewalld: sudo firewall-cmd --permanent --add-port=%s/tcp --add-port=%s/tcp && sudo firewall-cmd --reload\n' "$FE_PUBLISH_PORT" "$FE_AUTHOR_PORT"
fi
printf '  관리자 아이디        : %s\n' "$ADMIN_USERID"
if [ "$DRY_RUN" = "1" ]; then
  printf '  관리자 비밀번호      : [dry-run] Y면 새로 생성, N이면 기존 값 유지(%s 참조).\n' "$ADMIN_FILE"
elif [ "$KEEP_SECRETS" = "1" ]; then
  printf '  관리자 비밀번호      : 기존 값 유지 (%s 참조)\n' "$ADMIN_FILE"
else
  printf '  관리자 비밀번호      : %s  (새로 생성, 이번 실행에서만 표시)\n' "$NEW_ADMIN_PASSWORD"
  printf '  비밀번호 저장 파일   : %s (권한 600, 커밋 금지)\n' "$ADMIN_FILE"
fi
printf '  첫 로그인 시 비밀번호 변경이 강제됩니다. 변경 후 %s 와\n' "$ADMIN_FILE"
printf '  테스트 계정          : test-super-admin/test-editor/test-reviewer/test-author/test-viewer\n'
printf '                         공통 비밀번호는 %s 에 함께 저장됩니다(운영 전 비활성·삭제).\n' "$ADMIN_FILE"
printf '  %s 의 CMS_BOOTSTRAP_ADMIN_PASSWORD 를 삭제하세요.\n' "$ENV_FILE"
printf '  종료: %s -f %s --env-file %s down\n' "${COMPOSE[*]}" "$COMPOSE_FILE" "$ENV_FILE"
printf '  주의: install 재실행 시 Y를 고르면 기존 데이터가 모두 삭제되고, N이면 유지 배포됩니다.\n'
printf '============================================================\n'
exit 0
