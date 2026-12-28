#!/usr/bin/env bash
# full-setup.sh 고객 관점 검증 (스텁 기반, 실제 Podman/Windows 없이 실행).
#
# 검증 항목:
#   1) 빈 환경 첫 실행: .env 자동 생성, 비밀값 길이가 실제 정책과 일치
#      (페퍼/기타 64자 hex, 최초 관리자 비밀번호 20자), initial-admin.txt 생성,
#      완료 안내에 접속 주소/아이디/비밀번호 변경 안내 포함.
#   2) 재실행 멱등성: .env 내용 불변, 관리자 비밀번호 재표시 없음, 종료 코드 0.
#   3) 포트 충돌 등으로 compose up 실패 시: 종료 코드 6 + 포트 확인 안내.
#   4) 헬스체크 시간 초과 시: 종료 코드 7 + 메모리/vm.max_map_count 안내.
#   5) --dry-run: 파일 생성 없이 종료 코드 0.
#
# 실제 컨테이너 기동과 Windows(full-setup.bat/ps1) 실행은 이 스크립트 범위 밖이다.
set -u

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
FAILURES=0
pass() { echo "PASS: $1"; }
fail() { echo "FAIL: $1"; FAILURES=$((FAILURES + 1)); }

WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT
mkdir -p "$WORK/repo/deploy/compose" "$WORK/bin"
cp "$ROOT/full-setup.sh" "$WORK/repo/full-setup.sh"
echo "# stub compose" > "$WORK/repo/deploy/compose/compose.yaml"

# --- 스텁: podman / curl / sudo / sysctl ---
cat > "$WORK/bin/podman" <<'STUB'
#!/usr/bin/env bash
# QA 스텁. QA_STUB_UP_FAIL=1 이면 compose up 실패, psql 질의는 고정 응답.
for a in "$@"; do
  case "$a" in
    --version) echo "podman version 5.0.0 (stub)"; exit 0 ;;
  esac
done
if [ "${1:-}" = "compose" ]; then
  shift
  case " $* " in
    *" version "*) echo "podman-compose version 1.0.0 (stub)"; exit 0 ;;
    *" up "*) [ "${QA_STUB_UP_FAIL:-0}" = "1" ] && { echo "stub: port already allocated" >&2; exit 1; }; exit 0 ;;
    *" exec "*)
      case " $* " in
        *flyway_schema_history*) echo "0" ;;
        *cms_user*) echo "1" ;;
        *) echo "" ;;
      esac
      exit 0 ;;
  esac
fi
exit 0
STUB
cat > "$WORK/bin/curl" <<'STUB'
#!/usr/bin/env bash
[ "${QA_STUB_HEALTH_FAIL:-0}" = "1" ] && exit 7
exit 0
STUB
printf '#!/usr/bin/env bash\nexec "$@"\n' > "$WORK/bin/sudo"
printf '#!/usr/bin/env bash\nexit 0\n' > "$WORK/bin/sysctl"
chmod +x "$WORK/bin/"*
export PATH="$WORK/bin:$PATH"

run_setup() { # <추가 env...> -> stdout+stderr는 $OUT, 종료코드는 $CODE
  OUT="$(cd "$WORK/repo" && env "$@" bash full-setup.sh 2>&1)"
  CODE=$?
}
env_val() { sed -n "s/^$1=//p" "$WORK/repo/deploy/compose/.env" | tail -1; }

# 5) dry-run 먼저: 파일이 생기지 않아야 한다
OUT="$(cd "$WORK/repo" && bash full-setup.sh --dry-run 2>&1)"; CODE=$?
[ "$CODE" = "0" ] && pass "dry-run 종료 코드 0" || fail "dry-run 종료 코드 $CODE"
[ ! -f "$WORK/repo/deploy/compose/.env" ] && pass "dry-run은 .env를 만들지 않음" || fail "dry-run이 .env를 만들었음"

# 1) 빈 환경 첫 실행
run_setup
[ "$CODE" = "0" ] && pass "첫 실행 종료 코드 0" || { fail "첫 실행 종료 코드 $CODE"; echo "$OUT" | tail -20; }
[ -f "$WORK/repo/deploy/compose/.env" ] && pass ".env 자동 생성" || fail ".env 없음"
for key in POSTGRES_PASSWORD REDIS_PASSWORD ES_PASSWORD MINIO_ROOT_PASSWORD \
           CMS_AUTH_PASSWORD_PEPPER CMS_STORAGE_SIGNED_URL_SECRET AUTH_SECRET; do
  v="$(env_val "$key")"
  [ "${#v}" = "64" ] && pass "$key 길이 64" || fail "$key 길이 ${#v} (기대 64)"
done
v="$(env_val CMS_BOOTSTRAP_ADMIN_PASSWORD)"
[ "${#v}" = "20" ] && pass "최초 관리자 비밀번호 길이 20" || fail "최초 관리자 비밀번호 길이 ${#v} (기대 20)"
case "$OUT" in *"http://localhost:3001"*) pass "완료 안내에 관리자 포털 주소" ;; *) fail "완료 안내에 관리자 포털 주소 없음" ;; esac
case "$OUT" in *"비밀번호 변경이 강제"*) pass "완료 안내에 비밀번호 강제 변경 안내" ;; *) fail "강제 변경 안내 없음" ;; esac
[ -f "$WORK/repo/deploy/compose/initial-admin.txt" ] && pass "initial-admin.txt 생성" || fail "initial-admin.txt 없음"
perm="$(stat -c '%a' "$WORK/repo/deploy/compose/.env" 2>/dev/null || echo '?')"
[ "$perm" = "600" ] && pass ".env 권한 600" || fail ".env 권한 $perm (기대 600)"

# 2) 재실행 멱등성
cp "$WORK/repo/deploy/compose/.env" "$WORK/env.before"
run_setup
[ "$CODE" = "0" ] && pass "재실행 종료 코드 0" || fail "재실행 종료 코드 $CODE"
cmp -s "$WORK/env.before" "$WORK/repo/deploy/compose/.env" \
  && pass "재실행해도 .env 불변(멱등)" || fail "재실행 시 .env가 바뀜"
case "$OUT" in *"기존 값 유지"*) pass "재실행 시 기존 비밀번호 유지 안내" ;; *) fail "재실행 안내 문구 없음" ;; esac

# 3) compose up 실패(포트 충돌 가정)
run_setup QA_STUB_UP_FAIL=1
[ "$CODE" = "6" ] && pass "up 실패 시 종료 코드 6" || fail "up 실패 시 종료 코드 $CODE (기대 6)"
case "$OUT" in *"포트 3000/3001/8081/8082"*) pass "up 실패 안내에 포트 확인 문구" ;; *) fail "up 실패 안내에 포트 문구 없음" ;; esac

# 4) 헬스체크 시간 초과
run_setup QA_STUB_HEALTH_FAIL=1 FULL_SETUP_TIMEOUT=3
[ "$CODE" = "7" ] && pass "헬스체크 초과 시 종료 코드 7" || fail "헬스체크 초과 시 종료 코드 $CODE (기대 7)"
case "$OUT" in *"8GB"*) pass "헬스체크 안내에 메모리(8GB) 문구" ;; *) fail "헬스체크 안내에 메모리 문구 없음" ;; esac
case "$OUT" in *"vm.max_map_count"*) pass "헬스체크 안내에 vm.max_map_count 문구" ;; *) fail "vm.max_map_count 문구 없음" ;; esac

echo "qa-full-setup failures=$FAILURES"
[ "$FAILURES" -eq 0 ]
