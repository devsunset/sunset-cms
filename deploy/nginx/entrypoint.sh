#!/bin/sh
# Render the nginx config from environment variables and start nginx.
#
# TLS is opt-in: set BOTH NGINX_TLS_CERT and NGINX_TLS_KEY to certificate
# paths inside the container (mount them read-only). Setting only one is a
# configuration error and fails startup instead of silently serving HTTP.
# With TLS on, plain HTTP redirects to HTTPS unless NGINX_TLS_REDIRECT=false
# (set that when an Ingress/load balancer in front already redirects and
# forwards HTTP to this proxy, e.g. the Helm chart default).
# NGINX_TLS_REDIRECT_PORT appends a non-standard port to the redirect URL
# (e.g. 3443 when the host maps 3443->8443).
# NGINX_TRUSTED_PROXIES is a comma-separated CIDR list; when set, the
# real-IP module trusts X-Forwarded-For from those peers only.
set -eu

UPSTREAM="${PUBLISH_UPSTREAM:-fe-publish:3000}"
LISTEN_PORT="${NGINX_LISTEN_PORT:-8080}"
TLS_LISTEN_PORT="${NGINX_TLS_LISTEN_PORT:-8443}"
TLS_CERT="${NGINX_TLS_CERT:-}"
TLS_KEY="${NGINX_TLS_KEY:-}"
TLS_REDIRECT="${NGINX_TLS_REDIRECT:-true}"
TLS_REDIRECT_PORT="${NGINX_TLS_REDIRECT_PORT:-}"
TRUSTED_PROXIES="${NGINX_TRUSTED_PROXIES:-}"
TEMPLATE=/etc/nginx/nginx.conf.template
CONFIG=/tmp/nginx.conf

fail() { echo "nginx: $*" >&2; exit 1; }

# Values are substituted into the config with sed, so reject anything that
# could break out of its directive instead of rendering a broken config.
check_port() { # name value
    case "$2" in
        ''|*[!0-9]*) fail "$1 must be a number, got: $2" ;;
    esac
    if [ "$2" -lt 1 ] || [ "$2" -gt 65535 ]; then
        fail "$1 must be between 1 and 65535, got: $2"
    fi
}
check_port NGINX_LISTEN_PORT "$LISTEN_PORT"
check_port NGINX_TLS_LISTEN_PORT "$TLS_LISTEN_PORT"
[ -z "$TLS_REDIRECT_PORT" ] || check_port NGINX_TLS_REDIRECT_PORT "$TLS_REDIRECT_PORT"
case "$UPSTREAM" in
    *[!A-Za-z0-9._:\[\]-]*|'') fail "PUBLISH_UPSTREAM must be host:port, got: $UPSTREAM" ;;
    *:*) ;;
    *) fail "PUBLISH_UPSTREAM must be host:port, got: $UPSTREAM" ;;
esac
check_port PUBLISH_UPSTREAM "${UPSTREAM##*:}"
case "$TLS_REDIRECT" in
    true|false) ;;
    *) fail "NGINX_TLS_REDIRECT must be true or false, got: $TLS_REDIRECT" ;;
esac
for path in "$TLS_CERT" "$TLS_KEY"; do
    case "$path" in
        *[!A-Za-z0-9._/-]*) fail "TLS certificate/key path has unsupported characters: $path" ;;
    esac
done
case "$TRUSTED_PROXIES" in
    *[!A-Za-z0-9.:/,]*) fail "NGINX_TRUSTED_PROXIES must be comma-separated CIDRs, got: $TRUSTED_PROXIES" ;;
esac

RESOLVER="$(awk '/^nameserver/{print $2; exit}' /etc/resolv.conf 2>/dev/null || true)"
[ -n "$RESOLVER" ] || RESOLVER=127.0.0.11
# IPv6 resolver addresses need brackets in the resolver directive.
case "$RESOLVER" in
    *:*) RESOLVER="[$RESOLVER]" ;;
esac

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

: > /tmp/real-ip.conf
if [ -n "$TRUSTED_PROXIES" ]; then
    old_ifs=$IFS
    IFS=','
    for cidr in $TRUSTED_PROXIES; do
        [ -n "$cidr" ] || continue
        printf '    set_real_ip_from %s;\n' "$cidr" >> /tmp/real-ip.conf
    done
    IFS=$old_ifs
    cat >> /tmp/real-ip.conf <<'EOF'
    real_ip_header X-Forwarded-For;
    real_ip_recursive on;
EOF
fi

# HTTP locations: publish content, or an HTTPS redirect when TLS is on.
cat > /tmp/http-locations.conf <<'EOF'
        include /etc/nginx/publish-locations.conf;
EOF

: > /tmp/tls-server.conf
if [ -n "$TLS_CERT" ] || [ -n "$TLS_KEY" ]; then
    if [ -z "$TLS_CERT" ] || [ -z "$TLS_KEY" ]; then
        fail "NGINX_TLS_CERT and NGINX_TLS_KEY must be set together (only one is set)"
    fi
    if [ ! -f "$TLS_CERT" ] || [ ! -f "$TLS_KEY" ]; then
        fail "TLS certificate/key not found (NGINX_TLS_CERT/NGINX_TLS_KEY)"
    fi
    if [ ! -r "$TLS_CERT" ] || [ ! -r "$TLS_KEY" ]; then
        fail "TLS certificate/key not readable by the nginx user (uid 10001); check mount file permissions"
    fi
    # Copy into /tmp so nginx (non-root) can read them regardless of the
    # mounted files' ownership, without widening their permissions.
    cp "$TLS_CERT" /tmp/tls.crt
    cp "$TLS_KEY" /tmp/tls.key
    chmod 600 /tmp/tls.crt /tmp/tls.key
    TLS_CERT=/tmp/tls.crt
    TLS_KEY=/tmp/tls.key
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
        add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;
        add_header X-Content-Type-Options nosniff always;
        add_header X-Frame-Options DENY always;
        add_header Referrer-Policy strict-origin-when-cross-origin always;
        add_header Permissions-Policy "camera=(), microphone=(), geolocation=()" always;
        add_header X-Proxy-Cache \$upstream_cache_status always;
        include /etc/nginx/publish-locations.conf;
    }
EOF
    if [ "$TLS_REDIRECT" = "true" ]; then
        redirect_port=""
        [ -z "$TLS_REDIRECT_PORT" ] || redirect_port=":${TLS_REDIRECT_PORT}"
        cat > /tmp/http-locations.conf <<EOF
        location = /nginx-health {
            access_log off;
            default_type text/plain;
            return 200 "ok\\n";
        }
        location / {
            return 301 https://\$host${redirect_port}\$request_uri;
        }
EOF
    fi
fi

# Strip CR: a Windows checkout (autocrlf) can give the template CRLF
# endings, which would stop the anchored placeholder patterns matching
# and leave __BROTLI_MODULES__ etc. in the rendered config.
tr -d '\r' < "$TEMPLATE" | sed -e "s|__UPSTREAM__|${UPSTREAM}|g" \
    -e "s|__RESOLVER__|${RESOLVER}|g" \
    -e "s|__LISTEN_PORT__|${LISTEN_PORT}|g" \
    -e "/^__BROTLI_MODULES__$/r /tmp/brotli-modules.conf" \
    -e "/^__BROTLI_MODULES__$/d" \
    -e "/^__BROTLI_DIRECTIVES__$/r /tmp/brotli-directives.conf" \
    -e "/^__BROTLI_DIRECTIVES__$/d" \
    -e "/^__REAL_IP__$/r /tmp/real-ip.conf" \
    -e "/^__REAL_IP__$/d" \
    -e "/^__HTTP_LOCATIONS__$/r /tmp/http-locations.conf" \
    -e "/^__HTTP_LOCATIONS__$/d" \
    -e "/^__TLS_SERVER__$/r /tmp/tls-server.conf" \
    -e "/^__TLS_SERVER__$/d" \
    > "$CONFIG"

# Fail loudly instead of handing nginx a config with leftover placeholders
# (comment lines mentioning them are fine; anchored directive lines are not).
if grep -q '^__[A-Z_]*__$' "$CONFIG"; then
    fail "unrendered placeholder left in $CONFIG: $(grep '^__[A-Z_]*__$' "$CONFIG" | head -1)"
fi

mkdir -p /tmp/nginx-cache /tmp/client_temp /tmp/proxy_temp \
         /tmp/fastcgi_temp /tmp/uwsgi_temp /tmp/scgi_temp
# -p /tmp moves the compiled-in prefix (default error log under
# /var/lib/nginx/logs, not writable by uid 10001) to a writable path;
# -e /dev/stderr keeps the startup log on stderr either way.
nginx -t -p /tmp/ -c "$CONFIG" -e /dev/stderr
# --render-only: render + validate the config, then exit without starting
# nginx. deploy-module uses this to apply changed config files to the
# running container and reload (nginx -s reload) with no downtime.
if [ "${1:-}" = "--render-only" ]; then
    echo "nginx: configuration rendered to $CONFIG (render-only)"
    exit 0
fi
exec nginx -p /tmp/ -c "$CONFIG" -e /dev/stderr -g 'daemon off;'
