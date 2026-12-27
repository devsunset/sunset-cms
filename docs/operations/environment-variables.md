# 환경 변수 설정 가이드

비밀값은 코드·설정 파일에 두지 않고 실행 환경에서 주입한다. 기본값 비밀은 없으며,
필수 변수가 없으면 기동이 실패한다. 템플릿은 `backend/.env.example`,
`frontend/apps/cms-author/.env.example`, `frontend/apps/cms-publish/.env.example`이다.

## 주입 경로

| 환경 | 방법 |
|------|------|
| 로컬 개발 | `backend/.env`, 앱별 `.env.local` (전부 커밋 금지) |
| Podman 단일 서버 | `podman secret` + Quadlet `Secret=` 또는 systemd credential |
| Kubernetes | Kubernetes Secret(외부 생성), 권고는 External Secrets Operator 동기화 |

## 백엔드 공통 (author/publish/worker)

| 변수 | 필수 | 설명 |
|------|------|------|
| `SPRING_PROFILES_ACTIVE` | 아니오 | `local`/`dev`/`prod` |
| `SPRING_DATASOURCE_URL` | prod 필수 | JDBC URL. local/dev 기본은 로컬 PostgreSQL |
| `SPRING_DATASOURCE_USERNAME` | prod 필수 | DB 사용자 |
| `SPRING_DATASOURCE_PASSWORD` | 필수 | DB 비밀번호 |
| `SPRING_DATA_REDIS_HOST` | prod 필수 | Redis 호스트 |
| `SPRING_DATA_REDIS_PORT` | 아니오 | 기본 6379 |
| `SPRING_DATA_REDIS_PASSWORD` | 필수 | Redis 비밀번호 |
| `ELASTICSEARCH_HOST` | prod 필수 | Elasticsearch 호스트 |
| `ELASTICSEARCH_PORT` | 아니오 | 기본 9200 |
| `ELASTICSEARCH_SCHEME` | 아니오 | local/dev `http`, prod `https` 기본 |
| `ELASTICSEARCH_USERNAME` | prod 필수 | ES 사용자 (운영에서는 최소 권한 전용 계정) |
| `ELASTICSEARCH_PASSWORD` | 필수 | ES 비밀번호 |
| `CMS_STORAGE_TYPE` | 아니오 | `cloud`(기본, MinIO/S3) 또는 `server`(로컬 디스크). 바꿀 때는 author·publish·worker 전부에 동일 설정 |
| `CMS_FLYWAY_BASELINE_ON_MIGRATE` | 아니오 | 기존 DB Flyway 전환용, 기본 `true`. 전 환경 전환 후 `false` 권장(`database-migration.md`) |
| `CMS_FLYWAY_BASELINE_VERSION` | 아니오 | 기존 DB 베이스라인 버전, 기본 `2` |
| `STORAGE_CLOUD_ENDPOINT` | prod 필수 | S3 호환 엔드포인트 (MinIO 등) |
| `STORAGE_CLOUD_ACCESS_KEY` | 필수 | 스토리지 액세스 키 |
| `STORAGE_CLOUD_SECRET_KEY` | 필수 | 스토리지 시크릿 키 |
| `STORAGE_CLOUD_BUCKET` | 아니오 | 기본 `cms-files` |
| `STORAGE_CLOUD_PRESIGNED_URL_EXPIRY` | 아니오 | presigned URL 만료(초), 기본 3600 |
| `CORS_ALLOWED_ORIGINS` | prod 필수 | 허용 origin 목록. local/dev는 `*` |
| `SERVER_SSL_KEY_STORE_PASSWORD` | prod 필수 | TLS 키스토어 비밀번호 |
| `SERVER_SSL_TRUST_STORE_PASSWORD` | prod 필수 | TLS 트러스트스토어 비밀번호 |

## 백엔드 author 전용

| 변수 | 필수 | 설명 |
|------|------|------|
| `CMS_AUTH_PASSWORD_PEPPER` | 필수 | 비밀번호 해시 pepper. 교체 시 전 계정 재설정 필요 |
| `CMS_STORAGE_SIGNED_URL_SECRET` | 필수 | 로컬 디스크 스토리지 서명 URL HMAC 키 |
| `CMS_BOOTSTRAP_ADMIN_USERID` | 아니오 | 최초 관리자 ID, 기본 `admin` |
| `CMS_BOOTSTRAP_ADMIN_PASSWORD` | 신규 설치 시 필수 | 최초 관리자 비밀번호(12자 이상). 생성 후 환경에서 제거 |

## 인프라 (compose/Podman)

| 변수 | 필수 | 설명 |
|------|------|------|
| `POSTGRES_USER` | 아니오 | 기본 `cms_user` |
| `POSTGRES_PASSWORD` | 필수 | PostgreSQL 비밀번호 (`SPRING_DATASOURCE_PASSWORD`와 동일 값 주입) |
| `REDIS_PASSWORD` | 필수 | Redis 비밀번호 (`SPRING_DATA_REDIS_PASSWORD`와 동일) |
| `ES_PASSWORD` | 필수 | Elasticsearch 비밀번호 (`ELASTICSEARCH_PASSWORD`와 동일) |
| `MINIO_ROOT_USER` | 필수 | MinIO 루트 사용자 |
| `MINIO_ROOT_PASSWORD` | 필수 | MinIO 루트 비밀번호 |

## 프론트엔드 author

| 변수 | 필수 | 설명 |
|------|------|------|
| `AUTHOR_API_URL` | 필수 | Author 백엔드 주소(서버 전용) |
| `AUTH_SECRET` | 필수 | NextAuth 세션 서명 키. 32자 이상 무작위, 운영에서 짧으면 기동 실패 |
| `AUTH_URL` | 필수 | Author 앱 공개 origin |
| `NEXT_PUBLIC_CMS_SHELL` | 아니오 | `author` 고정(빌드 시 인라인) |
| `NEXT_PUBLIC_PATH_SUFFIX` | 아니오 | 공개 URL 접미사, 기본 `.html` |

## 프론트엔드 publish

| 변수 | 필수 | 설명 |
|------|------|------|
| `PUBLISH_API_URL` | 필수 | Publish 백엔드 주소(서버 전용) |
| `NEXT_PUBLIC_PATH_SUFFIX` | 아니오 | 공개 URL 접미사, 기본 `.html` |

## 주의

- `NEXT_PUBLIC_*`는 빌드 시점에 번들에 인라인되므로 비밀값을 넣지 않는다.
- 환경마다 다른 값을 사용한다. 로컬 값을 운영에 재사용하지 않는다.
- 교체 절차는 [SECURITY.md](../../SECURITY.md)를 참조한다.
