#!/bin/sh
# 주 DB 최초 초기화 시 복제 접속을 허용한다. 기존 볼륨에는 적용되지 않으므로
# 이중화는 초기화 설치(install --db-ha) 또는 수동 pg_hba 수정 후 켠다.
set -eu
HBA="${PGDATA:-/var/lib/postgresql/data}/pg_hba.conf"
# 기본 pg_hba.conf의 주석 예시(#host replication ...)에 걸리면 규칙이
# 영원히 추가되지 않으므로, 주석이 아닌 실제 host replication 행만 본다.
if ! grep -qE '^[[:space:]]*host[[:space:]]+replication[[:space:]]' "$HBA"; then
  echo "host replication ${POSTGRES_USER:-cms_user} all scram-sha-256" >> "$HBA"
fi
