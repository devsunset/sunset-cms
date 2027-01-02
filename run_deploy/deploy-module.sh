#!/usr/bin/env bash
# SUNSET CMS 모듈별 반영 (Linux)
#
# git pull 로 받은 변경을, 구동 중인 스택을 내리지 않고 모듈별로 반영한다.
# 데이터(볼륨)와 비밀값(deploy/compose/.env)은 건드리지 않는다.
# 초기화 설치가 필요하면 루트의 install.sh 를 쓴다.
#
# 사용법:
#   ./run_deploy/deploy-module.sh <모듈...> [--pull] [--dry-run]
#   ./run_deploy/deploy-module.sh --list
#
# 모듈:
#   api-author api-publish worker fe-author fe-publish
#       해당 이미지만 다시 빌드하고 그 컨테이너만 교체한다.
#       빌드가 실패하면 기존 컨테이너는 그대로 둔다.
#   publish-proxy
#       nginx 이미지를 다시 빌드하고 컨테이너를 교체한다.
#       Containerfile.nginx 자체가 바뀐 경우에 쓴다.
#   nginx
#       deploy/nginx 설정 파일만 실행 중 컨테이너에 복사해
#       렌더링·검증 후 reload 한다. 중단 없이 반영된다.
#       검증에 실패하면 이전 설정을 되돌리고 reload 하지 않는다.
#   backend   api-author + api-publish + worker
#   frontend  fe-author + fe-publish
#   all       앱 모듈 전부 재빌드·교체 + nginx 설정 reload
#   changed   직전 커밋(HEAD@{1}) 대비 변경 파일로 모듈을 자동 판정
#
# 반영 순서는 항상 api-author(Flyway 마이그레이션)부터다.
# 옵션:
#   --pull     반영 전에 git pull --ff-only 를 먼저 실행한다.
#   --dry-run  실행할 명령만 출력하고 아무것도 바꾸지 않는다.
#   --list     모듈 목록을 출력한다.
set -uo pipefail

cd "$(dirname "$0")/.." || exit 1

COMPOSE_FILE="deploy/compose/compose.yaml"
ENV_FILE="deploy/compose/.env"
DRY_RUN=0
PULL=0
WANT_CHANGED=0
EXPLICIT_NGINX=0
TARGETS=()

# 반영 순서. api-author가 Flyway 마이그레이션을 적용하므로 항상 먼저다.
ORDER=(api-author api-publish worker fe-author fe-publish publish-proxy nginx)

info() { printf '[deploy-module] %s\n' "$*"; }
warn() { printf '[deploy-module] 경고: %s\n' "$*" >&2; }
die() { printf '[deploy-module] 오류: %s\n' "$*" >&2; exit 1; }

usage() {
    sed -n '2,32p' "$0" | sed 's/^# \{0,1\}//'
}

run() {
    if [ "$DRY_RUN" = "1" ]; then
        printf '[dry-run] %s\n' "$*"
        return 0
    fi
    "$@"
}

# 모듈별 이미지 빌드 사양. install과 같은 Containerfile·빌드 인자를 쓴다.
build_spec() { # 모듈 -> "Containerfile|빌드인자..."
    case "$1" in
        api-author)    echo "deploy/container/Containerfile.backend|MODULE=cms-api-author PORT=8081" ;;
        api-publish)   echo "deploy/container/Containerfile.backend|MODULE=cms-api-publish PORT=8082" ;;
        worker)        echo "deploy/container/Containerfile.backend|MODULE=cms-worker PORT=8093" ;;
        fe-author)     echo "deploy/container/Containerfile.frontend|APP=cms-author PORT=3001" ;;
        fe-publish)    echo "deploy/container/Containerfile.frontend|APP=cms-publish PORT=3000" ;;
        publish-proxy) echo "deploy/container/Containerfile.nginx|" ;;
        *) return 1 ;;
    esac
}

# 직전 커밋 대비 변경 파일로 반영할 모듈을 판정한다.
detect_changed() {
    local files f
    # HEAD@{1} is where the last pull left HEAD; fresh clones/CI checkouts
    # have no reflog, so fall back to the parent commit.
    if ! files="$(git diff --name-only 'HEAD@{1}' HEAD 2>/dev/null)" \
        && ! files="$(git diff --name-only 'HEAD~1' HEAD 2>/dev/null)"; then
        die "changed 판정에 필요한 직전 커밋이 없습니다. 모듈을 직접 지정하세요."
    fi
    if [ -z "$files" ]; then
        info "직전 커밋 대비 변경 파일이 없습니다(changed 기여 없음)."
        return 0
    fi
    while IFS= read -r f; do
        case "$f" in
            backend/cms-api-author/*)   TARGETS+=(api-author) ;;
            backend/cms-api-publish/*)  TARGETS+=(api-publish) ;;
            backend/cms-worker/*)       TARGETS+=(worker) ;;
            backend/*)                  TARGETS+=(api-author api-publish worker) ;;
            frontend/apps/cms-author/*)  TARGETS+=(fe-author) ;;
            frontend/apps/cms-publish/*) TARGETS+=(fe-publish) ;;
            frontend/*)                 TARGETS+=(fe-author fe-publish) ;;
            deploy/nginx/*)             TARGETS+=(nginx) ;;
            deploy/container/Containerfile.backend)  TARGETS+=(api-author api-publish worker) ;;
            deploy/container/Containerfile.frontend) TARGETS+=(fe-author fe-publish) ;;
            deploy/container/Containerfile.nginx)    TARGETS+=(publish-proxy) ;;
            deploy/compose/*)           TARGETS+=(api-author api-publish worker fe-author fe-publish publish-proxy) ;;
            *) : ;; # 문서 등 런타임과 무관한 변경은 반영 대상이 아니다.
        esac
    done <<EOF
$files
EOF
    # changed가 기여한 대상이 없어도 명시 대상과의 합집합으로 진행한다.
    # 전체가 비었는지는 호출자가 판단한다.
}

# ------------------------------------------------------------ 인자 처리
for arg in "$@"; do
    case "$arg" in
        --dry-run) DRY_RUN=1 ;;
        --pull) PULL=1 ;;
        --list)
            printf '%s\n' "api-author api-publish worker fe-author fe-publish publish-proxy nginx backend frontend all changed"
            exit 0
            ;;
        -h|--help) usage; exit 0 ;;
        api-author|api-publish|worker|fe-author|fe-publish|publish-proxy|nginx)
            TARGETS+=("$arg")
            case "$arg" in nginx|publish-proxy) EXPLICIT_NGINX=1 ;; esac
            ;;
        backend)  TARGETS+=(api-author api-publish worker) ;;
        frontend) TARGETS+=(fe-author fe-publish) ;;
        all)      TARGETS+=(api-author api-publish worker fe-author fe-publish nginx) ;;
        changed)  WANT_CHANGED=1 ;;
        *) die "알 수 없는 모듈/옵션입니다: $arg (--list 로 목록 확인)" ;;
    esac
done

if [ "${#TARGETS[@]}" -eq 0 ] && [ "$WANT_CHANGED" != "1" ]; then
    usage
    exit 1
fi

# --pull이면 먼저 받아온 뒤 changed를 판정한다. 판정을 먼저 하면
# 이번 pull로 들어온 변경이 반영 대상에서 빠진다.
if [ "$PULL" = "1" ]; then
    info "git pull --ff-only 실행"
    run git pull --ff-only || die "git pull에 실패했습니다. 로컬 변경·충돌을 먼저 해결하세요."
fi
if [ "$WANT_CHANGED" = "1" ]; then
    detect_changed
fi
if [ "${#TARGETS[@]}" -eq 0 ]; then
    info "변경 파일 중 반영할 모듈이 없습니다(문서 등 런타임 무관 변경)."
    exit 0
fi

# 중복 제거 + 반영 순서 정렬. publish-proxy를 재빌드하면 nginx reload는
# 중복이라 빼준다(새 컨테이너가 새 설정을 이미 포함한다).
SELECTED=()
for m in "${ORDER[@]}"; do
    for t in "${TARGETS[@]}"; do
        if [ "$t" = "$m" ]; then
            SELECTED+=("$m")
            break
        fi
    done
done
has_publish_proxy=0
for m in "${SELECTED[@]}"; do
    [ "$m" = "publish-proxy" ] && has_publish_proxy=1
done
if [ "$has_publish_proxy" = "1" ]; then
    FILTERED=()
    for m in "${SELECTED[@]}"; do
        [ "$m" = "nginx" ] || FILTERED+=("$m")
    done
    SELECTED=("${FILTERED[@]}")
fi

# ------------------------------------------------------------ 사전 확인

IMAGE_TAG="latest"
if [ -f "$ENV_FILE" ]; then
    tag_line="$(grep -E '^IMAGE_TAG=' "$ENV_FILE" | tail -1 || true)"
    if [ -n "$tag_line" ]; then
        IMAGE_TAG="${tag_line#IMAGE_TAG=}"
        IMAGE_TAG="$(printf '%s' "$IMAGE_TAG" | tr -d '\r\"' | tr -d "'")"
        [ -n "$IMAGE_TAG" ] || IMAGE_TAG="latest"
    fi
elif [ "$DRY_RUN" != "1" ]; then
    die "$ENV_FILE 가 없습니다. 먼저 install.sh 로 설치·기동한 뒤 사용하세요."
fi

COMPOSE=(podman compose)
if [ "$DRY_RUN" != "1" ]; then
    command -v podman >/dev/null 2>&1 || die "podman을 찾을 수 없습니다. 먼저 install.sh 로 설치하세요."
    if podman compose version >/dev/null 2>&1; then
        COMPOSE=(podman compose)
    elif command -v podman-compose >/dev/null 2>&1; then
        COMPOSE=(podman-compose)
    elif command -v docker-compose >/dev/null 2>&1; then
        COMPOSE=(docker-compose)
    else
        die "compose 제공자가 없습니다. 'podman compose version'이 동작하는지 확인하세요."
    fi
fi

# install이 고른 구성(HA/스토리지/nginx)과 프로파일을 .env에서 읽어
# 같은 compose 조합으로 교체한다. 기본 파일만 쓰면 HA 데이터소스,
# 서버 스토리지 볼륨, nginx 없는 직접 포트 같은 설치 구성이 풀린다.
env_value() { # <키> -> .env 마지막 값(인용 해제)
    local value=""
    if [ -f "$ENV_FILE" ]; then
        value="$(grep -E "^$1=" "$ENV_FILE" | tail -1 | cut -d= -f2- | tr -d '\r' || true)"
    fi
    case "$value" in
        \"*\") value="${value:1:${#value}-2}" ;;
        \'*\') value="${value:1:${#value}-2}" ;;
    esac
    printf '%s' "$value"
}
COMPOSE_FILES=(-f "$COMPOSE_FILE")
[ "$(env_value CMS_DB_HA_ENABLED)" = "true" ] && COMPOSE_FILES+=(-f deploy/compose/compose.ha.yaml)
[ "$(env_value CMS_STORAGE_TYPE)" = "server" ] && COMPOSE_FILES+=(-f deploy/compose/compose.storage-server.yaml)
NGINX_ENABLED="$(env_value CMS_NGINX_ENABLED)"
[ "$NGINX_ENABLED" = "false" ] && COMPOSE_FILES+=(-f deploy/compose/compose.no-nginx.yaml)
PROFILE_ARGS=()
profiles_csv="$(env_value COMPOSE_PROFILES)"
if [ -z "$profiles_csv" ] && [ ! -f "$ENV_FILE" ]; then
    profiles_csv="redis,search,storage,nginx"
elif [ -z "$profiles_csv" ] && ! grep -q '^COMPOSE_PROFILES=' "$ENV_FILE"; then
    # 옛 .env(프로파일 기록 없음)는 토글 값에서 유도한다.
    [ "$(env_value CMS_REDIS_ENABLED)" != "false" ] && profiles_csv="redis"
    [ "$(env_value CMS_SEARCH_ENGINE)" != "postgres" ] && profiles_csv="${profiles_csv:+$profiles_csv,}search"
    [ "$(env_value CMS_STORAGE_TYPE)" != "server" ] && profiles_csv="${profiles_csv:+$profiles_csv,}storage"
    [ "$NGINX_ENABLED" != "false" ] && profiles_csv="${profiles_csv:+$profiles_csv,}nginx"
fi
for profile in ${profiles_csv//,/ }; do
    PROFILE_ARGS+=(--profile "$profile")
done
if [ "$NGINX_ENABLED" = "false" ]; then
    if [ "$EXPLICIT_NGINX" = "1" ]; then
        die "이 설치는 nginx를 쓰지 않습니다(CMS_NGINX_ENABLED=false). nginx/publish-proxy 반영 대상이 없습니다."
    fi
    # all/changed가 끌어온 nginx 대상은 조용히 빼고 나머지를 반영한다.
    FILTERED=()
    for m in "${SELECTED[@]}"; do
        case "$m" in
            nginx|publish-proxy) info "nginx 미사용 설치라 $m 대상을 제외합니다." ;;
            *) FILTERED+=("$m") ;;
        esac
    done
    SELECTED=("${FILTERED[@]}")
    if [ "${#SELECTED[@]}" -eq 0 ]; then
        info "반영할 모듈이 없습니다."
        exit 0
    fi
fi

info "반영 대상: ${SELECTED[*]} (이미지 태그: $IMAGE_TAG, 데이터·비밀값 유지)"
info "compose 구성: ${COMPOSE_FILES[*]} ${PROFILE_ARGS[*]}"

# 컨테이너가 정상 기동했는지 기다린다. 헬스체크가 없는 모듈은
# running 상태만 확인한다.
container_for() { # 모듈 -> 실제 컨테이너 이름
    # compose 제공자마다 이름이 다르다(docker: sunset-cms-<svc>-1,
    # podman-compose: sunset-cms_<svc>_1). 라벨로 먼저 찾는다.
    local svc="$1" name=""
    if [ "$DRY_RUN" != "1" ] && command -v podman >/dev/null 2>&1; then
        name="$(podman ps -a \
            --filter label=com.docker.compose.project=sunset-cms \
            --filter "label=com.docker.compose.service=$svc" \
            --format '{{.Names}}' 2>/dev/null | head -1)"
        if [ -z "$name" ]; then
            for candidate in "sunset-cms-$svc-1" "sunset-cms_${svc}_1"; do
                if podman container exists "$candidate" 2>/dev/null; then
                    name="$candidate"
                    break
                fi
            done
        fi
    fi
    printf '%s' "${name:-sunset-cms-$svc-1}"
}

wait_healthy() { # 모듈
    local svc="$1" container waited=0 state
    container="$(container_for "$svc")"
    if [ "$DRY_RUN" = "1" ]; then
        printf '[dry-run] %s 기동·헬스 확인 (최대 240초)\n' "$container"
        return 0
    fi
    while [ "$waited" -lt 240 ]; do
        state="$(podman inspect -f '{{.State.Status}} {{if .State.Health}}{{.State.Health.Status}}{{end}}' "$container" 2>/dev/null || echo 'missing ')"
        case "$state" in
            "running healthy"|"running ") info "$svc 정상 기동 확인"; return 0 ;;
            exited*|dead*|missing*)
                die "$svc 컨테이너가 기동하지 못했습니다($state). 로그 확인: podman logs $container" ;;
        esac
        sleep 5
        waited=$((waited + 5))
    done
    die "$svc 헬스 확인 시간 초과. 로그 확인: podman logs $container"
}

# ------------------------------------------------------------ 모듈 반영
deploy_module() { # 모듈
    local svc="$1" spec file args_str tag
    spec="$(build_spec "$svc")" || die "빌드 사양이 없는 모듈입니다: $svc"
    file="${spec%%|*}"
    args_str="${spec#*|}"
    tag="localhost/sunset-cms-$svc:$IMAGE_TAG"

    info "$svc 이미지 빌드: $tag"
    local build_cmd=(podman build -f "$file" -t "$tag")
    local a
    # shellcheck disable=SC2086 # 빌드 인자 문자열을 의도적으로 나눈다.
    for a in $args_str; do
        build_cmd+=(--build-arg "$a")
    done
    build_cmd+=(.)
    if ! run "${build_cmd[@]}"; then
        die "$svc 이미지 빌드에 실패했습니다. 기존 컨테이너는 그대로 유지됩니다."
    fi

    info "$svc 컨테이너 교체 (다른 모듈·데이터는 유지)"
    if ! run "${COMPOSE[@]}" "${COMPOSE_FILES[@]}" --env-file "$ENV_FILE" \
            "${PROFILE_ARGS[@]}" up -d --no-deps --force-recreate "$svc"; then
        die "$svc 컨테이너 교체에 실패했습니다. 스택 상태 확인: ${COMPOSE[*]} ${COMPOSE_FILES[*]} --env-file $ENV_FILE ps"
    fi
    wait_healthy "$svc"
}

# nginx 설정만 무중단 reload로 반영한다.
reload_nginx() {
    local container
    container="$(container_for publish-proxy)"
    info "nginx 설정 반영 (reload, 무중단)"
    if [ "$DRY_RUN" = "1" ]; then
        printf '[dry-run] %s 설정 백업 -> deploy/nginx 파일 복사 -> 렌더링·검증 -> nginx -s reload -> 헬스 확인\n' "$container"
        return 0
    fi
    if [ "$(podman inspect -f '{{.State.Status}}' "$container" 2>/dev/null || echo missing)" != "running" ]; then
        die "$container 가 실행 중이 아닙니다. 먼저 스택을 기동하세요(install.sh 또는 compose up -d)."
    fi

    # 검증 실패 시 되돌릴 수 있게 현재 설정을 컨테이너 안에 백업한다.
    podman exec "$container" sh -c '
        mkdir -p /tmp/nginx-backup
        cp /etc/nginx/nginx.conf.template /etc/nginx/publish-locations.conf \
           /etc/nginx/proxy-common.conf /tmp/nginx-backup/
        cp /usr/local/bin/publish-proxy-entrypoint /tmp/nginx-backup/
    ' || die "nginx 설정 백업에 실패했습니다."

    local f
    for f in nginx.conf.template publish-locations.conf proxy-common.conf; do
        podman cp "deploy/nginx/$f" "$container:/etc/nginx/$f" \
            || die "nginx 설정 복사에 실패했습니다: $f"
    done
    podman cp deploy/nginx/entrypoint.sh "$container:/usr/local/bin/publish-proxy-entrypoint" \
        || die "nginx entrypoint 복사에 실패했습니다."

    # 렌더링 + nginx -t 검증. 실패하면 이전 설정을 복원하고 reload 하지 않는다.
    if ! podman exec "$container" sh /usr/local/bin/publish-proxy-entrypoint --render-only; then
        warn "새 nginx 설정 검증에 실패해 이전 설정을 복원합니다. 실행 중인 nginx는 그대로입니다."
        podman exec "$container" sh -c '
            cp /tmp/nginx-backup/nginx.conf.template /tmp/nginx-backup/publish-locations.conf \
               /tmp/nginx-backup/proxy-common.conf /etc/nginx/
            cp /tmp/nginx-backup/publish-proxy-entrypoint /usr/local/bin/publish-proxy-entrypoint
            sh /usr/local/bin/publish-proxy-entrypoint --render-only
        ' || warn "이전 설정 복원 렌더링도 실패했습니다. 컨테이너 재시작이 필요할 수 있습니다."
        die "nginx 설정 반영을 중단했습니다. 위 검증 오류를 고친 뒤 다시 실행하세요."
    fi

    podman exec "$container" nginx -p /tmp/ -c /tmp/nginx.conf -e /dev/stderr -s reload \
        || die "nginx reload에 실패했습니다. 로그 확인: podman logs $container"
    podman exec "$container" sh -c 'wget -qO- "http://127.0.0.1:${NGINX_LISTEN_PORT:-8080}/nginx-health" | grep -q ok' \
        || die "nginx reload 후 헬스 확인에 실패했습니다. 로그 확인: podman logs $container"
    info "nginx 설정 반영 완료 (reload)"
}

for m in "${SELECTED[@]}"; do
    if [ "$m" = "nginx" ]; then
        reload_nginx
    else
        deploy_module "$m"
    fi
done

# 빌드할 때마다 쌓이는 dangling 이미지(<none>:<none>)만 정리한다.
# 사용 중 이미지는 건드리지 않으며(-a 사용 금지), 실패해도 반영은 성공이다.
info "dangling 이미지 정리 중 (podman image prune -f)"
if [ "$DRY_RUN" = "1" ]; then
    printf '[dry-run] podman image prune -f\n'
else
    podman image prune -f >/dev/null 2>&1 || true
    for img in $(podman images -f dangling=true -q 2>/dev/null); do
        if [ -z "$(podman ps -a --filter "ancestor=$img" -q 2>/dev/null)" ]; then
            podman rmi -f "$img" >/dev/null 2>&1 || true
        fi
    done
fi

info "완료: ${SELECTED[*]}"
