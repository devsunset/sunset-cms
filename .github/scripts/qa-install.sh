#!/usr/bin/env bash
# install.sh 고객 관점 검증 (스텁 기반, 실제 Podman/Windows 없이 실행).
#
# 초기화 정책 검증 항목:
#   1) 빈 환경 첫 실행: 확인 없이 진행, .env 자동 생성, 비밀값 길이가 실제
#      정책과 일치(페퍼/기타 64자 hex, 최초 관리자 비밀번호 20자),
#      initial-admin.txt 생성, 완료 안내에 접속 주소/비밀번호 변경 안내 포함.
#   2) --dry-run(최초/기존 상태): 삭제 계획만 출력, 파일·볼륨 불변.
#   3) 기존 상태 재실행 비대화형(지정 없음): 기본 N(유지 배포), 비밀값 유지.
#   4) 기존 상태 재실행 대화형 N: 유지 배포, 잘못된 답: 종료 코드 9, 삭제 없음.
#   5) 빌드 실패(--yes): 종료 코드 6, 기존 .env·볼륨 유지(down 미실행).
#   6) 볼륨 잔존(down -v 후에도 삭제 불가): 종료 코드 10, .env 유지,
#      새 비밀값 미생성.
#   7) 기존 상태 재실행(--yes): 비밀값 전부 교체, 관리자 비밀번호 재표시,
#      허용목록(포트/IMAGE_TAG·고객 연동 설정)만 보존, 빌드 -> down -v -> up 순서.
#   8) 기동 실패: 종료 코드 6 + 포트 확인 안내.
#   9) 헬스체크 시간 초과: 종료 코드 7 + 메모리/vm.max_map_count 안내.
#  10) 대화형 확인(y): 초기화 진행, 비밀값 교체.
#  11) 잘못된 관리자 아이디 서식: 종료 코드 5, 빌드·삭제 없이 .env 유지.
#  12) 브랜드명에 &, |, \ 가 있어도 유지 배포의 .env 교체(sed)가 깨지지 않음.
#      유효한 커스텀 아이디(.·_·@·- 포함)는 초기화 후에도 보존.
#  13) Podman API 소켓(podman.sock)이 꺼져 있으면 빌드 전에 켜고
#      DOCKER_HOST를 지정한다(docker-compose 제공자 접속 실패 방지).
#
# 실제 컨테이너 기동과 Windows(install.bat/ps1) 실행은 이 스크립트 범위 밖이다.
set -u

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
FAILURES=0
CHECKS=0
pass() { CHECKS=$((CHECKS + 1)); echo "PASS: $1"; }
fail() { CHECKS=$((CHECKS + 1)); echo "FAIL: $1"; FAILURES=$((FAILURES + 1)); }
check_code() { # <기대> <설명>
  if [ "$CODE" = "$1" ]; then pass "$2 (종료 코드 $CODE)"; else fail "$2 (종료 코드 $CODE, 기대 $1)"; fi
}
check_contains() { # <설명> <부분 문자열>
  case "$OUT" in *"$2"*) pass "$1" ;; *) fail "$1 (출력에 없음: $2)" ;; esac
}
check_not_contains() { # <설명> <부분 문자열>
  case "$OUT" in *"$2"*) fail "$1 (출력에 있음: $2)" ;; *) pass "$1" ;; esac
}

WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT
mkdir -p "$WORK/repo/deploy/compose" "$WORK/bin" "$WORK/state"
cp "$ROOT/install.sh" "$WORK/repo/install.sh"
echo "# stub compose" > "$WORK/repo/deploy/compose/compose.yaml"
: > "$WORK/state/volumes"
: > "$WORK/state/containers"
: > "$WORK/state/log"
export QA_STUB_STATE="$WORK/state"
mkdir -p "$WORK/run"
export XDG_RUNTIME_DIR="$WORK/run"
unset DOCKER_HOST

# --- 스텁: podman(상태형) / curl / sudo / sysctl ---
cat > "$WORK/bin/podman" <<'STUB'
#!/usr/bin/env bash
# QA 스텁. 볼륨/컨테이너 상태를 $QA_STUB_STATE 파일로 흉내 낸다.
# QA_STUB_BUILD_FAIL / QA_STUB_UP_FAIL / QA_STUB_DOWN_KEEP_VOLUME /
# QA_STUB_VOLUME_RM_FAIL / QA_STUB_DOWN_FAIL_ONCE 로 실패 경로를 강제한다.
STATE="${QA_STUB_STATE:?}"
echo "podman $* DOCKER_HOST=${DOCKER_HOST:-}" >> "$STATE/log"
remove_line() { # <파일> <값>
  grep -vx "$2" "$1" > "$1.tmp" 2>/dev/null || true
  mv "$1.tmp" "$1"
}
case "${1:-}" in
  --version) echo "podman version 5.0.0 (stub)"; exit 0 ;;
  volume)
    case "${2:-}" in
      exists) grep -qx "${3:-}" "$STATE/volumes" ;;
      rm)
        [ "${QA_STUB_VOLUME_RM_FAIL:-0}" = "1" ] && { echo "stub: volume in use" >&2; exit 1; }
        remove_line "$STATE/volumes" "${@: -1}"
        ;;
      ls) cat "$STATE/volumes" ;;
      *) exit 0 ;;
    esac
    exit $?
    ;;
  build)
    [ "${QA_STUB_BUILD_FAIL:-0}" = "1" ] && { echo "stub: build failed" >&2; exit 1; }
    exit 0 ;;
  ps) cat "$STATE/containers"; exit 0 ;;
  network)
    case "${2:-}" in
      ls) echo "sunset-cms_app"; echo "sunset-cms_data" ;;
      *) exit 0 ;;
    esac
    exit 0 ;;
  rm) remove_line "$STATE/containers" "${@: -1}"; exit 0 ;;
  compose)
    shift
    env_file=""
    sub=""
    while [ $# -gt 0 ]; do
      case "$1" in
        -f|--profile) shift 2 ;;
        --env-file) env_file="$2"; shift 2 ;;
        *) sub="$1"; shift; break ;;
      esac
    done
    case "$sub" in
      version) echo "podman-compose version 1.0.0 (stub)"; exit 0 ;;
      build|pull|down|up)
        if [ -n "$env_file" ] && [ ! -f "$env_file" ]; then
          echo "stub: env file missing: $env_file" >&2; exit 1
        fi
        ;;
    esac
    case "$sub" in
      build)
        [ "${QA_STUB_BUILD_FAIL:-0}" = "1" ] && { echo "stub: build failed" >&2; exit 1; }
        exit 0 ;;
      pull) exit 0 ;;
      down)
        if [ "${QA_STUB_DOWN_FAIL_ONCE:-0}" = "1" ] && [ ! -f "$STATE/down-failed" ]; then
          : > "$STATE/down-failed"
          echo "rootless netns: kill network process: permission denied" >&2
          exit 1
        fi
        : > "$STATE/containers"
        case " $* " in
          *" -v "*)
            if [ "${QA_STUB_DOWN_KEEP_VOLUME:-0}" = "1" ]; then
              head -1 "$STATE/volumes" > "$STATE/volumes.tmp"
              mv "$STATE/volumes.tmp" "$STATE/volumes"
            else
              : > "$STATE/volumes"
            fi
            ;;
        esac
        exit 0 ;;
      up)
        printf '%s\n' sunset-cms_postgres-data sunset-cms_postgres-replica-data \
          sunset-cms_redis-data sunset-cms_es-data sunset-cms_minio-data \
          sunset-cms_cms-storage > "$STATE/volumes"
        printf '%s\n' sunset-cms-postgres-1 sunset-cms-api-author-1 \
          sunset-cms-fe-author-1 > "$STATE/containers"
        [ "${QA_STUB_UP_FAIL:-0}" = "1" ] && { echo "stub: port already allocated" >&2; exit 1; }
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
cat > "$WORK/bin/curl" <<'STUB'
#!/usr/bin/env bash
echo "curl $*" >> "${QA_STUB_STATE:?}/log"
[ "${QA_STUB_HEALTH_FAIL:-0}" = "1" ] && exit 7
exit 0
STUB
cat > "$WORK/bin/systemctl" <<'STUB'
#!/usr/bin/env bash
echo "systemctl $*" >> "${QA_STUB_STATE:?}/log"
case " $* " in
  *" podman.socket "*)
    for sock_dir in "$XDG_RUNTIME_DIR/podman" /run/podman; do
      mkdir -p "$sock_dir" 2>/dev/null || continue
      [ -S "$sock_dir/podman.sock" ] && continue
      python3 -c 'import socket,sys; s=socket.socket(socket.AF_UNIX); s.bind(sys.argv[1]); s.close()' \
        "$sock_dir/podman.sock" 2>/dev/null || true
    done
    ;;
esac
exit 0
STUB
printf '#!/usr/bin/env bash\nexec "$@"\n' > "$WORK/bin/sudo"
printf '#!/usr/bin/env bash\nexit 0\n' > "$WORK/bin/sysctl"
# 사전점검 디스크 판정이 실행 환경 여유 공간에 흔들리지 않게 고정한다.
cat > "$WORK/bin/df" <<'STUB'
#!/usr/bin/env bash
echo "Filesystem 1024-blocks Used Available Capacity Mounted on"
echo "stub 104857600 1048576 103809024 1% /"
STUB
chmod +x "$WORK/bin/"*
export PATH="$WORK/bin:$PATH"

OUT=""
CODE=0
run_setup() { # <install 인자...> (비대화형: stdin=/dev/null)
  : > "$WORK/state/log"
  OUT="$(cd "$WORK/repo" && bash install.sh "$@" </dev/null 2>&1)"
  CODE=$?
}
run_setup_env() { # <env 대입...> -- <install 인자...>
  local envs=()
  while [ "$1" != "--" ]; do envs+=("$1"); shift; done
  shift
  : > "$WORK/state/log"
  OUT="$(cd "$WORK/repo" && env "${envs[@]}" bash install.sh "$@" </dev/null 2>&1)"
  CODE=$?
}
run_setup_pty() { # <입력 한 줄> : 대화형(pty)으로 실행
  : > "$WORK/state/log"
  # 설정 1~7번 질문에 답할 만큼 빈 줄(기본값)을 함께 준다.
  OUT="$(printf '%s\n\n\n\n\n\n\n\n\n' "$1" | script -qec "cd '$WORK/repo' && bash install.sh" /dev/null 2>&1)"
  CODE=$?
}
env_val() { sed -n "s/^$1=//p" "$WORK/repo/deploy/compose/.env" | tail -1; }
log_has() { grep -q -- "$1" "$WORK/state/log"; }
log_line() { grep -n "$1" "$WORK/state/log" | head -1 | cut -d: -f1; }
snapshot_env() { cp "$WORK/repo/deploy/compose/.env" "$WORK/env.before"; }
env_unchanged() { cmp -s "$WORK/env.before" "$WORK/repo/deploy/compose/.env"; }

# --- 도움말/사용법 ---
OUT="$(cd "$WORK/repo" && bash install.sh --help 2>&1)"; CODE=$?
check_code 0 "--help"
check_contains "--help에 --yes 안내" "--yes"
OUT="$(cd "$WORK/repo" && bash install.sh --bogus 2>&1)"; CODE=$?
check_code 2 "알 수 없는 옵션"

# --- 2) dry-run(최초): 파일이 생기지 않아야 한다 ---
run_setup --dry-run
check_code 0 "dry-run(최초)"
if [ ! -f "$WORK/repo/deploy/compose/.env" ]; then pass "dry-run은 .env를 만들지 않음"; else fail "dry-run이 .env를 만들었음"; fi
check_contains "dry-run SUNSET 배너" "███████╗"
check_contains "dry-run Y/N 선택 안내 배너" "설치 설정 선택"
check_contains "dry-run 단계 로그" "1/9 Podman 확인"
check_contains "dry-run 설정 선택 처음 안내" "설치 설정은 지금 처음에 모두 고릅니다"
check_contains "dry-run 설정파일 위치 안내" "install-options.env.example"
check_contains "dry-run 최초 설치 안내" "최초 설치"

# --- 1) 빈 환경 첫 실행(비대화형, 확인 없이) ---
run_setup
check_code 0 "첫 실행"
if [ -f "$WORK/repo/deploy/compose/.env" ]; then pass ".env 자동 생성"; else fail ".env 없음"; fi
for key in POSTGRES_PASSWORD REDIS_PASSWORD ES_PASSWORD MINIO_ROOT_PASSWORD \
           CMS_AUTH_PASSWORD_PEPPER CMS_STORAGE_SIGNED_URL_SECRET AUTH_SECRET CMS_REVALIDATE_SECRET; do
  v="$(env_val "$key")"
  if [ "${#v}" = "64" ]; then pass "$key 길이 64"; else fail "$key 길이 ${#v} (기대 64)"; fi
done
v="$(env_val CMS_BOOTSTRAP_ADMIN_PASSWORD)"
if [ "${#v}" = "20" ]; then pass "최초 관리자 비밀번호 길이 20"; else fail "최초 관리자 비밀번호 길이 ${#v} (기대 20)"; fi
check_contains "완료 안내에 관리자 포털 주소" "http://localhost:3001"
check_contains "완료 안내에 LAN 접속·방화벽 안내" "LAN 접속"
check_contains "완료 안내에 비밀번호 강제 변경 안내" "비밀번호 변경이 강제"
check_contains "완료 안내에 재실행 Y/N 주의" "install 재실행 시 Y를 고르면 기존 데이터가 모두 삭제"
if [ -f "$WORK/repo/deploy/compose/initial-admin.txt" ]; then pass "initial-admin.txt 생성"; else fail "initial-admin.txt 없음"; fi
perm="$(stat -c '%a' "$WORK/repo/deploy/compose/.env" 2>/dev/null || echo '?')"
if [ "$perm" = "600" ]; then pass ".env 권한 600"; else fail ".env 권한 $perm (기대 600)"; fi
if [ "$(wc -l < "$WORK/state/volumes")" = "6" ]; then pass "볼륨 6개 생성"; else fail "볼륨 개수 이상"; fi
if log_has "podman build -f deploy/container/Containerfile"; then pass "첫 실행 빌드 수행"; else fail "첫 실행 빌드 없음"; fi
if log_has "enable --now podman.socket"; then pass "소켓 없으면 빌드 전에 podman.socket 활성화"; else fail "podman.socket 활성화 없음"; fi
sock_at="$(log_line 'enable --now podman.socket')"
build_at="$(log_line 'podman build -f deploy/container/Containerfile')"
if [ -n "$sock_at" ] && [ -n "$build_at" ] && [ "$sock_at" -lt "$build_at" ]; then pass "순서: 소켓 활성화 -> 이미지 빌드"; else fail "소켓 활성화가 빌드보다 먼저가 아님 (socket=$sock_at build=$build_at)"; fi
if log_has "DOCKER_HOST=unix://"; then pass "compose에 DOCKER_HOST 소켓 지정"; else fail "DOCKER_HOST 소켓 지정 없음"; fi
# podman-compose는 COMPOSE_PROFILES를 읽지 않으므로 --profile 인자가 있어야 한다.
for profile in redis search storage nginx; do
  if log_has "--profile $profile"; then pass "compose --profile $profile 전달"; else fail "compose --profile $profile 없음"; fi
done
if log_has " down "; then fail "첫 실행에서 down 실행됨"; else pass "첫 실행은 down 없이 진행"; fi

# 비비밀 허용목록과 허용목록 밖 키를 심어 둔다.
printf 'FE_AUTHOR_PORT=13001\nIMAGE_TAG=qa-tag\nUNKNOWN_CUSTOM=drop-me\n' \
  >> "$WORK/repo/deploy/compose/.env"
snapshot_env
OLD_POSTGRES_PW="$(env_val POSTGRES_PASSWORD)"
OLD_ADMIN_PW="$(env_val CMS_BOOTSTRAP_ADMIN_PASSWORD)"

# --- 11) 잘못된 관리자 아이디: .env 기록 전에 중단, 기존 데이터 유지 ---
sed -i "s/^CMS_BOOTSTRAP_ADMIN_USERID=.*/CMS_BOOTSTRAP_ADMIN_USERID=bad'id/" \
  "$WORK/repo/deploy/compose/.env"
snapshot_env
run_setup --yes
check_code 5 "잘못된 관리자 아이디 서식 중단"
check_contains "잘못된 관리자 아이디 안내" "관리자 아이디(CMS_BOOTSTRAP_ADMIN_USERID) 서식이 올바르지 않습니다"
if env_unchanged; then pass "잘못된 관리자 아이디 후 .env 불변"; else fail "잘못된 관리자 아이디 후 .env가 바뀜"; fi
if [ "$(wc -l < "$WORK/state/volumes")" = "6" ]; then pass "잘못된 관리자 아이디 후 볼륨 유지"; else fail "잘못된 관리자 아이디 후 볼륨이 바뀜"; fi
if log_has "podman build"; then fail "잘못된 관리자 아이디인데 빌드 실행됨"; else pass "잘못된 관리자 아이디 시 빌드 미실행"; fi
if log_has " down "; then fail "잘못된 관리자 아이디인데 down 실행됨"; else pass "잘못된 관리자 아이디 시 down 미실행"; fi
# 유효한 커스텀 아이디로 바꿔 이후 초기화 보존까지 함께 검증한다.
sed -i "s/^CMS_BOOTSTRAP_ADMIN_USERID=.*/CMS_BOOTSTRAP_ADMIN_USERID=qa.admin-1@example/" \
  "$WORK/repo/deploy/compose/.env"
snapshot_env

# --- 2) dry-run(기존 상태): 기본 N 유지 계획, --yes면 Y 삭제 계획, 불변 ---
run_setup --dry-run
check_code 0 "dry-run(기존 상태, 기본 N)"
check_contains "dry-run N 유지 계획" "[dry-run] N: 기존 데이터를 유지합니다"
check_contains "dry-run 기존 항목에 볼륨 열거" "sunset-cms_postgres-data"
run_setup --dry-run --yes
check_code 0 "dry-run(기존 상태, --yes Y)"
check_contains "dry-run Y 삭제 계획" "[dry-run] Y: 삭제 계획"
check_contains "dry-run 삭제 계획에 볼륨 열거" "sunset-cms_postgres-data"
check_contains "dry-run 보존 설정 안내" "[dry-run] 보존되는 설정:"
# 설정파일·환경변수 Y는 배너 직후 삭제 경고+confirm, 비대화형이면 중단(9)
OUT="$(cd "$WORK/repo" && CMS_RESET_EXISTING_DATA=Y bash install.sh --dry-run 2>&1)"; CODE=$?
check_code 0 "dry-run(환경변수 Y)"
check_contains "환경변수 Y 삭제 경고" "기존 SUNSET CMS 데이터가 모두 삭제됩니다"
OUT="$(cd "$WORK/repo" && CMS_RESET_EXISTING_DATA=Y bash install.sh </dev/null 2>&1)"; CODE=$?
check_code 9 "비대화형 환경변수 Y는 삭제 확인 없이 중단"
OUT="$(cd "$WORK/repo" && CMS_RESET_EXISTING_DATA=N bash install.sh --dry-run 2>&1)"; CODE=$?
check_code 0 "dry-run(환경변수 N)"
if printf '%s' "$OUT" | grep -q "모두 삭제됩니다"; then fail "N인데 삭제 경고 출력"; else pass "N이면 삭제 경고 없음"; fi
if env_unchanged; then pass "dry-run 후 .env 불변"; else fail "dry-run 후 .env가 바뀜"; fi
if [ "$(wc -l < "$WORK/state/volumes")" = "6" ]; then pass "dry-run 후 볼륨 유지"; else fail "dry-run 후 볼륨이 바뀜"; fi

# --- 3) 비대화형 재실행(지정 없음): 기본 N 유지 배포 ---
run_setup
check_code 0 "비대화형 재실행 기본 N 유지 배포"
check_contains "기본 N 안내" "기존 데이터 처리: N"
if [ "$(env_val POSTGRES_PASSWORD)" = "$OLD_POSTGRES_PW" ]; then pass "유지 배포 후 비밀값 유지"; else fail "유지 배포인데 비밀값이 바뀜"; fi
if log_has " down -v"; then fail "유지 배포인데 down -v 실행됨"; else pass "유지 배포 시 down -v 미실행"; fi
snapshot_env

# --- 4) 대화형 잘못된 답: 재질문 후 기본값 N 유지 / 대화형 N: 유지 배포 ---
run_setup_pty "x"
check_code 0 "대화형 잘못된 답 재질문 후 기본값 진행"
check_contains "잘못된 답 재질문 안내" "Y 또는 N으로 입력해 주세요"
check_contains "선택 요약 출력" "설치 선택 요약"
if [ "$(env_val POSTGRES_PASSWORD)" = "$OLD_POSTGRES_PW" ]; then pass "재질문 기본값 N 후 비밀값 유지"; else fail "재질문 기본값 N인데 비밀값이 바뀜"; fi
if log_has " down -v"; then fail "재질문 기본값 N인데 down -v 실행됨"; else pass "재질문 기본값 N 시 down -v 미실행"; fi
snapshot_env
run_setup_pty "n"
check_code 0 "대화형 N 유지 배포"
for n in 2 3 4 5 6 7; do check_contains "대화형 N이어도 [설정 $n/7] 질문" "[설정 $n/7]"; done
check_contains "대화형 N 안내" "기존 데이터 처리: N"
if [ "$(env_val POSTGRES_PASSWORD)" = "$OLD_POSTGRES_PW" ]; then pass "대화형 N 후 비밀값 유지"; else fail "대화형 N인데 비밀값이 바뀜"; fi
if log_has " down -v"; then fail "대화형 N인데 down -v 실행됨"; else pass "대화형 N 시 down -v 미실행"; fi
snapshot_env

# --- 5) 빌드 실패(--yes): 기존 데이터 보존 ---
run_setup_env QA_STUB_BUILD_FAIL=1 -- --yes
check_code 6 "빌드 실패"
check_contains "빌드 실패 시 기존 데이터 보존 안내" "기존 데이터는 삭제하지 않았습니다"
if env_unchanged; then pass "빌드 실패 후 .env 불변"; else fail "빌드 실패 후 .env가 바뀜"; fi
if [ "$(wc -l < "$WORK/state/volumes")" = "6" ]; then pass "빌드 실패 후 볼륨 유지"; else fail "빌드 실패 후 볼륨이 바뀜"; fi
if log_has " down "; then fail "빌드 실패인데 down 실행됨"; else pass "빌드 실패 시 down 미실행"; fi

# --- 6) 볼륨 잔존: 새 비밀값 생성 전 중단, .env 유지 ---
run_setup_env QA_STUB_DOWN_KEEP_VOLUME=1 QA_STUB_VOLUME_RM_FAIL=1 -- --yes
check_code 10 "볼륨 잔존 시 중단"
check_contains "볼륨 잔존 안내" "새 비밀값을 만들지 않고 중단"
if env_unchanged; then pass "볼륨 잔존 중단 후 .env 불변"; else fail "볼륨 잔존 중단 후 .env가 바뀜"; fi

# --- 7) --yes 재실행: 초기화 후 새로 등록 ---
run_setup --yes
check_code 0 "--yes 재실행 초기화"
if [ "$(env_val POSTGRES_PASSWORD)" != "$OLD_POSTGRES_PW" ]; then pass "재실행 시 비밀값 교체"; else fail "재실행해도 비밀값이 그대로"; fi
NEW_ADMIN_PW="$(env_val CMS_BOOTSTRAP_ADMIN_PASSWORD)"
if [ "$NEW_ADMIN_PW" != "$OLD_ADMIN_PW" ]; then pass "재실행 시 관리자 비밀번호 교체"; else fail "재실행해도 관리자 비밀번호가 그대로"; fi
check_contains "새 관리자 비밀번호 표시" "$NEW_ADMIN_PW"
if [ "$(env_val FE_AUTHOR_PORT)" = "13001" ]; then pass "비비밀 허용목록(FE_AUTHOR_PORT) 보존"; else fail "FE_AUTHOR_PORT 보존 실패"; fi
if [ "$(env_val IMAGE_TAG)" = "qa-tag" ]; then pass "비비밀 허용목록(IMAGE_TAG) 보존"; else fail "IMAGE_TAG 보존 실패"; fi
if [ "$(env_val CMS_BOOTSTRAP_ADMIN_USERID)" = "qa.admin-1@example" ]; then pass "유효한 커스텀 관리자 아이디 보존"; else fail "커스텀 관리자 아이디 보존 실패"; fi
check_contains "완료 안내에 보존된 관리자 아이디" "qa.admin-1@example"
if [ -z "$(env_val UNKNOWN_CUSTOM)" ]; then pass "허용목록 밖 키는 버림"; else fail "허용목록 밖 키가 남음"; fi
check_contains "보존 포트 기준 완료 안내" "http://localhost:13001"
if grep -q "13001" "$WORK/state/log"; then pass "보존 포트 기준 헬스체크"; else fail "헬스체크 포트가 보존값을 따르지 않음"; fi
if [ "$(wc -l < "$WORK/state/volumes")" = "6" ]; then pass "초기화 후 볼륨 6개 재생성"; else fail "초기화 후 볼륨 개수 이상"; fi
build_at="$(log_line 'podman build -f deploy/container/Containerfile')"
down_at="$(log_line ' down ')"
up_at="$(log_line ' up ')"
if [ -n "$build_at" ] && [ -n "$down_at" ] && [ -n "$up_at" ] \
   && [ "$build_at" -lt "$down_at" ] && [ "$down_at" -lt "$up_at" ]; then
  pass "순서: 빌드 -> down -v -> up"
else
  fail "순서 이상 (build=$build_at down=$down_at up=$up_at)"
fi
if grep -q "$NEW_ADMIN_PW" "$WORK/repo/deploy/compose/initial-admin.txt"; then pass "initial-admin.txt 새 비밀번호로 재생성"; else fail "initial-admin.txt 재생성 실패"; fi

# --- 8) 기동 실패(포트 충돌 가정) ---
run_setup_env QA_STUB_UP_FAIL=1 -- --yes
check_code 6 "up 실패"
check_contains "up 실패 안내에 포트 확인 문구" "포트 3000/13001/8081/8082"

# --- 9) 헬스체크 시간 초과 ---
run_setup_env QA_STUB_HEALTH_FAIL=1 INSTALL_TIMEOUT=3 -- --yes
check_code 7 "헬스체크 초과"
check_contains "헬스체크 안내에 메모리(8GB) 문구" "8GB"
check_contains "헬스체크 안내에 vm.max_map_count 문구" "vm.max_map_count"

# --- 10) 대화형 확인(y): 초기화 진행 ---
snapshot_env
OLD_POSTGRES_PW="$(env_val POSTGRES_PASSWORD)"
run_setup_pty "y"
check_code 0 "대화형 확인(y) 초기화"
for n in 2 3 4 5 6 7; do check_contains "대화형 Y면 [설정 $n/7] 다시 질문" "[설정 $n/7]"; done
if [ "$(env_val POSTGRES_PASSWORD)" != "$OLD_POSTGRES_PW" ]; then pass "대화형 확인 후 비밀값 교체"; else fail "대화형 확인 후에도 비밀값이 그대로"; fi
check_not_contains "기존 비밀번호 유지 안내 없음" "기존 값 유지"

# --- 12) 브랜드명 &, |, \ 이스케이프(유지 배포 .env 교체) ---
printf 'CMS_BRAND_NAME=Old Brand\n' >> "$WORK/repo/deploy/compose/.env"
run_setup_env CMS_BRAND_NAME='A & B | C \ D' -- --keep-data
check_code 0 "브랜드명 특수문자 유지 배포"
if [ "$(env_val CMS_BRAND_NAME)" = '"A & B | C \\ D"' ]; then
  pass "브랜드명 &, |, \\ 리터럴 보존"
else
  fail "브랜드명이 깨짐: $(env_val CMS_BRAND_NAME)"
fi

# --- 13) down 실패(rootless netns) 자동 복구 폴백 ---
run_setup_env QA_STUB_DOWN_FAIL_ONCE=1 -- --yes
check_code 0 "down 실패 후 자동 복구로 설치 계속"
check_contains "자동 복구 안내" "자동 복구합니다"
if log_has "network prune"; then pass "네트워크 정리 폴백 실행"; else fail "네트워크 정리 폴백 미실행"; fi
if log_has "volume rm"; then pass "볼륨 개별 삭제 폴백 실행"; else fail "볼륨 개별 삭제 폴백 미실행"; fi

echo "qa-install checks=$CHECKS failures=$FAILURES"
[ "$FAILURES" -eq 0 ]
