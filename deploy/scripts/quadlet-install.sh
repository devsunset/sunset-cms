#!/usr/bin/env bash
# Install SUNSET CMS Quadlet units (rootless Podman + systemd user units).
# Usage: deploy/scripts/quadlet-install.sh [env-file]
#   env-file defaults to deploy/compose/.env and must contain the variables
#   from deploy/compose/.env.example. Secret values are stored as podman
#   secrets, never copied into unit files. The non-secret trusted-proxy
#   settings (CMS_SECURITY_RATE_LIMIT_TRUSTED_PROXY_HOPS,
#   CMS_TRUSTED_PROXY_HOPS, NGINX_TRUSTED_PROXIES) are written into the
#   copied units so Quadlet matches the compose defaults/behaviour.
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

# 신뢰 프록시 설정(비밀 아님)을 env 파일에서 복사된 유닛으로 전달한다.
# 값이 없으면 compose 기본값(홉 1, NGINX 목록 비움)을 유지한다. 허용 문자만
# 통과시켜 sed 치환이 깨지지 않게 한다.
get_optional() { grep -E "^$1=" "$ENV_FILE" | tail -1 | cut -d= -f2- || true; }
set_unit_env() { # unit key value
  sed -i "s|^Environment=$2=.*|Environment=$2=$3|" "$UNIT_DIR/$1"
  grep -q "^Environment=$2=$3\$" "$UNIT_DIR/$1" || {
    echo "failed to set $2 in $1" >&2; exit 1; }
}
hops() { # key -> validated hop count (default 1)
  local value
  value="$(get_optional "$1")"
  value="${value:-1}"
  case "$value" in
    ''|*[!0-9]*)
      echo "$1 must be an integer 0..10: $value" >&2; exit 1 ;;
  esac
  if [ "${#value}" -gt 2 ] || [ "$value" -gt 10 ]; then
    echo "$1 must be an integer 0..10: $value" >&2; exit 1
  fi
  printf %s "$value"
}
RATE_LIMIT_HOPS="$(hops CMS_SECURITY_RATE_LIMIT_TRUSTED_PROXY_HOPS)"
BFF_HOPS="$(hops CMS_TRUSTED_PROXY_HOPS)"
NGINX_PROXIES="$(get_optional NGINX_TRUSTED_PROXIES)"
case "$NGINX_PROXIES" in
  *[!A-Za-z0-9.:/,]*)
    echo "NGINX_TRUSTED_PROXIES must be comma-separated CIDRs: $NGINX_PROXIES" >&2
    exit 1 ;;
esac
set_unit_env sunset-api-author.container \
  CMS_SECURITY_RATE_LIMIT_TRUSTED_PROXY_HOPS "$RATE_LIMIT_HOPS"
set_unit_env sunset-api-publish.container \
  CMS_SECURITY_RATE_LIMIT_TRUSTED_PROXY_HOPS "$RATE_LIMIT_HOPS"
set_unit_env sunset-fe-author.container CMS_TRUSTED_PROXY_HOPS "$BFF_HOPS"
set_unit_env sunset-fe-publish.container CMS_TRUSTED_PROXY_HOPS "$BFF_HOPS"
set_unit_env sunset-publish-proxy.container NGINX_TRUSTED_PROXIES "$NGINX_PROXIES"
echo "trusted-proxy settings applied (rate-limit hops=$RATE_LIMIT_HOPS, BFF hops=$BFF_HOPS)"
systemctl --user daemon-reload
loginctl enable-linger "${USER:-$(id -un)}" || true
echo "Units installed to $UNIT_DIR"
echo "Build images first (docs/install/single-server-podman.md), then:"
echo "  systemctl --user start sunset-fe-author sunset-publish-proxy sunset-worker"
