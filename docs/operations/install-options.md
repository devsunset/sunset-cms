# 설치 옵션(기존 데이터 처리·검색·Redis·스토리지·nginx)

설치 시 구성 요소를 선택할 수 있습니다. 기본값은 Elasticsearch 검색, Redis·nginx 사용, S3 호환 스토리지, 단일 데이터베이스입니다. 대화형 질문에서 잘못 입력하면 기본값으로 진행하지 않고 다시 묻고, 선택이 끝나면 건너뛴 항목의 현재 값까지 선택 요약을 보여 줍니다.
제품 명칭·로고·파비콘 같은 브랜딩은 설치 옵션이 아니라 관리자
**사이트 관리 > 브랜딩**에서 사이트별로 운영합니다. 이 문서의 브랜딩
환경 변수 값이 공개 화면의 명칭·로고·파비콘에 적용됩니다.

| 옵션 | 기본값 | 끄면 |
| --- | --- | --- |
| 기존 데이터 처리 `CMS_RESET_EXISTING_DATA` | 실행 중 질문(기본 N) | `Y`면 기존 데이터(컨테이너, 볼륨, 비밀값 `.env`, 최초 관리자 파일)를 모두 지우고 전체 설치합니다. `N`이면 기존 데이터를 유지하고 갱신된 소스만 빌드해 배포하며, 기존에 생성된 것이 없으면 그 부분은 새로 생성합니다. 실행 중 묻는 Y/N과 이 설정값은 같은 개념입니다. 설정파일·환경변수로 Y를 지정하면 실행하자마자 배너 뒤에 기존 데이터가 모두 삭제된다는 경고를 보여주고 확인을 받은 뒤에만 진행합니다(N이면 확인 없이 진행, 비대화형에서 Y를 확정하려면 `--yes`/`-Yes`). |
| 검색 엔진 `CMS_SEARCH_ENGINE` | `elasticsearch` | `postgres`면 Elasticsearch 컨테이너를 띄우지 않고 PostgreSQL 직접 검색(제목·slug·본문 부분 일치)으로 동작합니다. 색인·재색인은 필요 없습니다. |
| Redis `CMS_REDIS_ENABLED` | `true` | Redis 컨테이너를 띄우지 않고 캐시 없이 동작합니다. 세션은 DB에 저장되고, 공개 쓰기 속도 제한은 인스턴스별로 적용됩니다. |
| 스토리지 `CMS_STORAGE_TYPE` | `cloud` | `server`면 S3 호환 스토리지(Silo) 컨테이너를 띄우지 않고 공유 볼륨의 물리 디렉토리를 자산 저장소로 씁니다. |
| nginx `CMS_NGINX_ENABLED` | `true` | nginx 컨테이너를 띄우지 않고 공개 프론트(fe-publish)가 공개 포트를 직접 받습니다. 캐시·압축·TLS는 앞단 LB/CDN이나 Ingress에서 담당해야 합니다. |
| DB 이중화 `CMS_DB_HA_ENABLED` | `false` | 단일 DB가 기본입니다. 켜는 방법은 [DB 이중화](database-ha.md)를 보세요. |
| 브랜딩 초기값 `CMS_BRAND_NAME` 등 | `SUNSET CMS` | 설치 옵션이 아닙니다. 관리자 사이트 관리 > 브랜딩에서 비워 둔 항목에만 쓰이는 초기·폴백 값이며, 메뉴에서 저장한 값이 우선합니다. |

## 선택 방법

우선순위는 명령행 옵션 > 환경변수 > 설치 옵션 파일 > 기존 `.env` 보존값 > 대화형 질문 > 기본값입니다.

설치 옵션 파일은 예시를 복사해 고칩니다.

```bash
cp deploy/compose/install-options.env.example deploy/compose/install-options.env
# 값 수정 후
./install.sh
```

명령행으로도 고를 수 있습니다.

```bash
# Linux: 가벼운 설치(ES·Redis·Silo·nginx 없음)
./install.sh --search-engine=postgres --no-redis --storage=server --no-nginx

# Windows
install.bat -SearchEngine postgres -NoRedis -Storage server -NoNginx

# 켜는 스위치도 있습니다(설정 파일·환경변수에서 꺼 둔 값을 명령행으로 되켤 때).
# Linux: --redis / --nginx / --no-db-ha, Windows: -Redis / -Nginx / -NoDbHa
./install.sh --redis --nginx --no-db-ha
install.bat -Redis -Nginx -NoDbHa

# 브랜딩 초기값(운영 중 변경은 관리자 사이트 관리 > 브랜딩에서)
./install.sh --brand-name="ACME Portal" --brand-logo=https://cdn.example.com/logo.svg

# 기존 데이터 처리: Y=모두 지우고 전체 설치, N=유지하고 갱신 소스만 배포
./install.sh --reset-data   # Y (--yes도 Y)
./install.sh --keep-data    # N
install.bat -ResetData      # Windows Y (-Yes도 Y)
install.bat -KeepData       # Windows N
```

`CMS_RESET_EXISTING_DATA`를 지정하지 않으면 기존 데이터가 있을 때 실행 중
같은 개념의 Y/N을 묻습니다(기본값 N). 비대화형 실행에서 지정이 없으면
N으로 동작해 데이터를 지우지 않습니다. N이어도 `.env`·최초 관리자 파일이
없거나 필수 키가 비어 있으면 그 부분은 새로 생성하고, 기존 비밀값은
유지한 채 선택한 설치 구성 키만 `.env`에 반영합니다.

선택 결과는 `deploy/compose/.env`에 `CMS_SEARCH_ENGINE`, `CMS_REDIS_ENABLED`,
`CMS_STORAGE_TYPE`, `CMS_NGINX_ENABLED`, `CMS_DB_HA_ENABLED`, `CMS_BRAND_*`와
`COMPOSE_PROFILES`로 기록됩니다. 끈 구성 요소는 compose 프로파일에서 빠져
컨테이너가 뜨지 않습니다.

수동으로 compose를 실행할 때는 프로파일과 오버라이드를 함께 지정합니다.
`podman-compose`는 `COMPOSE_PROFILES` 환경변수를 읽지 않으므로, 쓰는 구성
요소마다 `--profile redis --profile search --profile storage --profile nginx`
처럼 `--profile` 인자를 직접 붙여야 합니다(설치 스크립트는 자동으로 붙입니다).

```bash
# 물리 디렉토리 스토리지
podman compose -f deploy/compose/compose.yaml \
  -f deploy/compose/compose.storage-server.yaml \
  --env-file deploy/compose/.env up -d

# nginx 미사용
podman compose -f deploy/compose/compose.yaml \
  -f deploy/compose/compose.no-nginx.yaml \
  --env-file deploy/compose/.env up -d
```

Kubernetes(Helm)에서는 `config.searchEngine`, `config.redisEnabled`,
`config.storageType`, `services.publishProxy.enabled` 값으로 같은 선택을
합니다. `config.brandName`/`brandLogoUrl`/`brandFaviconUrl`은 브랜딩
메뉴에서 비워 둔 항목의 초기·폴백 값입니다.

## 운영 중 추가·전환

설치 후에도 구성 요소를 추가하거나 바꿀 수 있습니다. 공통 절차는
`.env`(또는 Helm 값)를 고치고 해당 서비스만 재기동하는 것입니다.
운영 전환에는 install을 Y로 실행하지 마세요(Y는 데이터를 모두 지웁니다).
N 실행은 기존 데이터를 유지한 채 갱신된 소스를 배포합니다.

### Elasticsearch 추가

1. `.env`에서 `CMS_SEARCH_ENGINE=elasticsearch`로 바꾸고 `COMPOSE_PROFILES`에 `search`를 더합니다.
2. `podman compose ... up -d elasticsearch api-publish worker`로 기동합니다.
3. 기동 시 누락 색인이 자동 보정됩니다. 검색 관리 메뉴에서 재색인을 한 번 실행하면 확실합니다.

### Redis 추가

1. `.env`에서 `CMS_REDIS_ENABLED=true`로 바꾸고 `COMPOSE_PROFILES`에 `redis`를 더합니다.
2. `podman compose ... up -d redis api-author api-publish worker`로 기동합니다.
3. 세션 저장소가 DB에서 Redis로 바뀌므로 사용자는 다시 로그인해야 할 수 있습니다.

### 스토리지 전환(주의: 데이터 이전 필요)

자산 파일은 자동으로 옮겨지지 않습니다.

1. 전환 전에 현재 스토리지의 객체를 새 저장소로 복사합니다.
   - cloud → server: 버킷 객체를 공유 볼륨 `cms-storage`의 같은 키 경로로 복사합니다.
   - server → cloud: 공유 볼륨 파일을 버킷의 같은 키로 업로드합니다.
2. `.env`의 `CMS_STORAGE_TYPE`과 `COMPOSE_PROFILES`의 `storage`를 바꾸고,
   server일 때만 `compose.storage-server.yaml` 오버라이드를 함께 씁니다.
3. author·publish·worker를 함께 재기동합니다. 한쪽만 바꾸면 자산 경로가 어긋납니다.
4. 자산 조회·다운로드·업로드를 확인한 뒤에야 옛 스토리지를 정리합니다.

### nginx 추가

1. `.env`에서 `CMS_NGINX_ENABLED=true`로 바꾸고 `COMPOSE_PROFILES`에 `nginx`를 더합니다.
2. `compose.no-nginx.yaml` 오버라이드를 빼고 `publish-proxy`와 `fe-publish`를 재기동합니다.
3. 공개 포트가 nginx로 넘어가므로 앞단 LB의 대상 포트를 확인합니다.

### 브랜딩 변경

브랜딩은 관리자 **사이트 관리 > 브랜딩**에서 사이트별로 바꿉니다.
제품 명칭·로고·파비콘을 저장하면 재기동 없이 공개 화면 헤더·푸터·
제목·파비콘에 반영됩니다. 비워 둔 항목은 설치 초기값
(`CMS_BRAND_NAME`, `CMS_BRAND_LOGO_URL`, `CMS_BRAND_FAVICON_URL`)과
기본값으로 폴백합니다. 로고·파비콘 주소는 https 주소나 `/`로 시작하는
경로만 허용되며, 잘못된 주소는 기본 마크로 폴백합니다. authoring한
콘텐츠 본문과 메타 제목은 바뀌지 않습니다(제목 접미사와 사이트
이름만 브랜딩을 따릅니다).
