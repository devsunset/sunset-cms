#!/usr/bin/env bash
# Provision one tenant instance (silo multi-tenancy: namespace + release per
# customer). Generates namespace manifest, Helm values and a Secret template
# with key names only; fill secret values through your secret manager.
# Usage: tenant-provision.sh <tenant> <publish-host> <author-host> [out-dir]
set -euo pipefail
TENANT="${1:?tenant name is required}"
PUBLISH_HOST="${2:?publish host is required}"
AUTHOR_HOST="${3:?author host is required}"
OUT="${4:-./tenants/$TENANT}"
if [[ ! $TENANT =~ ^[a-z0-9]([-a-z0-9]*[a-z0-9])?$ ]]; then
  echo "tenant must be a DNS label: $TENANT" >&2; exit 1
fi
mkdir -p "$OUT"
cat > "$OUT/namespace.yaml" <<EOF
apiVersion: v1
kind: Namespace
metadata:
  name: sunset-$TENANT
  labels:
    app.kubernetes.io/part-of: sunset-cms
    sunset.cms/tenant: $TENANT
EOF
cat > "$OUT/values.yaml" <<EOF
existingSecret: sunset-cms-secrets
config:
  datasourceUrl: "jdbc:postgresql://postgres-$TENANT:5432/sunset-cms"
  corsAllowedOrigins: "https://$PUBLISH_HOST,https://$AUTHOR_HOST"
  authUrl: "https://$AUTHOR_HOST"
ingress:
  publish:
    host: $PUBLISH_HOST
  author:
    host: $AUTHOR_HOST
EOF
cat > "$OUT/secret-template.yaml" <<'EOF'
# Fill values via External Secrets / sealed-secrets / kubectl create secret.
# Never commit real values.
apiVersion: v1
kind: Secret
metadata:
  name: sunset-cms-secrets
type: Opaque
stringData:
  SPRING_DATASOURCE_PASSWORD: "CHANGE_ME"
  SPRING_DATA_REDIS_PASSWORD: "CHANGE_ME"
  ELASTICSEARCH_PASSWORD: "CHANGE_ME"
  STORAGE_CLOUD_ACCESS_KEY: "CHANGE_ME"
  STORAGE_CLOUD_SECRET_KEY: "CHANGE_ME"
  CMS_AUTH_PASSWORD_PEPPER: "CHANGE_ME"
  CMS_STORAGE_SIGNED_URL_SECRET: "CHANGE_ME"
  CMS_BOOTSTRAP_ADMIN_PASSWORD: "CHANGE_ME"
  AUTH_SECRET: "CHANGE_ME"
  CMS_REVALIDATE_SECRET: "CHANGE_ME"
EOF
cat > "$OUT/README.txt" <<EOF
kubectl apply -f namespace.yaml
# create the Secret in namespace sunset-$TENANT, then:
helm upgrade --install sunset-$TENANT deploy/helm/sunset-cms \\
  --namespace sunset-$TENANT -f values.yaml
# Backup: MODE=kubectl NAMESPACE=sunset-$TENANT PG_POD=<pg-pod> MINIO_POD=<minio-pod> deploy/scripts/backup.sh
# Delete tenant: helm uninstall sunset-$TENANT -n sunset-$TENANT && kubectl delete namespace sunset-$TENANT
EOF
echo "tenant files written to $OUT"
