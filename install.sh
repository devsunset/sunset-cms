#!/usr/bin/env bash
# SUNSET CMS 원클릭 설치 (Linux)
#
#   git clone <저장소 URL> && cd sunset-cms && ./install.sh
#
# 하는 일: Podman 설치 확인/설치 -> 이미지 빌드 -> 기존 데이터 초기화
#          -> 비밀값 자동 생성(deploy/compose/.env) -> 전체 스택 기동
#             (author/publish/worker + PostgreSQL/Redis/Elasticsearch/Silo)
#          -> 헬스체크 대기 -> DB 마이그레이션·최초 관리자 확인
#          -> 접속 주소와 관리자 계정 안내
#
# 초기화 정책: 실행할 때마다 기존 SUNSET CMS 데이터(컨테이너, 볼륨 4개,
#   비밀값 .env, 최초 관리자 파일)를 모두 지우고 새로 등록합니다.
#   기존 데이터가 있으면 삭제 직전에 확인을 묻고(기본값: 취소),
#   비대화형 실행은 --yes 없이는 중단됩니다. 최초 설치(기존 상태 없음)는
#   확인 없이 진행합니다. 이미지 빌드가 실패하면 기존 데이터는 그대로입니다.
#   .env의 비비밀 설정(포트, IMAGE_TAG 등 허용목록)만 보존하고 비밀값은
#   전부 새로 생성합니다.
#
# 옵션:
#   --yes       기존 데이터 삭제 확인을 생략(비대화형 실행용)
#   --dry-run   실제 설치/변경 없이 수행할 단계와 삭제 계획만 출력
#   --help      도움말
#
# 종료 코드: 0 성공, 2 사용법 오류, 3 Podman 설치 실패,
#            4 compose 제공자 없음, 5 비밀값/.env 실패,
#            6 빌드/기동 실패, 7 헬스체크 시간 초과, 8 관리자 확인 실패,
#            9 삭제 확인 없음/사용자 취소(기존 데이터 유지),
#            10 초기화 실패(볼륨 등 잔존, 새 비밀값 미생성)
set -uo pipefail

DRY_RUN=0
ASSUME_YES=0
[ "${INSTALL_DRY_RUN:-0}" = "1" ] && DRY_RUN=1
[ "${INSTALL_YES:-0}" = "1" ] && ASSUME_YES=1
for arg in "$@"; do
  case "$arg" in
    --dry-run) DRY_RUN=1 ;;
    --yes) ASSUME_YES=1 ;;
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

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$ROOT_DIR" || exit 2
COMPOSE_FILE="deploy/compose/compose.yaml"
ENV_FILE="deploy/compose/.env"
ADMIN_FILE="deploy/compose/initial-admin.txt"
HEALTH_TIMEOUT="${INSTALL_TIMEOUT:-900}"
VOLUME_BASES="postgres-data redis-data es-data minio-data"
REQUIRED_KEYS="POSTGRES_PASSWORD REDIS_PASSWORD ES_PASSWORD MINIO_ROOT_USER MINIO_ROOT_PASSWORD CMS_AUTH_PASSWORD_PEPPER CMS_STORAGE_SIGNED_URL_SECRET AUTH_SECRET CMS_REVALIDATE_SECRET CMS_BOOTSTRAP_ADMIN_PASSWORD"
# 초기화해도 보존하는 비비밀 설정. 비밀값과 그 외 키는 전부 버린다.
PRESERVE_KEYS="POSTGRES_USER CMS_BOOTSTRAP_ADMIN_USERID CMS_BOOTSTRAP_ADMIN_EMAIL MINIO_CORS_ALLOW_ORIGIN POSTGRES_PORT REDIS_PORT ES_PORT MINIO_PORT MINIO_CONSOLE_PORT API_AUTHOR_PORT API_PUBLISH_PORT WORKER_PORT FE_AUTHOR_PORT FE_PUBLISH_PORT FE_AUTHOR_BIND FE_PUBLISH_BIND IMAGE_TAG STORAGE_CLOUD_BUCKET STORAGE_CLOUD_PUBLIC_ENDPOINT CORS_ALLOWED_ORIGINS AUTH_URL FE_PUBLISH_TLS_PORT NGINX_TLS_CERT NGINX_TLS_KEY NGINX_TLS_CERT_DIR NGINX_TLS_REDIRECT NGINX_TLS_REDIRECT_PORT NGINX_TRUSTED_PROXIES"
PORT_KEYS="POSTGRES_PORT REDIS_PORT ES_PORT MINIO_PORT MINIO_CONSOLE_PORT API_AUTHOR_PORT API_PUBLISH_PORT WORKER_PORT FE_AUTHOR_PORT FE_PUBLISH_PORT FE_PUBLISH_TLS_PORT NGINX_TLS_REDIRECT_PORT"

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
env_get() { # env_get <키> : .env에서 값 출력(없으면 빈 문자열)
  [ -f "$ENV_FILE" ] || return 0
  sed -n "s/^$1=//p" "$ENV_FILE" | tail -1 | tr -d '\r'
}

if [ ! -f "$COMPOSE_FILE" ]; then
  die 2 "저장소 루트에서 실행해야 합니다($COMPOSE_FILE 를 찾을 수 없음). git clone 한 폴더에서 ./install.sh 를 실행하세요."
fi
if [ "$(uname -s)" != "Linux" ]; then
  die 2 "이 스크립트는 Linux 전용입니다. Windows는 install.bat, macOS는 docs/install/development-podman.md 를 보세요."
fi

printf '============================================================\n'
printf '[경고] SUNSET CMS install은 초기화 설치입니다.\n'
printf '  실행할 때마다 기존 SUNSET CMS 데이터(컨테이너, 볼륨 4개,\n'
printf '  비밀값 %s, 최초 관리자 파일)를 모두 지우고 새로 등록합니다.\n' "$ENV_FILE"
printf '  기존 데이터가 있으면 삭제 직전에 확인을 묻습니다(기본값: 취소).\n'
printf '  비대화형 실행은 --yes 없이는 중단됩니다.\n'
printf '============================================================\n'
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

step "1/8 Podman 확인"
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
step "2/8 compose 제공자 확인"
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
COMPOSE_CMD=("${COMPOSE[@]}" -f "$COMPOSE_FILE" --env-file "$ENV_FILE")

# Elasticsearch용 커널 설정 (Linux 호스트 직접 실행 시)
if [ -r /proc/sys/vm/max_map_count ]; then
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
  info "기존 SUNSET CMS 상태를 발견했습니다. 이번 실행에서 아래 항목을 모두 삭제하고 새로 등록합니다:"
  print_existing_items
else
  info "기존 SUNSET CMS 상태가 없습니다(최초 설치). 삭제 확인 없이 진행합니다."
fi
# 비대화형인데 삭제 확인을 받을 수 없으면 긴 빌드 전에 중단한다.
if [ "$HAS_EXISTING" = "1" ] && [ "$DRY_RUN" != "1" ] && [ "$ASSUME_YES" != "1" ] && [ ! -t 0 ]; then
  die 9 "기존 데이터를 삭제해야 하지만 비대화형 실행이라 확인을 받을 수 없습니다. 기존 데이터는 그대로입니다. 삭제에 동의하면 ./install.sh --yes 로 다시 실행하세요."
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
    case " $PORT_KEYS " in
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
        echo "$key=${PRESERVED[$key]}"
      done
    } > "$BUILD_ENV_TMP" || die 5 "빌드용 임시 env 파일을 쓰지 못했습니다."
    BUILD_ENV_FILE="$BUILD_ENV_TMP"
  fi
fi
COMPOSE_BUILD_CMD=("${COMPOSE[@]}" -f "$COMPOSE_FILE" --env-file "$BUILD_ENV_FILE")

# ------------------------------------------------------------ 사전점검
# 삭제·빌드 전에 자원 부족을 먼저 알린다(삭제 후 실패 방지).
step "사전점검 (디스크·메모리·포트)"
avail_kb="$(df -Pk . 2>/dev/null | awk 'NR==2{print $4}')"
if [ -n "$avail_kb" ] && [ "$avail_kb" -lt 10485760 ]; then
  die 6 "디스크 여유 공간이 10GB 미만입니다(현재 약 $((avail_kb / 1048576))GB). 공간을 확보한 뒤 다시 실행하세요. 기존 데이터는 삭제하지 않았습니다."
fi
mem_kb="$(awk '/MemTotal/{print $2}' /proc/meminfo 2>/dev/null)"
if [ -n "$mem_kb" ] && [ "$mem_kb" -lt 8388608 ]; then
  warn "메모리가 8GB 미만입니다(약 $((mem_kb / 1048576))GB). Elasticsearch 포함 스택이 느리거나 기동에 실패할 수 있습니다."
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
if [ "$DRY_RUN" != "1" ] && [ -r /proc/sys/vm/max_map_count ]; then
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
step "3/8 이미지 빌드 (기존 데이터는 아직 삭제하지 않습니다)"
info "서비스: postgres, redis, elasticsearch, minio(Silo), api-author, api-publish, worker, fe-author, fe-publish, publish-proxy(nginx)"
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
build_image deploy/container/Containerfile.nginx "localhost/sunset-cms-publish-proxy:$IMAGE_TAG"
if ! run "${COMPOSE_BUILD_CMD[@]}" pull postgres redis elasticsearch minio; then
  die 6 "인프라 이미지 준비(pull)에 실패했습니다. 기존 데이터는 삭제하지 않았습니다. 네트워크를 확인하고 다시 실행하세요."
fi

# ---------------------------------------------------------- 기존 데이터 초기화
step "4/8 기존 데이터 초기화"
if [ "$HAS_EXISTING" != "1" ]; then
  info "삭제할 기존 데이터가 없습니다."
elif [ "$DRY_RUN" = "1" ]; then
  info "[dry-run] 삭제 계획(실제로는 아무것도 지우지 않음):"
  print_existing_items
  info "[dry-run] 삭제 직전 확인 프롬프트(기본값: 취소, --yes면 생략) 후 실행:"
  info "[dry-run] ${COMPOSE[*]} -f $COMPOSE_FILE down -v 로 컨테이너·볼륨 삭제"
  info "[dry-run] 남은 컨테이너/볼륨이 있으면 개별 삭제하고, 그래도 남으면 새 비밀값 생성 전에 중단"
  info "[dry-run] $ENV_FILE 와 $ADMIN_FILE 삭제 후 비밀값 전부 재생성"
  if [ "${#PRESERVED[@]}" -gt 0 ]; then
    info "[dry-run] 보존되는 비비밀 설정: ${!PRESERVED[*]}"
  fi
else
  if [ "$ASSUME_YES" = "1" ]; then
    info "--yes: 삭제 확인을 생략하고 아래 항목을 모두 삭제합니다:"
    print_existing_items
  else
    printf '\n[경고] 아래 기존 SUNSET CMS 항목을 모두 삭제하고 새로 등록합니다. 복구할 수 없습니다.\n'
    print_existing_items
    printf '계속하시겠습니까? [y/N] '
    answer=""
    read -r answer || answer=""
    case "$answer" in
      y|Y|yes|YES|Yes) ;;
      *) die 9 "사용자가 취소했습니다. 기존 데이터는 그대로입니다." ;;
    esac
  fi
  if ! "${COMPOSE_BUILD_CMD[@]}" down -v; then
    die 10 "기존 스택 종료와 볼륨 삭제(down -v)에 실패했습니다. $ENV_FILE 는 아직 삭제하지 않았습니다. 상태 확인: ${COMPOSE[*]} -f $COMPOSE_FILE --env-file $ENV_FILE ps / podman volume ls. 문제를 고친 뒤 다시 실행하세요."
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
    die 10 "기존 컨테이너/볼륨이 남아 있어 새 비밀값을 만들지 않고 중단합니다. $ENV_FILE 는 삭제하지 않았습니다. 수동 삭제 후 다시 실행하세요: podman rm -f <컨테이너> / podman volume rm <볼륨>"
  fi
  rm -f "$ENV_FILE" "$ADMIN_FILE"
  if [ -f "$ENV_FILE" ] || [ -f "$ADMIN_FILE" ]; then
    die 10 "$ENV_FILE 또는 $ADMIN_FILE 를 삭제하지 못했습니다. 폴더 쓰기 권한을 확인하고 다시 실행하세요."
  fi
  info "기존 컨테이너·볼륨·비밀값 파일을 모두 삭제했습니다."
  if [ "${#PRESERVED[@]}" -gt 0 ]; then
    info "보존되는 비비밀 설정: ${!PRESERVED[*]}"
  fi
fi

# ------------------------------------------------------------- 비밀값 / .env
step "5/8 비밀값과 $ENV_FILE 새로 생성"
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
ADMIN_USERID="${PRESERVED[CMS_BOOTSTRAP_ADMIN_USERID]:-admin}"
FE_AUTHOR_PORT="$(port_of FE_AUTHOR_PORT 3001)"
FE_PUBLISH_PORT="$(port_of FE_PUBLISH_PORT 3000)"
API_AUTHOR_PORT="$(port_of API_AUTHOR_PORT 8081)"
API_PUBLISH_PORT="$(port_of API_PUBLISH_PORT 8082)"
WORKER_PORT="$(port_of WORKER_PORT 8093)"
if [ "$DRY_RUN" = "1" ]; then
  info "[dry-run] $ENV_FILE 를 새로 만들고 비밀값 10키를 전부 자동 생성합니다(권한 600)."
  info "[dry-run] 최초 관리자 비밀번호도 새로 생성해 1회 표시하고 $ADMIN_FILE 에 저장합니다."
else
  umask 077
  {
    echo "# SUNSET CMS install 자동 생성 파일. 커밋 금지, 외부 공유 금지."
    for key in $PRESERVE_KEYS; do
      if [ -n "${PRESERVED[$key]:-}" ]; then
        echo "$key=${PRESERVED[$key]}"
      fi
    done
    [ -n "${PRESERVED[POSTGRES_USER]:-}" ] || echo "POSTGRES_USER=cms_user"
    [ -n "${PRESERVED[CMS_BOOTSTRAP_ADMIN_USERID]:-}" ] || echo "CMS_BOOTSTRAP_ADMIN_USERID=admin"
    # install은 로컬 설치용이다. compose 기본값(prod)과 무관하게 명시한다.
    echo "SPRING_PROFILES_ACTIVE=local"
  } > "$ENV_FILE" || die 5 "$ENV_FILE 를 만들지 못했습니다. 폴더 쓰기 권한을 확인하세요."
  for key in $REQUIRED_KEYS; do
    case "$key" in
      MINIO_ROOT_USER)            value="sunsetadmin" ;;
      CMS_BOOTSTRAP_ADMIN_PASSWORD)
        value="$(gen_admin_password)"
        NEW_ADMIN_PASSWORD="$value"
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
  } > "$ADMIN_FILE" || die 5 "$ADMIN_FILE 를 만들지 못했습니다."
  chmod 600 "$ADMIN_FILE" || true
fi

# ---------------------------------------------------------------- 전체 기동
step "6/8 전체 스택 기동 (처음에는 수 분 걸릴 수 있습니다)"
if ! run "${COMPOSE_CMD[@]}" up -d --force-recreate; then
  warn "기동에 실패했습니다. 10초 후 한 번 더 시도합니다."
  sleep 10
  if ! run "${COMPOSE_CMD[@]}" up -d --force-recreate; then
    if [ "$DRY_RUN" != "1" ]; then
      warn "최근 로그(자동 출력):"
      "${COMPOSE_CMD[@]}" logs --tail 50 >&2 || true
    fi
    die 6 "기동에 실패했습니다. 위 로그를 확인하세요. (포트 $FE_PUBLISH_PORT/$FE_AUTHOR_PORT/$API_AUTHOR_PORT/$API_PUBLISH_PORT 가 이미 사용 중인지도 확인하세요)"
  fi
fi

# ---------------------------------------------------------------- 헬스체크
step "7/8 헬스체크 대기 (최대 ${HEALTH_TIMEOUT}초)"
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
        die 7 "헬스체크 시간 초과: $url 이 응답하지 않습니다. 메모리 부족(Elasticsearch 포함 최소 8GB 권장)과 vm.max_map_count를 확인하세요."
      fi
      attempts=$((attempts + 1))
      # 컨테이너가 이미 종료됐으면 시간 초과까지 기다리지 않고 바로 알린다.
      if [ $((attempts % 6)) -eq 0 ]; then
        if "${COMPOSE_CMD[@]}" ps 2>/dev/null | grep -E 'sunset-cms-(fe-author|fe-publish|publish-proxy|api-author|api-publish|worker)-1' | grep -qiE '\b(Exited|Dead)\b'; then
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
fi

# ------------------------------------------- 마이그레이션·최초 관리자 확인
step "8/8 DB 마이그레이션과 최초 관리자 확인"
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
  admins="$(psql_q "SELECT COUNT(*) FROM cms_user WHERE userid = '$ADMIN_USERID' AND role_id = 'SUPER_ADMIN';")"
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
printf 'SUNSET CMS 셋업 완료 (초기화 후 새로 등록됨)\n'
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
  printf '  관리자 비밀번호      : [dry-run] 새로 생성되어 1회만 화면에 표시되고 %s 에 저장됩니다.\n' "$ADMIN_FILE"
else
  printf '  관리자 비밀번호      : %s  (새로 생성, 이번 실행에서만 표시)\n' "$NEW_ADMIN_PASSWORD"
  printf '  비밀번호 저장 파일   : %s (권한 600, 커밋 금지)\n' "$ADMIN_FILE"
fi
printf '  첫 로그인 시 비밀번호 변경이 강제됩니다. 변경 후 %s 와\n' "$ADMIN_FILE"
printf '  %s 의 CMS_BOOTSTRAP_ADMIN_PASSWORD 를 삭제하세요.\n' "$ENV_FILE"
printf '  종료: %s -f %s --env-file %s down\n' "${COMPOSE[*]}" "$COMPOSE_FILE" "$ENV_FILE"
printf '  주의: install을 다시 실행하면 기존 데이터가 모두 삭제되고 새로 등록됩니다.\n'
printf '============================================================\n'
exit 0
