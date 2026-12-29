#!/bin/sh
# Render the nginx config from environment variables and start nginx.
# TLS is opt-in: set NGINX_TLS_CERT and NGINX_TLS_KEY to certificate paths
# inside the container (mount them read-only). Without them the proxy
# serves plain HTTP only.
set -eu

UPSTREAM="${PUBLISH_UPSTREAM:-fe-publish:3000}"
LISTEN_PORT="${NGINX_LISTEN_PORT:-8080}"
TLS_LISTEN_PORT="${NGINX_TLS_LISTEN_PORT:-8443}"
TLS_CERT="${NGINX_TLS_CERT:-}"
TLS_KEY="${NGINX_TLS_KEY:-}"
TEMPLATE=/etc/nginx/nginx.conf.template
RESOLVER="$(awk '/^nameserver/{print $2; exit}' /etc/resolv.conf 2>/dev/null || true)"
[ -n "$RESOLVER" ] || RESOLVER=127.0.0.11
CONFIG=/tmp/nginx.conf

: > /tmp/brotli-modules.conf
: > /tmp/brotli-directives.conf
if [ -f /usr/lib/nginx/modules/ngx_http_brotli_filter_module.so ]; then
    cat > /tmp/brotli-modules.conf <<'EOF'
load_module /usr/lib/nginx/modules/ngx_http_brotli_filter_module.so;
load_module /usr/lib/nginx/modules/ngx_http_brotli_static_module.so;
EOF
    cat > /tmp/brotli-directives.conf <<'EOF'
    brotli on;
    brotli_comp_level 5;
    brotli_types text/plain text/css application/json application/javascript
                 text/javascript text/xml application/xml application/rss+xml
                 image/svg+xml font/woff2;
EOF
fi

: > /tmp/tls-server.conf
if [ -n "$TLS_CERT" ] && [ -n "$TLS_KEY" ]; then
    if [ ! -f "$TLS_CERT" ] || [ ! -f "$TLS_KEY" ]; then
        echo "nginx: TLS certificate/key not found (NGINX_TLS_CERT/NGINX_TLS_KEY)" >&2
        exit 1
    fi
    cat > /tmp/tls-server.conf <<EOF
    server {
        listen ${TLS_LISTEN_PORT} ssl;
        http2 on;
        server_name _;
        ssl_certificate ${TLS_CERT};
        ssl_certificate_key ${TLS_KEY};
        ssl_protocols TLSv1.2 TLSv1.3;
        ssl_session_cache shared:SSL:10m;
        ssl_session_timeout 1d;
        add_header Strict-Transport-Security "max-age=31536000" always;
        add_header X-Content-Type-Options nosniff always;
        add_header X-Frame-Options SAMEORIGIN always;
        add_header Referrer-Policy strict-origin-when-cross-origin always;
        include /etc/nginx/publish-locations.conf;
    }
EOF
fi

sed -e "s|__UPSTREAM__|${UPSTREAM}|g" \
    -e "s|__RESOLVER__|${RESOLVER}|g" \
    -e "s|__LISTEN_PORT__|${LISTEN_PORT}|g" \
    -e "/^__BROTLI_MODULES__$/r /tmp/brotli-modules.conf" \
    -e "/^__BROTLI_MODULES__$/d" \
    -e "/^__BROTLI_DIRECTIVES__$/r /tmp/brotli-directives.conf" \
    -e "/^__BROTLI_DIRECTIVES__$/d" \
    -e "/^__TLS_SERVER__$/r /tmp/tls-server.conf" \
    -e "/^__TLS_SERVER__$/d" \
    "$TEMPLATE" > "$CONFIG"

mkdir -p /tmp/nginx-cache /tmp/client_temp /tmp/proxy_temp \
         /tmp/fastcgi_temp /tmp/uwsgi_temp /tmp/scgi_temp
nginx -t -c "$CONFIG"
exec nginx -c "$CONFIG" -g 'daemon off;'
