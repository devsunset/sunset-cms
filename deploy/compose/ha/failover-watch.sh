#!/bin/sh
# 자동 전환 감시: 주 DB가 연속으로 응답하지 않고 복제본이 스탠바이 상태면
# 복제본을 승격(pg_promote)한다. HAProxy는 balance first + backup 구성으로
# 평소 주 서버에, 주 서버가 fall 임계만큼 실패하면 복제본에 연결을 보낸다
# (pgsql-check는 접속 가능 여부만 보며 읽기 전용 여부는 보지 않는다.
#  haproxy.cfg 주석 참고).
#
# 스플릿브레인과 펜싱:
# - 합의(consensus)나 외부 펜싱(STONITH)이 없어 네트워크 분할 시 양쪽이
#   주가 되는 것을 완전히 막을 수 없다. 그래서 승격 직전에 주 DB를 다시
#   확인해(pg_isready + SQL 접속) 살아 있으면 승격을 중단한다.
# - 승격 후 옛 주 DB가 돌아와 양쪽 다 쓰기 가능해지면, 옛 주 DB를
#   읽기 전용으로 펜싱(default_transaction_read_only=on + 기존 세션 종료)해
#   데이터가 갈라지는 것을 막는다. 이때 HAProxy는 balance first라 옛 주
#   DB를 우선하므로 쓰기가 실패할 수 있다. 운영자는 옛 주 DB를 재복제
#   (pg_rewind 또는 베이스 백업 재수신)하고
#   ALTER SYSTEM RESET default_transaction_read_only 후 다시 붙여야 한다.
# - 승격이 끝나면 역할이 바뀌므로, 재복제 후에는 PRIMARY_HOST/REPLICA_HOST를
#   바꾼 구성으로 감시를 재시작해야 다음 장애도 자동 전환된다.
#
# 임계 정렬: 기본값은 연속 3회 실패(간격 5초, pg_isready 타임아웃 3초)라
# 승격 판단까지 거부 응답이면 약 10초, 무응답이면 약 19초 걸린다.
# HAProxy fall 7 x inter 3초(약 21초)는 그 뒤에 복제본으로 넘기므로,
# 넘어간 시점에는 승격이 끝나 쓰기가 가능하다. 임계를 바꾸면 haproxy.cfg의
# fall도 함께 맞춰야 한다.
set -u
PRIMARY_HOST="${PRIMARY_HOST:-postgres}"
REPLICA_HOST="${REPLICA_HOST:-postgres-replica}"
DB_USER="${POSTGRES_USER:-cms_user}"
DB_NAME="${POSTGRES_DB:-sunset-cms}"
THRESHOLD="${FAILOVER_THRESHOLD:-3}"
INTERVAL="${FAILOVER_INTERVAL_SECONDS:-5}"
case "$THRESHOLD" in ''|*[!0-9]*|0)
  echo "[failover] FAILOVER_THRESHOLD는 양의 정수여야 합니다: $THRESHOLD" >&2; exit 1 ;;
esac
case "$INTERVAL" in ''|*[!0-9]*|0)
  echo "[failover] FAILOVER_INTERVAL_SECONDS는 양의 정수여야 합니다: $INTERVAL" >&2; exit 1 ;;
esac
failures=0
fenced=0

in_recovery() { # <host> -> t(스탠바이) / f(쓰기 가능) / unknown
  psql -h "$1" -U "$DB_USER" -d "$DB_NAME" -tAc \
    'SELECT pg_is_in_recovery()' 2>/dev/null || echo unknown
}

fence_old_primary() {
  psql -h "$PRIMARY_HOST" -U "$DB_USER" -d "$DB_NAME" -v ON_ERROR_STOP=1 -q \
    -c "ALTER SYSTEM SET default_transaction_read_only = 'on'" \
    -c 'SELECT pg_reload_conf()' \
    -c "SELECT pg_terminate_backend(pid) FROM pg_stat_activity
         WHERE pid <> pg_backend_pid() AND backend_type = 'client backend'" \
    >/dev/null 2>&1
}

echo "[failover] 감시 시작: primary=$PRIMARY_HOST replica=$REPLICA_HOST threshold=$THRESHOLD interval=${INTERVAL}s"
while true; do
  if pg_isready -h "$PRIMARY_HOST" -U "$DB_USER" -t 3 >/dev/null 2>&1; then
    failures=0
    # 양쪽 다 쓰기 가능하면 스플릿브레인이다. 옛 주 DB를 펜싱한다.
    if [ "$(in_recovery "$PRIMARY_HOST")" = "f" ] \
       && [ "$(in_recovery "$REPLICA_HOST")" = "f" ]; then
      if [ "$fenced" = "0" ]; then
        echo "[failover] 경고: 주/복제본 모두 쓰기 가능합니다(스플릿브레인). 옛 주 DB($PRIMARY_HOST)를 읽기 전용으로 펜싱합니다."
        if fence_old_primary; then
          fenced=1
          echo "[failover] 펜싱 완료. 옛 주 DB는 재복제 후 ALTER SYSTEM RESET default_transaction_read_only 를 실행하고 다시 붙이세요(docs/operations/database-ha.md)."
        else
          echo "[failover] 펜싱 실패. 즉시 수동으로 옛 주 DB를 중단하고 재복제하세요(docs/operations/database-ha.md)."
        fi
      fi
    else
      fenced=0
    fi
  else
    failures=$((failures + 1))
    echo "[failover] 주 DB 응답 없음 ($failures/$THRESHOLD)"
    if [ "$failures" -ge "$THRESHOLD" ]; then
      # 승격 직전 재확인: 일시 장애였거나 SQL로는 살아 있으면 승격하지 않는다.
      if pg_isready -h "$PRIMARY_HOST" -U "$DB_USER" -t 3 >/dev/null 2>&1 \
         || psql -h "$PRIMARY_HOST" -U "$DB_USER" -d "$DB_NAME" -tAc 'SELECT 1' >/dev/null 2>&1; then
        echo "[failover] 주 DB가 다시 응답해 승격을 중단합니다."
      elif [ "$(in_recovery "$REPLICA_HOST")" = "t" ]; then
        echo "[failover] 복제본을 승격합니다."
        # pg_promote는 시간 초과 시 종료 코드 0에 f를 돌려주므로 반환값을 본다.
        promote_result="$(psql -h "$REPLICA_HOST" -U "$DB_USER" -d "$DB_NAME" -tAc \
            'SELECT pg_promote(true, 60)' 2>/dev/null || echo error)"
        if [ "$promote_result" = "t" ]; then
          echo "[failover] 승격 완료. 옛 주 DB는 재복제 후에만 다시 붙이세요. 역할이 바뀌었으니 감시 구성의 PRIMARY_HOST/REPLICA_HOST도 교체하세요."
        else
          echo "[failover] 승격에 실패했습니다. 수동 전환 절차를 따르세요(docs/operations/database-ha.md)."
        fi
      elif [ "$(in_recovery "$REPLICA_HOST")" = "f" ]; then
        echo "[failover] 복제본이 이미 쓰기 가능 상태입니다(승격 완료로 판단)."
      else
        echo "[failover] 복제본 상태를 확인할 수 없어 승격하지 않습니다."
      fi
      failures=0
    fi
  fi
  sleep "$INTERVAL"
done
