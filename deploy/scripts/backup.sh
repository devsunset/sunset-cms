#!/usr/bin/env bash
# Back up SUNSET CMS database and object storage.
# Modes:
#   MODE=podman (default)  containers $POSTGRES_CONTAINER / $MINIO_CONTAINER
#   MODE=kubectl           NAMESPACE, PG_POD required; MINIO_POD for objects
# Output: $BACKUP_DIR/sunset-YYYYMMDD-HHMMSS/{db.dump,db.dump.sha256,objects/}
# Env: POSTGRES_DB (default sunset-cms), POSTGRES_USER, BACKUP_KEEP_DAYS
#      (when set, sunset-* backup dirs older than that many days are pruned)
set -euo pipefail
MODE="${MODE:-podman}"
BACKUP_DIR="${BACKUP_DIR:-./backups}"
POSTGRES_DB="${POSTGRES_DB:-sunset-cms}"
POSTGRES_USER="${POSTGRES_USER:-cms_user}"
POSTGRES_CONTAINER="${POSTGRES_CONTAINER:-sunset-postgres}"
MINIO_CONTAINER="${MINIO_CONTAINER:-sunset-minio}"
STAMP="$(date +%Y%m%d-%H%M%S)"
OUT="$BACKUP_DIR/sunset-$STAMP"
mkdir -p "$OUT/objects"

if [ "$MODE" = "podman" ]; then
  podman exec "$POSTGRES_CONTAINER" pg_dump -U "$POSTGRES_USER" -Fc "$POSTGRES_DB" > "$OUT/db.dump"
  podman cp "$MINIO_CONTAINER:/data/." "$OUT/objects/"
elif [ "$MODE" = "kubectl" ]; then
  : "${NAMESPACE:?NAMESPACE is required}" "${PG_POD:?PG_POD is required for kubectl mode}"
  kubectl -n "$NAMESPACE" exec "$PG_POD" -- pg_dump -U "$POSTGRES_USER" -Fc "$POSTGRES_DB" > "$OUT/db.dump"
  if [ -n "${MINIO_POD:-}" ]; then
    kubectl -n "$NAMESPACE" cp "$MINIO_POD:/data/." "$OUT/objects/"
  else
    echo "MINIO_POD not set: object storage not backed up; bucket versioning/replication must cover it." >&2
  fi
else
  echo "unknown MODE: $MODE" >&2; exit 1
fi

# Integrity: checksum + dump listing must be readable.
if command -v sha256sum >/dev/null 2>&1; then
  (cd "$OUT" && sha256sum db.dump > db.dump.sha256)
elif command -v shasum >/dev/null 2>&1; then
  (cd "$OUT" && shasum -a 256 db.dump > db.dump.sha256)
fi
if [ "$MODE" = "podman" ]; then
  podman exec -i "$POSTGRES_CONTAINER" pg_restore --list < "$OUT/db.dump" > /dev/null
fi

if [ -n "${BACKUP_KEEP_DAYS:-}" ]; then
  find "$BACKUP_DIR" -maxdepth 1 -type d -name 'sunset-*' -mtime "+$BACKUP_KEEP_DAYS" -exec rm -rf {} +
fi
echo "backup written to $OUT"
