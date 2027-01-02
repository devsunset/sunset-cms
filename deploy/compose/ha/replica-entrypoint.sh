#!/bin/sh
# 복제본 기동: 데이터가 비어 있으면 주 DB에서 베이스 백업을 받아 복제를 시작한다.
#
# PostgreSQL 서버는 root로 실행할 수 없고 데이터 디렉터리 소유자가 실행
# 사용자와 같아야 한다. 컨테이너가 root로 시작하면(compose 기본) 소유권을
# postgres로 넘기고 gosu로 권한을 내린 뒤 자기 자신을 다시 실행한다.
# Helm처럼 비특권 사용자(runAsUser)로 시작하면 그 단계는 건너뛴다.
set -eu
DATA_DIR="${PGDATA:-/var/lib/postgresql/data}"
PRIMARY_HOST="${PRIMARY_HOST:-postgres}"
DB_USER="${POSTGRES_USER:-cms_user}"
SLOT_NAME="${REPLICATION_SLOT:-sunset_replica}"

if [ "$(id -u)" = "0" ]; then
  mkdir -p "$DATA_DIR"
  chown -R postgres:postgres "$DATA_DIR"
  exec gosu postgres sh "$0" "$@"
fi

mkdir -p "$DATA_DIR"
# 완성 판정: pg_basebackup -R 은 전송이 끝난 뒤에야 standby.signal과
# primary_conninfo를 쓴다. PG_VERSION만 있고 이 둘이 없으면 중단된
# 부분 백업이므로, 그대로 기동하지 말고 지우고 다시 받는다.
replica_complete() {
  [ -s "$DATA_DIR/PG_VERSION" ] && [ -f "$DATA_DIR/standby.signal" ] \
    && grep -q 'primary_conninfo' "$DATA_DIR/postgresql.auto.conf" 2>/dev/null
}
if ! replica_complete; then
  echo "[replica] 주 DB($PRIMARY_HOST)에서 베이스 백업을 받습니다."
  until pg_isready -h "$PRIMARY_HOST" -U "$DB_USER" >/dev/null 2>&1; do
    sleep 2
  done
  # dotfile 포함 전부 지운다(rm /* 는 dotfile을 남긴다).
  find "$DATA_DIR" -mindepth 1 -maxdepth 1 -exec rm -rf {} +
  # 슬롯이 이미 있으면(이전 시도 잔존) --create-slot이 실패하므로,
  # 존재 여부를 확인해 있을 때만 재사용한다.
  slot_exists="$(psql -h "$PRIMARY_HOST" -U "$DB_USER" -d postgres -tAc \
    "SELECT 1 FROM pg_replication_slots WHERE slot_name = '$SLOT_NAME'" \
    2>/dev/null || true)"
  if [ "$slot_exists" = "1" ]; then
    echo "[replica] 기존 복제 슬롯($SLOT_NAME)을 재사용합니다."
    pg_basebackup -h "$PRIMARY_HOST" -U "$DB_USER" -D "$DATA_DIR" \
      -Fp -Xs -P -R --slot="$SLOT_NAME"
  else
    pg_basebackup -h "$PRIMARY_HOST" -U "$DB_USER" -D "$DATA_DIR" \
      -Fp -Xs -P -R --slot="$SLOT_NAME" --create-slot
  fi
  replica_complete || {
    echo "[replica] 베이스 백업이 완성되지 않았습니다(standby.signal 없음)." >&2
    exit 1
  }
  echo "[replica] 복제 설정을 마쳤습니다."
fi
exec postgres -c hot_standby=on -c wal_level=replica
