#!/usr/bin/env bash
# Restore a backup created by deploy/scripts/backup.sh (podman mode).
# Usage: deploy/scripts/restore.sh backups/sunset-YYYYMMDD-HHMMSS
# WARNING: replaces the current database contents. Stop app services first:
#   systemctl --user stop sunset-api-author sunset-api-publish sunset-worker
set -euo pipefail
SRC="${1:?backup directory is required}"
[ -f "$SRC/db.dump" ] || { echo "db.dump not found in $SRC" >&2; exit 1; }
podman exec -i sunset-postgres pg_restore -U "${POSTGRES_USER:-cms_user}"   -d sunset-cms --clean --if-exists < "$SRC/db.dump"
if [ -d "$SRC/objects" ]; then
  podman cp "$SRC/objects/." sunset-minio:/data/
fi
echo "restore complete. Start app services again."
