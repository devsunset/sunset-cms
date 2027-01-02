# SUNSET CMS 시스템 아키텍처

모듈 경계는 [module-boundaries.md](module-boundaries.md), publish 화면 구조는 [publish-structure.md](publish-structure.md), 코드 작성 규칙은 [../dev/code-guide.md](../dev/code-guide.md)를 참조한다.

## 1. 시스템 개요

SUNSET CMS는 엔터프라이즈급 콘텐츠 관리 시스템으로, **백엔드(Spring Boot 4.2 / Java 25)**와 **프론트엔드(Next.js 16 / React 19)** 기반의 멀티 모듈 아키텍처로 구성되어 있습니다.

### 핵심 특징

- **멀티 모듈 Gradle 백엔드** — 6개 모듈로 관심사 분리
- **모노레포 프론트엔드** — npm workspaces 기반, 2개 앱 + 6개 공유 패키지
- **BFF(Backend-for-Frontend) 패턴** — 프론트엔드 API Route가 백엔드로 프록시
- **콘텐츠 워크플로** — 작성 → 승인 → 배포 파이프라인
- **블록 기반 콘텐츠 편집** — Lexical 에디터 + 커스텀 블록 시스템
- **CSS 테마** — 공개 사이트 디자인을 토큰·블록·영역·화면 키 계약으로 교체하고, 전체·메인·메뉴·게시물 범위에 적용
- **운영 기능 내장** — 만료·승인 기한 알림, 링크·접근성 점검, 콘텐츠 편집 잠금, 백업·복원, 브랜딩, 사이트 설정 스위치, 동의·개인정보, 사이트 상태 점검을 관리자 메뉴로 제공
- **연동 경계** — API 신청·토큰, 외부 임베드(헤드리스 JSON), SSO(OIDC, 연결 테스트 포함)·SCIM, CDN 캐시 무효화 웹훅을 기본 비활성 또는 허용 목록 제한으로 제공
- **동영상 처리** — 자산 업로드 시 기술 정보·포스터·재생용 사본을 worker가 비동기로 생성

---

## 2. 전체 시스템 구성도

```
┌─────────────────────────────────────────────────────────────────────┐
│                          클라이언트 (Browser)                        │
├────────────────────────────────┬────────────────────────────────────┤
│   cms-author (내부 관리자)       │   publish-proxy (nginx) :3000     │
│   Next.js :3001                │   캐시·압축·보안 헤더·TLS 옵션     │
│                                │        ▼                          │
│                                │   cms-publish (공개 퍼블리싱)      │
│                                │   Next.js (내부 포트, 외부 비공개)  │
│   ┌──────────────────────┐     │   ┌──────────────────────────┐   │
│   │ API Routes (Proxy)   │     │   │ API Routes (Proxy)       │   │
│   └──────────┬───────────┘     │   └──────────┬───────────────┘   │
├──────────────┼─────────────────┼──────────────┼───────────────────┤
│              │   Backend (Spring Boot 4.2 / Java 25)               │
│   ┌──────────▼───────────┐     │   ┌──────────▼───────────────┐   │
│   │  cms-api-author      │     │   │  cms-api-publish          │   │
│   │  (관리자 API)         │     │   │  (공개 API, 읽기 전용)     │   │
│   └──────────┬───────────┘     │   └──────────┬───────────────┘   │
│              │                 │              │                    │
│   ┌──────────▼────────────────────────────────▼───────────────┐   │
│   │                    cms-infra                               │   │
│   │  (Security, MyBatis, Redis, Elasticsearch, Audit)          │   │
│   └──────────┬────────────────────────────────────────────────┘   │
│              │                                                     │
│   ┌──────────▼──────────┐    ┌────────────────────────────────┐   │
│   │   cms-common        │    │   cms-worker                   │   │
│   │   (DTO, 예외, 유틸)  │    │   (배포, 히트집계, 메일)        │   │
│   └─────────────────────┘    └────────────────────────────────┘   │
│                                                                    │
│   ┌────────────────────────────────────────────────────────────┐   │
│   │   cms-api-interface (외부 연동 API)                         │   │
│   └────────────────────────────────────────────────────────────┘   │
├────────────────────────────────────────────────────────────────────┤
│                      인프라스트럭처                                  │
│   ┌────────────┐  ┌─────────────┐  ┌─────────────┐  ┌──────────┐ │
│   │ PostgreSQL │  │    Redis    │  │Elasticsearch│  │ Silo/S3  │ │
│   │ (주 DB)    │  │ (캐시/세션)  │  │ (전문검색)   │  │ (파일)   │ │
│   └────────────┘  └─────────────┘  └─────────────┘  └──────────┘ │
└────────────────────────────────────────────────────────────────────┘
```

공개 트래픽은 nginx 리버스 프록시(`publish-proxy`)를 거쳐 `cms-publish`로 들어간다. nginx는 정적 자산 immutable 캐시, 공개 페이지 공유 캐시, gzip/brotli 압축, 보안 헤더를 맡고 검색·API 응답은 캐시하지 않는다. TLS는 인증서를 설정하면 켜진다. Kubernetes에서는 publish-proxy와 fe-publish를 각각 복수 replica로 띄우고, 스탠드얼론 compose/Quadlet은 단일 구성에 헬스체크·자동 재시작을 적용한다. 설치별 상세는 [../install/](../install/) 문서를 본다.

---

## 3. 백엔드 모듈 구조

### 3.1 모듈 의존 관계

```
cms-api-author  ──┐
cms-api-publish ──┼──▶ cms-infra ──▶ cms-common
cms-worker      ───▶ cms-common (별도 데몬, cms-infra 탑재 없음)
cms-api-interface   (외부 연동 API 계약 DTO)
```

### 3.2 각 모듈 역할

| 모듈 | 역할 | 비고 |
|------|------|------|
| **cms-common** | 공유 DTO, 예외, 유틸리티 | `ApiResponse<T>`, `BusinessException`, `ErrorCode` |
| **cms-infra** | 인프라 설정 (보안, DB, 캐시, 검색, 감사) | Spring Security, MyBatis, Redis, Elasticsearch |
| **cms-api-author** | 관리자용 REST API (CRUD + 워크플로) | 62개 컨트롤러, 인증 필수. CSS 테마 관리 포함 |
| **cms-api-publish** | 공개용 읽기 전용 API | 11개 컨트롤러, 콘텐츠 조회, 검색, 자산 다운로드, CSS 테마 해석·본문 |
| **cms-api-interface** | 외부 연동 API 계약 DTO | 구현은 publish, X-API-Key 인증 필수 |
| **cms-worker** | 백그라운드 작업 | Quartz 스케줄러, 배포/히트집계/메일 |

---

## 4. 프론트엔드 모노레포 구조

### 4.1 앱 구성

| 앱 | 포트 | 역할 |
|----|------|------|
| **cms-author** | 3001 | 내부 관리자 포털 (콘텐츠 작성/편집/배포/사용자관리) |
| **cms-publish** | 내부 포트 (공개 진입점은 publish-proxy 3000) | 공개 퍼블리싱 뷰 (읽기 전용/제한적 기능) |

### 4.2 공유 패키지

```
frontend/packages/
├── api-common      # API fetch 유틸리티, 프록시 헬퍼
├── cms-blocks      # 블록 시스템 (heading, image, rich-text, layout 등)
├── cms-common      # 공유 UI 레이아웃, 공통 페이지 (404 등)
├── cms-pages       # 사이트별 화면 모듈 및 레지스트리
├── cms-theme       # 스타일링 시스템, 테마 정의
└── ui              # shadcn 스타일 UI 컴포넌트 라이브러리
```

---

## 5. 기술 스택 요약

### 5.1 백엔드

| 카테고리 | 기술 |
|----------|------|
| **언어/런타임** | Java 25 (Toolchain 강제) |
| **프레임워크** | Spring Boot 4.2.1, Spring Security는 Boot BOM 관리 |
| **데이터 접근** | MyBatis Spring Boot Starter 4.1.0 (JPA 미사용) |
| **데이터베이스** | PostgreSQL 17 (JSONB, Array 활용) |
| **검색 엔진** | Elasticsearch 9.6.0 (기본) 또는 PostgreSQL 직접 검색(설치 옵션 `CMS_SEARCH_ENGINE=postgres`) |
| **캐시/세션** | Redis 7.4 (Spring Cache + Spring Session) |
| **스케줄링** | Quartz (PostgreSQL 잡 스토어) |
| **API 문서** | springdoc-openapi 3.3.1 (Swagger UI) |
| **파일 저장** | S3 / Local 추상화 |
| **이미지 처리** | ImageIO + WebP4J |
| **엑셀 내보내기** | Apache POI 6.0.1 |
| **로깅** | Logback + logstash-logback-encoder 9.0 (JSON 구조화) |
| **비밀번호·비밀** | HMAC-SHA-256(Pepper) 다이제스트 후 BCrypt, 비밀은 환경 변수/Secret 주입 |

### 5.2 프론트엔드

| 카테고리 | 기술 |
|----------|------|
| **프레임워크** | Next.js 16.5.3 (App Router), React 19.3.1 |
| **언어** | TypeScript 6.0.2 (strict mode) |
| **상태 관리** | TanStack React Query 5.x, Zustand 5.x |
| **인증** | NextAuth 5.0.0-beta.32 (Credentials, 정확히 고정) |
| **폼** | React Hook Form 7.94 + Zod 4.6 |
| **에디터** | Lexical 0.54 |
| **테이블** | TanStack React Table 9.3 (MIT) |
| **UI 컴포넌트** | Radix UI + CVA (class-variance-authority) |
| **아이콘** | Lucide React 1.96 |
| **스타일링** | Tailwind CSS 4.3 + CSS Variables |
| **드래그앤드롭** | @atlaskit/pragmatic-drag-and-drop, @dnd-kit |
| **차트** | Chart.js 4.6 (MIT) |
| **E2E 테스트** | Playwright 1.66.1 |
| **린트** | ESLint 10.17 + Prettier 3.10 |

---

## 6. 데이터 흐름

### 6.1 콘텐츠 생명주기

```
작성(DRAFT) → 승인 요청(PENDING_APPROVAL) → 승인(MERGED) → 배포(PUBLISHED)
                    ↓ (반려)                                    ↓
                  DRAFT 복귀                              ARCHIVED
```

### 6.2 API 호출 흐름 (BFF 패턴)

```
Browser
  │
  ▼
Next.js API Route (/api/admin/*)
  │ ── NextAuth 세션에서 Spring Session Cookie 추출
  ▼
Spring Boot Backend (/api/*)
  │ ── Spring Session(Redis)으로 인증 확인
  │ ── @PreAuthorize RBAC 체크
  ▼
Service → Mapper(MyBatis) → PostgreSQL
  │
  ├── Redis Cache (읽기 캐시)
  └── Elasticsearch (검색 인덱싱)
```

### 6.3 배포 파이프라인

```
관리자가 배포 요청 생성
  │
  ▼
cms_deploy_request 테이블 저장
  │
  ▼
cms-worker (Quartz, 5초 간격)
  ├── 예약된 리비전 플러시
  ├── 승인된 배포 요청 처리
  └── 배포 이벤트 큐 소비
       ├── Elasticsearch 인덱스 업데이트
       └── Redis 캐시 갱신
```

---

## 7. 인증/인가 아키텍처

### 7.1 인증 흐름

```
1. 사용자 로그인 (ID/PW)
2. NextAuth Credential Provider → 백엔드 AuthService 검증
3. 성공 시 Spring Session Cookie 발급 (Redis/JDBC)
4. NextAuth JWT에 Spring Session Cookie 저장
5. 이후 요청마다 Cookie를 백엔드에 전달
```

### 7.2 권한 체계 (Role Hierarchy)

```
SUPER_ADMIN
  └── EDITOR
       └── REVIEWER
            └── AUTHOR
                 └── VIEWER
```

### 7.3 보안 필터 체인 (순서)

1. `CrlfFilter` — CRLF 인젝션 방지
2. `JsonBodyXssFilter` — JSON 본문 XSS 방지
3. `XssParameterFilter` — 쿼리/폼 파라미터 XSS 방지
4. `SqlInjectionRequestFilter` — SQL 인젝션 탐지
5. `UserPrincipalIntegrityFilter` — 사용자 주체 무결성 검증
6. `MustChangePasswordFilter` — 초기 비밀번호 변경 강제
7. Spring Security `UsernamePasswordAuthenticationFilter`

---

## 8. 데이터 저장소 아키텍처

### 8.1 PostgreSQL (주 데이터베이스)

**핵심 테이블:**

| 테이블 | 용도 |
|--------|------|
| `cms_content` | 콘텐츠 마스터 (PUBLISHED/ARCHIVED/DRAFT) |
| `cms_content_revision` | 리비전 이력 (워크플로 상태 포함) |
| `cms_site_node` | 계층적 콘텐츠 구조 (부모/자식) |
| `cms_asset` | 파일 메타데이터 |
| `cms_asset_version` | 파일 버전 이력 |
| `cms_user` | 사용자 (역할, 계정 상태, 유효 기간) |
| `cms_role` | RBAC 역할 |
| `cms_taxonomy` | 분류/카테고리 |
| `cms_audit_log` | 감사 로그 (PII 마스킹) |
| `cms_deploy_event` | 배포 이벤트 큐 |
| `cms_deploy_request` | 배포 요청 (승인 기반) |
| `cms_content_hit` | 일별 조회수 |
| `cms_common_code` | 공통 코드 (계층적 마스터 데이터) |
| `cms_content_type` | 콘텐츠 타입 스키마 정의 |
| `cms_notification` | 알림 |
| `cms_css_theme` | CSS 테마 본문·버전·SHA-256 해시 |
| `cms_css_theme_assignment` | CSS 테마 범위·대상별 할당 |
| `cms_css_theme_version` | CSS 테마 본문 스냅샷 이력(롤백 기준) |

**JSONB 활용:** 콘텐츠 필드를 JSONB 컬럼에 저장하여 유연한 스키마 지원

### 8.2 Redis

- **캐시:** Spring Cache 추상화 (`content:v5` 등 이름 버전 관리)
- **세션:** Spring Session Redis
- **스트림:** 콘텐츠 히트 수집 (Redis Streams Consumer Group)

### 8.3 Elasticsearch

- **전문 검색:** 콘텐츠 검색 (DSL 쿼리)
- **인덱싱:** cms-worker의 배포 파이프라인에서 비동기 인덱싱

---

## 9. 주요 설계 패턴

| 패턴 | 적용 위치 |
|------|----------|
| **BFF (Backend-for-Frontend)** | Next.js API Route → Spring Boot 프록시 |
| **Repository Pattern** | MyBatis Mapper 인터페이스 |
| **Event Queue** | cms_deploy_event 테이블 기반 큐 (외부 메시지 브로커 없음) |
| **Consumer Group** | Redis Streams 히트 수집 |
| **Feature Module** | 프론트엔드 features/ 디렉토리 구조 |
| **Role Hierarchy** | Spring Security 역할 계층 |
| **Envelope Pattern** | ApiResponse<T> 공통 응답 형식 |
| **Self-Proxy** | @Cacheable 메서드 내부 호출 우회 |
| **Peppered Hashing** | BCrypt + 서버 Pepper 비밀번호 암호화 |
| **PII Masking** | 감사 로그 개인정보 마스킹 |

---

## 10. 배포/환경 구성

### 10.1 환경 변수 (주요)

```yaml
# 백엔드
spring.application.name: cms-author | cms-publish
cms.auth.max-failed-password-attempts-before-lock: 5
cms.security.allow-public-content-read: true|false
cms.security.swagger-enabled: true|false
cms.redis.enabled: true|false
cms.audit.enabled: true|false
cache.content-ttl-minutes: 10
cors.allowed-origins: "*" 또는 도메인 목록
elasticsearch.host / .port / .scheme
cms.worker.daemon.content-deploy.cron: "0/5 * * * * ?"

# 프론트엔드
AUTHOR_API_URL: 백엔드 Author API 주소
CSP_MODE: report-only | enforce
NEXTAUTH_SECRET: JWT 시크릿
```

### 10.2 로컬 개발 포트

| 서비스 | 포트 |
|--------|------|
| cms-author (Frontend) | 3001 |
| publish-proxy (nginx, 공개 진입점) | 3000 (HTTPS 3443, TLS 설정 시) |
| cms-publish (Frontend) | 내부 포트 (호스트 비공개) |
| cms-api-author (Backend) | 8081 (기본) |
| cms-api-publish (Backend) | 8082 (기본) |
| PostgreSQL | 5432 |
| Redis | 6379 |
| Elasticsearch | 9200 |
| cms-worker (헬스체크) | 8093 |
| Silo (S3 호환) | 9000 / 9001 (Console) |

---

## 11. 모니터링 및 운영

- **Actuator + Prometheus:** 메트릭 수집 (SUPER_ADMIN 권한)
- **구조화 로깅:** Logstash Logback Encoder (운영 환경)
- **분산 추적:** TraceIdFilter (요청별 추적 ID)
- **감사 로그:** HTTP 요청/응답 스냅샷, PII 마스킹
- **히트 메트릭:** Redis Streams 지연, 플러시 사이클 시간, 충돌률

---

## 12. 공개 콘텐츠 캐시 아키텍처

### 12.1 캐시 계층

- **1차(권위) 캐시:** `cms-api-publish` Redis (`cms:pub:*`)
- **2차(보조) 캐시:** `cms-publish` ISR (`revalidate`)
- **데이터 원본:** PostgreSQL

### 12.2 Publish cache-aside

- 대상 조회 API
  - `/api/content/contents`
  - `/api/content/contents/by-slug/{slug}`
  - `/api/content/contents/by-path-prefix`
  - `/api/content/contents/resolve`
  - `/api/content/contents/modules/top-level`
- 동작
  1) Redis 조회
  2) miss 시 DB 조회
  3) Redis 적재 후 응답
- TTL
  - 상세/resolve: `cache.content-ttl-minutes` 기반
  - 목록: 300초
  - 모듈: 180초

### 12.3 이벤트 기반 무효화

- 주체: `cms-worker` `ContentDeployProcessor`
- 트리거: `CONTENT_PUBLISHED`, `CONTENT_ARCHIVED`, `CONTENT_DELETED`, `CONTENT_PUBLISHED_SCHEDULED`, `CONTENT_SEARCH_INDEX_UPSERT`
- 무효화 대상: `cms:pub:content:*`, `cms:pub:list:*`, `cms:pub:modules:*`

### 12.4 운영자 캐시 무효화

- Author API: `POST /api/admin/site/cache/publish/flush`
- scope: `ALL | CONTENT_ONLY | MODULES_ONLY`
- 권한: `SITE_CACHE:UPDATE` (상태·이력 조회는 `SITE_CACHE:READ`)
- 분산 제한: Redis `setIfAbsent + TTL` 기반 1분 1회
- Redis 비활성 시: no-op 응답(`redisEnabled=false`)

### 12.5 Redis 비활성 운영

- `cms-author` 메뉴는 유지
- `캐시 운영` 화면에서 Redis 상태 API로 활성 여부 확인
- 비활성 시 배너 노출 + 실행 버튼 비활성화

### 12.6 CSS 테마 캐시

- 적용 테마 해석(`GET /api/publish/css-theme`)은 캐시하지 않는다. 할당·해제·본문 수정이 공개 화면에 바로 반영된다.
- 테마 본문은 해시 URL(`/api/publish/css-theme/{해시}.css`)로 장기 캐시(`immutable`, ETag 지원)한다. 본문이 바뀌면 해시와 URL이 함께 바뀌므로 캐시 무효화 절차가 따로 필요 없다.
- 구조와 키 계약은 [publish-structure.md](publish-structure.md)의 "CSS 테마 구조"와 "CSS 테마 키 계약"을 참조한다.

### 12.7 Next ISR 보조 적용

- `/` 및 `/contents`: `revalidate=60`
- `/[...slug]`: `revalidate=120`
- `/contents/[slug]`: `revalidate=180`
- 쓰기/수집 API(`/api/content/contents/hits`)는 동적 처리 유지

---

## 13. 검색 인덱스 아키텍처

### 13.1 검색 데이터 흐름

- 공개 검색 API(`/api/search`)는 기본 구성에서 Elasticsearch 인덱스(`cms_content`)를 조회하고, 설치 옵션에서 PostgreSQL 검색(`CMS_SEARCH_ENGINE=postgres`)을 고르면 Elasticsearch 없이 PostgreSQL을 직접 조회한다. 응답 형태는 두 경로가 같다
- 인덱스 문서는 worker 발행 이벤트 후처리에서 upsert/delete하며, 색인·삭제는 refresh 완료를 기다려 검색에 즉시 반영된다
- 기동 시 publish가 DB 발행 수와 색인 문서 수를 비교해 누락이 있으면 자동 재색인한다(기본 콘텐츠처럼 시드로 들어간 발행 콘텐츠 포함). `elasticsearch.startup-index.enabled=false`로 끌 수 있다
- 검색 대상은 `status = PUBLISHED`로 필터링

### 13.2 인덱싱 문서 필드

- 기본 필드: `title`, `slug`, `body(metadata JSON 문자열)`, `status` 등
- 본문 필드: `contentText`
  - `metadata` 내부 본문성 텍스트(`body`, `bodyHtml`, `content`, `text`, `description`, `summary`, `excerpt`) 추출
  - HTML 제거 + 공백 정규화 + 길이 제한 후 저장

### 13.3 운영 재색인 경로

- Publish Admin API: `POST /api/admin/site/search/reindex-all?recreateIndex=true|false`
- Author UI: `사이트 관리 > 검색 운영`
- `recreateIndex=true`이면 인덱스 재생성 후 전체 재색인, `false`이면 기존 인덱스 유지 upsert

---

## 14. Author/Pub 요청 경로 매핑

브라우저 URL / BFF URL / Spring API URL의 대응 관계는 다음과 같습니다.

| 시나리오 | 브라우저 호출 | Next(BFF) 라우트 | Spring 대상 API |
|----------|---------------|------------------|-----------------|
| Author 목록/폼 조회 | `/api/admin/...` | `apps/cms-author/src/app/api/admin/**` | `cms-api-author` |
| Publish 콘텐츠 조회 | `cms-publish` 서버 컴포넌트 fetch | `apps/cms-publish/src/app/api/**` 또는 서버 직접 fetch | `cms-api-publish` |
| 캐시 운영 | `/api/admin/site/cache/**` | `cms-author` BFF route handler | `cms-api-author` |
| 검색 운영 | `/api/admin/site/search/**` | `cms-author` BFF route handler | `cms-api-publish` admin API |
| 자산 원본(Author) | `/asset/admin/{storageUuid}/{resource}` | `cms-author` route handler | `cms-api-author` 자산 스트림/리다이렉트 |

핵심 원칙:

- 브라우저는 백엔드 호스트를 직접 호출하지 않고 앱의 BFF URL을 우선 사용합니다.
- 인증 쿠키/세션 전달은 Next route handler에서 수행합니다.
- 공개 읽기(`cms-publish`)와 관리 쓰기(`cms-author`)를 혼합 호출하지 않도록 API 경계를 분리합니다.

---

## 15. 프론트엔드 도메인 그룹

`cms-author`의 feature 폴더는 다음 상위 도메인으로 나눈다.

| 상위 도메인 | 포함 책임 (예시) |
|-------------|------------------|
| `content` | 콘텐츠 CRUD, 스튜디오, 타입/분류, 승인/배포 |
| `site` | 캐시 운영, 검색 인덱스 운영, SEO/태그/포스트 |
| `system` | RBAC, 코드, 그룹, 계정 요청 등 시스템 관리 |
| `stats` | 콘텐츠/자산/사용량 통계 |
| `logs` | 감사/운영 로그 |
| `assets` | 자산 업로드·버전·렌디션·휴지통 |

효과:

- 라우트(`app/admin/**`)와 feature 경계가 1:1에 가깝게 매핑됩니다.
- 화면을 추가할 때 `app/admin/<domain>` + `features/<domain>` 조합으로 위치를 정할 수 있습니다.

---

## 16. 운영 트러블슈팅 체크포인트

### 16.1 "Author에서 API 호출은 성공인데 화면이 비어보임"

1. BFF 응답 스키마가 `ApiResponse<T>` 형식인지 확인
2. React Query `queryKey` 충돌 여부 확인
3. 화면별 전용 권한 코드(예: `STATS:READ`, `CONTENT_TEMPLATE:UPDATE`, `SITE_CACHE:UPDATE`)에 따라 버튼/목록이 숨김 처리되는지 확인

### 16.2 "Diff/미리보기 화면이 일반 레이아웃(사이드바)로 뜸"

1. `AdminRouteShell`의 no-shell 경로 접두 설정 확인
2. Diff는 팝업 진입(`window.open`) 경로를 표준으로 사용
3. 직접 진입 URL 차단/우회 게이트 적용 여부 확인

### 16.3 "Publish 검색 결과가 최신 배포를 반영하지 않음"

1. Worker 배포 이벤트 소비 로그 확인
2. `cms:pub:*` 캐시 무효화 실행 여부 확인
3. 필요 시 캐시 운영 화면 flush + 검색 운영 화면 reindex-all 순서로 재실행
