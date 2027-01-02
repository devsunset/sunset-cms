<div align="center">

<img src="frontend/apps/cms-author/public/icon.svg" alt="SUNSET CMS 콘텐츠 그리드 마크" width="96" />

# SUNSET CMS

### 콘텐츠 운영의 기본을 제대로. AI 검색 시대의 특화까지.

작성 · 결재 · 발행 · 자산 · 권한 · 통계<br/>
실무 운영에 필요한 전부를 한 제품에 담았습니다.<br/>
구조화 데이터 자동 생성과 AI 인용 추적까지 더해<br/>
**검색엔진과 AI 검색 모두에 강한 사이트**를 authoring으로 구축할 수 있습니다.

[![License](https://img.shields.io/badge/license-BSL--1.1-blue.svg)](LICENSE) [![Java](https://img.shields.io/badge/Java-25-orange.svg)](backend) [![Spring Boot](https://img.shields.io/badge/Spring%20Boot-4.2-6DB33F.svg)](backend) [![Next.js](https://img.shields.io/badge/Next.js-16-black.svg)](frontend) [![React](https://img.shields.io/badge/React-19-61DAFB.svg)](frontend) [![Podman](https://img.shields.io/badge/Podman-OCI-892CA0.svg)](deploy) [![Kubernetes](https://img.shields.io/badge/Kubernetes-Helm-326CE5.svg)](deploy)

**[한눈에 보기](#한눈에-보기)** · **[화면 둘러보기](#화면-둘러보기)** · **[주요 기능](#주요-기능)** · **[관리자 메뉴](#관리자-메뉴)** · **[빠른 시작](#빠른-시작)** · **[아키텍처](#아키텍처)** · **[문서](#문서)** · **[라이선스](#라이선스)**

</div>

---

## 한눈에 보기

SUNSET CMS는 **범용 CMS 솔루션**입니다.
특정 업종에 묶이지 않고 기업 홈페이지부터 대형 포털,
공공·금융권 수준의 콘텐츠 사이트까지 authoring으로 구축할 수 있습니다.
기본 CMS 기능이 탄탄한 위에, 추세에 맞춘 **AI 검색(GEO) 특화 기능**이 얹혀 있는 구조입니다.

| 구분 | 내용 |
| --- | --- |
| 제품 성격 | 기본 CMS 솔루션 + AI 검색(GEO) 특화 |
| 구축 방식 | 홈·섹션은 코딩, 게시물은 authoring, 사이트 CSS 상속과 CSS 테마 교체 |
| 운영 흐름 | 작성 → 검토 → 승인 → 발행 → 만료, 리비전·휴지통 포함 |
| 관리자 | 메뉴 44종, 개인 스킨(라이트·다크·선셋), KO/EN 전환 |
| 콘텐츠 | 블록 에디터와 템플릿, 기본 콘텐츠가 등록된 상태로 시작 |
| 배포 | Podman Compose · Quadlet · Kubernetes Helm |
| 라이선스 | Business Source License 1.1 (BSL 1.1) |

- **운영이 끊기지 않습니다** — 작성부터 결재, 발행, 만료, 휴지통까지 콘텐츠 생애주기가 제품 안에서 완결됩니다.
- **대형 사이트 구조를 지원합니다** — 펼침형 전체 메뉴, 하위 메뉴, 사이트맵, 템플릿 체계로 깊은 메뉴 구조의 사이트를 지을 수 있습니다.
- **설치가 한 번에 끝납니다** — 스크립트 하나로 전체 스택이 기동되고, 기본 콘텐츠까지 등록된 상태로 시작합니다.
- **규모에 맞춰 키웁니다** — 단일 서버부터 Kubernetes 이중화까지 같은 제품으로 운영 규모를 넓힐 수 있습니다.

### 이런 사이트에 맞습니다

- **기업·기관 홈페이지** — 공지, 보도자료, 가이드, FAQ를 실무자가 직접 운영
- **대형 포털형 사이트** — 깊은 메뉴, 섹션 허브, 배너·팝업 운영
- **콘텐츠 중심 서비스** — 검색과 AI 인용이 중요한 뉴스·지식·문서 사이트
- **여러 조직이 함께 운영하는 사이트** — 그룹(테넌트) 단위 소속과 자산 저장소 분리

---

## 화면 둘러보기

관리자 메뉴 전체 화면과 사용 순서는 [사용자 매뉴얼](docs/manual/README.md)과 [관리자 메뉴 매뉴얼](docs/manual/admin-menus.md)에 있습니다.
관리자 포털은 밝은 라이트 스킨이 기본이며, 개인 설정에서 라이트·다크·선셋 스킨을 계정별로 바꿔 저장할 수 있습니다.

<div align="center">

| <img src="docs/manual/images/01-dashboard.jpg" alt="관리자 대시보드 화면" width="260" /> | <img src="docs/manual/images/05-content-contents.jpg" alt="콘텐츠 작성 화면" width="260" /> | <img src="docs/manual/images/10-assets-list.jpg" alt="자산 조회 화면" width="260" /> |
| :---: | :---: | :---: |
| **대시보드**<br/>운영 핵심 지표를 한눈에 | **콘텐츠 작성**<br/>블록으로 구성하는 본문 | **자산 관리(DAM)**<br/>이미지·동영상·문서의 등록과 재사용 |
| <img src="docs/manual/images/32-system-rbac.jpg" alt="권한 관리 화면" width="260" /> | <img src="docs/manual/images/24-site-css-themes.jpg" alt="CSS 테마 화면" width="260" /> | <img src="docs/manual/images/25-site-quality-check.jpg" alt="링크·접근성 점검 화면" width="260" /> |
| **권한 관리**<br/>메뉴·라우트·API를 묶는 DB 권한 | **CSS 테마**<br/>같은 콘텐츠에 디자인만 교체 | **링크·접근성 점검**<br/>깨진 링크와 접근성 문제 확인 |

</div>

화면 설계 원칙은 단순합니다.
오와 열이 맞는 정렬, 라벨 없는 수치와 아이콘 금지, 핵심 내용은 한 화면에, 팝업은 맨 앞에 즉시.
관리자 전 메뉴의 제목·버튼·표·차트는 같은 디자인 규칙으로 통일되어 있어, 어느 화면을 열어도 같은 제품으로 느껴집니다.

---

## 주요 기능

### 콘텐츠 작성·결재·발행

<div align="center">
<img src="docs/images/diagram-lifecycle.svg" alt="콘텐츠 생애주기 — 작성, 검토, 승인, 발행, 만료와 리비전, 휴지통" width="846" />
</div>

- **블록 기반 에디터** — 제목·본문·이미지·표·목록·카드·갤러리·동영상·아코디언·탭·배너·빠른 메뉴·지표 카드·공지 목록·타이틀 배너 등 본문 블록을 조합해 작성하고, 블록 종류는 같은 패턴으로 확장할 수 있습니다. 저자·배너·자산 블록은 관리 데이터를 참조하므로 원본을 고치면 그 블록을 쓴 게시물에 함께 반영됩니다.
- **다단계 결재** — 결재라인 설정, 자기 승인 방지(단일 최고 관리자 예외는 설정으로 켜고 끔), 결재 중 편집 동결.
- **콘텐츠 편집 잠금** — 같은 콘텐츠를 두 사람이 동시에 편집해 덮어쓰는 일을 막고, 잠금 보유자와 만료 시각을 표시합니다.
- **미저장 이탈 가드와 로컬 자동저장** — 저장하지 않은 변경이 있는 채로 화면을 떠나려 하면 확인을 묻고, 편집 내용은 브라우저에 로컬 초안으로 자동저장되어 응급복구로 불러올 수 있습니다. 로컬 초안은 일주일이 지나면 정리됩니다.
- **발행 파이프라인** — 즉시·예약 발행, 만료 처리, 검색 색인과 캐시 무효화까지 자동 처리. 직접 발행은 승인과 분리된 별도 권한으로 통제합니다.
- **리비전과 휴지통** — 버전 비교·복원, 삭제 콘텐츠 30일 보관 후 자동 영구 삭제.
- **만료·승인 기한 알림** — 만료 임박·만료와 결재 승인 기한 임박·초과를 인박스 알림으로 알려 줍니다. 같은 사건은 한 번만 알리고, 만료일이나 기한이 바뀌면 새 사건으로 다시 알립니다.

### 자산 관리

- 이미지·동영상·문서 자산의 업로드·메타데이터·버전·분류·삭제 관리와 자산 선택기 연동.
- **대량 업로드 진행률** — 여러 파일을 한 번에 올리면 파일별 상태·전송량·퍼센트와 전체 진행률(바이트 기준)을 한 화면에서 보여 주고, 실패한 파일만 골라 개별·일괄 재시도할 수 있습니다.
- **동영상 처리** — 업로드하면 길이·해상도·코덱 정보와 포스터 이미지, 재생용 사본이 자동으로 만들어지고 처리 상태가 표시됩니다.
- 이미지 WebP 변환과 자산 활용 현황 통계.

### 사이트 운영

- **게시물·팝업·배너·태그·작성자** 관리와 사이트 트리·메뉴 운영.
- **CSS 테마** — 샘플 테마를 미리 보거나 `.css` 파일을 등록해 전체·메인·메뉴·게시물 범위에 적용합니다. 좁은 범위가 우선하고, 미리보기와 버전 이력 롤백을 제공합니다. 같은 콘텐츠에 CSS만 교체해도 전혀 다른 사이트처럼 보입니다.
- **브랜딩** — 사이트 이름·로고·파비콘·대표 색을 바꾸면 공개 화면과 관리자 화면에 함께 반영됩니다.
- **사이트 설정** — 검색·배너·팝업·사이트맵·외부 연동 API·동의 배너를 스위치로 켜고 끄며, 끄면 공개 기능이 실제로 막힙니다.
- **동의·개인정보** — 개인정보 처리방침과 동의 배너 문구를 관리하고, 동의·거부·철회 기록을 해시로만 저장해 확인합니다.
- **링크·접근성 점검** — 발행 콘텐츠의 깨진 링크와 이미지 대체 텍스트 누락 같은 접근성 문제를 점검해 콘텐츠별 문제 목록으로 정리합니다.
- **캐시·검색 운영** — 공개 캐시 무효화와 검색 색인·재색인을 관리자에서 실행합니다.

### 통계와 AI 검색(GEO)

- **통계** — 콘텐츠 현황·이용·자산 활용 통계를 전 역할이 조회하고, 차트와 그리드로 확인합니다.
- **구조화 데이터** — JSON-LD를 자동 판정·생성해 발행 시 함께 내보냅니다.
- **GEO 관리** — AI 검색 최적화 수준과 개선 가이드를 확인하고, AI 인용 여부를 추적하며, AI 글쓰기 보조를 승인 후 반영합니다.
- **크롤러 파일** — 사이트맵·robots·AI 안내 파일을 자동으로 제공합니다.

### 연동과 보안

- **권한** — 메뉴별 전용 권한 코드가 메뉴 표시·라우트 게이트·버튼·API를 하나로 묶습니다. 메뉴에서 숨긴 화면은 직접 주소와 API로도 접근할 수 없고, 권한은 DB 권한 체계와 권한 부여 메뉴로 관리합니다.
- **API 신청·토큰** — 외부 사용자의 API 사용 신청을 승인해 토큰을 발급하고, 회수·만료·사용량을 관리합니다. 토큰 평문은 발급 시 한 번만 보여 주고 해시만 저장합니다.
- **외부 임베드** — 발행 콘텐츠를 외부 사이트에 끼워 넣을 임베드 코드와 헤드리스 JSON을 제공하고, 허용 도메인을 제한합니다.
- **SSO·SCIM** — 외부 계정 시스템(OIDC) 단일 로그인과 SCIM 사용자 프로비저닝을 설정합니다. 기본값은 비활성입니다. 켜기 전에 연결 테스트로 발급자 주소의 디스커버리 문서를 실제로 조회해 도달성·필수 엔드포인트·응답 시간을 항목별로 확인할 수 있습니다.
- **CDN 캐시 무효화** — 발행·취소·삭제 이벤트 때 CDN 대상에 서명된 캐시 무효화 웹훅을 발송하고 결과를 기록합니다. 수신 측 예제를 함께 제공합니다.
- **백업·복원** — 콘텐츠와 운영 데이터를 백업 파일로 내보내고 복원하며, 실행 이력을 남깁니다.
- **사이트 상태 점검** — 데이터베이스·Redis 캐시·검색 엔진·스토리지·작업 큐·공개 사이트 응답·관리자 API 응답·라이선스·메일 발송 설정 9개 항목을 실제로 점검해 항목별 상태·원인·조치 안내와 점검 이력을 남깁니다.
- 계정 잠금, 첫 로그인 비밀번호 변경 강제, 감사 로그와 개인정보 마스킹, 업로드 검증, 비밀값 환경 변수 주입을 기본으로 합니다.

---

## 관리자 메뉴

관리자 메뉴는 그룹별로 다음과 같이 구성됩니다. 메뉴마다 사용 가이드 게시물이 기본 콘텐츠로 등록되어 있어, 설치 직후 공개 사용설명서에서 화면 캡쳐와 함께 설명을 읽고 관리자 화면에서 그대로 따라 할 수 있습니다.

| 그룹 | 메뉴 |
| --- | --- |
| 홈 | 대시보드 |
| 통계/데이터 | 콘텐츠 현황 통계 · 콘텐츠 이용 통계 · 자산 활용 현황 |
| 콘텐츠 관리 | 콘텐츠 작성 · 콘텐츠 분류 관리 · 콘텐츠 발행·취소 관리 · 결재라인 설정 · 콘텐츠 유형 관리 |
| 자산 관리 | 자산 조회 · 삭제 관리 · 자산 분류 관리 |
| 사이트 관리 | 게시물 관리 · 팝업 관리 · 배너 관리 · 태그 관리 · 작성자 관리 · SEO/GEO 메타 설정 · 캐시 운영 · 검색 운영 · GEO 관리 · GEO 인용 추적 · GEO AI 글쓰기 · CSS 테마 · 링크·접근성 점검 · 브랜딩 · 동의·개인정보 · 외부 임베드 · CDN 캐시 무효화 |
| 시스템 관리 | 사용자 관리 · 계정 신청 관리 · 권한 관리 · 공통코드 관리 · 인박스 템플릿 관리 · 그룹(테넌트) 관리 · 백업·복원 · 사이트 설정 · 사이트 상태 점검 · API 신청·토큰 · SSO·SCIM 설정 |
| 로그 관리 | 접근 로그 조회 · 작업 로그 조회 · 다운로드 사유 관리 |
| 인박스 | 인박스 조회 |

역할은 최고 관리자(SUPER_ADMIN)부터 편집자·검토자·작성자·열람자까지 나뉘며, 통계는 전 역할이 조회할 수 있습니다.
메뉴별 접근과 액션 권한은 권한 관리 메뉴에서 역할별로 부여·회수합니다.

---

## 빠른 시작

```bash
git clone https://github.com/devsunset/sunset-cms.git
cd sunset-cms
./install.sh        # Linux
```

```bat
git clone https://github.com/devsunset/sunset-cms.git
cd sunset-cms
install.bat         :: Windows (winget으로 Podman 설치, WSL2 필요)
```

설치를 실행하면 처음에 설정 선택이 단계별로 나옵니다.
기존 데이터 처리, 검색 방식, Redis 사용, 파일 저장 위치, nginx 사용, 데이터베이스 이중화, 공개 화면 이름 순으로 고릅니다. 기본값은 기존 데이터 유지, Elasticsearch 검색, Redis·nginx 사용, S3 호환 스토리지, 단일 데이터베이스, SUNSET CMS 이름입니다. 잘못 입력하면 다시 묻고, 선택이 끝나면 건너뛴 항목의 현재 값까지 선택 요약을 보여 줍니다.
선택이 끝나면 Podman 확인·설치, 이미지 빌드, 비밀값 생성, 전체 스택 기동, 기본 콘텐츠 등록, 최초 관리자 생성, 헬스체크까지 한 번에 진행됩니다.

- **기존 데이터 처리** — 설정에서 `Y`를 고르면 기존 데이터(컨테이너, 볼륨, 비밀값, 최초 관리자 파일)를 모두 지우고 전체 설치하며, 삭제 직전에 경고를 보여 주고 확인을 받습니다. `N`을 고르면 기존 데이터를 유지하고 갱신된 소스만 빌드해 배포하며, 없는 부분은 새로 생성합니다.
- **접속 주소** — 설치 완료 화면에 공개 사이트와 관리자 포털 주소가 표시됩니다.
- **최초 관리자** — 아이디는 `admin`입니다. 비밀번호는 처음 설치할 때와 기존 데이터를 지우고 전체 설치(`Y`)할 때 새로 생성되어 화면에 표시되고 `deploy/compose/initial-admin.txt`(커밋 금지)에 저장됩니다. 기존 데이터를 유지(`N`)하면 비밀번호도 그대로 유지됩니다. 첫 로그인 시 비밀번호 변경이 강제됩니다.
- **권한별 테스트 계정** — 로컬 설치에서는 최고 관리자·편집자·검토자·작성자·열람자 테스트 계정 5개(`test-super-admin`, `test-editor`, `test-reviewer`, `test-author`, `test-viewer`)가 공통 비밀번호로 함께 생성되며, 비밀번호는 최초 관리자 파일에 함께 저장됩니다. 운영 환경에서는 테스트 계정을 비활성화·삭제하고 최초 관리자 파일을 지우세요.
- 설치 없이 단계만 확인하려면 `./install.sh --dry-run` (Windows: `install.bat -DryRun`)을 실행합니다.

구동 중인 스택에 `git pull`로 받은 변경만 모듈별로 반영할 때는 `run_deploy` 폴더의 스크립트를 씁니다. 데이터와 비밀값은 그대로 유지됩니다.

```bash
./run_deploy/deploy-module.sh changed        # 변경 파일로 모듈 자동 판정
./run_deploy/deploy-module.sh api-author     # 특정 모듈만 재빌드·교체
./run_deploy/deploy-module.sh nginx          # nginx 설정만 무중단 reload
```

설치 방식은 규모에 따라 고릅니다.

| 방식 | 대상 | 문서 |
| --- | --- | --- |
| Podman Compose | 개발·체험 | [개발 환경 설치](docs/install/development-podman.md) |
| 루트리스 Podman + Quadlet | 단일 서버 운영 | [단일 서버 설치](docs/install/single-server-podman.md) |
| Kubernetes + Helm | 이중화·확장 운영 | [Kubernetes 설치](docs/install/kubernetes-helm.md) |

설치 옵션의 상세와 운영 중 전환 방법은 [설치 옵션](docs/operations/install-options.md)을 보세요.

---

## 아키텍처

<div align="center">
<img src="docs/images/diagram-architecture.svg" alt="시스템 아키텍처 — 진입, 애플리케이션, 데이터 계층" width="846" />
</div>

- **관리자와 공개 사이트를 분리**했습니다. 공개 API는 읽기 전용이라 공개 트래픽이 관리자 영역에 닿지 않습니다.
- **worker**는 통합하지 않고 개별 데몬으로 실행됩니다. 배포 파이프라인, 조회수 집계, 메일, 알림, 점검, 동영상 처리를 맡습니다.
- **공개 캐시**는 nginx 공유 캐시, Redis cache-aside, Next ISR이 순서대로 받치고, 콘텐츠가 발행되면 관련 캐시가 무효화됩니다.
- **CSS 테마는 해시 주소로 주입**됩니다. 본문이 바뀌면 해시가 바뀌어 장기 캐시와 즉시 반영을 함께 만족합니다.
- **오픈소스 파드 기반**입니다. 로컬과 단일 서버는 Podman, 운영은 Kubernetes Pod로 구동하며 이미지는 공통 OCI Containerfile로 빌드합니다.

| 영역 | 기술 |
| --- | --- |
| Backend | Java 25, Spring Boot 4.2, Spring Security, MyBatis, Quartz, springdoc-openapi |
| Frontend | Next.js 16, React 19, TypeScript(strict), Tailwind CSS 4, Lexical, TanStack Query/Table, Chart.js |
| 데이터 | PostgreSQL(JSONB), Redis, Elasticsearch, S3 호환 스토리지 |
| 배포 | Podman Compose, Quadlet/systemd, Kubernetes Helm, OCI Containerfile, nginx |
| 품질 | CI 자동 검증(컴파일·테스트·실스택 기동·보안 스캔·코드 가이드), SBOM(CycloneDX) |

그리드와 차트 같은 화면 라이브러리는 MIT 라이선스 오픈소스만 사용합니다.
상세 구조는 [시스템 아키텍처](docs/architecture/system-architecture.md)와 [Publish 구조](docs/architecture/publish-structure.md)를 보세요.

```
sunset-cms/
├── backend/        # Gradle 멀티모듈 (cms-common / cms-infra / cms-api-* / cms-worker)
├── frontend/       # npm workspaces (apps/cms-author, apps/cms-publish, packages/*)
├── deploy/         # Podman Compose / Quadlet / Helm / Containerfile / nginx 설정
├── docs/           # 설치 · 사용 · 아키텍처 · 개발 · 운영 · 상용 문서
├── install.bat     # Windows 설치 · 기동
├── install.sh      # Linux 설치 · 기동
└── run_deploy/     # 모듈별 반영 스크립트 (bat/sh)
```

---

## 자주 묻는 질문

**홈페이지를 코딩으로 만들고 게시물만 운영할 수 있나요?**
그것이 기본 전제입니다. 홈과 섹션은 코딩으로 구성하고, 게시물은 authoring으로 작성해 사이트 CSS를 상속받아 렌더링됩니다.

**공개 사이트 디자인을 CSS 테마로 바꿀 수 있나요?**
가능합니다. 사이트 관리 > CSS 테마에서 샘플 테마를 미리 보거나 직접 작성한 `.css` 파일을 등록해 전체·메인·메뉴·게시물 범위에 적용합니다. 샘플을 내려받아 고친 뒤 다시 올려도 같은 방식으로 적용되며, 게시물 > 메뉴(상위 메뉴 상속) > 메인 > 전체 순으로 좁은 범위가 우선합니다.

**AI 검색 기능만 따로 써야 하나요?**
아닙니다. SUNSET CMS는 기본 CMS 솔루션이고, AI 검색(GEO)은 그 위에 얹힌 특화 기능입니다. GEO를 쓰지 않아도 CMS로서 완결됩니다.

**권한을 조직에 맞게 바꿀 수 있나요?**
권한은 DB 권한 체계와 권한 부여 메뉴로 관리합니다. 메뉴·라우트·버튼·API가 같은 권한 코드로 묶여 있어, 메뉴에서 숨긴 화면은 주소로 직접 접근해도 막힙니다.

**설치하면 빈 사이트가 나오나요?**
아닙니다. 제품 소개·아키텍처·구현 기술·기능·사용설명서(설치 설명서·컴포넌트 개발 가이드·관리자 메뉴 44종 가이드)·FAQ 기본 콘텐츠가 등록된 상태로 시작합니다.

**상용으로 판매하거나 납품할 수 있나요?**
제품 라이선스는 Business Source License 1.1(BSL 1.1)입니다. 비상업적·평가·개발·테스트 목적 사용은 허용되며, 상업적 운영 사용은 별도 상용 라이선스가 필요합니다. 구성요소별 라이선스 의무는 [오픈소스 라이선스](docs/commercial/open-source-licenses.md)를 보세요.

---

## 문서

문서 목차는 [docs/README.md](docs/README.md)에 있습니다.

- **설치** — [개발 환경](docs/install/development-podman.md) · [단일 서버](docs/install/single-server-podman.md) · [Kubernetes](docs/install/kubernetes-helm.md) · [설치 옵션](docs/operations/install-options.md)
- **사용** — [사용자 매뉴얼](docs/manual/README.md) · [관리자 메뉴 매뉴얼](docs/manual/admin-menus.md)
- **아키텍처** — [시스템 아키텍처](docs/architecture/system-architecture.md) · [모듈 경계](docs/architecture/module-boundaries.md) · [Publish 구조](docs/architecture/publish-structure.md) · [API 정책](docs/architecture/api-policy.md) · [오류 코드](docs/architecture/error-codes.md)
- **개발** — [코드 가이드](docs/dev/code-guide.md) · [백엔드 가이드](docs/dev/backend-guide.md) · [프론트엔드 가이드](docs/dev/frontend-guide.md) · [컴포넌트 개발 가이드](docs/dev/component-guide.md) · [디자인 벤치마킹](docs/dev/design-benchmark.md)
- **운영** — [운영 정책](docs/operations/policy.md) · [보안 정책](docs/operations/security.md) · [환경 변수](docs/operations/environment-variables.md) · [백업과 복원](docs/operations/backup-restore.md) · [운영 기능 가이드](docs/operations/site-operations.md) · [GEO 운영](docs/operations/geo-guide.md) · [SSO·SCIM](docs/operations/identity-sso-scim.md) · [CDN 캐시 무효화](docs/operations/cdn-purge.md) · [동영상 자산 처리](docs/operations/video-assets.md)
- **상용** — [테넌시·과금·라이선스](docs/commercial/tenancy-billing-options.md) · [오픈소스 라이선스](docs/commercial/open-source-licenses.md)

---

## 라이선스

이 프로젝트는 [Business Source License 1.1(BSL 1.1)](LICENSE)을 따릅니다.
비상업적·평가·개발·테스트 목적 사용은 허용되며, 상업적 운영 사용은 별도 상용 라이선스가 필요합니다.
라이선스에 적힌 Change Date(2030-12-31)에 Apache License 2.0으로 전환됩니다.

Redis·Elasticsearch·S3 호환 스토리지 등 별도 구성요소는 각자의 라이선스를 따르며, BSL 1.1 적용으로 그 의무가 사라지지 않습니다.

<div align="center">

<img src="frontend/apps/cms-author/public/icon.svg" alt="SUNSET CMS 콘텐츠 그리드 마크" width="48" />

**SUNSET CMS** — 콘텐츠 운영의 기본을 제대로, AI 검색 시대의 특화까지.

</div>
