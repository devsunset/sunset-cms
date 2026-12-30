#!/usr/bin/env bash
# Issue an offline signed SUNSET CMS license file (warning mode).
# Usage: issue-license.sh <customer> <expires YYYY-MM-DD> <maxUsers> <private-key.pem> [out.json]
# The matching public key goes to the customer as CMS_LICENSE_PUBLIC_KEY
# (PEM body Base64) and the file path as CMS_LICENSE_FILE.
set -euo pipefail
CUSTOMER="${1:?customer is required}"
EXPIRES="${2:?expires YYYY-MM-DD is required}"
MAX_USERS="${3:?maxUsers is required}"
PRIVATE_KEY="${4:?private key pem is required}"
OUT="${5:-license.json}"
PAYLOAD="$CUSTOMER|$EXPIRES|$MAX_USERS"
SIGNATURE="$(printf '%s' "$PAYLOAD" | openssl dgst -sha256 -sign "$PRIVATE_KEY" | openssl base64 -A)"
cat > "$OUT" <<EOF
{"customer":"$CUSTOMER","expiresAt":"$EXPIRES","maxUsers":$MAX_USERS,"signature":"$SIGNATURE"}
EOF
echo "license written to $OUT"
