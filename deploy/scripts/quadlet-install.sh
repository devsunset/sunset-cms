#!/usr/bin/env bash
# Install SUNSET CMS Quadlet units (rootless Podman + systemd user units).
# Usage: deploy/scripts/quadlet-install.sh [env-file]
#   env-file defaults to deploy/compose/.env and must contain the variables
#   from deploy/compose/.env.example. Values are stored as podman secrets,
#   never copied into unit files.
set -euo pipefail
cd "$(dirname "$0")/../.."
ENV_FILE="${1:-deploy/compose/.env}"
[ -f "$ENV_FILE" ] || { echo "env file not found: $ENV_FILE" >&2; exit 1; }
command -v podman >/dev/null || { echo "podman is required" >&2; exit 1; }

get() { grep -E "^$1=" "$ENV_FILE" | tail -1 | cut -d= -f2-; }
secret() { # name value
  [ -n "$2" ] || { echo "missing value for secret $1" >&2; exit 1; }
  printf %s "$2" | podman secret create --replace "$1" - >/dev/null
  echo "secret $1 stored"
}
secret sunset-postgres-password "$(get POSTGRES_PASSWORD)"
secret sunset-redis-password "$(get REDIS_PASSWORD)"
secret sunset-es-password "$(get ES_PASSWORD)"
secret sunset-minio-user "$(get MINIO_ROOT_USER)"
secret sunset-minio-password "$(get MINIO_ROOT_PASSWORD)"
secret sunset-password-pepper "$(get CMS_AUTH_PASSWORD_PEPPER)"
secret sunset-signed-url-secret "$(get CMS_STORAGE_SIGNED_URL_SECRET)"
secret sunset-auth-secret "$(get AUTH_SECRET)"
secret sunset-revalidate-secret "$(get CMS_REVALIDATE_SECRET)"
secret sunset-bootstrap-admin-password "$(get CMS_BOOTSTRAP_ADMIN_PASSWORD)"

UNIT_DIR="${XDG_CONFIG_HOME:-$HOME/.config}/containers/systemd"
mkdir -p "$UNIT_DIR"
cp deploy/quadlet/*.container deploy/quadlet/*.network deploy/quadlet/*.volume "$UNIT_DIR/"
systemctl --user daemon-reload
loginctl enable-linger "$USER" || true
echo "Units installed to $UNIT_DIR"
echo "Build images first (docs/install/single-server-podman.md), then:"
echo "  systemctl --user start sunset-fe-author sunset-publish-proxy sunset-worker"
