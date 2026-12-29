#!/bin/bash
# mTLS Self-Signed Certificate Generation Script
# Generates CA, Server, and Client certificates for mutual TLS

set -euo pipefail

# 키스토어 비밀번호는 환경 변수로 주입한다. 기본값은 없다.
: "${CERT_KEYSTORE_PASSWORD:?CERT_KEYSTORE_PASSWORD is required}"

CERT_DIR="$(dirname "$0")/../certs"
mkdir -p "$CERT_DIR"
cd "$CERT_DIR"

DAYS=365
CA_SUBJ="/C=KR/ST=Seoul/O=Sunset/CN=Sunset CMS CA"
SERVER_SUBJ="/C=KR/ST=Seoul/O=Sunset/CN=localhost"
CLIENT_SUBJ="/C=KR/ST=Seoul/O=Sunset/CN=cms-client"

echo "=== Generating CA Certificate ==="
openssl genrsa -out ca.key 4096
openssl req -new -x509 -days $DAYS -key ca.key -out ca.crt -subj "$CA_SUBJ"

echo "=== Generating Server Certificate ==="
openssl genrsa -out server.key 4096
openssl req -new -key server.key -out server.csr -subj "$SERVER_SUBJ"
openssl x509 -req -days $DAYS -in server.csr -CA ca.crt -CAkey ca.key -CAcreateserial -out server.crt \
  -extfile <(printf "subjectAltName=DNS:localhost,IP:127.0.0.1")

echo "=== Generating Client Certificate ==="
openssl genrsa -out client.key 4096
openssl req -new -key client.key -out client.csr -subj "$CLIENT_SUBJ"
openssl x509 -req -days $DAYS -in client.csr -CA ca.crt -CAkey ca.key -CAcreateserial -out client.crt

echo "=== Creating Server Keystore (PKCS12) ==="
openssl pkcs12 -export -in server.crt -inkey server.key -certfile ca.crt \
  -out server-keystore.p12 -name server -passout "pass:${CERT_KEYSTORE_PASSWORD}"

echo "=== Creating Truststore (PKCS12) ==="
keytool -import -trustcacerts -alias ca-root -file ca.crt \
  -keystore truststore.p12 -storetype PKCS12 -storepass "${CERT_KEYSTORE_PASSWORD}" -noprompt

echo "=== Creating Client Keystore (PKCS12) ==="
openssl pkcs12 -export -in client.crt -inkey client.key -certfile ca.crt \
  -out client-keystore.p12 -name client -passout "pass:${CERT_KEYSTORE_PASSWORD}"

# Cleanup CSR files
rm -f ./*.csr ./*.srl

echo ""
echo "=== Certificates generated successfully ==="
echo "Location: $CERT_DIR"
echo ""
echo "Files:"
ls -la "$CERT_DIR"
