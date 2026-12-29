#!/usr/bin/env bash
# Back up SUNSET CMS database and object storage.
# Modes:
#   MODE=podman (default)  containers sunset-postgres / sunset-minio
#   MODE=kubectl           set NAMESPACE and RELEASE; uses kubectl exec
# Output: $BACKUP_DIR/sunset-YYYYMMDD-HHMMSS/{db.dump,objects/}
set -euo pipefail
MODE="${MODE:-podman}"
BACKUP_DIR="${BACKUP_DIR:-./backups}"
STAMP="$(date +%Y%m%d-%H%M%S)"
OUT="$BACKUP_DIR/sunset-$STAMP"
mkdir -p "$OUT/objects"

if [ "$MODE" = "podman" ]; then
  podman exec sunset-postgres pg_dump -U "${POSTGRES_USER:-cms_user}" -Fc sunset-cms > "$OUT/db.dump"
  podman cp sunset-minio:/data/. "$OUT/objects/"
elif [ "$MODE" = "kubectl" ]; then
  : "${NAMESPACE:?NAMESPACE is required}" "${RELEASE:?RELEASE is required}"
  kubectl -n "$NAMESPACE" exec "deploy/${RELEASE}-api-author" -- true >/dev/null
  echo "For managed databases use the provider snapshot/PITR feature." >&2
  echo "For in-cluster PostgreSQL set PG_POD and run pg_dump there." >&2
  : "${PG_POD:?PG_POD is required for kubectl mode}"
  kubectl -n "$NAMESPACE" exec "$PG_POD" -- pg_dump -U "${POSTGRES_USER:-cms_user}" -Fc sunset-cms > "$OUT/db.dump"
else
  echo "unknown MODE: $MODE" >&2; exit 1
fi
echo "backup written to $OUT"
