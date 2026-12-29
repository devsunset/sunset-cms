# 오픈소스 라이선스 의무 정리

> 작성 기준: 현재 작업본 의존성 파일. 실제 의존성 파일
> (`backend/**/build.gradle`, `backend/gradle.properties`,
> `frontend/**/package.json`, `frontend/package-lock.json`,
> `deploy/compose/compose.yaml`, `deploy/quadlet/*.container`,
> `deploy/container/Containerfile.*`, `deploy/helm/sunset-cms/values.yaml`)에서
> 추출했다. **법률 자문이 아니다.** 판매·재배포 전에 변호사 검토와
> SBOM(소프트웨어 자재 명세) 자동 생성이 필요하다.
> 확인하지 못한 항목은 "미확인"으로 표기했다.

## 0. 결론 요약

1. **제품 코드 자체는 Apache License 2.0이다** (2026-12-28 결정,
   루트 `LICENSE` 파일). 단, Redis·Elasticsearch·Silo 등 별도
   구성요소는 각자의 라이선스를 따르며 아래 의무는 그대로 남는다.
2. 백엔드·프론트엔드 **직접 의존성은 대부분 허용형(permissive)** 이라
   상용 판매 자체를 막지 않는다. 의무의 핵심은 저작권·라이선스 고지
   (NOTICE) 동봉이다. 현재 저장소·이미지에는 제3자 고지 파일이 없으므로
   **릴리스 산출물에 `THIRD-PARTY-NOTICES`를 만들어 넣는 작업이 판매 전 필수**다.
3. 진짜 주의 대상은 라이브러리가 아니라 **함께 배포하는 서버 이미지**다.
   - Redis `7-alpine`은 실제로 7.4.x(RSALv2/SSPLv1, 소스 공개형)라
     BSD가 아니다. 번들 판매·SaaS 제공 시 제한 검토가 필요하고,
     BSD인 Valkey로 교체하는 편이 단순하다.
   - Elasticsearch 9.6.0 기본 배포판은 Elastic License 2.0이다.
     Elasticsearch 자체를 관리형 서비스로 제공하는 것은 금지된다.
   - 오브젝트 스토리지는 MinIO가 아니라 **pgsty/silo**(MinIO 포크,
     AGPL-3.0-or-later)다. 무수정 별도 프로세스 사용은 가능하지만
     재배포 시 라이선스·소스 제공 의무가 붙는다.
   - 프론트 런타임에 LGPL-3.0인 libvips(sharp 경유)가 들어간다.
     무수정 동적 링크 사용 + 고지 동봉이 전제다.
4. 백엔드는 Gradle 잠금 파일(lockfile)이 없어 **전이 의존성 전수를
   이 문서로 확정할 수 없다.** 릴리스 빌드에서 CycloneDX 등으로
   SBOM을 뽑아 이 문서와 대조하는 절차를 만들어야 한다(미확인 항목 참조).

## 1. 의무가 발생하는 행위 구분

| 행위 | 의무 수준 |
|------|-----------|
| 사내 사용만 (배포 없음) | 허용형·AGPL 모두 사실상 고지 의무 없음. 단 ELv2/RSAL의 "서비스 제공" 제한은 별도 |
| 고객사에 이미지/바이너리 납품 (재배포) | 모든 동봉 컴포넌트의 라이선스·저작권 고지 동봉. AGPL/LGPL 컴포넌트는 소스 제공(또는 제공 제안) 의무 |
| SaaS로 호스팅해 고객이 사용 | AGPL 수정본은 네트워크 사용자에게 소스 제공. ELv2·RSAL/SSPL은 "해당 소프트웨어 자체를 서비스로 제공"하는 형태가 금지/제한됨. CMS의 내부 부품으로 쓰는 경우와 구분해 법률 검토 필요 |
| 소스 코드 판매/공개 | 위 전부 + 개발 의존성(devDependencies, 테스트 라이브러리) 고지까지 포함 |

## 2. 백엔드 (Gradle)

버전 근거: `backend/gradle.properties`의 Spring Boot 4.2.1 BOM이
대부분의 버전을 관리하고, 일부만 모듈 `build.gradle`에 고정돼 있다.
Gradle Wrapper는 8.12 (`backend/gradle/wrapper/gradle-wrapper.properties`).

### 2.1 직접 의존성

| 의존성 | 선언 위치 | 버전 | 라이선스 | 비고 |
|--------|-----------|------|----------|------|
| Spring Boot/Framework/Security/Session/Data Redis/AOP/Mail/Actuator, Micrometer | 전 모듈 | BOM 4.2.1 | Apache-2.0 | 고지 동봉 |
| Jackson databind | common/infra/worker | BOM | Apache-2.0 | |
| MyBatis Spring Boot Starter | common/infra/author/publish/worker | 4.1.0 고정 | Apache-2.0 | MyBatis 본체 포함 |
| PostgreSQL JDBC | infra/author/publish/worker | BOM | BSD-2-Clause | |
| Flyway core + database-postgresql | infra | BOM (문서상 11.7.x) | Apache-2.0 | Teams 유료 기능 미사용 전제 |
| AWS SDK for Java v2 (S3) | infra | BOM 2.61.7 | Apache-2.0 | |
| Elasticsearch Java Client + REST client | infra/worker | 9.6.0 고정 | Apache-2.0 | 서버 라이선스와 별개(4절) |
| springdoc-openapi (Swagger UI 포함) | infra/author/publish | 3.3.1 고정 | Apache-2.0 | Swagger UI 자산 포함 |
| Apache POI poi-ooxml | author | 6.0.1 고정 | Apache-2.0 | 전이로 XMLBeans 등 Apache-2.0 |
| TwelveMonkeys imageio-webp | author | 3.12.0 고정 | BSD-3-Clause | jar에 라이선스 본문이 없을 수 있어 고지 파일에 본문 포함 필요 |
| webp4j-core | author | 2.1.1 고정 | MIT (동봉 libwebp는 BSD-3-Clause+특허 허락) | 네이티브 바이너리 동봉. 2.3절 참조 |
| logstash-logback-encoder | author/publish/worker | 9.0 고정 | Apache-2.0 (+일부 MIT) | |
| OWASP Java Encoder | infra | 1.6.0 고정 | BSD-3-Clause | |
| jsoup | infra | 1.22.1 고정 | MIT | |
| Quartz (spring-boot-starter-quartz 경유) | worker | BOM | Apache-2.0 | |
| Lombok | 전 모듈 | BOM | MIT | compileOnly. 산출물에 포함되지 않음 |
| Jakarta Servlet API | common | BOM | EPL-2.0 / GPL-2.0-with-Classpath-Exception | compileOnly |
| JUnit, Spring Test, spring-security-test | 테스트 | BOM | EPL-2.0 등 | 테스트 전용, 납품물 미포함 전제 |

### 2.2 전이 의존성 중 주의 항목 (미확인 전수)

아래는 Spring Boot BOM 경유로 들어오는 것으로 알려진 대표 항목이다.
**정확한 목록·버전은 릴리스 SBOM으로 확정해야 한다(미확인).**

| 컴포넌트 | 라이선스 | 의무 |
|----------|----------|------|
| Logback | EPL-1.0 / LGPL-2.1 듀얼 | LGPL 선택 시 재배포 고지+소스 제공. EPL 선택이 단순하나 선택을 고지 파일에 명시 |
| SLF4J | MIT | 고지 |
| Apache Tomcat (내장) | Apache-2.0 | 고지, NOTICE 동봉 |
| Hibernate Validator, Jakarta Validation | Apache-2.0 / EPL-2.0 계열 | 고지 |
| SnakeYAML | Apache-2.0 | 고지 |
| Lettuce (Redis 클라이언트) | Apache-2.0 | 고지. Redis 서버 라이선스와 별개 |
| Netty (AWS SDK/ES 클라이언트 경유) | Apache-2.0 | 고지 |
| Bouncy Castle (포함 여부 미확인) | MIT 계열(BC 라이선스) | 포함 시 고지 |

### 2.3 저장소에 직접 동봉된 제3자 바이너리

- `backend/cms-api-author/src/main/resources/rendition-bin/`에
  libwebp 1.6.0의 플랫폼별 정적 라이브러리·헤더가 들어 있다.
  libwebp는 BSD-3-Clause + 특허 허락(PATENTS)이다. 재배포 시
  저작권 고지와 라이선스 본문 동봉이 필요하다. 현재 이 디렉터리에
  LICENSE/COPYING 파일이 있는지 **미확인**이므로 릴리스 전 확인할 것.
- cwebp/ffmpeg는 외부 바이너리를 경로로 지정해 쓰는 구조다
  (`CMS_ASSETS_RENDITION_INTERNAL_*`). ffmpeg를 함께 납품하면
  빌드 구성에 따라 LGPL-2.1+ 또는 GPL이 되므로, **납품물에 ffmpeg를
  넣지 않는 것이 원칙**이다. 고객이 직접 설치한 경우 그 라이선스는
  고객 책임임을 계약에 명시할 것.

## 3. 프론트엔드 (npm)

근거: `frontend/package-lock.json` (lockfileVersion 3, 항목 716개,
워크스페이스 내부 패키지 포함). 라이선스 필드 집계 결과:

| 구분 | 항목 수 | 라이선스 분포 |
|------|---------|---------------|
| 런타임(dev 아님) | 146 | MIT 91, Apache-2.0 17, LGPL-3.0-or-later 10, ISC 5, BSD-2-Clause 5, Apache+LGPL 3, 0BSD 3, BSD-3-Clause 2, Apache+LGPL+MIT 1, CC-BY-4.0 1, 내부 패키지 8 |
| 개발 전용(dev) | 561 | MIT 488, Apache-2.0 28, ISC 20, BSD-2-Clause 11, BlueOak-1.0.0 3, BSD-3-Clause 2, CC0-1.0 2, MIT/CC0 2, Python-2.0 1, MPL-2.0 1, LGPL-3.0-only 1, CC-BY-3.0 1, 미표기 1 |

주의: 항목 수는 플랫폼별 선택적(optional) 패키지를 모두 센 값이다.
실제 납품 이미지(node:26-alpine, linuxmusl x64/arm64)에 들어가는 것은
그중 일부다. 정확한 납품 목록은 이미지 기준 SBOM으로 확정할 것(미확인).

### 3.1 직접 의존성 (런타임)

| 의존성 | 버전(선언/잠금) | 라이선스 |
|--------|------------------|----------|
| Next.js | 16.5.3 | MIT (동봉 SWC 바이너리 등 포함) |
| React / React DOM | ^19.3.1 | MIT |
| NextAuth v5 beta + @auth/core | 5.0.0-beta.32 | ISC |
| Lexical + @lexical/* | ^0.54.0 | MIT |
| TanStack React Query / Table | ^5.109.0 / ^9.3.8 | MIT |
| Zustand, react-hook-form, @hookform/resolvers, Zod | ^5.1.1, ^7.94.0, package.json 기준, ^4.6.7 | MIT |
| Chart.js (+@kurkle/color) | ^4.6.4 | MIT (전이 @kurkle/color 0.6.6도 MIT) |
| 관리자 그리드·차트 라이브러리 결정 (2026-12-29) | 그리드 TanStack React Table 9.3.8(MIT, 전이 @tanstack/table-core·@tanstack/react-store·@tanstack/store·use-sync-external-store 모두 MIT), 차트 Chart.js 4.6.4(MIT, 전이 @kurkle/color 0.6.6 MIT) | 사용자 요구(MIT 또는 Apache-2.0만)에 따라 기존 ECharts 6.1.0(Apache-2.0)의 전이 zrender 6.1.0(BSD-3-Clause) 예외를 없애기 위해 차트를 Chart.js로 교체했다. Recharts(MIT)는 전이 victory-vendor 경유 d3 계열(ISC 등)이 섞여 제외했다. 버전·라이선스는 `frontend/package-lock.json` 잠금 항목으로 확인했다. 재배포 시 두 라이브러리의 저작권·라이선스 고지 동봉이 필요하다 |
| date-fns, react-day-picker | ^4.4.0, ^10.0.3 | MIT |
| @dnd-kit/*, @atlaskit/pragmatic-drag-and-drop, @floating-ui/react | 6.3.1 등 | MIT / Apache-2.0(Atlassian) |
| Radix UI, class-variance-authority, clsx, tailwind-merge | packages/ui | MIT / Apache-2.0(CVA) |
| lucide-react | 0.454.0 | ISC |
| sanitize-html (+htmlparser2 계열) | ^2.17.2 | MIT / BSD-2-Clause 계열 |
| diff-match-patch | 1.0.5 | Apache-2.0 |
| react-colorful | ^5.6.1 | MIT |

### 3.2 주의 항목

| 항목 | 라이선스 | 의무와 권고 |
|------|----------|-------------|
| sharp + @img/sharp-libvips-* (Next.js 이미지 최적화 경유, 선택적 의존성) | sharp Apache-2.0, libvips **LGPL-3.0-or-later** | 무수정 동적 링크 사용이 전제. 재배포 시 LGPL 고지와 libvips 소스 제공(또는 제공 제안), 사용자가 라이브러리를 교체할 수 있는 형태 유지. 정적 링크·수정 금지 |
| caniuse-lite | CC-BY-4.0 | 저작자 표시. 빌드 도구 데이터라 산출물 포함 여부는 미확인이나 고지 파일에 포함하면 안전 |
| axe-core (개발 전용) | MPL-2.0 | 납품물 미포함이면 의무 없음. 소스 판매 시 고지 |
| eslint-plugin-sonarjs (개발 전용) | LGPL-3.0-only | 위와 동일 |
| jsesc 0.5.0 (개발 전용) | 잠금 파일에 라이선스 미표기 | 실제 라이선스 미확인. SBOM 생성 시 확정 |
| Inter 폰트 (`next/font/google`, 빌드 시 다운로드해 자체 호스팅) | SIL Open Font License 1.1 (일반적으로 알려짐, 미확인) | 폰트 자체 판매 금지, 고지 유지. 빌드 환경이 Google Fonts에 접속한다는 점도 고객사 폐쇄망 납품 시 문제될 수 있음 |

## 4. 컨테이너 이미지

근거: `deploy/compose/compose.yaml`, `deploy/quadlet/*.container`,
`deploy/container/Containerfile.*`. Helm은 인프라를 포함하지 않으므로
고객이 준비한 관리형 서비스의 약관이 별도로 적용된다.

| 이미지 | 실제 버전 | 라이선스 | 재배포·판매 시 의무 |
|--------|-----------|----------|----------------------|
| `docker.io/library/postgres:17-alpine` | PostgreSQL 17 | PostgreSQL License (허용형) + Alpine 베이스의 GPL 컴포넌트(busybox 등) | 고지 동봉. 이미지 자체를 고객 레지스트리에 미러링하면 GPL 컴포넌트의 소스 제공 의무가 생기므로, 공식 이미지 풀(pull) 방식이 단순 |
| `docker.io/library/redis:7-alpine` | **7.4.x** (CI 로그에서 7.4.12 확인) | **RSALv2 또는 SSPLv1** (7.4부터 BSD 아님, OSI 비승인 소스 공개형) | RSALv2는 소프트웨어 자체의 상용화·관리형 서비스 제공을 금지. CMS 번들로 판매하거나 SaaS 내부 부품으로 쓰는 형태가 어디까지 허용되는지 **법률 검토 필요**. 권고: BSD-3-Clause인 Valkey로 교체하거나, Redis 8(AGPLv3 선택 가능)로 올리고 AGPL 의무를 수용하거나, 상용 라이선스 구매 |
| `docker.elastic.co/elasticsearch/elasticsearch:9.6.0` | 9.6.0 | 기본 배포판 **Elastic License 2.0** (소스는 SSPL/AGPLv3/ELv2 중 선택 가능하나 Elastic 배포 바이너리는 ELv2) | ELv2 금지 사항: Elasticsearch를 관리형 서비스로 제공, 라이선스 키 우회, 고지 제거. CMS 내부 검색 부품으로 무수정 사용하는 형태는 일반적으로 허용 범위로 보이나 **법률 검토 필요**. 대안: Apache-2.0인 OpenSearch |
| `docker.io/pgsty/silo:RELEASE.2026-12-16T00-00-00Z` | Silo (MinIO 포크) | **AGPL-3.0-or-later** | 무수정 별도 프로세스로 S3 API만 쓰는 형태는 CMS 코드에 AGPL이 전파되지 않는 것으로 보는 것이 일반적이나 확정은 법률 검토. 이미지 재배포 시 라이선스 본문+대응 소스 제공. 수정해서 네트워크로 제공하면 그 사용자에게 수정 소스 제공. "MinIO" 상표 사용 금지(문서 표기도 Silo로 정정 필요) |
| `eclipse-temurin:25-jdk-alpine` (빌드), `25-jre-alpine` (런타임) | OpenJDK 25 | GPL-2.0-with-Classpath-Exception + Alpine GPL 컴포넌트 | 클래스패스 예외로 애플리케이션 코드에 GPL 전파 없음. JRE 재배포 시 고지+소스 제공 제안 |
| `node:26-alpine` | Node.js 26 | MIT (+동봉 의존성 각종) + Alpine GPL 컴포넌트 | 고지 동봉 |
| GitHub Actions (checkout/setup-java/setup-node/upload-artifact) | v4 | MIT | 빌드 전용, 납품물 미포함 |

## 5. 판매 전 필수 조치 체크리스트

- [x] 제품 라이선스 결정: Apache License 2.0 (2026-12-28), 루트
      `LICENSE`와 README 표기 일치 완료.
- [ ] 릴리스 빌드에서 백엔드·프론트·이미지 SBOM(CycloneDX/SPDX) 자동
      생성하고, `THIRD-PARTY-NOTICES`를 이미지와 납품 패키지에 동봉.
- [ ] Gradle 의존성 잠금(lockfile) 도입으로 전이 의존성 버전 고정.
- [ ] Redis 처리 결정: Valkey 교체 / Redis 8 AGPL / 상용 라이선스 /
      법률 검토 후 현행 유지 중 택일.
- [ ] Elasticsearch ELv2와 Silo AGPL의 사용 형태에 대한 법률 검토 기록.
- [ ] `rendition-bin` libwebp 고지 파일 동봉 여부 확인.
- [ ] 계약서에 고객이 직접 설치하는 외부 바이너리(ffmpeg 등)와
      관리형 서비스(Helm 배포 시)의 라이선스 책임 범위 명시.
- [ ] 상표 검토: 제품명 "SUNSET CMS", 타사 상표(MinIO, Elasticsearch,
      Redis 등) 표기 방식. 호환성 설명 목적의 지명 사용 범위를 정할 것.

## 6. 미확인 사항

- 백엔드 전이 의존성 전수 목록과 각 라이선스 (SBOM 미생성).
- 납품 이미지에 실제로 들어가는 npm 패키지 목록 (플랫폼 선택적 패키지 포함 여부).
- `rendition-bin` 내 libwebp LICENSE/COPYING 동봉 여부.
- Inter 폰트 라이선스 본문과 빌드 시 다운로드 조건.
- jsesc 0.5.0의 라이선스 (잠금 파일 미표기).
- Redis/Elasticsearch/Silo 사용 형태에 대한 법률 판단 (자문 필요).
