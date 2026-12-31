<div align="center">

<img src="backend/cms-infra/src/main/resources/seed-assets/hero-sunset.svg" alt="SUNSET CMS" width="720" />

# SUNSET CMS

### 콘텐츠 운영의 기본을 제대로. AI 검색 시대의 특화까지.

작성 · 결재 · 발행 · 자산 · 메뉴 · 권한 · 통계<br/>실무 운영에 필요한 전부를 한 제품에 담았습니다.<br/>JSON-LD 자동 생성, GEO 점수, AI 인용 추적까지 더해<br/>**검색엔진과 AI 검색 모두에 강한 사이트**를 authoring으로 구축할 수 있습니다.

[![License](https://img.shields.io/badge/license-Apache--2.0-blue.svg)](LICENSE) [![Java](https://img.shields.io/badge/Java-25-orange.svg)](backend) [![Spring Boot](https://img.shields.io/badge/Spring%20Boot-4.2-6DB33F.svg)](backend) [![Next.js](https://img.shields.io/badge/Next.js-16-black.svg)](frontend) [![React](https://img.shields.io/badge/React-19-61DAFB.svg)](frontend) [![Podman](https://img.shields.io/badge/Podman-OCI-892CA0.svg)](deploy) [![Kubernetes](https://img.shields.io/badge/Kubernetes-Helm-326CE5.svg)](deploy)

**[빠른 시작](#빠른-시작)** · **[화면 둘러보기](#화면-둘러보기)** · **[특장점](#특장점)** · **[주요 기능](#주요-기능)** · **[성능과 확장](#성능과-확장)** · **[아키텍처](#아키텍처)** · **[자주 묻는 질문](#자주-묻는-질문)** · **[문서](#문서)**

</div>

---

## 한눈에 보기

SUNSET CMS는 **범용 CMS 솔루션**입니다.<br/>
특정 업종에 묶이지 않고, 기업 홈페이지부터 대형 포털,<br/>
공공·금융권 수준의 콘텐츠 사이트까지 authoring으로 구축할 수 있습니다.

기본 CMS 기능이 탄탄한 위에,<br/>
추세에 맞춘 **AI 검색(GEO) 특화 기능**이 얹혀 있는 구조입니다.

<div align="center">

<table>
<thead>
<tr><th width="110" nowrap align="center">관리자 메뉴</th><th nowrap align="center">블록</th><th nowrap align="center">템플릿</th><th nowrap align="center">역할</th><th nowrap align="center">관리자 스킨</th><th nowrap align="center">언어</th></tr>
</thead>
<tbody>
<tr><td nowrap align="center"><strong>34종</strong></td><td nowrap align="center"><strong>21종</strong></td><td nowrap align="center"><strong>10종</strong></td><td nowrap align="center"><strong>5단계</strong></td><td nowrap align="center"><strong>3종</strong></td><td nowrap align="center"><strong>KO · EN</strong></td></tr>
</tbody>
</table>

</div>

<table>
<thead>
<tr><th width="150" nowrap align="left">구분</th><th align="left">내용</th></tr>
</thead>
<tbody>
<tr><td nowrap>제품 성격</td><td>기본 CMS 솔루션 + AI 검색(GEO) 특화</td></tr>
<tr><td nowrap>구축 방식</td><td>홈·섹션은 코딩, 게시물은 authoring, 사이트 CSS 상속과 CSS 테마 교체 — 사이트 요구사항에 맞게 구조·화면·기능을 다양하게 확장 가능</td></tr>
<tr><td nowrap>운영 흐름</td><td>작성 → 검토 → 승인 → 발행 → 만료, 리비전·휴지통 포함</td></tr>
<tr><td nowrap>관리자</td><td>메뉴 34종, 스킨 3종(다크·라이트·선셋) 개인 설정, 사이트 관리 &gt; CSS 테마</td></tr>
<tr><td nowrap>콘텐츠</td><td>블록 21종, 콘텐츠 템플릿 5종, 기본 콘텐츠 등록 상태로 시작 — 사이트 요구사항에 맞게 블록·템플릿·콘텐츠 유형을 다양하게 확장 가능</td></tr>
<tr><td nowrap>배포</td><td>Podman Compose · Quadlet · Kubernetes Helm</td></tr>
<tr><td nowrap>라이선스</td><td>Apache License 2.0</td></tr>
</tbody>
</table>

- **운영이 끊기지 않습니다** — 작성부터 결재, 발행, 만료, 휴지통까지<br/>콘텐츠 생애주기가 제품 안에서 완결됩니다.
- **대형 사이트 구조를 지원합니다** — 펼침형 전체 메뉴, LNB, 사이트맵, 다국어,<br/>템플릿 체계로 깊은 메뉴 구조의 사이트를 지을 수 있습니다.
- **설치가 한 번에 끝납니다** — 스크립트 하나로 전체 스택이 기동되고,<br/>기본 콘텐츠까지 등록된 상태로 시작합니다.
- **규모에 맞춰 키웁니다** — 단일 서버부터 Kubernetes 이중화,<br/>멀티테넌시까지 같은 제품으로 운영 규모를 넓힐 수 있습니다.

### 이런 사이트에 맞습니다

- **기업·기관 홈페이지** — 공지, 보도자료, 가이드, FAQ를 실무자가 직접 운영
- **대형 포털형 사이트** — 깊은 메뉴, 섹션 허브, 다국어, 배너·팝업 운영
- **콘텐츠 중심 서비스** — 검색과 AI 인용이 중요한 뉴스·지식·문서 사이트
- **여러 사이트를 운영하는 조직** — 인스턴스 분리 멀티테넌시로 사이트별 격리

### 일반적인 CMS와 무엇이 다른가

<table>
<thead>
<tr><th width="150" nowrap align="left">비교 항목</th><th align="left">일반적인 CMS</th><th align="left">SUNSET CMS</th></tr>
</thead>
<tbody>
<tr><td nowrap>구축 방식</td><td>테마와 플러그인 조합</td><td>홈·섹션 코딩 + 게시물 authoring, 사이트 CSS 상속, CSS 테마를 전체·메인·메뉴·게시물 범위로 적용</td></tr>
<tr><td nowrap>운영 흐름</td><td>작성과 발행 중심</td><td>다단계 결재 · 예약 발행 · 만료 · 리비전 · 휴지통까지 내장</td></tr>
<tr><td nowrap>권한</td><td>메뉴 숨김 위주</td><td>메뉴 · 라우트 · 버튼 · API가 같은 DB 권한으로 묶임</td></tr>
<tr><td nowrap>AI 검색 대응</td><td>플러그인이나 수작업</td><td>JSON-LD · GEO 점수 · AI 인용 추적을 제품에 내장</td></tr>
<tr><td nowrap>설치</td><td>서버 구성부터 직접</td><td>스크립트 하나로 전체 스택 기동, 기본 콘텐츠 포함</td></tr>
<tr><td nowrap>배포</td><td>환경마다 재구성</td><td>Podman · Quadlet · Kubernetes를 같은 이미지로</td></tr>
<tr><td nowrap>코드 품질</td><td>인수인계 시 편차</td><td>코드 가이드와 CI 검사가 전 소스에 동일 패턴 강제</td></tr>
</tbody>
</table>

---

## 화면 둘러보기

아래는 기본 콘텐츠가 시드된 실제 기동 화면입니다. 메뉴 34종 전체 캡쳐와 사용 순서는 [사용자 매뉴얼](docs/manual/README.md)에 있습니다.<br/>
관리자 포털은 밝은 라이트 스킨이 기본입니다.<br/>
개인 설정에서 라이트 · 다크 · 선셋 스킨을 계정별로 바꿔 저장할 수 있습니다.

<div align="center">

| <img src="docs/manual/images/01-dashboard.jpg" alt="관리자 대시보드 실제 화면" width="260" /> | <img src="docs/manual/images/08-content-deploy.jpg" alt="콘텐츠 발행·취소 관리 실제 화면" width="260" /> | <img src="docs/manual/images/10-assets-list.jpg" alt="자산 조회 실제 화면" width="260" /> |
|:---:|:---:|:---:|
| **대시보드**<br/>운영 핵심 지표를 한눈에 | **결재와 발행**<br/>다단계 결재와 배포 파이프라인 | **자산 관리(DAM)**<br/>이미지·영상·문서의 등록과 재사용 |
| <img src="docs/manual/images/26-system-rbac.jpg" alt="권한 관리 실제 화면" width="260" /> | <img src="docs/manual/images/finance-portal-home.jpg" alt="프리미엄 금융 포털형 테마 적용 실제 화면" width="260" /> | <img src="docs/manual/images/19-geo.jpg" alt="GEO 관리 실제 화면" width="260" /> |
| **권한 관리**<br/>메뉴·라우트·API를 묶는 DB 권한 | **공개 사이트**<br/>같은 콘텐츠에 CSS 테마만 바꿔 금융 포털형으로 | **AI 검색(GEO)**<br/>GEO 점수와 AI 인용 추적 |

</div>

화면 설계 원칙은 단순합니다.<br/>
오와 열이 맞는 정렬, 라벨 없는 수치와 아이콘 금지,<br/>
핵심 내용은 한 화면에, 팝업은 맨 앞에 즉시.

관리자 전 메뉴의 제목 · 버튼 · 표 · 차트는 같은 디자인 규칙으로 통일되어 있어,<br/>
어느 화면을 열어도 같은 제품으로 느껴집니다.

---

## 특장점

### 1. 운영의 기본이 탄탄합니다

콘텐츠 운영에 필요한 것이 제품 안에 다 들어 있습니다. 따로 붙일 플러그인을 찾아다닐 필요가 없습니다.

```mermaid
%%{init: {"theme": "base", "themeVariables": {"fontFamily": "Pretendard, -apple-system, Segoe UI, sans-serif", "fontSize": "15px", "lineColor": "#94a3b8", "primaryTextColor": "#111318"}, "flowchart": {"curve": "basis", "nodeSpacing": 36, "rankSpacing": 44, "padding": 14}}}%%
flowchart LR
    A(["✎ 작성"]) --> B(["검토"]) --> C(["승인"]) --> D(["발행"]) --> E(["만료"])
    D -.-> F(["리비전"])
    E -.-> G(["휴지통 · 30일"])

    classDef step fill:#f8fafc,stroke:#cbd5e1,stroke-width:1.5px,color:#111318;
    classDef publish fill:#111318,stroke:#111318,stroke-width:1.5px,color:#fbbf24;
    classDef side fill:#fffbeb,stroke:#f59e0b,stroke-width:1.5px,color:#92400e;
    class A,B,C,E step;
    class D publish;
    class F,G side;
```

- 작성 → 검토 → 승인 → 발행으로 이어지는 **다단계 결재**와 승인 라인 설정
- **자기 승인 방지**와 결재 중 편집 동결로 운영 사고를 구조적으로 차단<br/>(단일 최고 관리자 환경에서는 예외를 설정으로 켜고 끌 수 있습니다)
- 즉시 발행과 **예약 발행**, 만료 처리, 배포 큐를 거치는 자동 파이프라인
- 직접 발행은 승인과 분리된 **별도 권한**으로 통제
- **리비전** 비교와 복원, 삭제 콘텐츠를 30일 보관하는 **휴지통**
- 자산(DAM) · 메뉴 · 배너 · 팝업 · 분류 · 저자 · 태그까지 한곳에서 관리
- 관리자 메뉴 34종을 메뉴 하나마다 가이드 게시물 한 건씩 기본 콘텐츠로 등록

콘텐츠 한 건의 생애주기가 제품 안에서 닫힙니다.<br/>
작성 중인 글, 결재 중인 글, 예약된 글, 만료된 글, 삭제된 글이<br/>
각각 어디에 있고 누가 손댈 수 있는지가 항상 명확합니다.

### 2. 대형 사이트를 지을 수 있습니다

대형 사이트는 홈과 섹션 페이지를 코딩으로 구성하고,<br/>
게시물은 authoring으로 작성하는 방식이 일반적입니다.<br/>
SUNSET CMS는 정확히 그 구조를 전제로 만들었습니다.

- 홈 · 섹션 페이지는 코딩으로 구성하고, 게시물은 authoring으로 작성해<br/>**사이트 CSS를 그대로 상속**받아 렌더링
- **펼침형 전체 메뉴 · LNB · 사이트맵**으로 깊은 메뉴 구조를 그대로 표현
- 게시판 · 카드 · 갤러리 · 섹션 허브 · 랜딩 등 **화면 템플릿**과 설정 폼, 콘텐츠 템플릿 5종
- **다국어 KO/EN** — 슬러그 URL을 유지하는 언어 전환까지 기본 제공
- 블록이 저자 · 태그 · 카테고리 · 메뉴 · 배너 등 **관리 데이터와 연동**되어,<br/>관리자에서 바꾸면 공개 사이트에 즉시 반영
- 개인화 배너와 **A/B 테스트**(최소 노출 각 1,000회, 승자 자동 적용)
- **CSS 테마** — 기본 · 딥 네이비 기업형 · 웜 페이퍼 매거진형 ·<br/>모노크롬 미니멀형 · 하이 콘트라스트 접근성형 · 프리미엄 금융 포털형 ·<br/>디지털 뱅킹형 샘플 7종을 제공하고, 토큰(`--sunset-*`)과<br/>블록·영역·화면 키로 공개 사이트 디자인을 교체합니다.<br/>금융 포털형·디지털 뱅킹형은 유틸리티 바 · GNB · 전체 메뉴 패널 ·<br/>히어로와 최신 소식 패널 · 빠른 메뉴 타일 · 지표 밴드 · 공지 ·<br/>금리표와 게시물 타이틀 배너까지 대형 금융 사이트 골격으로 바꾸는 샘플입니다. 같은<br/>콘텐츠에 CSS만 교체해도 전혀 다른 사이트처럼 보입니다.<br/>전체 · 메인 · 메뉴 · 게시물 범위에 적용하며, 좁은 범위가 우선하고<br/>버전 이력에서 이전 본문으로 롤백할 수 있습니다

즉, 개발자는 사이트의 뼈대와 디자인을 코딩으로 잡고,<br/>
실무자는 그 위에서 게시물을 authoring으로 운영합니다.<br/>
디자인이 흔들리지 않으면서 운영 속도는 실무자 손에 남습니다.

### 3. AI 검색에 강합니다

검색의 무게중심이 AI로 옮겨가고 있습니다.<br/>
SUNSET CMS는 콘텐츠가 AI 검색 엔진의 답변에<br/>
인용되도록 돕는 GEO(Generative Engine Optimization) 기능을<br/>
제품 안에 내장했습니다.

<table>
<thead>
<tr><th width="180" nowrap align="left">기능</th><th align="left">설명</th></tr>
</thead>
<tbody>
<tr><td nowrap>JSON-LD 자동 생성</td><td>Article · NewsArticle · FAQPage · HowTo 자동 판정, 미리보기 후 발행 시 삽입</td></tr>
<tr><td nowrap>GEO 점수</td><td>AI 최적화 수준을 100점 척도로 산출, 근거·개선 가이드·점수 이력 제공</td></tr>
<tr><td nowrap>AI 인용 추적</td><td>질의 세트 관리, 엔진 공식 API 자동 확인, 수동·CSV 기록, 대시보드</td></tr>
<tr><td nowrap>AI 글쓰기 보조</td><td>OpenAI 호환 제공자 연동, 승인 후 반영, 월 토큰 한도 관리</td></tr>
<tr><td nowrap>크롤러 파일</td><td><code>sitemap.xml</code>(분할) · <code>robots.txt</code> · <code>llm.txt</code> · <code>ai.txt</code> 자동 제공</td></tr>
</tbody>
</table>

GEO는 별도 도구가 아니라 작성 흐름 안에 있습니다.<br/>
글을 쓰면서 점수와 개선 가이드를 보고, 발행하면 구조화 데이터가 함께 나가고,<br/>
이후에는 실제로 AI에 인용되는지를 추적합니다.<br/>
기본 CMS 위에 얹힌 특화이지, 기본을 대신하는 기능이 아닙니다.

### 4. 설치가 한 번에 끝납니다

스크립트 하나면 됩니다.<br/>
Podman 설치부터 비밀값 생성, 이미지 빌드, 전체 스택 기동,<br/>
DB 최초 등록, 최초 관리자 생성, 헬스체크까지 한 번에 진행되고,<br/>
소개 · 사용법 · 관리자 메뉴 전체 가이드 같은<br/>
**기본 콘텐츠가 등록된 상태**로 시작합니다.

기본 콘텐츠 11건은 전체 메뉴의 하위 메뉴마다 연결되어 있어<br/>
메뉴를 누르면 대표 페이지가 바로 열리고,<br/>
소개 페이지는 블록 21종을 모두 실제로 사용해 작성되어 있어<br/>
제품을 열어보는 것만으로 무엇을 어떻게 쓸 수 있는지 바로 파악할 수 있습니다.

- Windows는 winget으로 Podman까지 자동 설치하고, 실패 단계는 자동 복구를 시도합니다
- 이미지 빌드가 실패하면 기존 데이터를 지우지 않습니다
- 종료와 재기동, 백업과 복원 절차가 문서로 정리되어 있습니다

빈 화면에서 시작하지 않습니다.<br/>
설치가 끝나면 공개 사이트에는 소개와 가이드가,<br/>
관리자에는 메뉴 전체 설명이 이미 들어 있어, 첫날부터 운영을 시작할 수 있습니다.

### 5. 보안이 기본값입니다

- 메뉴별 전용 권한 코드가 **메뉴 표시 · 라우트 게이트 · 버튼 · API**를 하나로 묶어,<br/>메뉴에서 숨긴 화면은 직접 URL과 API로도 접근할 수 없습니다
- 역할 체계 SUPER_ADMIN > EDITOR > REVIEWER > AUTHOR > VIEWER<br/>통계는 전 역할 조회, 템플릿은 실무자 중심으로 권한 배분
- 계정 잠금, 첫 로그인 비밀번호 변경 강제, 비밀번호 변경 시 타 세션 무효화
- CRLF · XSS · SQL Injection 방어 필터, CSRF Origin 검사, CSP, 업로드 검증
- 감사 로그와 PII 마스킹, 다운로드 이력, XLSX 내보내기
- 시큐어코딩 규칙을 코드 가이드로 정하고 CI 보안 검사가 전체 코드에 적용
- 비밀값은 환경 변수와 Secret으로만 주입하며 기본값이 없어, 미설정 시 기동이 실패

<table>
<thead>
<tr><th width="120" nowrap align="left">역할</th><th align="left">주 사용</th><th align="left">대표 권한</th></tr>
</thead>
<tbody>
<tr><td nowrap>SUPER_ADMIN</td><td>시스템 관리자</td><td>전체 메뉴, 권한 부여, 공통코드 · 캐시 · 검색 관리</td></tr>
<tr><td nowrap>EDITOR</td><td>운영 책임자</td><td>콘텐츠 전체, 템플릿 · 배너 · 팝업 · 메뉴 관리</td></tr>
<tr><td nowrap>REVIEWER</td><td>검토자</td><td>콘텐츠 검토와 승인, 템플릿 조회 · 수정</td></tr>
<tr><td nowrap>AUTHOR</td><td>작성자</td><td>콘텐츠 작성 · 수정, 자산 등록</td></tr>
<tr><td nowrap>VIEWER</td><td>조회자</td><td>콘텐츠와 통계 조회</td></tr>
</tbody>
</table>

권한은 코드에 박혀 있지 않고 DB 권한 체계와 권한 부여 메뉴로 관리합니다.<br/>
조직 구조가 바뀌어도 재배포 없이 권한만 조정하면 됩니다.

### 6. 코드까지 제품입니다

어떤 메뉴, 어떤 소스를 봐도 같은 규칙과 같은 패턴입니다.<br/>
패키지는 메뉴 구조를 따르고, 백엔드는 `controller → service → mapper` 3계층,<br/>
DTO는 `request` / `response` 두 폴더로만 나눕니다.<br/>
파일명과 패키지명 규칙까지 코드 가이드에 정리되어 있고 CI가 검사하므로,<br/>
인수인계와 유지보수가 흔들리지 않습니다.

- 소스 코드 경고 0건을 CI가 강제합니다
- 그리드와 차트는 MIT 라이선스 오픈소스(TanStack Table, Chart.js)를 사용합니다
- SBOM(CycloneDX)을 CI에서 생성합니다
- 오류 코드 목록은 코드에서 자동 생성되어 문서와 항상 일치합니다

한 사람이 짠 소스처럼 읽히는 것이 목표입니다.<br/>
새 메뉴를 추가할 때도 기존 메뉴를 복사해 이름만 바꾸는 수준으로<br/>
같은 구조가 반복됩니다.

---

## 주요 기능

### 콘텐츠 작성과 발행

- **블록 기반 에디터** — Lexical 기반 커스텀 블록 21종<br/>(제목 · 본문 · 표 · 카드 · 목록 · 이미지 · 배너 · 레이아웃 · CTA · 파일 ·<br/>아코디언 · 인용 · 구분선 · 탭 · 갤러리 · 코드 · 동영상 · 빠른 메뉴 ·<br/>지표 카드 · 공지 목록 · 타이틀 배너)
- **템플릿** — 기본 글 · 일반 페이지 · 공지 · FAQ · 가이드 · 게시판 · 카드 ·<br/>갤러리 · 섹션 허브 · 랜딩, 설정 폼으로 화면 구성 변경
- **결재와 배포** — 승인 라인, 자기 승인 방지, 예약 발행, 만료,<br/>Elasticsearch 색인과 캐시 무효화까지 자동 파이프라인
- **리비전과 휴지통** — 버전 비교 · 복원, 삭제 후 30일 보관

블록은 단순한 서식 도구가 아닙니다.<br/>
저자 블록은 저자 관리 데이터를, 배너 블록은 배너 슬롯을,<br/>
갤러리와 파일 블록은 DAM 자산을 참조합니다.<br/>
원본 데이터를 관리자에서 고치면 그 블록을 쓴 모든 게시물에 반영되므로,<br/>
같은 정보를 여러 글에 복사해 두는 일이 없습니다.

### 사이트 운영

- **사이트 트리와 메뉴** — 계층 구조, 펼침형 전체 메뉴 · LNB · 사이트맵, 메뉴 활성 표시
- **배너와 팝업** — 슬롯별 배너, 개인화 배너, A/B 테스트와 승자 자동 적용
- **자산 관리(DAM)** — 업로드 · 메타데이터 · 버전 · WebP 변환 · 분류 · 휴지통,<br/>자산 선택기로 블록에 바로 연결
- **분류 · 저자 · 태그** — 카테고리 체계와 저자 프로필 관리
- **다국어** — 슬러그 URL을 유지하는 KO/EN 언어 전환
- **CSS 테마** — 사이트 관리에서 샘플 7종을 미리 보거나 `.css` 파일을<br/>등록해 전체 · 메인 · 메뉴 · 게시물 범위에 적용하고, 적용 현황 확인 ·<br/>해제 · 버전 이력 롤백까지 한 화면에서 운영

### 통계와 검색

- **콘텐츠 통계** — 조회수 수집(Redis Streams), 일별 · 월별 · 연별 롤업,<br/>자산 사용량 분석, Chart.js 차트와 TanStack Table 그리드
- **전문 검색** — Elasticsearch 색인과 검색, 만료 콘텐츠 필터, 전체 재색인 메뉴
- **공개 캐시** — nginx 공유 캐시, Redis cache-aside, Next ISR의 3단 캐시

통계는 실무자용입니다.<br/>
전 역할이 조회할 수 있고, 어떤 콘텐츠가 읽히고 어떤 자산이 쓰이는지를<br/>
운영 회의에서 바로 꺼내 볼 수 있는 형태로 제공합니다.

### 플랫폼

- **외부 연동 API** — 계약 DTO와 `X-API-Key` 인증, IP별 rate limit
- **멀티테넌시** — 인스턴스 분리(silo) 모델, 테넌트 프로비저닝 스크립트 제공
- **라이선스** — 오프라인 서명 라이선스 파일 검증, 상태와 사용량 조회 API
- **백업과 복원** — 체크섬과 무결성 확인, 보관 기간 자동 정리, Kubernetes 모드

---

## 성능과 확장

공개 사이트는 읽기가 압도적으로 많은 워크로드입니다. SUNSET CMS는 그 전제로 캐시를 겹겹이 쌓았습니다.

```mermaid
%%{init: {"theme": "base", "themeVariables": {"fontFamily": "Pretendard, -apple-system, Segoe UI, sans-serif", "fontSize": "14px", "lineColor": "#94a3b8", "primaryTextColor": "#111318"}, "flowchart": {"curve": "basis", "nodeSpacing": 32, "rankSpacing": 40, "padding": 14}}}%%
flowchart LR
    V(["방문자"]) --> N["<b>nginx</b><br/>공유 캐시 · 압축"]
    N --> P["<b>cms-publish</b><br/>Next.js SSR · ISR"]
    P --> A["<b>공개 API</b><br/>읽기 전용"]
    A --> R[("Redis<br/>cache-aside")]
    A --> DB[("PostgreSQL")]

    classDef user fill:#111318,stroke:#111318,color:#ffffff;
    classDef edge fill:#fffbeb,stroke:#f59e0b,stroke-width:1.5px,color:#111318;
    classDef app fill:#eff6ff,stroke:#60a5fa,stroke-width:1.5px,color:#111318;
    classDef data fill:#f0fdf4,stroke:#4ade80,stroke-width:1.5px,color:#111318;
    class V user;
    class N edge;
    class P,A app;
    class R,DB data;
```

- **nginx 앞단** — 정적 자산 immutable 캐시, 공개 페이지 공유 캐시,<br/>gzip · brotli 압축, 보안 헤더, TLS 옵션.<br/>개인화 · A/B · 검색 응답은 캐시를 우회해 정확성을 지킵니다.
- **3단 캐시** — nginx 공유 캐시, Redis cache-aside, Next ISR이 순서대로 받쳐<br/>원본 API와 DB 부하를 줄입니다.
- **조회수 수집 분리** — Redis Streams로 받아 worker가 집계하므로,<br/>트래픽이 몰려도 공개 응답이 느려지지 않습니다.
- **이중화** — Kubernetes에서 nginx와 publish를 각 2 replica 이상으로 띄우고<br/>HPA · PDB · topology spread를 적용합니다.<br/>단일 서버 구성은 헬스체크와 자동 재시작으로 버팁니다.
- **멀티테넌시** — 인스턴스 분리 모델로 테넌트마다 네임스페이스와 설정을 분리해,<br/>한 테넌트의 부하와 장애가 다른 테넌트로 번지지 않습니다.

캐시 정책은 정확성과 속도를 함께 봅니다.<br/>
언어별로 캐시를 나누고, 개인화와 A/B 응답은 저장하지 않으며,<br/>
콘텐츠가 발행되면 관련 캐시가 무효화됩니다.<br/>
빠른데 옛 내용이 보이는 일, 느린데 정확한 일 모두 피하는 것이 원칙입니다.

<table>
<thead>
<tr><th width="170" nowrap align="left">운영 규모</th><th align="left">권장 구성</th></tr>
</thead>
<tbody>
<tr><td nowrap>개발 · 체험</td><td>Podman Compose 단일 서버</td></tr>
<tr><td nowrap>소규모 운영</td><td>루트리스 Podman + Quadlet 단일 서버, nginx 캐시</td></tr>
<tr><td nowrap>공개 조회 증가</td><td>앞단 CDN + nginx 캐시, publish replica 확장</td></tr>
<tr><td nowrap>대형 운영</td><td>Kubernetes 이중화(HPA · PDB), DB·검색 분리</td></tr>
<tr><td nowrap>다중 사이트</td><td>인스턴스 분리 멀티테넌시</td></tr>
</tbody>
</table>

단일 서버 구성은 DB, 검색, 캐시, 앱이 한 장비에 모인 형태라<br/>
동시접속에 한계가 있습니다.<br/>
공개 조회가 늘면 앞단 CDN과 nginx 캐시로 흡수하고,<br/>
그 이상은 Kubernetes에서 publish와 API를 늘리는 방식으로 확장합니다.<br/>
제품 구조 자체는 처음부터 확장을 전제로 나뉘어 있습니다.

---

## 아키텍처

```mermaid
%%{init: {"theme": "base", "themeVariables": {"fontFamily": "Pretendard, -apple-system, Segoe UI, sans-serif", "fontSize": "13px", "lineColor": "#94a3b8", "primaryTextColor": "#111318", "clusterBkg": "#f8fafc", "clusterBorder": "#e2e8f0"}, "flowchart": {"curve": "basis", "nodeSpacing": 28, "rankSpacing": 42, "padding": 12, "wrappingWidth": 180}}}%%
flowchart TB
    Browser(["브라우저"])

    subgraph Entry["진입"]
        direction LR
        Proxy["<b>nginx</b><br/>:3000<br/>캐시 · 압축 · TLS"]
        AuthorFE["<b>cms-author</b><br/>:3001<br/>관리자 포털"]
    end

    subgraph Apps["애플리케이션"]
        direction LR
        PublishFE["<b>cms-publish</b><br/>공개 사이트<br/>SSR"]
        AuthorAPI["<b>cms-api-author</b><br/>:8081<br/>관리자 API"]
        PublishAPI["<b>cms-api-publish</b><br/>:8082<br/>공개 API · 읽기 전용"]
        Worker["<b>cms-worker</b><br/>배포 · 집계<br/>메일 · GEO"]
    end

    Infra["<b>cms-infra</b><br/>Security · MyBatis<br/>감사"]

    subgraph Data["데이터"]
        direction LR
        PG[("PostgreSQL")]
        Redis[("Redis")]
        ES[("Elasticsearch")]
        S3[("Silo / S3<br/>자산 저장소")]
    end

    Browser --> Proxy
    Browser --> AuthorFE
    Proxy --> PublishFE
    AuthorFE --> AuthorAPI
    PublishFE --> PublishAPI
    AuthorAPI --> Infra
    PublishAPI --> Infra
    Worker --> Infra
    Infra --> PG
    Infra --> Redis
    Infra --> ES
    Infra --> S3

    classDef user fill:#111318,stroke:#111318,color:#ffffff;
    classDef edge fill:#fffbeb,stroke:#f59e0b,stroke-width:1.5px,color:#111318;
    classDef app fill:#eff6ff,stroke:#60a5fa,stroke-width:1.5px,color:#111318;
    classDef infra fill:#111318,stroke:#111318,color:#fbbf24;
    classDef data fill:#f0fdf4,stroke:#4ade80,stroke-width:1.5px,color:#111318;
    class Browser user;
    class Proxy,AuthorFE edge;
    class PublishFE,AuthorAPI,PublishAPI,Worker app;
    class Infra infra;
    class PG,Redis,ES,S3 data;
    classDef cluster fill:#f8fafc,stroke:#e2e8f0,stroke-width:1px,color:#64748b;
    class Entry,Apps,Data cluster;
```

- **관리자**와 **공개 사이트**를 앱과 API 모두 분리했습니다.<br/>공개 API는 읽기 전용이라 공개 트래픽이 관리자 영역에 닿지 않습니다.
- **worker**는 통합하지 않고 개별 데몬으로 실행됩니다.<br/>배포 파이프라인, 조회수 집계와 롤업, 메일, SEO 파일 생성, AI 인용 확인을 맡습니다.
- **CSS 테마는 해시 URL로 주입됩니다.** 공개 화면은 적용 범위를 해석해<br/>`/api/publish/css-theme/{해시}.css`를 불러오고, 본문이 바뀌면 해시가<br/>바뀌어 장기 캐시와 즉시 반영을 함께 만족합니다. 적용된 테마가 없으면<br/>기본 디자인으로 렌더링됩니다.
- **오픈소스 파드 기반입니다.** 로컬과 단일 서버는 Podman(Apache 2.0),<br/>운영은 Kubernetes Pod로 구동하며 이미지는 공통 OCI Containerfile로 빌드합니다.

상세 구조는 [시스템 아키텍처](docs/architecture/system-architecture.md)와 [Publish 구조](docs/architecture/publish-structure.md)를 보세요.

### 요청 흐름

공개 페이지 한 번의 조회는 이렇게 흐릅니다.<br/>
nginx 캐시에 있으면 그 자리에서 끝나고,<br/>
없으면 publish가 SSR로 렌더링하며 공개 API를 읽고,<br/>
그 결과는 다시 캐시에 쌓입니다.<br/>
조회수는 응답 경로 밖에서 Redis Streams로 수집되어 worker가 집계합니다.

```mermaid
%%{init: {"theme": "base", "themeVariables": {"fontFamily": "Pretendard, -apple-system, Segoe UI, sans-serif", "fontSize": "14px", "primaryColor": "#eff6ff", "primaryBorderColor": "#60a5fa", "primaryTextColor": "#111318", "secondaryColor": "#fef3c7", "tertiaryColor": "#f8fafc", "lineColor": "#94a3b8", "textColor": "#64748b", "actorBkg": "#eff6ff", "actorBorder": "#60a5fa", "actorTextColor": "#111318", "actorLineColor": "#94a3b8", "signalColor": "#94a3b8", "signalTextColor": "#64748b", "labelBoxBkgColor": "#fffbeb", "labelBoxBorderColor": "#f59e0b", "labelTextColor": "#92400e", "loopTextColor": "#d97706", "noteBkgColor": "#fffbeb", "noteBorderColor": "#f59e0b", "noteTextColor": "#92400e", "activationBkgColor": "#fef3c7", "activationBorderColor": "#f59e0b", "sequenceNumberColor": "#ffffff"}, "sequence": {"actorMargin": 44, "boxMargin": 10, "messageMargin": 36, "width": 132, "mirrorActors": false}}}%%
sequenceDiagram
    autonumber
    actor V as 방문자
    participant N as nginx
    participant P as cms-publish
    participant A as 공개 API
    participant R as Redis

    V->>+N: 페이지 요청
    alt 캐시 적중
        N-->>-V: 캐시 응답
    else 캐시 없음
        N->>+P: 프록시
        P->>+A: 콘텐츠 조회
        A->>R: cache-aside 조회
        A-->>-P: 콘텐츠
        P-->>-N: SSR 렌더링
        N-->>V: 응답 + 캐시 저장
    end
    V-)R: 조회수 이벤트 (비동기)
```

발행 흐름은 반대 방향입니다.<br/>
승인된 콘텐츠는 배포 큐를 거쳐 색인과 캐시 무효화까지 자동으로 처리되고,<br/>
예약 발행과 만료는 worker가 시각에 맞춰 실행합니다.

### 백엔드 모듈

<table>
<thead>
<tr><th width="170" nowrap align="left">모듈</th><th align="left">역할</th></tr>
</thead>
<tbody>
<tr><td nowrap><code>cms-common</code></td><td>공유 DTO, 예외, 검증, 유틸리티, CSS 테마 검증·해시</td></tr>
<tr><td nowrap><code>cms-infra</code></td><td>Security, MyBatis, Redis, Elasticsearch, 감사, 스토리지</td></tr>
<tr><td nowrap><code>cms-api-author</code></td><td>관리자 API — 콘텐츠, 인증, 자산, 사용자, RBAC, 감사, 배포</td></tr>
<tr><td nowrap><code>cms-api-publish</code></td><td>공개 API(읽기 전용) — 콘텐츠 조회, 검색, 자산 다운로드, 조회수 수집, CSS 테마 해석·본문</td></tr>
<tr><td nowrap><code>cms-api-interface</code></td><td>외부 연동 API 계약 DTO</td></tr>
<tr><td nowrap><code>cms-worker</code></td><td>백그라운드 데몬 — 배포, 집계, 메일, GEO</td></tr>
</tbody>
</table>

모듈 안에서는 메뉴 그룹과 단위 2단계 패키지가 메뉴 구조와 그대로 대응합니다.<br/>
어느 화면의 코드를 찾을지 메뉴 이름만 알면 됩니다.

### 프론트엔드 앱과 패키지

<table>
<thead>
<tr><th width="190" nowrap align="left">구분</th><th align="left">역할</th></tr>
</thead>
<tbody>
<tr><td nowrap><code>cms-author</code> (:3001)</td><td>내부 관리자 포털</td></tr>
<tr><td nowrap><code>cms-publish</code> (내부 포트)</td><td>공개 퍼블리싱. 외부 진입은 nginx publish-proxy(:3000) 경유</td></tr>
<tr><td nowrap><code>@sunset/api-common</code></td><td>API fetch, 프록시 헬퍼</td></tr>
<tr><td nowrap><code>@sunset/cms-blocks</code></td><td>블록 정의 · 에디터 · 렌더러</td></tr>
<tr><td nowrap><code>@sunset/cms-common</code></td><td>공유 레이아웃, 공통 페이지</td></tr>
<tr><td nowrap><code>@sunset/cms-pages</code></td><td>사이트별 화면 모듈 레지스트리</td></tr>
<tr><td nowrap><code>@sunset/cms-theme</code></td><td>테마와 스타일 토큰</td></tr>
<tr><td nowrap><code>@sunset/ui</code></td><td>UI 컴포넌트</td></tr>
</tbody>
</table>

### 데이터 저장소

<table>
<thead>
<tr><th width="140" nowrap align="left">저장소</th><th align="left">용도</th></tr>
</thead>
<tbody>
<tr><td nowrap>PostgreSQL</td><td>콘텐츠, 사용자, 권한, 감사 등 주 데이터 (JSONB 활용)</td></tr>
<tr><td nowrap>Redis</td><td>캐시, 세션, 조회수 스트림</td></tr>
<tr><td nowrap>Elasticsearch</td><td>전문 검색 색인</td></tr>
<tr><td nowrap>Silo / S3</td><td>DAM 자산 파일 저장소</td></tr>
</tbody>
</table>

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

완료되면 바로 접속합니다.

<table>
<thead>
<tr><th width="110" nowrap align="left">화면</th><th align="left">주소</th></tr>
</thead>
<tbody>
<tr><td nowrap>공개 사이트</td><td>http://localhost:3000</td></tr>
<tr><td nowrap>관리자 포털</td><td>http://localhost:3001</td></tr>
</tbody>
</table>

- 최초 관리자 아이디는 `admin`입니다.<br/>비밀번호는 실행할 때마다 생성되어 한 번만 화면에 표시되고<br/>`deploy/compose/initial-admin.txt`(커밋 금지)에 저장되며,<br/>첫 로그인 시 비밀번호 변경이 강제됩니다.
- **install은 초기화 설치입니다.**<br/>실행할 때마다 기존 SUNSET CMS 데이터(컨테이너, 볼륨, 비밀값, 최초 관리자 파일)를<br/>지우고 새로 등록합니다.<br/>기존 데이터가 있으면 삭제 직전에 확인을 묻고(기본값: 취소),<br/>비대화형 실행은 `--yes`(Windows `-Yes`) 없이는 중단됩니다.<br/>이미지 빌드가 실패하면 기존 데이터는 그대로 남습니다.
- 설치 없이 단계만 확인하려면 `./install.sh --dry-run` (Windows: `install.bat -DryRun`)
- 종료: `podman compose -f deploy/compose/compose.yaml --env-file deploy/compose/.env down`

구동 중인 스택에 `git pull`로 받은 변경만 모듈별로 반영할 때는<br/>
`deploy-module` 스크립트를 씁니다. 데이터와 비밀값은 그대로 유지됩니다.

```bash
./run_deploy/deploy-module.sh changed        # 변경 파일로 모듈 자동 판정
./run_deploy/deploy-module.sh api-author     # 특정 모듈만 재빌드·교체
./run_deploy/deploy-module.sh nginx          # nginx 설정만 무중단 reload
./run_deploy/deploy-module.sh all --pull     # pull 후 앱 모듈 전부 반영
```

Windows는 `run_deploy\deploy-module.bat changed`,<br/>
`run_deploy\deploy-module.bat api-author`,<br/>
`run_deploy\deploy-module.bat nginx`처럼 실행합니다.<br/>
모듈 목록은 `--list`(Windows `-List`),<br/>
실행 계획만 보려면 `--dry-run`(Windows `-DryRun`)입니다.

모듈별 개별 스크립트도 있습니다. 통합 스크립트에 위임하므로 동작은 같습니다.

<table>
<thead>
<tr><th width="170" nowrap align="left">모듈</th><th align="left">Linux</th><th align="left">Windows</th></tr>
</thead>
<tbody>
<tr><td nowrap>백엔드 author</td><td><code>./run_deploy/deploy-api-author.sh</code></td><td><code>run_deploy\deploy-api-author.bat</code></td></tr>
<tr><td nowrap>백엔드 publish</td><td><code>./run_deploy/deploy-api-publish.sh</code></td><td><code>run_deploy\deploy-api-publish.bat</code></td></tr>
<tr><td nowrap>백엔드 worker</td><td><code>./run_deploy/deploy-worker.sh</code></td><td><code>run_deploy\deploy-worker.bat</code></td></tr>
<tr><td nowrap>프론트엔드 author</td><td><code>./run_deploy/deploy-fe-author.sh</code></td><td><code>run_deploy\deploy-fe-author.bat</code></td></tr>
<tr><td nowrap>프론트엔드 publish</td><td><code>./run_deploy/deploy-fe-publish.sh</code></td><td><code>run_deploy\deploy-fe-publish.bat</code></td></tr>
<tr><td nowrap>nginx 설정 reload</td><td><code>./run_deploy/deploy-nginx.sh</code></td><td><code>run_deploy\deploy-nginx.bat</code></td></tr>
</tbody>
</table>

설치 방식은 규모에 따라 고릅니다.

<table>
<thead>
<tr><th width="220" nowrap align="left">방식</th><th align="left">대상</th><th align="left">문서</th></tr>
</thead>
<tbody>
<tr><td nowrap>Podman Compose</td><td>개발 · 체험</td><td><a href="docs/install/development-podman.md">개발 환경</a></td></tr>
<tr><td nowrap>루트리스 Podman + Quadlet</td><td>단일 서버 운영</td><td><a href="docs/install/single-server-podman.md">단일 서버</a></td></tr>
<tr><td nowrap>Kubernetes + Helm</td><td>이중화 · 확장 운영</td><td><a href="docs/install/kubernetes-helm.md">Kubernetes</a></td></tr>
</tbody>
</table>

---

## 기술 스택

<table>
<thead>
<tr><th width="100" nowrap align="left">영역</th><th align="left">기술</th></tr>
</thead>
<tbody>
<tr><td nowrap>Backend</td><td>Java 25, Spring Boot 4.2, Spring Security, MyBatis 4.1, Quartz, springdoc-openapi</td></tr>
<tr><td nowrap>Frontend</td><td>Next.js 16, React 19, TypeScript(strict), Tailwind CSS 4, Lexical, TanStack Query/Table, Chart.js</td></tr>
<tr><td nowrap>데이터</td><td>PostgreSQL 17(JSONB), Redis 7, Elasticsearch 9, Silo(S3 호환)</td></tr>
<tr><td nowrap>배포</td><td>Podman Compose, Quadlet/systemd, Kubernetes Helm, OCI Containerfile, nginx</td></tr>
<tr><td nowrap>품질</td><td>CI 자동 검증(컴파일 · 테스트 · 실스택 기동 · 보안 스캔 · 코드 가이드), SBOM(CycloneDX)</td></tr>
</tbody>
</table>

최신 안정 버전을 기준으로 유지하며,<br/>
그리드와 차트 같은 화면 라이브러리는 MIT 라이선스 오픈소스만 사용해<br/>
상용 판매 시에도 라이선스 문제가 없습니다.<br/>
구성요소별 라이선스 의무는 [오픈소스 라이선스](docs/commercial/open-source-licenses.md)를 보세요.

### 로컬 포트

<table>
<thead>
<tr><th width="340" nowrap align="left">구분</th><th align="left">포트</th></tr>
</thead>
<tbody>
<tr><td nowrap>공개 사이트 (nginx publish-proxy)</td><td>3000 (TLS 설정 시 HTTPS 3443)</td></tr>
<tr><td nowrap>관리자 포털</td><td>3001</td></tr>
<tr><td nowrap>Backend Author API</td><td>8081</td></tr>
<tr><td nowrap>Backend Publish API</td><td>8082</td></tr>
<tr><td nowrap>Backend Worker (헬스체크)</td><td>8093</td></tr>
<tr><td nowrap>PostgreSQL / Redis / Elasticsearch / Silo</td><td>5432 / 6379 / 9200 / 9000</td></tr>
</tbody>
</table>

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

API 문서는 로컬 실행 시 Swagger UI로 제공합니다.<br/>
(Author http://localhost:8081/swagger-ui.html,<br/>
Publish http://localhost:8082/swagger-ui.html)<br/>
운영 프로필에서는 비활성화됩니다.

---

## 프로젝트 구조

```
sunset-cms/
├── backend/        # Gradle 멀티모듈 (cms-common / cms-infra / cms-api-* / cms-worker)
├── frontend/       # npm workspaces (apps/cms-author, apps/cms-publish, packages/*)
├── deploy/         # Podman Compose / Quadlet / Helm / Containerfile / nginx 설정
├── docs/           # 아키텍처 · 개발 · 설치 · 운영 · 상용 문서
├── install.bat     # Windows 원클릭 설치 · 기동
├── install.sh      # Linux 원클릭 설치 · 기동
└── run_deploy/     # 모듈별 반영 스크립트 (통합 deploy-module + 모듈별 개별, bat/sh)
```

---

## 자주 묻는 질문

**어떤 컨테이너 런타임으로 구동하나요?**<br/>
로컬과 단일 서버는 오픈소스 Podman으로, 운영은 Kubernetes Pod로 구동합니다. 이미지는 OCI 표준이라 어느 컨테이너 런타임에서도 동작합니다.

**홈페이지를 코딩으로 만들고 게시물만 운영할 수 있나요?**<br/>
그것이 기본 전제입니다. 홈과 섹션은 코딩으로 구성하고, 게시물은 authoring으로 작성해 사이트 CSS를 상속받아 렌더링됩니다.

**공개 사이트 디자인을 CSS 테마로 바꿀 수 있나요?**<br/>
가능합니다. 사이트 관리 > CSS 테마에서 샘플 7종(기본, 딥 네이비 기업형, 웜 페이퍼 매거진형, 모노크롬 미니멀형, 하이 콘트라스트 접근성형, 프리미엄 금융 포털형, 디지털 뱅킹형)을 미리 보거나 직접 작성한 `.css` 파일을 등록해 전체 · 메인 · 메뉴 · 게시물 범위에 적용합니다. 샘플을 내려받아 고친 뒤 다시 올려도 같은 방식으로 적용되며, 금융 포털형·디지털 뱅킹형처럼 헤더·전체 메뉴 패널·히어로·빠른 메뉴·지표·공지·게시물 타이틀 배너까지 대형 금융 사이트 수준의 레이아웃도 같은 콘텐츠에 CSS만 교체해 재현할 수 있습니다. 게시물 > 메뉴(상위 메뉴 상속) > 메인 > 전체 순으로 좁은 범위가 우선하며, 버전 이력에서 이전 본문으로 되돌릴 수 있습니다.

**AI 검색 기능만 따로 써야 하나요?**<br/>
아닙니다. SUNSET CMS는 기본 CMS 솔루션이고, AI 검색(GEO)은 그 위에 얹힌 특화 기능입니다. GEO를 쓰지 않아도 CMS로서 완결됩니다.

**여러 사이트를 한 번에 운영할 수 있나요?**<br/>
인스턴스 분리 멀티테넌시를 지원합니다. 테넌트마다 네임스페이스와 설정이 분리되어 부하와 장애가 서로 번지지 않습니다.

**권한을 조직에 맞게 바꿀 수 있나요?**<br/>
권한은 DB 권한 체계와 권한 부여 메뉴로 관리합니다. 메뉴 · 라우트 · 버튼 · API가 같은 권한 코드로 묶여 있어, 메뉴에서 숨긴 화면은 주소로 직접 접근해도 막힙니다.

**설치하면 빈 사이트가 나오나요?**<br/>
아닙니다. 소개, 사용법, 관리자 메뉴 전체 가이드 같은 기본 콘텐츠가 블록 21종을 모두 사용해 등록된 상태로 시작합니다.

**상용으로 판매하거나 납품할 수 있나요?**<br/>
제품 라이선스는 Apache License 2.0입니다. Redis, Elasticsearch, Silo 등 별도 구성요소는 각자의 라이선스를 따르므로, 납품 형태에 따라 고지 문서를 함께 제공해야 합니다. 자세한 내용은 [오픈소스 라이선스](docs/commercial/open-source-licenses.md)를 보세요.

---

## 문서

문서 목차는 [docs/README.md](docs/README.md)에 있습니다.

- **아키텍처** — [시스템 아키텍처](docs/architecture/system-architecture.md) · [모듈 경계](docs/architecture/module-boundaries.md) · [Publish 구조](docs/architecture/publish-structure.md) · [API 정책](docs/architecture/api-policy.md) ·<br/>[오류 코드](docs/architecture/error-codes.md)
- **개발** — [코드 가이드](docs/dev/code-guide.md) · [백엔드 가이드](docs/dev/backend-guide.md) · [프론트엔드 가이드](docs/dev/frontend-guide.md) · <br/>[디자인 벤치마킹](docs/dev/design-benchmark.md)
- **설치** — [개발 환경](docs/install/development-podman.md) · [단일 서버](docs/install/single-server-podman.md) · [Kubernetes](docs/install/kubernetes-helm.md)
- **운영** — [운영 정책](docs/operations/policy.md) · [보안 정책](docs/operations/security.md) · [환경 변수](docs/operations/environment-variables.md) · [백업과 복원](docs/operations/backup-restore.md) · [GEO 운영](docs/operations/geo-guide.md) ·<br/>[모니터링과 알림](docs/operations/monitoring-alerting.md) · [성능](docs/operations/performance.md)
- **상용** — [멀티테넌시 · 과금 · 라이선스](docs/commercial/tenancy-billing-options.md) · [오픈소스 라이선스](docs/commercial/open-source-licenses.md)

---

## 라이선스

이 프로젝트는 [Apache License 2.0](LICENSE)을 따릅니다.

Redis · Elasticsearch · Silo 등 별도 구성요소는 각자의 라이선스를 따르며, Apache License 2.0 적용으로 그 의무가 사라지지 않습니다.

<div align="center">

<img src="backend/cms-infra/src/main/resources/seed-assets/og-sunset.svg" alt="SUNSET CMS" width="360" />

**SUNSET CMS** — 콘텐츠 운영의 기본을 제대로, AI 검색 시대의 특화까지.

</div>
