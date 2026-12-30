#!/usr/bin/env bash
# Restore a backup created by deploy/scripts/backup.sh.
# Usage: deploy/scripts/restore.sh backups/sunset-YYYYMMDD-HHMMSS
# Modes: MODE=podman (default) | MODE=kubectl (NAMESPACE, PG_POD, MINIO_POD)
# WARNING: replaces the current database contents and, by default, makes
# object storage exactly match the backup (objects created after the backup
# are deleted). Set RESTORE_OBJECTS_MODE=merge to keep newer objects.
# Stop app services first:
#   systemctl --user stop sunset-api-author sunset-api-publish sunset-worker
set -euo pipefail
MODE="${MODE:-podman}"
POSTGRES_DB="${POSTGRES_DB:-sunset-cms}"
POSTGRES_USER="${POSTGRES_USER:-cms_user}"
POSTGRES_CONTAINER="${POSTGRES_CONTAINER:-sunset-postgres}"
MINIO_CONTAINER="${MINIO_CONTAINER:-sunset-minio}"
RESTORE_OBJECTS_MODE="${RESTORE_OBJECTS_MODE:-exact}"
SRC="${1:?backup directory is required}"
[ -f "$SRC/db.dump" ] || { echo "db.dump not found in $SRC" >&2; exit 1; }

if [ -f "$SRC/db.dump.sha256" ]; then
  if command -v sha256sum >/dev/null 2>&1; then
    (cd "$SRC" && sha256sum -c db.dump.sha256)
  elif command -v shasum >/dev/null 2>&1; then
    (cd "$SRC" && shasum -a 256 -c db.dump.sha256)
  fi
fi

if [ "$MODE" = "podman" ]; then
  podman exec -i "$POSTGRES_CONTAINER" pg_restore -U "$POSTGRES_USER" \
    -d "$POSTGRES_DB" --clean --if-exists < "$SRC/db.dump"
  if [ -d "$SRC/objects" ]; then
    if [ "$RESTORE_OBJECTS_MODE" = "exact" ]; then
      podman exec "$MINIO_CONTAINER" sh -c 'find /data -mindepth 1 -delete'
    fi
    podman cp "$SRC/objects/." "$MINIO_CONTAINER:/data/"
  fi
elif [ "$MODE" = "kubectl" ]; then
  : "${NAMESPACE:?NAMESPACE is required}" "${PG_POD:?PG_POD is required for kubectl mode}"
  kubectl -n "$NAMESPACE" exec -i "$PG_POD" -- pg_restore -U "$POSTGRES_USER" \
    -d "$POSTGRES_DB" --clean --if-exists < "$SRC/db.dump"
  if [ -d "$SRC/objects" ] && [ -n "${MINIO_POD:-}" ]; then
    if [ "$RESTORE_OBJECTS_MODE" = "exact" ]; then
      kubectl -n "$NAMESPACE" exec "$MINIO_POD" -- sh -c 'find /data -mindepth 1 -delete'
    fi
    kubectl -n "$NAMESPACE" cp "$SRC/objects/." "$MINIO_POD:/data/"
  fi
else
  echo "unknown MODE: $MODE" >&2; exit 1
fi
echo "restore complete. Start app services again, then run search reindex."
