<div align="center">

<img src="backend/cms-infra/src/main/resources/seed-assets/hero-sunset.svg" alt="SUNSET CMS" width="100%" />

# SUNSET CMS

### 작성부터 결재·발행·통계까지, 콘텐츠 운영의 전부를 한곳에서.
### 그리고 AI 검색 시대에 맞춘 GEO 특화까지.

**범용 CMS 솔루션** — 템플릿·블록 기반 작성, 다단계 결재, 자산·메뉴·권한 관리, 통계까지
콘텐츠 운영 전반을 제대로 갖추고, 추세에 맞춘 **AI 검색(GEO) 특화 기능**을 함께 제공합니다.

[![License](https://img.shields.io/badge/license-Apache--2.0-blue.svg)](LICENSE)
[![Java](https://img.shields.io/badge/Java-25-orange.svg)](backend)
[![Spring Boot](https://img.shields.io/badge/Spring%20Boot-4.2-6DB33F.svg)](backend)
[![Next.js](https://img.shields.io/badge/Next.js-16-black.svg)](frontend)
[![Podman](https://img.shields.io/badge/Podman-OCI-892CA0.svg)](deploy)

[빠른 시작](#-빠른-시작) · [주요 기능](#-주요-기능) · [아키텍처](#-아키텍처) · [기술 스택](#-기술-스택) · [문서](#-문서)

</div>

---

## 왜 SUNSET CMS인가

| | |
|---|---|
| **운영의 기본이 탄탄합니다** | 작성 → 검토 → 승인 → 발행의 다단계 결재, 리비전·휴지통·예약 발행, 자산(DAM)·메뉴·배너·팝업·권한까지 — 실무 운영에 필요한 전부를 한 제품 안에서 해결합니다. |
| **대형 사이트를 지을 수 있습니다** | 홈·섹션 페이지는 코딩으로 구성하고, 게시물은 authoring으로 작성해 사이트 CSS를 그대로 상속받습니다. 메가메뉴·LNB·사이트맵·템플릿·다국어(KO/EN)까지 대형 포털 수준의 구조를 지원합니다. |
| **AI 검색에 강합니다** | ChatGPT·Perplexity·Gemini·Claude 등 AI 검색엔진에 콘텐츠가 인용되도록 JSON-LD 자동 생성, GEO 점수, AI 인용 추적, AI 글쓰기 보조를 제공합니다. |
| **설치가 한 번에 끝납니다** | 스크립트 하나로 Podman 설치부터 비밀값 생성, 이미지 빌드, 전체 스택 기동, 최초 관리자 생성까지 — 오류 없이 짜잔하고 기동됩니다. |
| **확장과 이중화를 전제합니다** | 공개 사이트 앞단 nginx 캐시·압축·TLS, Kubernetes 복수 replica·HPA·PDB, 멀티테넌시(인스턴스 분리)까지 운영 규모에 맞춰 키울 수 있습니다. |
| **보안이 기본값입니다** | 메뉴·라우트·API가 같은 DB 권한으로 묶이고, 시큐어코딩 규칙과 CI 보안 검사가 코드 전체에 적용됩니다. |

---

## ✨ 주요 기능

### 콘텐츠 작성과 발행

- **블록 기반 에디터** — Lexical 기반 커스텀 블록 17종(제목·본문·표·카드·목록·이미지·배너·레이아웃·CTA·파일·아코디언·인용·구분선·탭·갤러리·코드·동영상). 블록은 저자·태그·카테고리·메뉴·배너 등 관리 데이터와 연동되어, 관리자에서 바꾸면 공개 사이트에 그대로 반영됩니다.
- **템플릿** — 기본 글·일반 페이지·공지·FAQ·가이드에 게시판·카드·갤러리·섹션 허브·랜딩까지, 설정 폼으로 화면 구성을 바꿉니다.
- **다단계 결재** — DRAFT → PENDING_APPROVAL → MERGED → PUBLISHED, 승인 라인 설정, 자기 승인 방지, 결재 중 편집 동결.
- **배포** — 즉시/예약 발행, 만료, 배포 큐(Quartz), Elasticsearch 색인, 캐시 무효화까지 자동 파이프라인.
- **리비전·휴지통** — 버전 비교·복원, 삭제 콘텐츠 30일 보관 후 복원/영구 삭제.

### 사이트 운영

- **사이트 트리·메뉴** — 계층 구조, 메가메뉴·LNB·사이트맵, 메뉴 활성 표시, 다국어 KO/EN(`/ko`·`/en` URL).
- **배너·팝업** — 슬롯별 배너, 개인화 배너, A/B 테스트와 승자 자동 적용(최소 노출 각 1,000회).
- **자산 관리(DAM)** — 업로드·메타데이터·버전·WebP 변환·분류·휴지통, 자산 선택기로 블록에 바로 연결.
- **분류·저자·태그** — 카테고리/태그 체계, 저자 프로필, 게시물 관리.

### 권한과 보안

- **DB 권한 체계** — 메뉴별 전용 권한 코드가 메뉴 표시·라우트 게이트·버튼·API를 하나로 묶습니다. 권한 부여 메뉴에서 역할별로 조정합니다.
- **역할** — SUPER_ADMIN > EDITOR > REVIEWER > AUTHOR > VIEWER. 통계는 전 역할 조회, 템플릿은 실무자 중심으로 권한이 배분됩니다.
- **인증** — Spring Session(Redis) + NextAuth, 계정 잠금, 첫 로그인 비밀번호 변경 강제, 비밀번호 변경 시 타 세션 무효화.
- **감사** — HTTP 요청/응답 스냅샷, PII 마스킹, XLSX 내보내기, 다운로드 이력.
- **방어 필터** — CRLF·XSS·SQL Injection 방어, CSRF Origin 검사, CSP, 업로드 검증.

### 통계와 검색

- **콘텐츠 통계** — 조회수 수집(Redis Streams), 일별/월별/연별 롤업, 자산 사용량 분석, Chart.js 차트와 TanStack Table 그리드.
- **전문 검색** — Elasticsearch 색인·검색, 만료 콘텐츠 필터, 전체 재색인 운영 메뉴.
- **공개 캐시** — nginx 공유 캐시(개인화·A/B·검색은 우회), Redis cache-aside, Next ISR의 3단 캐시.

### AI 검색(GEO) 특화

- **JSON-LD 자동 생성** — Article·NewsArticle·FAQPage·HowTo 자동 판정, 미리보기, 발행 시 삽입.
- **GEO 점수** — 콘텐츠 AI 최적화 수준을 100점 척도로 산출하고 근거·개선 가이드·이력을 제공합니다.
- **AI 인용 추적** — 질의 세트 관리, 엔진 공식 API 자동 확인(키 설정 시), 수동/CSV 기록, 대시보드.
- **AI 글쓰기 보조** — OpenAI 호환 제공자 연동, 승인 후 반영, 월 토큰 한도.
- **SEO 공개 파일** — `sitemap.xml`(분할 지원)·`robots.txt`·`llm.txt`·`ai.txt` 자동 제공.

### 플랫폼

- **외부 연동 API** — 계약 DTO + `X-API-Key` 인증, IP별 rate limit.
- **멀티테넌시** — 인스턴스 분리(silo) 모델. 테넌트 프로비저닝 스크립트로 네임스페이스·설정·시크릿을 생성합니다.
- **라이선스** — 오프라인 서명 라이선스 파일 검증, 상태·사용량 조회 API.
- **백업·복원** — 체크섬·무결성 확인, 보관 기간 자동 정리, Kubernetes 모드 지원.

---

## 🚀 빠른 시작

스크립트 하나면 끝납니다. Podman 설치부터 비밀값 생성, 이미지 빌드, 전체 스택 기동,
DB 최초 등록, 최초 관리자 생성, 헬스체크까지 한 번에 진행됩니다.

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

완료되면 바로 접속합니다.

| 화면 | 주소 |
|---|---|
| 공개 사이트 | http://localhost:3000 |
| 관리자 포털 | http://localhost:3001 |

- 최초 관리자 아이디는 `admin`, 비밀번호는 실행할 때마다 생성되어 한 번만 화면에 표시되고 `deploy/compose/initial-admin.txt`(커밋 금지)에 저장됩니다. 첫 로그인 시 비밀번호 변경이 강제됩니다.
- 기본 콘텐츠가 함께 등록됩니다. 소개·사용법·기능 설명과 관리자 메뉴 전체 가이드 게시물이 블록 17종을 모두 사용해 작성되어 있고, 이미지·영상·문서는 DAM 자산으로 등록되어 발행된 상태입니다.
- **full-setup은 초기화 설치입니다.** 실행할 때마다 기존 SUNSET CMS 데이터(컨테이너, 볼륨, 비밀값, 최초 관리자 파일)를 지우고 새로 등록합니다. 기존 데이터가 있으면 삭제 직전에 확인을 묻고(기본값: 취소), 비대화형 실행은 `--yes`(Windows `-Yes`) 없이는 중단됩니다. 이미지 빌드가 실패하면 기존 데이터는 그대로 남습니다.
- 설치 없이 단계만 확인하려면 `./full-setup.sh --dry-run` (Windows: `full-setup.bat -DryRun`).
- 종료: `podman compose -f deploy/compose/compose.yaml --env-file deploy/compose/.env down`

설치 방식은 규모에 따라 고릅니다.

| 방식 | 대상 | 문서 |
|---|---|---|
| Podman Compose | 개발·체험 | [docs/install/development-podman.md](docs/install/development-podman.md) |
| 루트리스 Podman + Quadlet | 단일 서버 운영 | [docs/install/single-server-podman.md](docs/install/single-server-podman.md) |
| Kubernetes + Helm | 이중화·확장 운영 | [docs/install/kubernetes-helm.md](docs/install/kubernetes-helm.md) |

Docker에 의존하지 않습니다. 로컬·단일 서버는 오픈소스 Podman(Apache 2.0), 운영은 Kubernetes Pod로 구동하며, 이미지는 공통 OCI Containerfile로 빌드합니다.

---

## 🏗 아키텍처

```mermaid
flowchart TB
    Browser["브라우저"]
    Browser --> Proxy["nginx publish-proxy :3000<br/>캐시 · 압축 · 보안 헤더 · TLS"]
    Browser --> AuthorFE["cms-author :3001<br/>관리자 포털 (Next.js)"]
    Proxy --> PublishFE["cms-publish<br/>공개 사이트 (Next.js SSR)"]
    AuthorFE --> AuthorAPI["cms-api-author :8081<br/>관리자 API"]
    PublishFE --> PublishAPI["cms-api-publish :8082<br/>공개 API (읽기 전용)"]
    AuthorAPI --> Infra["cms-infra<br/>Security · MyBatis · Redis · Elasticsearch · 감사"]
    PublishAPI --> Infra
    Worker["cms-worker<br/>배포 · 조회수 집계 · 메일 · GEO"] --> Infra
    Infra --> PG[("PostgreSQL")]
    Infra --> Redis[("Redis")]
    Infra --> ES[("Elasticsearch")]
    Infra --> S3[("Silo / S3<br/>자산 저장소")]
```

- **관리자**는 GitHub처럼 절제된 다크 스킨이 기본이며, 개인 설정에서 스킨(다크/라이트/선셋)을 바꿔 계정별로 저장합니다.
- **공개 사이트**는 흰 배경에 잉크와 앰버 한 색으로 절제하고, 홈·섹션은 코딩 구성, 게시물은 authoring으로 작성해 CSS를 상속받습니다.
- **worker**는 통합하지 않고 개별 데몬으로 실행됩니다. 배포 파이프라인, 조회수 집계·롤업, 메일, SEO 파일 생성, AI 인용 확인을 맡습니다.
- **이중화** — Kubernetes에서 nginx와 publish를 각 2 replica 이상으로 띄우고 HPA·PDB·topology spread를 적용합니다. 스탠드얼론은 단일 구성에 헬스체크·자동 재시작을 둡니다.

상세 구조는 [시스템 아키텍처](docs/architecture/system-architecture.md)와 [Publish 구조](docs/architecture/publish-structure.md)를 보세요.

### 백엔드 모듈

| 모듈 | 역할 |
|---|---|
| `cms-common` | 공유 DTO, 예외, 검증, 유틸리티 |
| `cms-infra` | Security, MyBatis, Redis, Elasticsearch, 감사, 스토리지 |
| `cms-api-author` | 관리자 API — 콘텐츠, 인증, 자산, 사용자, RBAC, 감사, 배포 |
| `cms-api-publish` | 공개 API(읽기 전용) — 콘텐츠 조회, 검색, 자산 다운로드, 조회수 수집 |
| `cms-api-interface` | 외부 연동 API 계약 DTO |
| `cms-worker` | 백그라운드 데몬 — 배포, 집계, 메일, GEO |

모든 메뉴 단위는 같은 패턴입니다. 패키지는 메뉴 구조를 따르고, `controller → service → mapper` 3계층, DTO는 `request`/`response` 두 폴더로만 나눕니다. 파일명·패키지명 규칙은 [코드 가이드](docs/dev/code-guide.md)에 정리되어 있고 CI가 검사합니다.

### 프론트엔드 앱과 패키지

| 구분 | 역할 |
|---|---|
| `cms-author` (:3001) | 내부 관리자 포털 |
| `cms-publish` (내부 포트) | 공개 퍼블리싱. 외부 진입은 nginx publish-proxy(:3000) 경유 |
| `@sunset/api-common` | API fetch, 프록시 헬퍼 |
| `@sunset/cms-blocks` | 블록 정의·에디터·렌더러 |
| `@sunset/cms-common` | 공유 레이아웃, 공통 페이지 |
| `@sunset/cms-pages` | 사이트별 화면 모듈 레지스트리 |
| `@sunset/cms-theme` | 테마와 스타일 토큰 |
| `@sunset/ui` | UI 컴포넌트 |

---

## 🛠 기술 스택

| 영역 | 기술 |
|---|---|
| Backend | Java 25, Spring Boot 4.2, Spring Security, MyBatis 4.1, Quartz, springdoc-openapi |
| Frontend | Next.js 16, React 19, TypeScript(strict), Tailwind CSS 4, Lexical, TanStack Query/Table, Chart.js |
| 데이터 | PostgreSQL 17(JSONB), Redis 7, Elasticsearch 9, Silo(S3 호환) |
| 배포 | Podman Compose, Quadlet/systemd, Kubernetes Helm, OCI Containerfile, nginx |
| 품질 | CI 자동 검증(컴파일·테스트·실스택 기동·보안 스캔·코드 가이드), SBOM(CycloneDX) |

그리드와 차트는 MIT 라이선스 오픈소스(TanStack Table, Chart.js)를 사용합니다.
구성요소별 라이선스 의무는 [오픈소스 라이선스](docs/commercial/open-source-licenses.md)를 보세요.

### 로컬 포트

| 구분 | 포트 |
|---|---|
| 공개 사이트 (nginx publish-proxy) | 3000 (TLS 설정 시 HTTPS 3443) |
| 관리자 포털 | 3001 |
| Backend Author API | 8081 |
| Backend Publish API | 8082 |
| Backend Worker (헬스체크) | 8093 |
| PostgreSQL / Redis / Elasticsearch / Silo | 5432 / 6379 / 9200 / 9000 |

### 개발 실행

```bash
# 인프라 기동
cp deploy/compose/.env.example deploy/compose/.env   # 값 채우기
podman compose -f deploy/compose/compose.yaml --env-file deploy/compose/.env up -d postgres redis elasticsearch minio

# 백엔드
cd backend
./gradlew :cms-api-author:bootRun
./gradlew :cms-api-publish:bootRun    # 별도 터미널
./gradlew :cms-worker:bootRun         # 별도 터미널

# 프론트엔드
cd ../frontend
npm ci
npm run dev:author
npm run dev:publish
```

비밀값은 환경 변수/Secret으로만 주입하며 기본값이 없습니다. 미설정 시 기동이 실패합니다.
자세한 항목은 [환경 변수](docs/operations/environment-variables.md)를 보세요.

API 문서는 로컬 실행 시 Swagger UI로 제공합니다(Author http://localhost:8081/swagger-ui.html,
Publish http://localhost:8082/swagger-ui.html). 운영 프로필에서는 비활성화됩니다.

---

## 📁 프로젝트 구조

```
sunset-cms/
├── backend/        # Gradle 멀티모듈 (cms-common / cms-infra / cms-api-* / cms-worker)
├── frontend/       # npm workspaces (apps/cms-author, apps/cms-publish, packages/*)
├── deploy/         # Podman Compose / Quadlet / Helm / Containerfile / nginx 설정
├── docs/           # 아키텍처 · 개발 · 설치 · 운영 · 상용 문서
├── full-setup.bat  # Windows 원클릭 설치·기동
└── full-setup.sh   # Linux 원클릭 설치·기동
```

---

## 📚 문서

문서 목차는 [docs/README.md](docs/README.md)에 있습니다.

- **아키텍처** — [시스템 아키텍처](docs/architecture/system-architecture.md) · [모듈 경계](docs/architecture/module-boundaries.md) · [Publish 구조](docs/architecture/publish-structure.md) · [API 정책](docs/architecture/api-policy.md)
- **개발** — [코드 가이드](docs/dev/code-guide.md) · [백엔드 가이드](docs/dev/backend-guide.md) · [프론트엔드 가이드](docs/dev/frontend-guide.md) · [디자인 벤치마킹](docs/dev/design-benchmark.md)
- **설치** — [개발 환경](docs/install/development-podman.md) · [단일 서버](docs/install/single-server-podman.md) · [Kubernetes](docs/install/kubernetes-helm.md)
- **운영** — [운영 정책](docs/operations/policy.md) · [보안 정책](docs/operations/security.md) · [환경 변수](docs/operations/environment-variables.md) · [백업과 복원](docs/operations/backup-restore.md) · [GEO 운영](docs/operations/geo-guide.md)
- **상용** — [멀티테넌시·과금·라이선스](docs/commercial/tenancy-billing-options.md) · [오픈소스 라이선스](docs/commercial/open-source-licenses.md)

---

## 라이선스

이 프로젝트는 [Apache License 2.0](LICENSE)을 따릅니다.

Redis·Elasticsearch·Silo 등 별도 구성요소는 각자의 라이선스를 따르며,
Apache License 2.0 적용으로 그 의무가 사라지지 않습니다.

<div align="center">

**SUNSET CMS** — 콘텐츠 운영의 기본을 제대로, AI 검색 시대의 특화까지.

</div>
