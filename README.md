# SUNSET CMS

> GEO(Generative Engine Optimization) 플랫폼 — ChatGPT, Perplexity, Gemini, Claude 등 AI 검색엔진에 콘텐츠가 자동 인용되도록 콘텐츠를 생성, 관리, 최적화하는 범용 CMS 및 모니터링 시스템 구축 솔루션입니다.

---

## 목차

- [개요](#개요)
- [관련 시스템](#관련-시스템)
- [주요 기능](#주요-기능)
- [기술 스택](#기술-스택)
- [시작하기](#시작하기)
- [프로젝트 구조](#프로젝트-구조)
- [API 문서](#api-문서)
- [SEO 공개 파일 엔드포인트](#seo-공개-파일-엔드포인트)
- [공개 콘텐츠 캐시 운영](#공개-콘텐츠-캐시-운영)
- [검색 인덱스 운영](#검색-인덱스-운영)
- [라이선스](#라이선스)

---

## 개요

### 프로젝트 배경

- **왜 이 프로젝트가 필요한가?**
  ChatGPT, Perplexity, Gemini, Claude 등 AI 검색엔진 이용자가 급증하면서 사용자들이 링크를 클릭하지 않고 AI의 요약/인용 답변을 그대로 소비하는 패러다임으로 전환되었습니다. 기존 SEO 중심의 콘텐츠 전략만으로는 AI 검색 환경에서 노출 자체가 불가능해졌습니다.
- **어떤 문제를 해결하는가?**
  조직의 콘텐츠가 AI 검색엔진에 인용되지 않는 구조적 문제를 해결합니다. JSON-LD 스키마 부재, SSR 미적용, 비체계적 콘텐츠 운영 프로세스(작성 > 검토 > 승인 > 발행) 등을 개선하여 AI 인용률을 높이는 것을 목표로 합니다.
- **누가 사용하는가?**
  콘텐츠 운영팀(작성자, 편집자, 검토자, 발행자, 분석가, 관리자) 및 AI 검색엔진을 통해 정보를 탐색하는 일반 소비자.

---

## 관련 시스템

| 시스템명 | 역할 | 연동 방식 |
|----------|------|-----------|
| Next.js SSR 렌더링 서버 | AI 크롤러가 읽을 수 있는 서버사이드 HTML 생성 | 내부 렌더링 |
| PostgreSQL DB | 콘텐츠, 워크플로우, RBAC, 감사 데이터 저장 | 직접 연결 |
| Redis | 세션 관리, 캐싱, 히트 수집 (Redis Streams) | 직접 연결 |
| Elasticsearch | 콘텐츠 전문 검색 및 인덱싱 | REST API |
| Silo (MinIO 호환 포크) / S3 | S3 호환 자산 저장소 | S3 API |
| 이메일/알림 서버 | 워크플로우 단계별 담당자 알림 발송 | SMTP |

---

## 주요 기능

| 기능 | 설명 | 상태 |
|------|------|------|
| 로그인/인증 | Spring Session(Redis) + NextAuth Credentials, RBAC 역할 기반 접근제어, 계정 잠금, 비밀번호 변경 강제 | 구현 완료 |
| 대시보드 | 콘텐츠 현황, 처리 대기 현황 모니터링 | 구현 완료 |
| 블록 기반 에디터 | Lexical 기반 커스텀 블록 편집기 (heading, image, rich-text, quote, layout, promo-banner, qa, ai-summary) | 구현 완료 |
| 콘텐츠 관리 (CRUD) | 콘텐츠 작성/수정/삭제/조회, 리비전 관리, 슬러그 검증 | 구현 완료 |
| 콘텐츠 타입 관리 | 콘텐츠 타입 스키마 정의 (JSONB 메타데이터 필드) | 구현 완료 |
| 콘텐츠 분류 (Taxonomy) | 카테고리/태그 분류 체계 관리 | 구현 완료 |
| 사이트 트리 (Site Node) | 계층적 콘텐츠 구조 (부모/자식 경로) 관리 | 구현 완료 |
| 다단계 결재 워크플로우 | DRAFT > PENDING_APPROVAL > MERGED > PUBLISHED 상태 관리, 승인 라인 설정 | 구현 완료 |
| 배포 관리 | 즉시/예약 배포, 배포 이벤트 큐(Quartz 5초 폴링), Elasticsearch 인덱싱, 캐시 갱신 | 구현 완료 |
| 통합 자산 관리 (DAM) | 업로드, 메타데이터, 버전 관리, WebP 변환, 휴지통, 자산 분류 관리(`/admin/assets/categories/manage` 등록·수정·삭제·검색·정렬, 자산 상세 분류 지정·목록 분류 필터, 연결 자산 있는 분류 삭제 차단) | 구현 완료 |
| 사용자 및 권한 관리 | 계정 생성/승인, RBAC 매트릭스(SUPER_ADMIN > EDITOR > REVIEWER > AUTHOR > VIEWER), 메뉴별 권한 제어 | 구현 완료 |
| 그룹(테넌트) 관리 | 전용 관리 화면(`/admin/system/groups`)에서 등록·수정·삭제·정렬, 구성원 검색·추가·제거·기본 그룹 지정, 그룹 추가 권한 설정(역할 권한에 더해 소속 사용자에게 적용, 설정은 RBAC_ADMIN 수정 권한 필요), 자산 저장소 그룹(ASSET_TENANT_GROUP) 자동 동기화, 사용 중 그룹 삭제 차단. 사용자 생성/수정 시 그룹 매핑, 자산 접근 그룹 판별 | 구현 완료 |
| 계정 요청 관리 | 계정 신청 및 승인 워크플로우 | 구현 완료 |
| 감사 로그 | HTTP 요청/응답 스냅샷 감사, PII 마스킹, XLSX 내보내기 | 구현 완료 |
| 알림 센터 | 인박스 알림, 알림 템플릿 관리 | 구현 완료 |
| 공통 코드 관리 | 계층적 마스터 데이터 (그룹/아이템/트리) | 구현 완료 |
| 배너/팝업 관리 | 프로모션 배너 및 팝업 관리 | 구현 완료 |
| 저자 관리 | 콘텐츠 저자 정보 관리 | 구현 완료 |
| 게시물 (Posts) 관리 | 블로그/게시물 관리 | 구현 완료 |
| 태그 관리 | 콘텐츠 태그 관리 | 구현 완료 |
| 콘텐츠 통계 | 조회수 집계(Redis Streams), 일별/월별/연별 롤업, 자산 사용량 분석 | 구현 완료 |
| 콘텐츠 검색 (Publish) | Elasticsearch 전문 검색, 슬러그/경로 기반 조회 | 구현 완료 |
| 엑셀 내보내기 | 감사 로그, 사용자, 알림, 계정 요청 XLSX 내보내기 (Apache POI) | 구현 완료 |
| API 문서화 (Swagger) | 백엔드 Controller(Author/Publish/Interface) 전체 OpenAPI 어노테이션 정비 | 구현 완료 |
| 스키마 자동 생성 | JSON-LD(FAQPage, Article 등) 자동 생성 API | 구현 완료 |
| GEO 점수 | 콘텐츠 AI 최적화 수준 100점 척도 산출·이력 | 구현 완료 |
| AI 인용률 추적 | 질의 세트·수동/CSV 기록·대시보드 (엔진 자동 확인은 미연동) | 부분 구현 |
| AI 글쓰기 보조 | OpenAI 호환 제공자 연동, 승인 후 반영, 월 토큰 한도 | 구현 완료 (키 설정 시) |

---

## 기술 스택

> 상세 아키텍처: [docs/dev/architecture.md](docs/dev/architecture.md)

### Backend (`backend/` - Gradle 멀티모듈)

| 구분 | 기술 |
|------|------|
| **Language** | Java 25 (Gradle toolchain 강제) |
| **Framework** | Spring Boot **4.2.1** (Web, Validation, Security, AOP) |
| **Persistence** | **MyBatis Spring Boot Starter 4.1.0**, PostgreSQL (JSONB, Array), 커스텀 TypeHandler |
| **보안** | Spring Security (Spring Boot 4.2.1 BOM 관리, Role Hierarchy, Method Security, x509/mTLS), PepperedPasswordEncoder(BCrypt+Pepper), 환경 변수/Secret 주입 |
| **세션** | Spring Session (Redis / JDBC 듀얼 모드) |
| **캐시** | Redis (Spring Cache 추상화, 버전 관리) |
| **검색** | Elasticsearch Java API Client **9.6.0** |
| **스케줄링** | Quartz (PostgreSQL 잡 스토어, 클러스터 지원) |
| **API 문서** | springdoc-openapi **3.3.1** (Swagger UI) |
| **파일 저장** | S3 / Local 추상화, WebP4J + ImageIO |
| **엑셀** | Apache POI **6.0.1** |
| **로깅** | Logback + logstash-logback-encoder **9.0** (구조화 JSON) |
| **보안 필터** | CRLF, XSS(JSON+Parameter), SQL Injection 방어 필터 |
| **감사** | MyBatis 인터셉터 + AOP 기반, PII 마스킹 |

**모듈 구성:**

| 모듈 | 역할 |
|------|------|
| `cms-common` | 공유 DTO(`ApiResponse`, `SearchResult`), `ErrorCode`, 커스텀 검증, 유틸리티 |
| `cms-infra` | Security, MyBatis, Redis, Elasticsearch, 감사, 스토리지 설정 |
| `cms-api-author` | 관리자 API (46개 컨트롤러) - 콘텐츠 CRUD, 인증, 자산, 사용자, RBAC, 감사, 배포 등 |
| `cms-api-publish` | 공개 API (읽기 전용) - 콘텐츠 조회, 검색, 자산 다운로드, 히트 수집 |
| `cms-api-interface` | 외부 연동 계약 전용 모듈(현재 엔드포인트 없음, 인증 방식 결정 전 추가 금지) |
| `cms-worker` | 백그라운드 작업 - 배포 파이프라인(Quartz), 히트 집계(Redis Streams), 히트 롤업, 메일 |

### Frontend (`frontend/` - npm workspaces 모노레포)

| 구분 | 기술 |
|------|------|
| **런타임** | **Next.js 16.5.3** (App Router), **React 19.3.1**, TypeScript **6.0.2** (strict) |
| **상태 관리** | **TanStack React Query 5.109** (서버 상태), **Zustand 5.1** (클라이언트 상태) |
| **인증** | **NextAuth 5.0.0-beta.32** (Credentials, JWT + Spring Session Cookie 전달) |
| **폼** | **react-hook-form 7.94** + **Zod 4.6** |
| **에디터** | **Lexical 0.54** |
| **테이블** | **TanStack React Table 9.3** |
| **UI 컴포넌트** | Radix UI + CVA (class-variance-authority), Lucide React 아이콘 |
| **스타일** | **Tailwind CSS 4.3** + CSS Variables |
| **드래그앤드롭** | @atlaskit/pragmatic-drag-and-drop, @dnd-kit |
| **차트** | ECharts 6.1 |
| **날짜** | date-fns 4.4, react-day-picker 10.0 |
| **품질** | ESLint 10 (Flat Config), Prettier 3.10 + Tailwind 정렬, Husky / lint-staged |
| **E2E 테스트** | Playwright 1.66.1 |

**앱 구성:**

| 앱 | 포트 | 역할 |
|----|------|------|
| `cms-author` | 3001 | 내부 관리자 포털 - 콘텐츠 편집, 자산 관리, 사용자/RBAC, 배포, 감사 등 전체 기능 |
| `cms-publish` | 3000 | 공개 퍼블리싱 - 서버 컴포넌트 중심 콘텐츠 조회, 검색 |

**공유 패키지:**

| 패키지 | 역할 |
|--------|------|
| `@sunset/api-common` | API fetch 유틸리티(`apiFetchJson`, `ApiResponse`), 프록시 헬퍼 |
| `@sunset/cms-blocks` | 블록 시스템 - 블록 정의, 에디터(`CmsBlockEditor`), 렌더러(`ClientContentBlockRenderer`) |
| `@sunset/cms-common` | 공유 UI 레이아웃, 공통 페이지(404 등) |
| `@sunset/cms-pages` | 사이트별 화면 모듈 레지스트리 |
| `@sunset/cms-theme` | 스타일링 시스템, 테마 정의 |
| `@sunset/ui` | shadcn 스타일 UI 컴포넌트 (Button, Card, Input, Label, Table 등 + CVA 변형) |

### 로컬 인프라 (Podman Compose)

**PostgreSQL 17**, **Redis 7.4** (`redis:7-alpine`), **Elasticsearch 9.6.0**, **Silo** (`pgsty/silo`, MinIO 호환 S3 스토리지). 각 이미지의 라이선스는 `docs/commercial/open-source-licenses.md`를 보세요.
DB 스키마는 author 백엔드 기동 시 Flyway 마이그레이션(`backend/cms-infra/src/main/resources/db/migration/`)으로 자동 적용됩니다. 절차는 `docs/operations/database-migration.md`를 참고하세요.

---

## 시작하기

### 원클릭 풀셋업 (권장)

git에서 소스를 클론하고 스크립트 하나만 실행하면 Podman 설치부터 비밀값 생성,
이미지 빌드, 전체 스택(author/publish/worker + PostgreSQL·Redis·Elasticsearch·Silo)
기동, DB 마이그레이션·최초 관리자 생성 확인, 헬스체크까지 한 번에 셋팅됩니다.

```bash
git clone https://github.com/devsunset/sunset-cms.git
cd sunset-cms
./full-setup.sh        # Linux
```

```bat
git clone https://github.com/devsunset/sunset-cms.git
cd sunset-cms
full-setup.bat         :: Windows (winget으로 Podman 설치, WSL2 필요)
```

- 완료되면 공개 사이트 http://localhost:3000, 관리자 포털 http://localhost:3001
  로 접속합니다. 최초 관리자 아이디는 `admin`, 비밀번호는 실행할 때마다 새로
  생성되어 한 번만 화면에 표시되고 `deploy/compose/initial-admin.txt`(커밋 금지)에
  저장됩니다. 첫 로그인 시 비밀번호 변경이 강제됩니다.
- **주의: full-setup은 초기화 설치입니다.** 실행할 때마다 기존 SUNSET CMS
  데이터(컨테이너, 볼륨 4개, 비밀값 `deploy/compose/.env`, 최초 관리자 파일)를
  모두 지우고 새로 등록합니다. 기존 데이터가 있으면 삭제 직전에 확인을 묻고
  (기본값: 취소), 비대화형 실행은 `--yes`(Windows `-Yes`) 없이는 중단됩니다.
  최초 설치는 확인 없이 진행합니다. 이미지 빌드가 실패하면 기존 데이터는
  그대로이며, `.env`의 비비밀 설정(포트, `IMAGE_TAG` 등)만 보존됩니다.
  자세한 내용은 `docs/install/development-podman.md`의 초기화 절을 보세요.
- 실제 설치 없이 단계와 삭제 계획만 확인하려면 `./full-setup.sh --dry-run`
  (Windows: `full-setup.bat -DryRun`).
- 종료: `podman compose -f deploy/compose/compose.yaml --env-file deploy/compose/.env down`
- 수동 설치·운영(단일 서버 Quadlet, Kubernetes Helm)은 `docs/install/`을 보세요.

### 사전 요구사항

| 항목 | 비고 |
|------|------|
| **Java** | 25 (`java -version`, Gradle toolchain 강제) |
| **Gradle** | Wrapper 권장: `backend/gradlew` (Windows: `gradlew.bat`) |
| **Node.js / npm** | Node 26 LTS (CI·컨테이너 이미지 기준) / npm workspaces 사용 |
| **Podman** | 로컬 PostgreSQL, Redis, Elasticsearch, Silo 및 전체 스택 실행 |
| **비밀값** | 환경 변수/Secret으로 주입. 기본값 없음, 미설정 시 기동 실패 (`docs/operations/environment-variables.md`) |

### 로컬 포트 (개발 기본값)

| 구분 | 포트 |
|------|------|
| Frontend Author (Next.js) | 3001 |
| Frontend Publish (Next.js) | 3000 |
| Backend Author API | 8081 (기본) |
| Backend Publish API | 8082 (기본) |
| Backend Worker (스케줄/배치) | 별도 포트 |
| PostgreSQL | 5432 |
| Redis | 6379 |
| Elasticsearch | 9200 |
| Silo (S3 호환) | 9000 / 9001 (Console) |

### 설치 및 실행

```bash
# 1. 저장소 클론
git clone <저장소 URL>
cd sunset-cms

# 2. 인프라 기동 (Podman)
cp deploy/compose/.env.example deploy/compose/.env   # 값 채우기
podman compose -f deploy/compose/compose.yaml --env-file deploy/compose/.env up -d postgres redis elasticsearch minio
cd backend

# 3. 백엔드 빌드 및 실행
./gradlew clean build -x test            # Windows: .\gradlew.bat clean build -x test
./gradlew :cms-api-author:bootRun        # Author API
./gradlew :cms-api-publish:bootRun       # Publish API (별도 터미널)
./gradlew :cms-worker:bootRun            # Worker (별도 터미널)

# 4. 프론트엔드 실행
cd ../frontend
npm ci
npm run dev:author     # 관리자 UI -> http://localhost:3001
npm run dev:publish    # 공개 UI   -> http://localhost:3000
```

### 환경 변수

**백엔드:** `backend/.env.example`을 `backend/.env`로 복사해 값을 채운다. DB/Redis/ES/스토리지 접속 정보와 애플리케이션 비밀은 환경 변수로만 주입한다. 단, Spring Boot는 `backend/.env`를 자동으로 읽지 않으므로 호스트에서 직접 실행할 때는 셸에 먼저 로드해야 한다(예: `set -a; . backend/.env; set +a`). Windows에서는 `local_exec.bat`가 대신 로드한다.

**프론트엔드:** 각 앱의 `.env.example`을 `.env.local`로 복사해 값을 채운다.

```env
# cms-author/.env.local
AUTHOR_API_URL=http://localhost:8081
AUTH_URL=http://localhost:3001
AUTH_SECRET=...  # 32자 이상 무작위 값 이상 무작위 값>
```

> 서버 전용 URL은 브라우저에 노출되지 않으며, 관리자 API 호출은 `/api/admin/*` BFF를 경유합니다.

### Podman으로 전체 스택 실행

```bash
cp deploy/compose/.env.example deploy/compose/.env   # 값 채우기
podman compose -f deploy/compose/compose.yaml --env-file deploy/compose/.env up -d --build
```

프로세스 1개당 컨테이너 1개로 백엔드 3개, 프론트 2개, 인프라 4개가 기동됩니다.
단일 서버 운영은 Quadlet, Kubernetes 운영은 Helm을 사용합니다.
자세한 설치 절차는 `docs/install/`을 보세요.

---

## 프로젝트 구조

```
sunset-cms/
├── backend/                               # Gradle 멀티모듈 루트
│   ├── build.gradle                       # 루트 빌드 (공통 의존성)
│   ├── settings.gradle                    # 모듈 포함 설정
│   ├── gradle.properties                  # Spring Boot 버전 등
│   ├── cms-common/                        # 공유 DTO, 예외, 유틸리티
│   │   └── src/main/java/.../common/
│   │       ├── dto/                       # ApiResponse, SearchResult
│   │       ├── exception/                 # BusinessException, ErrorCode
│   │       ├── validation/                # 커스텀 검증 (@StrongPassword 등)
│   │       └── util/                      # ContentSlug, AuthUtil, CommonUtil
│   ├── cms-infra/                         # 인프라 설정
│   │   └── src/main/java/.../infra/
│   │       ├── security/                  # SecurityConfig, 보안 필터 체인
│   │       ├── mybatis/                   # MyBatisConfig, TypeHandler, 인터셉터
│   │       ├── elasticsearch/             # Elasticsearch 설정·색인
│   │       ├── config/                    # 공통 인프라 설정
│   │       ├── storage/                   # 스토리지 설정
│   │       └── audit/                     # AuditLogMapper, PII 마스킹
│   ├── cms-api-author/                    # 관리자 API
│   │   └── src/main/java/.../author/
│   │       ├── asset/                     # 자산(DAM), 스토리지
│   │       ├── auth/                      # 로그인/로그아웃
│   │       ├── content/                   # 콘텐츠·승인·배포·분류·타입
│   │       ├── dashboard/                 # 대시보드
│   │       ├── geo/                       # GEO 점수·AI 인용·AI 보조
│   │       ├── log/                       # 감사 로그·내보내기
│   │       ├── notification/              # 알림
│   │       ├── site/                      # 저자·배너·팝업·게시물·태그·캐시·검색·SEO
│   │       ├── stat/                      # 통계
│   │       └── system/                    # 사용자·그룹·RBAC·공통코드·템플릿·계정요청
│   ├── cms-api-publish/                   # 공개 API (읽기 전용)
│   │   └── src/main/java/.../publish/
│   │       ├── asset/                     # 자산 다운로드
│   │       ├── content/                   # 콘텐츠 조회
│   │       ├── hit/                       # 조회수 수집
│   │       ├── search/                    # Elasticsearch 검색
│   │       ├── seo/                       # SEO 공개 파일
│   │       └── site/                      # 공개 사이트 정보
│   ├── cms-api-interface/                 # 외부 연동 계약(현재 엔드포인트 없음)
│   └── cms-worker/                        # 백그라운드 작업
│       └── src/main/java/.../worker/
│           ├── config/                    # worker 전용 ES·MyBatis·Quartz 설정
│           ├── processing/                # 배포·조회수·롤업·SEO·AI 인용 처리
│           └── schedule/                  # Quartz 데몬
├── frontend/                              # npm workspaces 모노레포
│   ├── package.json                       # 루트 워크스페이스 설정
│   ├── eslint.config.mjs                  # ESLint Flat Config
│   ├── playwright.config.ts               # E2E 테스트
│   ├── apps/
│   │   ├── cms-author/                    # 관리자 포털 (:3001)
│   │   │   └── src/
│   │   │       ├── app/
│   │   │       │   ├── (auth)/login/      # 로그인, 비밀번호 변경
│   │   │       │   ├── admin/             # 도메인 그룹 라우트(assets/content/logs/notifications/site/stats/system)
│   │   │       │   └── api/               # BFF 프록시, NextAuth
│   │   │       ├── features/              # 기능 모듈(리팩토링 후 도메인 그룹)
│   │   │       │   ├── admin-layout/      # 관리자 셸(사이드바/헤더)
│   │   │       │   ├── auth/              # 인증
│   │   │       │   ├── assets/            # 자산/스토리지
│   │   │       │   ├── content/           # 콘텐츠/스튜디오/타입/분류/배포
│   │   │       │   ├── dashboard/         # 대시보드
│   │   │       │   ├── logs/              # 감사/운영 로그
│   │   │       │   ├── notifications/     # 알림
│   │   │       │   ├── site/              # 사이트 관리(캐시/검색/SEO/태그/포스트)
│   │   │       │   ├── stats/             # 통계
│   │   │       │   └── system/            # 시스템 관리(RBAC/코드/그룹/계정요청)
│   │   │       ├── shared/                # 공유 컴포넌트, 훅, 유틸
│   │   │       └── pages/                 # 레거시 pages 라우트(호환)
│   │   └── cms-publish/                   # 퍼블리싱 포털 (:3000)
│   │       └── src/
│   │           ├── app/                   # App Router + /api
│   │           ├── features/              # content/search
│   │           └── shared/                # 공유 모듈
│   └── packages/
│       ├── api-common/                    # @sunset/api-common
│       ├── cms-blocks/                    # @sunset/cms-blocks
│       ├── cms-common/                    # @sunset/cms-common
│       ├── cms-pages/                     # @sunset/cms-pages
│       ├── cms-theme/                     # @sunset/cms-theme
│       └── ui/                            # @sunset/ui
├── deploy/                                # Podman Compose / Quadlet / Helm / Containerfile
├── docs/
│   ├── architecture/                      # API 정책·모듈 경계
│   ├── install/                           # 설치 문서 (개발/단일 서버/Kubernetes)
│   ├── operations/                        # 운영 문서 (백업/업그레이드/환경 변수 등)
│   ├── commercial/                        # 라이선스·상용 준비 문서
│   ├── dev/                               # 개발 문서
│   │   ├── architecture.md                # 시스템 아키텍처
│   │   ├── code-guide.md                  # 코드 가이드 (전면 통일 규칙)
│   │   ├── backend-guide.md               # 백엔드 개발 가이드
│   │   └── frontend-guide.md              # 프론트엔드 개발 가이드
│   └── qa/                                # QA 기록 아카이브(archive/)와 현행 기준
├── local_exec.bat                         # Windows 로컬 실행 스크립트
├── SECURITY.md
└── README.md
```

---

## API 문서

- **Swagger UI (로컬, 프로필에서 활성화 시)**
  - Author: http://localhost:8081/swagger-ui.html
  - Publish: http://localhost:8082/swagger-ui.html
  - 운영(prod) 프로필에서는 Swagger UI가 비활성화됨
- **아키텍처 상세**: [docs/dev/architecture.md](docs/dev/architecture.md)
- **코드 가이드 (전면 통일 규칙)**: [docs/dev/code-guide.md](docs/dev/code-guide.md)
- **백엔드 개발 가이드**: [docs/dev/backend-guide.md](docs/dev/backend-guide.md)
- **프론트엔드 개발 가이드**: [docs/dev/frontend-guide.md](docs/dev/frontend-guide.md)

---

## SEO 공개 파일 엔드포인트

`cms-publish` 로컬 실행 기준(`http://localhost:3000`)으로 아래 URL을 제공합니다.

- `http://localhost:3000/sitemap.xml`
- `http://localhost:3000/sitemap.xml?part=1`
- `http://localhost:3000/robots.txt`
- `http://localhost:3000/llm.txt`
- `http://localhost:3000/ai.txt`

참고:

- `sitemap.xml`은 기본적으로 sitemap index를 반환합니다.
- `?part=N` 쿼리로 분할 sitemap 파트를 조회할 수 있습니다.
- 실제 본문은 `cms-worker`가 생성한 아티팩트를 Redis/DB에서 읽어 응답합니다.

---

## 공개 콘텐츠 캐시 운영

SEO 공개 파일 4종(`sitemap.xml`, `robots.txt`, `llm.txt`, `ai.txt`)과 별도로, 공개 콘텐츠 조회 성능 최적화를 위해 아래 구조를 적용했습니다.

- **권위 캐시 계층:** `cms-api-publish` Redis cache-aside
  - 대상: `/api/contents`, `/api/contents/by-slug/*`, `/api/contents/by-path-prefix`, `/api/contents/resolve`, `/api/contents/modules/top-level`
  - 키 prefix: `cms:pub:*`
  - TTL:
    - 상세/resolve: `cache.content-ttl-minutes` 기반
    - 목록: 300초
    - 모듈: 180초
- **무효화:** `cms-worker`가 콘텐츠 배포 이벤트(`CONTENT_PUBLISHED/ARCHIVED/DELETED/...`) 처리 시 `cms:pub:*` 관련 키를 삭제
- **운영자 수동 무효화:** `cms-author`에 `캐시 운영` 메뉴 추가
  - API: `POST /api/admin/site/cache/publish/flush`
  - scope: `ALL | CONTENT_ONLY | MODULES_ONLY`
  - 권한: `SITE_CACHE:UPDATE` (상태·이력 조회는 `SITE_CACHE:READ`)
  - Redis 활성 시 분산 rate-limit(1분 1회) 적용
- **Redis 비활성 UX:** 메뉴는 유지하되, `캐시 운영` 화면에서 Redis 상태를 조회하여
  - `Redis 비활성` 배너 노출
  - 무효화 실행 버튼 비활성화
- **Next 보조 캐시:** `cms-publish`는 페이지별 `revalidate` 기반 ISR 1차 적용
  - `/` 및 `/contents`: 60초
  - `/[...slug]`: 120초
  - `/contents/[slug]`: 180초
  - 조회수 수집 API(`/api/contents/hits`)는 기존과 동일하게 동적 처리 유지

---

## 검색 인덱스 운영

공개 검색(`GET /api/search`)은 Elasticsearch 인덱스(`cms_content`)를 조회합니다.  
기존 발행 데이터 백필과 품질 개선을 위해 전체 재색인 운영 기능을 추가했습니다.

- **관리 API:** `POST /api/admin/site/search/reindex-all`
  - 쿼리 파라미터: `recreateIndex=true|false` (기본 `true`)
  - 권한: `SUPER_ADMIN`
  - 동작:
    - `recreateIndex=true`: 인덱스 재생성 후 PUBLISHED 콘텐츠 전체 적재
    - `recreateIndex=false`: 기존 인덱스 유지, 전체 upsert
- **Author 운영 UI:** `사이트 관리 > 검색 운영`
  - 체크 옵션: `인덱스 재생성 후 실행(권장)`
  - 실행 결과: `totalPublished`, `indexedCount`, `failedCount`, `elapsedMs` 표시
- **검색 정확도 개선:**
  - 인덱싱 문서 필드에 `contentText` 추가
  - `metadata` 내부 본문성 텍스트(`body`, `bodyHtml`, `content`, `text`, `description`, `summary`, `excerpt`)를 추출/정규화해 색인
  - 검색 필드/가중치: `title^3`, `contentText^2`, `body`, `slug`
  - 검색 시 `status=PUBLISHED` 필터 적용

---

## 라이선스

이 프로젝트는 [Apache License 2.0](LICENSE)을 따릅니다.

단, Redis·Elasticsearch·Silo 등 별도 구성요소는 각자의 라이선스를
따르며, Apache License 2.0 적용으로 그 의무가 사라지지 않습니다.
동봉 오픈소스의 의무는 [docs/commercial/open-source-licenses.md](docs/commercial/open-source-licenses.md)를 보세요.



