#!/usr/bin/env bash
# Sunset CMS 원클릭 풀셋업 (Linux)
#
#   git clone <저장소 URL> && cd sunset-cms && ./full-setup.sh
#
# 하는 일: Podman 설치 확인/설치 -> 비밀값 자동 생성(deploy/compose/.env)
#          -> 이미지 빌드 -> 전체 스택 기동(author/publish/worker + PostgreSQL/
#             Redis/Elasticsearch/Silo) -> DB 마이그레이션·최초 관리자 확인
#          -> 헬스체크 대기 -> 접속 주소와 관리자 계정 안내
#
# 멱등성: 이미 설치/실행 중이면 건너뛰고, 기존 .env 값은 유지합니다.
#         몇 번을 다시 실행해도 기존 데이터와 비밀값은 깨지지 않습니다.
#
# 옵션:
#   --dry-run   실제 설치/변경 없이 수행할 단계만 출력
#   --help      도움말
#
# 종료 코드: 0 성공, 2 사용법 오류, 3 Podman 설치 실패,
#            4 compose 제공자 없음, 5 비밀값/.env 실패,
#            6 빌드/기동 실패, 7 헬스체크 시간 초과, 8 관리자 확인 실패
set -uo pipefail

DRY_RUN=0
[ "${FULL_SETUP_DRY_RUN:-0}" = "1" ] && DRY_RUN=1
for arg in "$@"; do
  case "$arg" in
    --dry-run) DRY_RUN=1 ;;
    --help|-h)
      sed -n '2,20p' "$0" | sed 's/^# \{0,1\}//'
      exit 0
      ;;
    *)
      echo "[오류] 알 수 없는 옵션입니다: $arg (사용법: ./full-setup.sh [--dry-run])" >&2
      exit 2
      ;;
  esac
done

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$ROOT_DIR" || exit 2
COMPOSE_FILE="deploy/compose/compose.yaml"
ENV_FILE="deploy/compose/.env"
ADMIN_FILE="deploy/compose/initial-admin.txt"
HEALTH_TIMEOUT="${FULL_SETUP_TIMEOUT:-900}"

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

if [ ! -f "$COMPOSE_FILE" ]; then
  die 2 "저장소 루트에서 실행해야 합니다($COMPOSE_FILE 를 찾을 수 없음). git clone 한 폴더에서 ./full-setup.sh 를 실행하세요."
fi
if [ "$(uname -s)" != "Linux" ]; then
  die 2 "이 스크립트는 Linux 전용입니다. Windows는 full-setup.bat, macOS는 docs/install/development-podman.md 를 보세요."
fi
[ "$DRY_RUN" = "1" ] && info "드라이런 모드: 실제 설치/변경 없이 단계만 출력합니다."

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

pkg_install() { # pkg_install <패키지...>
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

step "1/6 Podman 확인"
PM="$(detect_pm || true)"
if command -v podman >/dev/null 2>&1; then
  info "Podman 이미 설치됨: $(podman --version 2>/dev/null || echo 버전 확인 불가)"
else
  if [ -z "$PM" ]; then
    die 3 "지원하는 패키지 관리자(apt/dnf/yum/pacman/zypper)를 찾지 못했습니다. 배포판 안내에 따라 Podman 4 이상을 직접 설치한 뒤 다시 실행하세요: https://podman.io/docs/installation"
  fi
  info "Podman이 없어 $PM 로 설치합니다."
  # podman-compose는 compose 제공자로 함께 설치를 시도한다(없는 배포판도 있음).
  if ! pkg_install "$PM" podman; then
    die 3 "Podman 설치에 실패했습니다. 위 패키지 관리자 오류를 확인하고, 네트워크/저장소 설정을 고친 뒤 다시 실행하세요."
  fi
  if [ "$DRY_RUN" != "1" ] && ! command -v podman >/dev/null 2>&1; then
    die 3 "설치 후에도 podman 명령을 찾을 수 없습니다. 새 터미널을 열어 PATH를 확인한 뒤 다시 실행하세요."
  fi
fi

# ------------------------------------------------------- compose 제공자 확인
step "2/6 compose 제공자 확인"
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

# ------------------------------------------------------------- 비밀값 / .env
step "3/6 비밀값과 $ENV_FILE 준비"
# .gitignore 확인: .env와 최초 관리자 파일이 커밋되지 않아야 한다.
if [ -f .gitignore ]; then
  if ! grep -qE '^\.env\*\r?$' .gitignore && ! grep -qE '^deploy/compose/\.env\r?$' .gitignore; then
    warn ".gitignore에 .env 차단 규칙이 없어 추가합니다."
    [ "$DRY_RUN" = "1" ] || printf '\n# full-setup generated secrets\n.env*\n!.env.example\n!**/.env.example\n' >> .gitignore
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

env_get() { # env_get <키> : .env에서 값 출력(없으면 빈 문자열)
  [ -f "$ENV_FILE" ] || return 0
  sed -n "s/^$1=//p" "$ENV_FILE" | tail -1
}

# 필수 키와 생성 방식. 기존 값이 있으면 절대 덮어쓰지 않는다.
REQUIRED_KEYS="POSTGRES_PASSWORD REDIS_PASSWORD ES_PASSWORD MINIO_ROOT_USER MINIO_ROOT_PASSWORD CMS_AUTH_PASSWORD_PEPPER CMS_STORAGE_SIGNED_URL_SECRET AUTH_SECRET CMS_BOOTSTRAP_ADMIN_PASSWORD"
NEW_ADMIN_PASSWORD=""
if [ "$DRY_RUN" = "1" ]; then
  if [ -f "$ENV_FILE" ]; then
    info "[dry-run] 기존 $ENV_FILE 유지, 비어 있는 필수 키만 생성해 채웁니다."
  else
    info "[dry-run] $ENV_FILE 를 새로 만들고 비밀값을 자동 생성합니다(권한 600)."
  fi
else
  umask 077
  if [ ! -f "$ENV_FILE" ]; then
    {
      echo "# Sunset CMS full-setup 자동 생성 파일. 커밋 금지, 외부 공유 금지."
      echo "POSTGRES_USER=cms_user"
      echo "CMS_BOOTSTRAP_ADMIN_USERID=admin"
    } > "$ENV_FILE" || die 5 "$ENV_FILE 를 만들지 못했습니다. 폴더 쓰기 권한을 확인하세요."
    info "$ENV_FILE 새로 생성"
  else
    info "기존 $ENV_FILE 유지(값은 덮어쓰지 않음)"
  fi
  for key in $REQUIRED_KEYS; do
    current="$(env_get "$key")"
    [ -n "$current" ] && continue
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
    if grep -q "^$key=" "$ENV_FILE"; then
      # 빈 값으로 있는 줄을 채운다(임시 파일 경유, 원본 권한 유지)
      tmp="$(mktemp)" || die 5 "임시 파일을 만들지 못했습니다."
      sed "s|^$key=.*|$key=$value|" "$ENV_FILE" > "$tmp" && cat "$tmp" > "$ENV_FILE"
      rm -f "$tmp"
    else
      printf '%s=%s\n' "$key" "$value" >> "$ENV_FILE"
    fi
    info "$key 자동 생성"
  done
  # 기본값이 있는 선택 키도 없으면 명시해 둔다(값이 있으면 유지).
  grep -q '^POSTGRES_USER=' "$ENV_FILE" || echo "POSTGRES_USER=cms_user" >> "$ENV_FILE"
  grep -q '^CMS_BOOTSTRAP_ADMIN_USERID=' "$ENV_FILE" || echo "CMS_BOOTSTRAP_ADMIN_USERID=admin" >> "$ENV_FILE"
  chmod 600 "$ENV_FILE" || warn "$ENV_FILE 권한을 600으로 바꾸지 못했습니다. 수동 실행: chmod 600 $ENV_FILE"

  ADMIN_USERID="$(env_get CMS_BOOTSTRAP_ADMIN_USERID)"
  [ -n "$ADMIN_USERID" ] || ADMIN_USERID="admin"
  if [ -n "$NEW_ADMIN_PASSWORD" ]; then
    {
      echo "Sunset CMS 최초 관리자 계정 (full-setup 자동 생성)"
      echo "관리자 포털: http://localhost:3001"
      echo "공개 사이트: http://localhost:3000"
      echo "아이디: $ADMIN_USERID"
      echo "비밀번호: $NEW_ADMIN_PASSWORD"
      echo "주의: 첫 로그인 시 비밀번호 변경이 강제됩니다. 변경 후 이 파일과"
      echo "      $ENV_FILE 의 CMS_BOOTSTRAP_ADMIN_PASSWORD 를 삭제하세요."
    } > "$ADMIN_FILE" || die 5 "$ADMIN_FILE 를 만들지 못했습니다."
    chmod 600 "$ADMIN_FILE" || true
  fi
fi
ADMIN_USERID="${ADMIN_USERID:-admin}"

# ------------------------------------------------------------ 빌드와 기동
step "4/6 이미지 빌드와 전체 스택 기동 (처음에는 수 분 걸릴 수 있습니다)"
info "서비스: postgres, redis, elasticsearch, minio(Silo), api-author, api-publish, worker, fe-author, fe-publish"
if ! run "${COMPOSE_CMD[@]}" up -d --build; then
  die 6 "빌드/기동에 실패했습니다. 위 오류를 확인하고, 로그는 다음으로 보세요: ${COMPOSE[*]} -f $COMPOSE_FILE --env-file $ENV_FILE logs --tail 100  (포트 3000/3001/8081/8082가 이미 사용 중인지도 확인하세요)"
fi

# ---------------------------------------------------------------- 헬스체크
step "5/6 헬스체크 대기 (최대 ${HEALTH_TIMEOUT}초)"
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
  info "[dry-run] http://127.0.0.1:8081, 8082 (백엔드), http://localhost:3001, 3000 (프론트) 헬스체크를 기다립니다."
elif ! command -v curl >/dev/null 2>&1 && ! command -v wget >/dev/null 2>&1; then
  warn "curl/wget이 없어 헬스체크를 건너뜁니다. 브라우저에서 http://localhost:3001 접속으로 확인하세요."
else
  deadline=$(( $(date +%s) + HEALTH_TIMEOUT ))
  for url in \
    "http://127.0.0.1:8081/actuator/health/liveness" \
    "http://127.0.0.1:8082/actuator/health/liveness" \
    "http://localhost:3001/api/health" \
    "http://localhost:3000/api/health"; do
    until http_ok "$url"; do
      if [ "$(date +%s)" -ge "$deadline" ]; then
        die 7 "헬스체크 시간 초과: $url 이 응답하지 않습니다. 상태 확인: ${COMPOSE[*]} -f $COMPOSE_FILE --env-file $ENV_FILE ps / logs --tail 100. 메모리 부족(Elasticsearch 포함 최소 8GB 권장)과 vm.max_map_count를 확인하세요."
      fi
      sleep 5
    done
    info "정상: $url"
  done
fi

# ------------------------------------------- 마이그레이션·최초 관리자 확인
step "6/6 DB 마이그레이션과 최초 관리자 확인"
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
    die 8 "최초 관리자 계정($ADMIN_USERID)을 확인하지 못했습니다(조회 결과: ${admins:-조회 불가}). cms_user가 이미 있으면 부트스트랩은 건너뛰어집니다. 기존 계정으로 로그인하거나, 초기화하려면 볼륨 삭제 후 재실행하세요(데이터 삭제 주의)."
  fi
  info "최초 관리자 계정 확인: $ADMIN_USERID (SUPER_ADMIN)"
fi

# -------------------------------------------------------------------- 완료
printf '\n============================================================\n'
printf 'Sunset CMS 셋업 완료\n'
printf '  공개 사이트 (publish): http://localhost:3000\n'
printf '  관리자 포털 (author) : http://localhost:3001\n'
printf '  관리자 아이디        : %s\n' "$ADMIN_USERID"
if [ "$DRY_RUN" = "1" ]; then
  printf '  관리자 비밀번호      : [dry-run] 최초 생성 시 1회만 화면에 표시되고 %s 에 저장됩니다.\n' "$ADMIN_FILE"
elif [ -n "$NEW_ADMIN_PASSWORD" ]; then
  printf '  관리자 비밀번호      : %s  (최초 1회만 표시)\n' "$NEW_ADMIN_PASSWORD"
  printf '  비밀번호 저장 파일   : %s (권한 600, 커밋 금지)\n' "$ADMIN_FILE"
else
  printf '  관리자 비밀번호      : 기존 값 유지. 최초 생성 시 저장된 파일: %s\n' "$ADMIN_FILE"
fi
printf '  첫 로그인 시 비밀번호 변경이 강제됩니다. 변경 후 %s 와\n' "$ADMIN_FILE"
printf '  %s 의 CMS_BOOTSTRAP_ADMIN_PASSWORD 를 삭제하세요.\n' "$ENV_FILE"
printf '  종료: %s -f %s --env-file %s down\n' "${COMPOSE[*]}" "$COMPOSE_FILE" "$ENV_FILE"
printf '============================================================\n'
exit 0
