#!/usr/bin/env bash
# full-setup.ps1 Docker API 파이프 장애 검증 (스텁 기반, Windows 없이 실행).
#
# 실기기 장애 재현: podman compose가 docker-compose.exe에 위임하는데
# Podman 머신의 Docker API 파이프(win-sshproxy)가 뜨지 않아
# "failed to connect to the docker API at npipe:////./pipe/..."로 실패.
# FULL_SETUP_DOCKER_API_PIPE 파일 존재 여부로 파이프 상태를 흉내 낸다.
#
# 시나리오:
#   1) 파이프 정상: 머신 재시작 없이 진행, 전체 성공.
#   2) 파이프 없음 -> 머신 자동 재시작(stop/start) -> 파이프 복구 -> 성공.
#   3) 파이프 없음 -> 재시작해도 복구 안 됨 -> 종료 코드 3, 수동 조치 안내,
#      compose 빌드 미실행, 기존 .env 유지.
#   4) 파이프 없음 + 재시작 실패 + podman-compose 있음 -> 우회해 성공.
set -u

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
FAILURES=0
CHECKS=0
pass() { CHECKS=$((CHECKS + 1)); echo "PASS: $1"; }
fail() { CHECKS=$((CHECKS + 1)); echo "FAIL: $1"; FAILURES=$((FAILURES + 1)); }
check_code() {
  if [ "$CODE" = "$1" ]; then pass "$2 (종료 코드 $CODE)"; else fail "$2 (종료 코드 $CODE, 기대 $1)"; fi
}
check_contains() {
  case "$OUT" in *"$2"*) pass "$1" ;; *) fail "$1 (출력에 없음: $2)" ;; esac
}
log_has() { grep -q "$1" "$WORK/state/log"; }
log_line() { grep -n "$1" "$WORK/state/log" | head -1 | cut -d: -f1; }

if ! command -v pwsh >/dev/null 2>&1; then
  echo "pwsh 없음: full-setup.ps1 스텁 검증 건너뜀"
  exit 0
fi

WORK="$(mktemp -d)"
HEALTH_PIDS=""
cleanup() {
  # shellcheck disable=SC2086
  [ -n "$HEALTH_PIDS" ] && kill $HEALTH_PIDS 2>/dev/null
  rm -rf "$WORK"
}
trap cleanup EXIT
mkdir -p "$WORK/repo/scripts" "$WORK/repo/deploy/compose" "$WORK/bin" "$WORK/bin-compose" "$WORK/state"
cp "$ROOT/scripts/full-setup.ps1" "$WORK/repo/scripts/full-setup.ps1"
echo "# stub compose" > "$WORK/repo/deploy/compose/compose.yaml"
export QA_STUB_STATE="$WORK/state"
export FULL_SETUP_DOCKER_API_PIPE="$WORK/state/docker-pipe"
export FULL_SETUP_TIMEOUT=30
export FULL_SETUP_DOCKER_API_WAIT_SEC=3

# --- 스텁: wsl / podman(상태형) / podman-compose ---
printf '#!/usr/bin/env bash\nexit 0\n' > "$WORK/bin/wsl"
cat > "$WORK/bin/podman" <<'STUB'
#!/usr/bin/env bash
STATE="${QA_STUB_STATE:?}"
echo "podman $*" >> "$STATE/log"
remove_line() {
  grep -vx "$2" "$1" > "$1.tmp" 2>/dev/null || true
  mv "$1.tmp" "$1"
}
case "${1:-}" in
  --version) echo "podman version 5.8.10 (stub)"; exit 0 ;;
  info) exit 0 ;;
  machine)
    case "${2:-}" in
      inspect) exit 0 ;;
      list) echo "podman-machine-default"; exit 0 ;;
      stop) rm -f "$FULL_SETUP_DOCKER_API_PIPE"; exit 0 ;;
      start)
        [ "${QA_STUB_PIPE_RECOVER:-0}" = "1" ] && : > "$FULL_SETUP_DOCKER_API_PIPE"
        exit 0 ;;
      ssh) exit 0 ;;
      *) exit 0 ;;
    esac
    ;;
  volume)
    case "${2:-}" in
      exists) grep -qx "${3:-}" "$STATE/volumes" ;;
      rm) remove_line "$STATE/volumes" "${3:-}" ;;
      *) exit 0 ;;
    esac
    exit $?
    ;;
  ps) cat "$STATE/containers"; exit 0 ;;
  rm) remove_line "$STATE/containers" "${@: -1}"; exit 0 ;;
  compose)
    shift
    sub=""
    while [ $# -gt 0 ]; do
      case "$1" in
        -f|--env-file) shift 2 ;;
        *) sub="$1"; shift; break ;;
      esac
    done
    case "$sub" in
      version)
        echo '>>>> Executing external compose provider "docker-compose.exe". <<<<' >&2
        echo "Docker Compose version v2.0.0 (stub)"; exit 0 ;;
      build|pull) exit 0 ;;
      down) : > "$STATE/containers"; : > "$STATE/volumes"; exit 0 ;;
      up)
        printf '%s\n' sunset-cms_postgres-data sunset-cms_redis-data \
          sunset-cms_es-data sunset-cms_minio-data > "$STATE/volumes"
        printf '%s\n' sunset-cms-postgres-1 sunset-cms-api-author-1 \
          sunset-cms-fe-author-1 > "$STATE/containers"
        exit 0 ;;
      exec)
        case " $* " in
          *flyway_schema_history*) echo "0" ;;
          *cms_user*) echo "1" ;;
          *) echo "" ;;
        esac
        exit 0 ;;
      *) exit 0 ;;
    esac
    ;;
  *) exit 0 ;;
esac
STUB
cat > "$WORK/bin-compose/podman-compose" <<'STUB'
#!/usr/bin/env bash
STATE="${QA_STUB_STATE:?}"
echo "podman-compose $*" >> "$STATE/log"
sub=""
while [ $# -gt 0 ]; do
  case "$1" in
    -f|--env-file) shift 2 ;;
    *) sub="$1"; shift; break ;;
  esac
done
case "$sub" in
  version) echo "podman-compose version 1.0.0 (stub)"; exit 0 ;;
  build|pull) exit 0 ;;
  down) : > "$STATE/containers"; : > "$STATE/volumes"; exit 0 ;;
  up)
    printf '%s\n' sunset-cms_postgres-data sunset-cms_redis-data \
      sunset-cms_es-data sunset-cms_minio-data > "$STATE/volumes"
    printf '%s\n' sunset-cms-postgres-1 sunset-cms-api-author-1 \
      sunset-cms-fe-author-1 > "$STATE/containers"
    exit 0 ;;
  exec)
    case " $* " in
      *flyway_schema_history*) echo "0" ;;
      *cms_user*) echo "1" ;;
      *) echo "" ;;
    esac
    exit 0 ;;
  *) exit 0 ;;
esac
STUB
chmod +x "$WORK/bin/"* "$WORK/bin-compose/"*

# --- 헬스체크 스텁 서버 (모든 경로 200) ---
cat > "$WORK/health.py" <<'PY'
import http.server
import socket
import sys
import threading


class Handler(http.server.BaseHTTPRequestHandler):
    def do_GET(self):
        self.send_response(200)
        self.end_headers()
        self.wfile.write(b'{"status":"UP"}')

    def log_message(self, *args):
        pass


class ServerV6(http.server.ThreadingHTTPServer):
    address_family = socket.AF_INET6


for port in [int(p) for p in sys.argv[1:]]:
    for cls, addr in [(http.server.ThreadingHTTPServer, ('127.0.0.1', port)),
                      (ServerV6, ('::1', port))]:
        try:
            srv = cls(addr, Handler)
        except OSError:
            continue
        threading.Thread(target=srv.serve_forever, daemon=True).start()
threading.Event().wait()
PY
python3 "$WORK/health.py" 18081 18082 13001 13000 &
HEALTH_PIDS="$!"

reset_state() { # <pipe: present|absent>
  printf '%s\n' sunset-cms_postgres-data sunset-cms_redis-data \
    sunset-cms_es-data sunset-cms_minio-data > "$WORK/state/volumes"
  printf '%s\n' sunset-cms-postgres-1 sunset-cms-api-author-1 \
    sunset-cms-fe-author-1 > "$WORK/state/containers"
  : > "$WORK/state/log"
  cat > "$WORK/repo/deploy/compose/.env" <<'ENV'
POSTGRES_PASSWORD=stub
REDIS_PASSWORD=stub
ES_PASSWORD=stub
MINIO_ROOT_USER=stub
MINIO_ROOT_PASSWORD=stub
CMS_AUTH_PASSWORD_PEPPER=stub
CMS_STORAGE_SIGNED_URL_SECRET=stub
AUTH_SECRET=stub
CMS_BOOTSTRAP_ADMIN_PASSWORD=stub
FE_AUTHOR_PORT=13001
FE_PUBLISH_PORT=13000
API_AUTHOR_PORT=18081
API_PUBLISH_PORT=18082
ENV
  echo "stub" > "$WORK/repo/deploy/compose/initial-admin.txt"
  cp "$WORK/repo/deploy/compose/.env" "$WORK/env.before"
  if [ "$1" = "present" ]; then
    : > "$FULL_SETUP_DOCKER_API_PIPE"
  else
    rm -f "$FULL_SETUP_DOCKER_API_PIPE"
  fi
}

OUT=""
CODE=0
run_ps1() { # <recover 0|1> <extra PATH dir or empty>
  local extra_path="$WORK/bin"
  [ -n "$2" ] && extra_path="$2:$WORK/bin"
  OUT="$(cd "$WORK/repo" && QA_STUB_PIPE_RECOVER="$1" PATH="$extra_path:$PATH" \
    pwsh -NoProfile -File ./scripts/full-setup.ps1 -Yes </dev/null 2>&1)"
  CODE=$?
}

# --- 1) 파이프 정상: 재시작 없이 성공 ---
reset_state present
run_ps1 0 ""
check_code 0 "파이프 정상 시 전체 성공"
check_contains "파이프 연결 확인 안내" "Docker API 파이프 연결 확인"
if log_has "machine stop"; then fail "파이프 정상인데 머신 재시작함"; else pass "파이프 정상 시 머신 재시작 없음"; fi

# --- 2) 파이프 없음 -> 자동 재시작 -> 복구 -> 성공 ---
reset_state absent
run_ps1 1 ""
check_code 0 "파이프 복구 후 전체 성공"
check_contains "재시작 후 연결 확인 안내" "재시작 후 Docker API 파이프 연결 확인"
stop_at="$(log_line 'machine stop')"
start_at="$(log_line 'machine start')"
build_at="$(log_line 'compose -f .* build')"
if [ -n "$stop_at" ] && [ -n "$start_at" ] && [ -n "$build_at" ] \
   && [ "$stop_at" -lt "$start_at" ] && [ "$start_at" -lt "$build_at" ]; then
  pass "순서: machine stop -> start -> compose build"
else
  fail "복구 순서 이상 (stop=$stop_at start=$start_at build=$build_at)"
fi

# --- 3) 재시작해도 복구 안 됨: 안내 후 중단, 기존 데이터 유지 ---
reset_state absent
run_ps1 0 ""
check_code 3 "파이프 복구 실패 시 중단"
check_contains "원인 안내(win-sshproxy)" "win-sshproxy"
check_contains "수동 조치 안내(rootful)" "podman machine set --rootful"
check_contains "수동 조치 안내(podman-compose 설치)" "pip install podman-compose"
check_contains "기존 데이터 유지 안내" "기존 데이터는 삭제하지 않았습니다"
if log_has "compose -f .* build"; then fail "복구 실패인데 빌드 실행됨"; else pass "복구 실패 시 빌드 미실행"; fi
if cmp -s "$WORK/env.before" "$WORK/repo/deploy/compose/.env"; then
  pass "복구 실패 후 .env 불변"
else
  fail "복구 실패 후 .env가 바뀜"
fi

# --- 4) podman-compose 우회 ---
reset_state absent
run_ps1 0 "$WORK/bin-compose"
check_code 0 "podman-compose 우회 후 전체 성공"
check_contains "우회 안내" "podman-compose 제공자로 우회"
if log_has "podman-compose -f .* build"; then pass "우회 제공자로 빌드 수행"; else fail "우회 제공자 빌드 없음"; fi

echo "qa-full-setup-ps1 checks=$CHECKS failures=$FAILURES"
[ "$FAILURES" -eq 0 ]
