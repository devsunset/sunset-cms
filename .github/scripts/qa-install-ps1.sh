#!/usr/bin/env bash
# install.ps1 Docker API 파이프 장애 검증 (스텁 기반, Windows 없이 실행).
#
# 실기기 장애 재현: podman compose가 docker-compose.exe에 위임하는데
# Podman 머신의 Docker API 파이프(win-sshproxy)가 뜨지 않아
# "failed to connect to the docker API at npipe:////./pipe/..."로 실패.
# INSTALL_DOCKER_API_PIPE 파일 존재 여부로 파이프 상태를 흉내 낸다.
#
# 시나리오:
#   1) 파이프 정상: 머신 재시작 없이 진행, 전체 성공.
#   2) 파이프 없음 -> 머신 자동 재시작(stop/start) -> 파이프 복구 -> 성공.
#   3) 파이프 없음 -> 재시작해도 복구 안 됨 -> 종료 코드 3, 수동 조치 안내,
#      compose 빌드 미실행, 기존 .env 유지.
#   4) 파이프 없음 + 재시작 실패 + podman-compose 있음 -> 우회해 성공.
#   5) 파이프 없음 + 기존 컨테이너 실행 중 -> SUNSET 컨테이너 종료 ->
#      머신 재시작 -> 파이프 복구 -> 성공. 다른 프로젝트 컨테이너는 미종료.
#   6) 파이프 복구 실패 -> podman-compose 자동 설치(pip) -> 우회 성공.
#      시나리오 3은 자동 설치까지 실패해 안내 후 중단되는 경우다.
#   7) PATH에 podman이 없음(설치 직후 PATH 미갱신) -> 전체 경로를 확정해
#      PATH와 podman-compose --podman-path로 전달 -> 우회 기동 성공.
#   8) docker-compose가 PATH에 없어 podman compose 실패 -> winget이
#      "already installed"로 응답 -> WinGet Links에서 다시 탐색해 성공.
#   9) 잘못된 관리자 아이디 서식 -> 종료 코드 5, 빌드·삭제 없이 .env 유지.
#  10) 브랜드명에 $&, $$가 있어도 유지 배포의 .env 교체(-replace)가 깨지지 않음.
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
  # 건너뛰고 성공으로 보고하면 install.ps1 회귀를 놓친다. pwsh가 없는
  # 환경에서는 검증이 안 된 것이므로 실패로 처리한다.
  echo "FAIL: pwsh 없음: install.ps1 스텁 검증을 실행할 수 없습니다(PowerShell 설치 필요)"
  exit 1
fi

WORK="$(mktemp -d)"
HEALTH_PIDS=""
cleanup() {
  # shellcheck disable=SC2086
  [ -n "$HEALTH_PIDS" ] && kill $HEALTH_PIDS 2>/dev/null
  rm -rf "$WORK"
}
trap cleanup EXIT
mkdir -p "$WORK/repo/scripts" "$WORK/repo/deploy/compose" "$WORK/bin" "$WORK/bin-compose" "$WORK/state" "$WORK/userbase/Scripts"
cp "$ROOT/scripts/install.ps1" "$WORK/repo/scripts/install.ps1"
echo "# stub compose" > "$WORK/repo/deploy/compose/compose.yaml"
export QA_STUB_STATE="$WORK/state"
export INSTALL_DOCKER_API_PIPE="$WORK/state/docker-pipe"
export INSTALL_TIMEOUT=30
export INSTALL_DOCKER_API_WAIT_SEC=3
export QA_STUB_USER_BASE="$WORK/userbase"
export QA_STUB_PC_TEMPLATE="$WORK/bin-compose/podman-compose"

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
      stop) rm -f "$INSTALL_DOCKER_API_PIPE"; exit 0 ;;
      start)
        if [ "${QA_STUB_PIPE_RECOVER:-0}" = "1" ]; then
          : > "$INSTALL_DOCKER_API_PIPE"
        elif [ "${QA_STUB_PIPE_RECOVER:-0}" = "stopped" ] \
             && ! grep -q '^sunset-cms' "$STATE/running" 2>/dev/null; then
          # 실행 중인 SUNSET 컨테이너가 없을 때만 파이프가 뜬다.
          : > "$INSTALL_DOCKER_API_PIPE"
        fi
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
  ps)
    case " $* " in
      *" -a "*) cat "$STATE/containers" ;;
      *) cat "$STATE/running" ;;
    esac
    exit 0 ;;
  stop) remove_line "$STATE/running" "${@: -1}"; exit 0 ;;
  rm) remove_line "$STATE/containers" "${@: -1}"; remove_line "$STATE/running" "${@: -1}"; exit 0 ;;
  compose)
    shift
    sub=""
    while [ $# -gt 0 ]; do
      case "$1" in
        -f|--env-file|--profile) shift 2 ;;
        *) sub="$1"; shift; break ;;
      esac
    done
    case "$sub" in
      version)
        if [ "${QA_STUB_COMPOSE_NEEDS_DC:-0}" = "1" ] && ! command -v docker-compose >/dev/null 2>&1; then
          echo 'Error: no compose provider found (stub)' >&2; exit 1
        fi
        echo '>>>> Executing external compose provider "docker-compose.exe". <<<<' >&2
        echo "Docker Compose version v2.0.0 (stub)"; exit 0 ;;
      build|pull) exit 0 ;;
      down) : > "$STATE/containers"; : > "$STATE/running"; : > "$STATE/volumes"; exit 0 ;;
      up)
        printf '%s\n' sunset-cms_postgres-data sunset-cms_redis-data \
          sunset-cms_es-data sunset-cms_minio-data > "$STATE/volumes"
        printf '%s\n' sunset-cms-postgres-1 sunset-cms-api-author-1 \
          sunset-cms-fe-author-1 > "$STATE/containers"
        cp "$STATE/containers" "$STATE/running"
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
    -f|--env-file|--podman-path|--profile) shift 2 ;;
    *) sub="$1"; shift; break ;;
  esac
done
case "$sub" in
  version) echo "podman-compose version 1.0.0 (stub)"; exit 0 ;;
  build|pull) exit 0 ;;
  down) : > "$STATE/containers"; : > "$STATE/running"; : > "$STATE/volumes"; exit 0 ;;
  up)
    printf '%s\n' sunset-cms_postgres-data sunset-cms_redis-data \
      sunset-cms_es-data sunset-cms_minio-data > "$STATE/volumes"
    printf '%s\n' sunset-cms-postgres-1 sunset-cms-api-author-1 \
      sunset-cms-fe-author-1 > "$STATE/containers"
    cp "$STATE/containers" "$STATE/running"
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
cat > "$WORK/bin/py" <<'STUB'
#!/usr/bin/env bash
STATE="${QA_STUB_STATE:?}"
echo "py $*" >> "$STATE/log"
case " $* " in
  *" -m site --user-base "*) echo "${QA_STUB_USER_BASE:?}"; exit 0 ;;
  *" -m pip install "*)
    if [ "${QA_STUB_PIP_INSTALL:-0}" = "1" ]; then
      mkdir -p "$QA_STUB_USER_BASE/Scripts"
      cp "${QA_STUB_PC_TEMPLATE:?}" "$QA_STUB_USER_BASE/Scripts/podman-compose"
      chmod +x "$QA_STUB_USER_BASE/Scripts/podman-compose"
      echo "Successfully installed podman-compose (stub)"
      exit 0
    fi
    echo "pip install failed (stub)" >&2
    exit 1 ;;
  *" -m ensurepip "*) exit 0 ;;
  *" -m podman_compose "*)
    shift 2
    exec "$QA_STUB_USER_BASE/Scripts/podman-compose" "$@" ;;
  *) exit 0 ;;
esac
STUB
cp "$WORK/bin/py" "$WORK/bin/python"
cat > "$WORK/bin/pip" <<'STUB'
#!/usr/bin/env bash
STATE="${QA_STUB_STATE:?}"
echo "pip $*" >> "$STATE/log"
if [ "${QA_STUB_PIP_INSTALL:-0}" = "1" ]; then
  mkdir -p "$QA_STUB_USER_BASE/Scripts"
  cp "${QA_STUB_PC_TEMPLATE:?}" "$QA_STUB_USER_BASE/Scripts/podman-compose"
  chmod +x "$QA_STUB_USER_BASE/Scripts/podman-compose"
  exit 0
fi
exit 1
STUB
cp "$WORK/bin/pip" "$WORK/bin/pip3"
mkdir -p "$WORK/bin-winget"
cat > "$WORK/bin-winget/winget" <<'STUB'
#!/usr/bin/env bash
STATE="${QA_STUB_STATE:?}"
echo "winget $*" >> "$STATE/log"
# 이미 설치된 docker-compose가 WinGet Links에만 있는 상태 재현.
# pwsh의 Join-Path는 Linux에서 백슬래시를 슬래시로 정규화하므로
# 실제 중첩 디렉터리로 만든다(Windows의 Microsoft\WinGet\Links와 동일 위치).
links="${QA_STUB_LOCALAPPDATA:?}/Microsoft/WinGet/Links"
mkdir -p "$links"
printf '#!/usr/bin/env bash\necho "docker-compose $*" >> "%s/log"\nexit 0\n' "$STATE" > "$links/docker-compose"
chmod +x "$links/docker-compose"
echo "Found an existing package already installed. Trying to upgrade the installed package..."
echo "No available upgrade found."
exit 0
STUB
chmod +x "$WORK/bin/"* "$WORK/bin-compose/"* "$WORK/bin-winget/"*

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
python3 "$WORK/health.py" 18081 18082 18093 13001 13000 &
HEALTH_PIDS="$!"

reset_state() { # <pipe: present|absent>
  printf '%s\n' sunset-cms_postgres-data sunset-cms_redis-data \
    sunset-cms_es-data sunset-cms_minio-data > "$WORK/state/volumes"
  printf '%s\n' sunset-cms-postgres-1 sunset-cms-api-author-1 \
    sunset-cms-fe-author-1 > "$WORK/state/containers"
  printf '%s\n' sunset-cms-postgres-1 sunset-cms-api-author-1 \
    sunset-cms-fe-author-1 other-app-1 > "$WORK/state/running"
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
CMS_REVALIDATE_SECRET=stub
CMS_BOOTSTRAP_ADMIN_PASSWORD=stub
FE_AUTHOR_PORT=13001
FE_PUBLISH_PORT=13000
API_AUTHOR_PORT=18081
API_PUBLISH_PORT=18082
WORKER_PORT=18093
ENV
  echo "stub" > "$WORK/repo/deploy/compose/initial-admin.txt"
  cp "$WORK/repo/deploy/compose/.env" "$WORK/env.before"
  rm -f "$WORK/userbase/Scripts/podman-compose"
  if [ "$1" = "present" ]; then
    : > "$INSTALL_DOCKER_API_PIPE"
  else
    rm -f "$INSTALL_DOCKER_API_PIPE"
  fi
}

OUT=""
CODE=0
run_ps1() { # <recover 0|1|stopped> <extra PATH dir or empty> [pip install 0|1]
  local extra_path="$WORK/bin"
  [ -n "$2" ] && extra_path="$2:$WORK/bin"
  OUT="$(cd "$WORK/repo" && QA_STUB_PIPE_RECOVER="$1" QA_STUB_PIP_INSTALL="${3:-0}" \
    PATH="$extra_path:$PATH" \
    pwsh -NoProfile -File ./scripts/install.ps1 -Yes </dev/null 2>&1)"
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
check_contains "자동 복구 후 연결 확인 안내" "자동 복구 후 Docker API 파이프 연결 확인"
stop_at="$(log_line 'machine stop')"
start_at="$(log_line 'machine start')"
build_at="$(log_line 'podman build -f deploy/container/Containerfile')"
if [ -n "$stop_at" ] && [ -n "$start_at" ] && [ -n "$build_at" ] \
   && [ "$stop_at" -lt "$start_at" ] && [ "$start_at" -lt "$build_at" ]; then
  pass "순서: machine stop -> start -> podman build"
else
  fail "복구 순서 이상 (stop=$stop_at start=$start_at build=$build_at)"
fi

# --- 3) 재시작해도 복구 안 됨: 안내 후 중단, 기존 데이터 유지 ---
reset_state absent
run_ps1 0 ""
check_code 3 "파이프 복구와 자동 설치 모두 실패 시 중단"
check_contains "원인 안내(win-sshproxy)" "win-sshproxy"
check_contains "자동 설치 실패 안내" "podman-compose 자동 설치도 실패했습니다"
check_contains "수동 조치 안내(podman-compose 설치)" "py -m pip install --user podman-compose"
if log_has "py -m pip install --user podman-compose"; then
  pass "중단 전에 자동 설치를 실제로 시도함"
else
  fail "자동 설치 시도 없이 중단함"
fi
check_contains "기존 데이터 유지 안내" "기존 데이터(볼륨·비밀값)는 삭제하지 않았습니다"
if log_has "podman build -f deploy/container/Containerfile"; then fail "복구 실패인데 빌드 실행됨"; else pass "복구 실패 시 빌드 미실행"; fi
if [ -s "$WORK/state/volumes" ]; then pass "복구 실패 후 볼륨 유지"; else fail "복구 실패 후 볼륨이 사라짐"; fi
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
if log_has "podman build -f deploy/container/Containerfile"; then pass "우회 후 podman build 직접 빌드 수행"; else fail "우회 후 직접 빌드 없음"; fi

# --- 5) 기존 컨테이너 실행 중: 종료 후 재시작해야 파이프 복구 ---
reset_state absent
run_ps1 stopped ""
check_code 0 "컨테이너 종료 후 자동 복구로 전체 성공"
check_contains "컨테이너 종료 안내" "기존 SUNSET CMS 컨테이너 종료(복구용, 데이터 유지)"
cstop_at="$(log_line 'podman stop -t 10 sunset-cms-postgres-1')"
mstop_at="$(log_line 'machine stop')"
mstart_at="$(log_line 'machine start')"
build_at="$(log_line 'podman build -f deploy/container/Containerfile')"
if [ -n "$cstop_at" ] && [ -n "$mstop_at" ] && [ -n "$mstart_at" ] && [ -n "$build_at" ] \
   && [ "$cstop_at" -lt "$mstop_at" ] && [ "$mstop_at" -lt "$mstart_at" ] \
   && [ "$mstart_at" -lt "$build_at" ]; then
  pass "순서: 컨테이너 종료 -> machine stop -> start -> podman build"
else
  fail "자동 복구 순서 이상 (cstop=$cstop_at mstop=$mstop_at mstart=$mstart_at build=$build_at)"
fi
if log_has "podman stop .*other-app"; then
  fail "다른 프로젝트 컨테이너까지 종료함"
else
  pass "다른 프로젝트 컨테이너 미종료"
fi
if log_has "volume rm"; then
  # 초기화 단계의 볼륨 삭제는 정상. 복구 단계(빌드 전)에는 없어야 한다.
  vrm_at="$(log_line 'volume rm')"
  if [ "$vrm_at" -gt "$build_at" ]; then
    pass "복구 단계에서 볼륨 삭제 없음(삭제는 초기화 단계에서만)"
  else
    fail "복구 단계에서 볼륨 삭제 발생"
  fi
else
  pass "복구 단계에서 볼륨 삭제 없음"
fi

# --- 6) 파이프 복구 실패 -> podman-compose 자동 설치 -> 우회 성공 ---
reset_state absent
run_ps1 0 "" 1
check_code 0 "자동 설치 우회 후 전체 성공"
check_contains "자동 설치 안내" "podman-compose를 자동 설치해 우회합니다"
check_contains "자동 설치 완료 안내" "podman-compose 자동 설치 완료"
check_contains "우회 안내" "podman-compose 제공자로 우회합니다"
install_at="$(log_line 'py -m pip install --user podman-compose')"
build_at="$(log_line 'podman build -f deploy/container/Containerfile')"
if [ -n "$install_at" ] && [ -n "$build_at" ] && [ "$install_at" -lt "$build_at" ]; then
  pass "순서: 자동 설치 -> 직접 빌드"
else
  fail "자동 설치 순서 이상 (install=$install_at build=$build_at)"
fi
if log_has "^podman compose -f .* build"; then
  fail "우회 후에도 docker-compose 제공자로 빌드함"
else
  pass "우회 후 docker-compose 제공자 미사용"
fi

# --- 7) PATH에 podman 없음: 전체 경로 확정 후 --podman-path 전달 ---
# 설치 직후 PATH가 갱신 안 된 세션 재현. podman은 PATH에 없고
# INSTALL_PODMAN_EXE로만 찾을 수 있다. 스크립트가 그 폴더를 PATH에
# 넣고 podman-compose에는 --podman-path로 전체 경로를 전달해야 한다.
reset_state absent
mkdir -p "$WORK/bin-nopodman"
cp "$WORK/bin/wsl" "$WORK/bin/py" "$WORK/bin/python" \
  "$WORK/bin/pip" "$WORK/bin/pip3" "$WORK/bin-nopodman/"
OUT="$(cd "$WORK/repo" && QA_STUB_PIPE_RECOVER=0 QA_STUB_PIP_INSTALL=1 \
  INSTALL_PODMAN_EXE="$WORK/bin/podman" \
  PATH="$WORK/bin-nopodman:$PATH" \
  pwsh -NoProfile -File ./scripts/install.ps1 -Yes </dev/null 2>&1)"
CODE=$?
check_code 0 "PATH에 podman 없어도 전체 경로 확정 후 전체 성공"
check_contains "podman 실행 파일 경로 안내" "podman 실행 파일: $WORK/bin/podman"
if log_has "podman-compose -f .* --podman-path $WORK/bin/podman up"; then
  pass "기동 명령에 --podman-path 전체 경로 전달"
else
  fail "기동 명령에 --podman-path 없음"
fi

# --- 8) docker-compose가 PATH에 없음 + winget already installed -> 재탐색 성공 ---
reset_state present
mkdir -p "$WORK/localappdata"
OUT="$(cd "$WORK/repo" && QA_STUB_PIPE_RECOVER=0 QA_STUB_PIP_INSTALL=0 \
  QA_STUB_COMPOSE_NEEDS_DC=1 QA_STUB_LOCALAPPDATA="$WORK/localappdata" \
  LOCALAPPDATA="$WORK/localappdata" \
  PATH="$WORK/bin-winget:$WORK/bin:$PATH" \
  pwsh -NoProfile -File ./scripts/install.ps1 -Yes </dev/null 2>&1)"
CODE=$?
check_code 0 "winget already installed 후 재탐색으로 전체 성공"
check_contains "already installed를 설치된 것으로 처리" "docker-compose가 이미 설치돼 있습니다"
check_contains "podman compose 사용 안내" "podman compose 사용"
if log_has "winget install --id Docker.DockerCompose"; then
  pass "제공자 없을 때 winget 설치 시도"
else
  fail "winget 설치 시도 없음"
fi

# --- 9) 잘못된 관리자 아이디: .env 기록 전에 중단, 기존 데이터 유지 ---
reset_state present
printf "CMS_BOOTSTRAP_ADMIN_USERID=bad'id\n" >> "$WORK/repo/deploy/compose/.env"
cp "$WORK/repo/deploy/compose/.env" "$WORK/env.before"
run_ps1 0 ""
check_code 5 "잘못된 관리자 아이디 서식 중단"
check_contains "잘못된 관리자 아이디 안내" "관리자 아이디(CMS_BOOTSTRAP_ADMIN_USERID) 서식이 올바르지 않습니다"
if cmp -s "$WORK/env.before" "$WORK/repo/deploy/compose/.env"; then
  pass "잘못된 관리자 아이디 후 .env 불변"
else
  fail "잘못된 관리자 아이디 후 .env가 바뀜"
fi
if [ -s "$WORK/state/volumes" ]; then pass "잘못된 관리자 아이디 후 볼륨 유지"; else fail "잘못된 관리자 아이디 후 볼륨이 사라짐"; fi
if log_has "podman build"; then fail "잘못된 관리자 아이디인데 빌드 실행됨"; else pass "잘못된 관리자 아이디 시 빌드 미실행"; fi

# --- 10) 브랜드명 $ 이스케이프(유지 배포 .env 교체) ---
reset_state present
printf 'CMS_BRAND_NAME=Old Brand\n' >> "$WORK/repo/deploy/compose/.env"
# shellcheck disable=SC2016 # $&/$$/$1는 리터럴 브랜드명이다
OUT="$(cd "$WORK/repo" && QA_STUB_PIPE_RECOVER=0 QA_STUB_PIP_INSTALL=0 \
  PATH="$WORK/bin:$PATH" \
  pwsh -NoProfile -File ./scripts/install.ps1 -KeepData -BrandName 'A $& B $$ C $1' </dev/null 2>&1)"
CODE=$?
check_code 0 "브랜드명 $ 특수문자 유지 배포"
# shellcheck disable=SC2016
if grep -Fxq 'CMS_BRAND_NAME="A $$& B $$$$ C $$1"' "$WORK/repo/deploy/compose/.env"; then
  pass '브랜드명 $&, $$, $1 리터럴 보존'
else
  fail "브랜드명이 깨짐: $(grep '^CMS_BRAND_NAME=' "$WORK/repo/deploy/compose/.env")"
fi

# 기존 .env 값이 있어도 설정 2~7번 질문을 건너뛰면 안 된다(Y/N 공통).
if grep -A5 'function Test-EarlySpecified' "$ROOT/scripts/install.ps1" | grep -q 'EarlyEnvText'; then
  fail "Test-EarlySpecified가 기존 .env로 질문을 건너뜀"
else
  pass "기존 .env 값으로 설정 질문을 건너뛰지 않음"
fi

echo "qa-install-ps1 checks=$CHECKS failures=$FAILURES"
[ "$FAILURES" -eq 0 ]
