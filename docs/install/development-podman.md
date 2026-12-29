# 개발 환경 설치 (Podman Compose)

Docker는 사용하지 않습니다. 로컬 개발은 Podman Compose 하나로 전체 스택을 띄웁니다.

## 원클릭 풀셋업 (권장)

저장소 루트에서 스크립트 하나를 실행하면 Podman 설치 확인/설치, 이미지 빌드, 기존 데이터 초기화, 비밀값 자동 생성(`deploy/compose/.env`), 전체 스택 기동, DB 마이그레이션·최초 관리자 확인, 헬스체크까지 자동으로 수행됩니다.

```bash
git clone https://github.com/devsunset/sunset-cms.git
cd sunset-cms
./full-setup.sh        # Linux (apt/dnf/yum/pacman/zypper 감지)
```

```bat
full-setup.bat         :: Windows (winget으로 Podman 설치, WSL2 필요)
```

- 공개 사이트 http://localhost:3000, 관리자 포털 http://localhost:3001 (최초 관리자 `admin`, 비밀번호는 실행할 때마다 새로 생성되어 1회 표시 + `deploy/compose/initial-admin.txt` 저장)
- **초기화 설치**: 재실행하면 기존 데이터가 모두 삭제되고 새로 등록됩니다. 아래 "full-setup 초기화 정책" 절을 먼저 보세요. `--dry-run`(Windows `-DryRun`)으로 단계와 삭제 계획만 확인 가능합니다.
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

## full-setup 초기화 정책

full-setup(`full-setup.sh` / `full-setup.bat`)은 **초기화 설치**입니다. 실행할 때마다 기존 SUNSET CMS 상태를 모두 지우고 새로 등록합니다.

삭제되는 항목:

- 프로젝트 컨테이너 전부
- 볼륨 4개: `sunset-cms_postgres-data`(PostgreSQL), `sunset-cms_redis-data`(Redis), `sunset-cms_es-data`(Elasticsearch), `sunset-cms_minio-data`(파일 스토리지)
- 비밀값 파일 `deploy/compose/.env`(비밀값 9키 전부 새로 생성)
- 최초 관리자 파일 `deploy/compose/initial-admin.txt`(새 관리자 비밀번호로 재생성)

안전장치와 순서:

1. 시작 배너에 초기화 경고를 표시하고, 기존 상태를 감지해 삭제 항목을 열거합니다.
2. 이미지 빌드와 인프라 이미지 준비를 먼저 수행합니다. 빌드가 실패하면 기존 데이터는 삭제하지 않습니다.
3. 삭제 직전에 확인 프롬프트를 묻습니다(기본값: 취소, `y` 입력 시에만 진행). 비대화형 실행(파이프/CI 등)은 `--yes`(Windows `-Yes`) 없이는 종료 코드 9로 중단되며 기존 데이터는 그대로입니다. 최초 설치(기존 상태 없음)는 확인 없이 진행합니다.
4. `down -v`로 컨테이너·볼륨을 지우고, 남은 컨테이너/볼륨은 개별 삭제합니다. 그래도 남으면 새 비밀값을 만들지 않고 종료 코드 10으로 중단합니다 (`.env`도 삭제하지 않으므로 볼륨과 비밀값 쌍이 깨지지 않습니다).
5. `.env`와 `initial-admin.txt`를 삭제한 뒤 비밀값을 전부 새로 생성하고 전체 스택을 기동해 헬스체크와 최초 관리자 확인까지 수행합니다.

보존되는 설정: `.env`의 비비밀 설정 중 허용목록(`POSTGRES_USER`, `CMS_BOOTSTRAP_ADMIN_USERID`, 포트 재정의 `*_PORT`, `IMAGE_TAG`, `STORAGE_CLOUD_BUCKET`, `STORAGE_CLOUD_PUBLIC_ENDPOINT`, `CORS_ALLOWED_ORIGINS`, `AUTH_URL`, publish-proxy TLS 설정 `NGINX_TLS_CERT`/`NGINX_TLS_KEY`/`NGINX_TLS_CERT_DIR`/`NGINX_TLS_REDIRECT`/`NGINX_TLS_REDIRECT_PORT`/`NGINX_TRUSTED_PROXIES`)만 새 `.env`로 이어집니다. `SPRING_PROFILES_ACTIVE`는 보존하지 않습니다(full-setup은 로컬 프로필로 기동하는 개발용 설치입니다). 비밀값과 허용목록 밖 키는 버려집니다. 보존한 포트는 헬스체크와 완료 안내 주소에도 반영됩니다.

삭제 계획만 보려면 `--dry-run`(Windows `-DryRun`)을 실행하세요. 아무것도 지우거나 만들지 않고 삭제 항목과 수행 단계만 출력합니다.

데이터를 유지한 채 재기동만 하려면 full-setup을 다시 실행하지 말고 아래 종료/기동 명령을 쓰세요.

## 종료와 초기화

```bash
podman compose -f deploy/compose/compose.yaml --env-file deploy/compose/.env down
# 데이터까지 삭제 (주의: 복구 불가). .env 비밀값은 남으므로, 비밀값까지
# 새로 등록하려면 full-setup 재실행이 정식 경로입니다.
podman compose -f deploy/compose/compose.yaml --env-file deploy/compose/.env down -v
```

## 비밀 관리

- `deploy/compose/.env`는 커밋 금지입니다(`.gitignore`가 `.env*`를 차단).
- 필수 변수가 없으면 기동이 실패합니다. 기본값 비밀은 없습니다.
- 변수 목록은 `docs/operations/environment-variables.md`를 보세요.

## 자주 막히는 지점

- `deploy/compose/.env`의 `POSTGRES_PASSWORD`/`REDIS_PASSWORD`/`ES_PASSWORD`/ `MINIO_ROOT_*`와 `backend/.env`의 대응 값(`SPRING_DATASOURCE_PASSWORD` 등)이 다르면 백엔드가 인프라에 접속하지 못한다. 한쪽만 바꾸지 말 것.
- 최초 관리자 비밀번호(`CMS_BOOTSTRAP_ADMIN_PASSWORD`)는 12자 이상이어야 하고, `cms_user` 테이블이 비어 있을 때만 사용된다. 관리자 생성 후에는 값을 제거한다.
- 오브젝트 스토리지는 MinIO가 아니라 Silo(`pgsty/silo`, MinIO 호환 포크)다. 환경 변수 이름은 호환을 위해 `MINIO_*`를 유지한다.
- 프론트만 호스트에서 실행할 때는 각 앱의 `.env.example`을 `.env.local`로 복사한다. author 앱은 `AUTH_URL`(공개 origin)과 32자 이상 `AUTH_SECRET`이 필요하다.
