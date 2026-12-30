# 개발 환경 설치 (Podman Compose)

로컬 개발은 Podman Compose 하나로 전체 스택을 띄웁니다.

## 원클릭 설치 (권장)

저장소 루트에서 스크립트 하나를 실행하면 Podman 설치 확인/설치, 이미지 빌드, 기존 데이터 초기화, 비밀값 자동 생성(`deploy/compose/.env`), 전체 스택 기동, DB 마이그레이션·최초 관리자 확인, 헬스체크까지 자동으로 수행됩니다.

```bash
git clone https://github.com/devsunset/sunset-cms.git
cd sunset-cms
./install.sh        # Linux (apt/dnf/yum/pacman/zypper 감지)
```

```bat
install.bat         :: Windows (winget으로 Podman 설치, WSL2 필요)
```

- 공개 사이트 http://localhost:3000, 관리자 포털 http://localhost:3001 (같은 네트워크에서는 http://<PC의 LAN IP>:3000 과 http://<PC의 LAN IP>:3001 로도 접속 가능. Windows에서는 Podman(WSL2) 포트가 localhost에만 포워딩될 수 있어 install.bat이 방화벽 허용과 portproxy(0.0.0.0 → 127.0.0.1)를 자동 설정하며, 관리자 권한이 없으면 실행할 명령을 안내한다. 외부 공개 시 HTTPS 프록시와 방화벽을 두고, 로컬 전용으로 제한하려면 `FE_AUTHOR_BIND=127.0.0.1`, `FE_PUBLISH_BIND=127.0.0.1` 설정) (최초 관리자 `admin`, 비밀번호는 실행할 때마다 새로 생성되어 1회 표시 + `deploy/compose/initial-admin.txt` 저장)
- **초기화 설치**: 재실행하면 기존 데이터가 모두 삭제되고 새로 등록됩니다. 아래 "install 초기화 정책" 절을 먼저 보세요. `--dry-run`(Windows `-DryRun`)으로 단계와 삭제 계획만 확인 가능합니다.
- 아래 수동 절차는 스크립트가 내부에서 수행하는 것과 동일합니다.

## 사전 요구사항

- Podman 4 이상 (Windows는 Podman Desktop, macOS는 `podman machine init && podman machine start`)
- `podman compose` 명령 사용 가능 여부 확인: `podman compose version`
- Elasticsearch용 호스트 설정: `vm.max_map_count`를 262144 이상으로 설정 (Linux: `sudo sysctl -w vm.max_map_count=262144`. Windows/macOS는 Podman 머신 안에서 설정)
- 호스트에서 직접 개발할 경우 Java 25, Node.js 26 LTS (CI·컨테이너 이미지 기준)

## 전체 스택 실행

```bash
cp deploy/compose/.env.example deploy/compose/.env
# deploy/compose/.env의 빈 값을 실제 값으로 채운다. 비밀 생성: openssl rand -hex 32
podman compose -f deploy/compose/compose.yaml --env-file deploy/compose/.env up -d --build
podman compose -f deploy/compose/compose.yaml --env-file deploy/compose/.env ps
```

- 공개 사이트: http://localhost:3000
- 관리자 포털: http://localhost:3001 (최초 관리자 ID `admin`, 비밀번호는 `CMS_BOOTSTRAP_ADMIN_PASSWORD`. 첫 로그인 시 강제 변경됩니다.)
- 백엔드/인프라 포트는 `127.0.0.1`에만 공개됩니다.

## 인프라만 실행하고 앱은 호스트에서 개발

```bash
podman compose -f deploy/compose/compose.yaml --env-file deploy/compose/.env up -d postgres redis elasticsearch minio
# backend/.env는 Spring Boot가 자동으로 읽지 않으므로 셸에 먼저 로드한다
cp backend/.env.example backend/.env   # 값 채우기. compose의 인프라 비밀번호와 같은 값이어야 한다
set -a; . backend/.env; set +a
cd backend && ./gradlew :cms-api-author:bootRun   # 별도 터미널에서 publish/worker도 실행 (각 터미널에서 .env 로드 필요)
cd frontend && npm ci && npm run dev:author       # 별도 터미널에서 dev:publish
```

## install 초기화 정책

install(`install.sh` / `install.bat`)은 **초기화 설치**입니다. 실행할 때마다 기존 SUNSET CMS 상태를 모두 지우고 새로 등록합니다.

삭제되는 항목:

- 프로젝트 컨테이너 전부
- 볼륨 4개: `sunset-cms_postgres-data`(PostgreSQL), `sunset-cms_redis-data`(Redis), `sunset-cms_es-data`(Elasticsearch), `sunset-cms_minio-data`(파일 스토리지)
- 비밀값 파일 `deploy/compose/.env`(비밀값 10키 전부 새로 생성)
- 최초 관리자 파일 `deploy/compose/initial-admin.txt`(새 관리자 비밀번호로 재생성)

안전장치와 순서:

1. 시작 배너에 초기화 경고를 표시하고, 기존 상태를 감지해 삭제 항목을 열거합니다.
2. 이미지 빌드와 인프라 이미지 준비를 먼저 수행합니다. 빌드가 실패하면 기존 데이터는 삭제하지 않습니다.
3. 삭제 직전에 확인 프롬프트를 묻습니다(기본값: 취소, `y` 입력 시에만 진행). 비대화형 실행(파이프/CI 등)은 `--yes`(Windows `-Yes`) 없이는 종료 코드 9로 중단되며 기존 데이터는 그대로입니다. 최초 설치(기존 상태 없음)는 확인 없이 진행합니다.
4. `down -v`로 컨테이너·볼륨을 지우고, 남은 컨테이너/볼륨은 개별 삭제합니다. 그래도 남으면 새 비밀값을 만들지 않고 종료 코드 10으로 중단합니다 (`.env`도 삭제하지 않으므로 볼륨과 비밀값 쌍이 깨지지 않습니다).
5. `.env`와 `initial-admin.txt`를 삭제한 뒤 비밀값을 전부 새로 생성하고 전체 스택을 기동해 헬스체크와 최초 관리자 확인까지 수행합니다.

보존되는 설정: `.env`의 비비밀 설정 중 허용목록(`POSTGRES_USER`, `CMS_BOOTSTRAP_ADMIN_USERID`, 포트 재정의 `*_PORT`, `IMAGE_TAG`, `STORAGE_CLOUD_BUCKET`, `STORAGE_CLOUD_PUBLIC_ENDPOINT`, `CORS_ALLOWED_ORIGINS`, `AUTH_URL`, publish-proxy TLS 설정 `NGINX_TLS_CERT`/`NGINX_TLS_KEY`/`NGINX_TLS_CERT_DIR`/`NGINX_TLS_REDIRECT`/`NGINX_TLS_REDIRECT_PORT`/`NGINX_TRUSTED_PROXIES`)만 새 `.env`로 이어집니다. `SPRING_PROFILES_ACTIVE`는 보존하지 않습니다(install은 로컬 프로필로 기동하는 개발용 설치입니다). 비밀값과 허용목록 밖 키는 버려집니다. 보존한 포트는 헬스체크와 완료 안내 주소에도 반영됩니다.

삭제 계획만 보려면 `--dry-run`(Windows `-DryRun`)을 실행하세요. 아무것도 지우거나 만들지 않고 삭제 항목과 수행 단계만 출력합니다.

데이터를 유지한 채 재기동만 하려면 install을 다시 실행하지 말고 아래 종료/기동 명령을 쓰세요.

## 모듈별 반영 (git pull 후)

구동 중인 스택을 내리지 않고, `git pull` 로 받은 변경을 모듈별로 반영합니다.
데이터(볼륨)와 비밀값(`deploy/compose/.env`)은 건드리지 않으므로
install 재실행과 달리 기존 콘텐츠·계정이 그대로 유지됩니다.

```bash
./run_deploy/deploy-module.sh changed        # 직전 커밋 대비 변경 파일로 모듈 자동 판정
./run_deploy/deploy-module.sh api-author     # 특정 모듈만 이미지 재빌드 + 컨테이너 교체
./run_deploy/deploy-module.sh backend        # api-author + api-publish + worker
./run_deploy/deploy-module.sh frontend       # fe-author + fe-publish
./run_deploy/deploy-module.sh nginx          # deploy/nginx 설정만 무중단 reload
./run_deploy/deploy-module.sh all --pull     # git pull 후 앱 모듈 전부 + nginx reload
./run_deploy/deploy-module.sh --list         # 모듈 목록
./run_deploy/deploy-module.sh api-author --dry-run  # 실행 계획만 출력
```

Windows는 같은 인자로 `run_deploy\deploy-module.bat` 를 실행합니다
(예: `run_deploy\deploy-module.bat changed`, 옵션은 `-Pull`·`-DryRun`·`-List`).

모듈별 개별 스크립트도 같은 방식으로 씁니다. 통합 스크립트에 위임합니다.

| 모듈 | Linux | Windows |
|---|---|---|
| 백엔드 author | `./run_deploy/deploy-api-author.sh` | `run_deploy\deploy-api-author.bat` |
| 백엔드 publish | `./run_deploy/deploy-api-publish.sh` | `run_deploy\deploy-api-publish.bat` |
| 백엔드 worker | `./run_deploy/deploy-worker.sh` | `run_deploy\deploy-worker.bat` |
| 프론트엔드 author | `./run_deploy/deploy-fe-author.sh` | `run_deploy\deploy-fe-author.bat` |
| 프론트엔드 publish | `./run_deploy/deploy-fe-publish.sh` | `run_deploy\deploy-fe-publish.bat` |
| nginx 설정 reload | `./run_deploy/deploy-nginx.sh` | `run_deploy\deploy-nginx.bat` |

개별 스크립트도 `--pull`·`--dry-run`(Windows `-Pull`·`-DryRun`) 옵션을 받습니다.

동작 원칙:

- 모듈 이미지를 먼저 빌드하고, 성공한 경우에만 그 컨테이너를 교체합니다.
  빌드가 실패하면 기존 컨테이너는 그대로 서비스합니다.
- 반영 순서는 항상 `api-author`(Flyway 마이그레이션)부터이며,
  교체 후 기동·헬스 상태를 확인합니다.
- `nginx` 는 설정 파일을 실행 중 컨테이너에 복사해 렌더링·검증
  (`nginx -t`)을 통과한 경우에만 `nginx -s reload` 합니다.
  검증에 실패하면 이전 설정을 복원하고 reload 하지 않습니다.
  `Containerfile.nginx` 자체가 바뀐 경우에는 `publish-proxy` 로
  이미지 재빌드·컨테이너 교체를 합니다.
- 인프라(postgres·redis·elasticsearch·minio)는 반영 대상이 아닙니다.
  `deploy/compose/compose.yaml` 이 바뀌면 앱 모듈 전체를 교체합니다.

## 종료와 초기화

```bash
podman compose -f deploy/compose/compose.yaml --env-file deploy/compose/.env down
# 데이터까지 삭제 (주의: 복구 불가). .env 비밀값은 남으므로, 비밀값까지
# 새로 등록하려면 install 재실행이 정식 경로입니다.
podman compose -f deploy/compose/compose.yaml --env-file deploy/compose/.env down -v
```

## 비밀 관리

- `deploy/compose/.env`는 커밋 금지입니다(`.gitignore`가 `.env*`를 차단).
- 필수 변수가 없으면 기동이 실패합니다. 기본값 비밀은 없습니다.
- 변수 목록은 `docs/operations/environment-variables.md`를 보세요.

## 자주 막히는 지점

- `deploy/compose/.env`의 `POSTGRES_PASSWORD`/`REDIS_PASSWORD`/`ES_PASSWORD`/ `MINIO_ROOT_*`와 `backend/.env`의 대응 값(`SPRING_DATASOURCE_PASSWORD` 등)이 다르면 백엔드가 인프라에 접속하지 못한다. 한쪽만 바꾸지 말 것.
- 최초 관리자 비밀번호(`CMS_BOOTSTRAP_ADMIN_PASSWORD`)는 12자 이상이어야 하고, `cms_user` 테이블이 비어 있을 때만 사용된다. 관리자 생성 후에는 값을 제거한다.
- 오브젝트 스토리지는 Silo(`pgsty/silo`)다. 환경 변수 이름은 `MINIO_*`를 사용한다.
- 프론트만 호스트에서 실행할 때는 각 앱의 `.env.example`을 `.env.local`로 복사한다. author 앱은 `AUTH_URL`(공개 origin)과 32자 이상 `AUTH_SECRET`이 필요하다.
