# 환경 변수 설정 가이드

비밀값은 코드·설정 파일에 두지 않고 실행 환경에서 주입한다. 기본값 비밀은 없으며, 필수 변수가 없으면 기동이 실패한다. 템플릿은 `backend/.env.example`, `frontend/apps/cms-author/.env.example`, `frontend/apps/cms-publish/.env.example`이다.

## 주입 경로

| 환경 | 방법 |
|------|------|
| 로컬 개발 | `backend/.env` (Spring Boot가 자동으로 읽지 않으므로 셸에 로드 필요: `set -a; . backend/.env; set +a`), 앱별 `.env.local` (Next.js가 자동 로드, 전부 커밋 금지) |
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
| `CMS_FLYWAY_BASELINE_ON_MIGRATE` | 아니오 | 비어 있지 않은 DB의 베이스라인 허용 여부, 기본 `false`(최초 등록 기준선 방식, `database-migration.md`) |
| `CMS_FLYWAY_BASELINE_VERSION` | 아니오 | 베이스라인 버전, 기본 `1` |
| `STORAGE_CLOUD_ENDPOINT` | prod 필수 | 서버가 접속하는 S3 호환 엔드포인트 (MinIO 등, 내부 호스트명 가능) |
| `STORAGE_CLOUD_PUBLIC_ENDPOINT` | 아니오 | 브라우저가 직접 접속하는 presigned URL 전용 엔드포인트. 내부 엔드포인트를 브라우저가 해석할 수 없을 때 필수이며, 비우면 `STORAGE_CLOUD_ENDPOINT`를 쓴다. compose 기본값은 `http://localhost:9000` |
| `STORAGE_CLOUD_ACCESS_KEY` | 필수 | 스토리지 액세스 키 |
| `STORAGE_CLOUD_SECRET_KEY` | 필수 | 스토리지 시크릿 키 |
| `STORAGE_CLOUD_BUCKET` | 아니오 | 기본 `cms-files` |
| `STORAGE_CLOUD_PRESIGNED_URL_EXPIRY` | 아니오 | presigned URL 만료(초), 기본 3600 |
| `CORS_ALLOWED_ORIGINS` | prod 필수 | 허용 origin 목록. local/dev는 `*` |
| `SERVER_SSL_ENABLED` | 아니오 | 백엔드 자체 TLS 사용 여부, 기본 `false`(프록시/Ingress에서 TLS 종단). prod 프로필 기본값도 `false`이며 저장소에 없는 classpath 인증서를 가리키지 않는다 |
| `SERVER_SSL_KEY_STORE` | TLS 사용 시 필수 | 키스토어(PKCS12) 경로. Helm은 `config.serverSslKeystoreSecretName` Secret의 `keystore.p12`를 마운트해 자동 주입 |
| `SERVER_SSL_KEY_STORE_PASSWORD` | TLS 사용 시 필수 | TLS 키스토어 비밀번호. TLS를 끈 상태에서는 주입하지 않아도 기동된다 |
| `SERVER_SSL_CLIENT_AUTH` | 아니오 | 클라이언트 인증서 요구 수준, 기본 `none`. Helm 차트는 `none`만 지원한다(프로브·프론트엔드가 클라이언트 인증서를 제시할 수 없음) |
| `SERVER_SSL_TRUST_STORE` / `SERVER_SSL_TRUST_STORE_PASSWORD` | mTLS 사용 시 | 트러스트스토어 경로/비밀번호. 기본값은 비어 있으며, 차트 밖에서 `SERVER_SSL_CLIENT_AUTH=need`를 직접 켤 때만 함께 주입한다 |
| `CMS_STORAGE_PUBLIC_BASE_URL` | 아니오 | 자산 공개 URL 베이스. 비우면 상대 경로 사용 |
| `CMS_STORAGE_SERVER_BUCKET` | 아니오 | `CMS_STORAGE_TYPE=server`일 때 로컬 저장 경로. 기본 `/sunset-cms/data/cms-storage` |

## GEO·AI (author, 일부 worker)

상세 운영 규칙은 `geo-guide.md`를 본다. Quadlet 유닛에는 빈 자리표시자가 있고, Helm 차트는 `config.ai*`/`config.geoCitation*` 값과 Secret의 API 키로 주입한다. 값을 설정하지 않으면 해당 기능은 비활성 상태다.

| 변수 | 필수 | 설명 |
|------|------|------|
| `CMS_AI_BASE_URL` | AI 사용 시 필수 | OpenAI 호환 베이스 URL |
| `CMS_AI_API_KEY` | AI 사용 시 필수 | AI 제공자 API 키. 비밀값 |
| `CMS_AI_MODEL` | AI 사용 시 필수 | 모델명. 세 값이 모두 있어야 AI가 설정된 것으로 본다 |
| `CMS_AI_PROVIDER` | 아니오 | 제공자 표시명, 기본 `openai-compatible` |
| `CMS_AI_MONTHLY_TOKEN_LIMIT` | 아니오 | 월 토큰 한도, 기본 1000000 |
| `CMS_AI_TIMEOUT_SECONDS` | 아니오 | AI 호출 타임아웃, 기본 60 |
| `CMS_GEO_CITATION_CHATGPT_API_KEY` 외 3종 | 아니오 | 인용 자동 확인용 엔진 API 키. `CMS_GEO_CITATION_SITE_DOMAIN`과 함께 설정된 엔진만 worker가 자동 확인해 기록한다 |
| `CMS_GEO_CITATION_CRON` | 아니오 | worker 인용 추적 잡 주기(Quartz cron), 기본 매일 06:00 |

## 자산 렌디션 (author)

| 변수 | 필수 | 설명 |
|------|------|------|
| `CMS_ASSETS_RENDITION_ENGINE` | 아니오 | 렌디션 엔진, 기본 `java` |
| `CMS_ASSETS_RENDITION_WEBP_ENGINE` | 아니오 | WebP 엔진 지정 |
| `CMS_ASSETS_RENDITION_INTERNAL_WEBP_TOOL` | 아니오 | 외부 도구 `cwebp`(기본)/`ffmpeg`. ffmpeg를 납품물에 동봉하지 말 것(라이선스) |
| `CMS_ASSETS_RENDITION_INTERNAL_BINARY_PATH` 외 OS별 3종 | 아니오 | cwebp 바이너리 경로. 비우면 PATH에서 찾는다 |
| `CMS_ASSETS_RENDITION_INTERNAL_WEBP_QUALITY` | 아니오 | WebP 품질, 기본 80 |
| `CMS_ASSETS_RENDITION_INTERNAL_MAX_CONCURRENCY` | 아니오 | 동시 실행 수, 기본 2 |
| `CMS_ASSETS_RENDITION_INTERNAL_TIMEOUT_SECONDS` | 아니오 | 도구 실행 타임아웃, 기본 30 |
| `CMS_ASSETS_RENDITION_INTERNAL_TEMP_DIR` | 아니오 | 임시 디렉터리. 비우면 시스템 기본값 |

## 백엔드 author 전용

| 변수 | 필수 | 설명 |
|------|------|------|
| `CMS_AUTH_PASSWORD_PEPPER` | 필수 | 비밀번호 해시 pepper. 교체 시 전 계정 재설정 필요 |
| `CMS_STORAGE_SIGNED_URL_SECRET` | 필수 | 로컬 디스크 스토리지 서명 URL HMAC 키 |
| `CMS_BOOTSTRAP_ADMIN_USERID` | 아니오 | 최초 관리자 ID, 기본 `admin` |
| `CMS_BOOTSTRAP_ADMIN_PASSWORD` | 신규 설치 시 필수 | 최초 관리자 비밀번호(12자 이상). 생성 후 환경에서 제거 |
| `CMS_BOOTSTRAP_ADMIN_EMAIL` | 아니오 | 최초 관리자 이메일. 주면 계정 생성 시 함께 등록 |
| `CMS_REVALIDATE_SECRET` | 필수 | 발행 캐시 무효화 공유 비밀. worker와 fe-publish에 같은 값을 주입해야 하며, 없으면 `/api/revalidate`가 거부되어 발행 반영이 시간 기반 revalidate(60~180초)까지 지연된다 |
| `CMS_PUBLISH_FRONTEND_URL` | 아니오 | worker가 캐시 무효화를 호출할 공개 프론트 주소. compose 기본 `http://fe-publish:3000`, Helm은 릴리스 fe-publish Service로 자동 주입 |
| `CMS_APPROVAL_PREVENT_SELF_APPROVAL` | 아니오 | 요청자 자기 승인 방지, 기본 `true` |
| `CMS_APPROVAL_ALLOW_SINGLE_ADMIN_SELF_APPROVAL` | 아니오 | 단일 최고 관리자 자기 승인 예외, 기본 `true`. 활성 SUPER_ADMIN이 한 명뿐이면 본인 승인을 허용한다. 끄려면 `false` |
| `CMS_SECURITY_RATE_LIMIT_ENABLED` | 아니오 | 공개 쓰기(계정 신청·로그인·조회수·배너 이벤트·서명 업로드) IP rate limit, 기본 `true`. author·publish 공통 |
| `CMS_SECURITY_RATE_LIMIT_TRUST_FORWARDED_FOR` | 아니오 | `X-Forwarded-For`를 클라이언트 IP로 신뢰, 기본 `false`. 신뢰 프록시가 헤더를 덮어쓰는 환경에서만 `true` |
| `CMS_CONTENT_TRASH_RETENTION_DAYS` | 아니오 | 콘텐츠 휴지통 보존 일수(worker 전용), 기본 `30`. 경과 시 자동 영구 삭제, `0` 이하면 자동 삭제 비활성 |

## 인프라 (compose/Podman)

| 변수 | 필수 | 설명 |
|------|------|------|
| `POSTGRES_USER` | 아니오 | 기본 `cms_user` |
| `POSTGRES_PASSWORD` | 필수 | PostgreSQL 비밀번호 (`SPRING_DATASOURCE_PASSWORD`와 동일 값 주입) |
| `REDIS_PASSWORD` | 필수 | Redis 비밀번호 (`SPRING_DATA_REDIS_PASSWORD`와 동일) |
| `ES_PASSWORD` | 필수 | Elasticsearch 비밀번호 (`ELASTICSEARCH_PASSWORD`와 동일) |
| `MINIO_ROOT_USER` | 필수 | Silo 루트 사용자. 변수명은 `MINIO_*`를 사용한다 |
| `MINIO_ROOT_PASSWORD` | 필수 | Silo 루트 비밀번호 |
| `IMAGE_TAG` | 아니오 | compose 앱 이미지 태그, 기본 `latest`. 운영에서는 버전 태그 사용 |
| `AUTH_URL` | 아니오 | compose fe-author 공개 origin, 기본 `http://localhost:3001` |
| `POSTGRES_PORT`/`REDIS_PORT`/`ES_PORT`/`MINIO_PORT`/`MINIO_CONSOLE_PORT`/`API_AUTHOR_PORT`/`API_PUBLISH_PORT`/`FE_AUTHOR_PORT`/`FE_PUBLISH_PORT`/`FE_PUBLISH_TLS_PORT` | 아니오 | compose 호스트 포트 재정의. 기본값은 각 서비스 표준 포트 |
| `NGINX_TLS_CERT`/`NGINX_TLS_KEY` | 아니오 | publish-proxy(nginx) TLS 인증서·키 컨테이너 내부 경로. 둘 다 설정하면 HTTPS(기본 3443) 활성화, 없으면 HTTP만 기동 |
| `NGINX_TLS_CERT_DIR` | 아니오 | 인증서 호스트 폴더, 기본 `deploy/compose/nginx-certs` (읽기 전용 마운트) |
| `MINIO_CORS_ALLOW_ORIGIN` | 아니오 | Silo CORS 허용 origin 재정의 |

## 프론트엔드 author

| 변수 | 필수 | 설명 |
|------|------|------|
| `AUTHOR_API_URL` | 필수 | Author 백엔드 주소(서버 전용) |
| `AUTH_SECRET` | 필수 | NextAuth 세션 서명 키. 32자 이상 무작위, 운영에서 짧으면 기동 실패 |
| `AUTH_URL` | 필수 | Author 앱 공개 origin |
| `NEXT_PUBLIC_CMS_SHELL` | 아니오 | `author` 고정(빌드 시 인라인) |
| `NEXT_PUBLIC_PATH_SUFFIX` | 아니오 | 공개 URL 접미사, 기본 `.html` |
| `NEXT_PUBLIC_PUBLISH_SITE_URL` | 아니오 | 공개(Publish) 프론트 origin |
| `CSP_MODE`/`CSP_REPORT_TO` | 아니오 | 보안 헤더 CSP 모드/보고 대상 |

## 프론트엔드 publish

| 변수 | 필수 | 설명 |
|------|------|------|
| `PUBLISH_API_URL` | 필수 | Publish 백엔드 주소(서버 전용) |
| `CMS_REVALIDATE_SECRET` | 필수 | worker와 같은 발행 캐시 무효화 공유 비밀 |
| `NEXT_PUBLIC_PATH_SUFFIX` | 아니오 | 공개 URL 접미사, 기본 `.html` |
| `NEXT_PUBLIC_PUBLISH_API_URL` | 아니오 | 브라우저 직접 요청용. 비우면 동출처 프록시 사용 |
| `NEXT_PUBLIC_SITE_URL`/`PUBLISH_SITE_URL` | 아니오 | 공개 사이트 origin |
| `CSP_MODE`/`CSP_REPORT_TO` | 아니오 | 보안 헤더 CSP 모드/보고 대상 |

## 주의

- `NEXT_PUBLIC_*`는 빌드 시점에 번들에 인라인되므로 비밀값을 넣지 않는다.
- 환경마다 다른 값을 사용한다. 로컬 값을 운영에 재사용하지 않는다.
- 교체 절차는 [보안 정책](security.md)를 참조한다.

## 배포 형태별 주입

- Quadlet 유닛에는 `CORS_ALLOWED_ORIGINS` 기본값과 `CMS_AI_*`/`CMS_GEO_*` 빈 자리표시자가 있다. 운영 값으로 교체한다.
- Helm 차트는 `config.ai*`/`config.geoCitation*` 값과 existingSecret의 API 키로 AI/GEO를 주입한다. 백엔드 TLS를 켜려면 `config.serverSslEnabled=true`와 키스토어 Secret(`config.serverSslKeystoreSecretName`), CA Secret(`config.serverSslCaSecretName`)을 함께 지정해야 하며, 하나라도 빠지면 렌더링이 실패한다. `config.corsAllowedOrigins`는 운영 도메인으로 반드시 교체한다.

## 외부 연동·라이선스

| 변수 | 용도 |
|---|---|
| `CMS_EXTERNAL_API_KEY` | 외부 연동 API X-API-Key. 미설정 시 외부 API는 401 |
| `CMS_LICENSE_FILE` | 오프라인 서명 라이선스 파일 경로 |
| `CMS_LICENSE_PUBLIC_KEY` | 라이선스 검증 공개키(PEM 본문 Base64) |
| `CMS_GEO_CITATION_SITE_DOMAIN` | AI 인용 자동 확인 판정 기준 도메인 |

## SSO·SCIM·CDN·동영상

| 변수 | 용도 |
|---|---|
| `CMS_SECRET_ENCRYPTION_KEY` | OIDC client secret·CDN 서명 키 암호화 키(Base64 32바이트). 없으면 비밀값 저장 거부 |
| `CMS_SSO_REDIRECT_URI` | OIDC Redirect URI 고정값. 비우면 요청 호스트 기준 생성 |
| `CMS_SSO_FRONTEND_URL` | SSO 로그인 후 돌아갈 관리자 프론트 주소 |
| `CMS_FFMPEG_PATH` / `CMS_FFPROBE_PATH` | 동영상 처리 도구 경로. 미설치 시 동영상 처리는 실패 상태로 남음 |

자세한 절차는 [SSO·SCIM](identity-sso-scim.md), [CDN 캐시 무효화](cdn-purge.md), [동영상 자산](video-assets.md)을 참조하십시오.
