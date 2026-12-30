# SUNSET CMS 코드 가이드

> 이 문서는 백엔드·프론트엔드 공통의 **유일한 패턴 기준**이다. 어느 소스를 열어도 같은 구조·같은 이름·같은 흐름이 보여야 한다. 모든 코드는 이 규칙을 따른다. 규칙 위반은 `scripts/check-code-guide.sh`(CI `code-guide` 잡)가 기계적으로 검사한다. 모듈 구성·실행법은 [backend-guide.md](backend-guide.md), 화면 규칙은 [frontend-guide.md](frontend-guide.md)를 따르고, 충돌하면 이 문서가 우선한다.

## 0. 공통 원칙

1. **한 가지 일은 한 가지 방식으로만 한다.** 같은 역할의 클래스·메서드·응답 형식을 새로 만들지 않는다. 정해진 패턴을 재사용한다.
2. **이름이 역할을 말한다.** 접미사(`Controller/Service/Mapper/Request/Response/InternalRequest/InternalResponse`)와 동사(`list/get/create/update/delete`, `select/count/insert/update/delete`)만 보고 계층과 동작을 알 수 있어야 한다.
3. **파일 하나에 공개 타입 하나.** 중첩 레코드 컨테이너(`XxxRows` 같은 모음 클래스)를 만들지 않는다.
4. **파일 크기 상한 500줄.** 넘으면 역할별로 나눈다(서비스 분리, 지원 클래스 추출). 500줄을 넘는 파일을 만들지 않는다.
5. **경고 0건.** 프론트·백엔드 소스 경고(컴파일·린트·타입)는 0건을 유지한다. 도구 기본 경고는 대상이 아니다.
6. **비밀값·플레이스홀더 금지.** 실제 비밀값을 소스에 넣지 않고, `example.com`·`sunset.com` 같은 외부 플레이스홀더 링크를 화면·기본값·시드에 넣지 않는다. 로고 링크는 사이트 홈(`/`)이다. 테스트 픽스처의 예시 URL과 운영자가 채우는 배포 예시값(Helm values·설치 문서)은 예외로 하되, 화면에 그대로 노출되면 안 된다.

## 1. 백엔드 계층 구조

```
Controller ──▶ Service ──▶ Mapper(MyBatis) ──▶ DB
   │              │
 Request       Response        InternalRequest / InternalResponse
 (입력)        (출력)          (매퍼 전용, request/response 체계 안)
```

- **3계층 고정**: `controller → service → mapper`. 계층을 건너뛰지 않는다.
  - 컨트롤러는 매퍼를 직접 주입·호출하지 않는다.
  - 다른 메뉴(단위)의 매퍼를 직접 참조하지 않는다. 그 메뉴의 서비스를 경유한다.
  - 서비스끼리 호출하는 것은 허용한다(같은 계층 조합).
- **DAO 없음, 서비스 인터페이스 없음.** 매퍼 인터페이스(MyBatis)가 데이터 접근의 유일한 추상화이고, 서비스는 구체 클래스 하나로 둔다. 외부 연동 포트(메일 등)처럼 교체가 실제로 필요한 경계만 인터페이스를 허용한다.
- **worker는 별도 실행 데몬으로 유지한다.** API 프로세스에 통합하지 않는다. 공통 코드는 복제하지 않고 `cms-common`에 한 번만 두고 의존으로 가져다 쓴다. worker가 `cms-infra` 전체에 의존해 보안·감사 설정까지 켜지는 일이 없도록, worker와 공유하는 코드는 `cms-common`에 둔다.

## 2. 백엔드 패키지 구조 (메뉴별 고정)

메뉴(단위)마다 아래 구조를 그대로 쓴다. 메뉴 단위는 예외 없이 **그룹/단위 2단계**로 둔다. 그룹은 관리자 메뉴 그룹과 일치시킨다.

| 메뉴 그룹 | 백엔드 그룹 패키지 | 단위 |
|---|---|---|
| 홈 | `home` | `dashboard` |
| 통계/데이터 | `stat` | `asset`, `content`, `usage` |
| 콘텐츠 관리 | `content` | `approval`, `content`, `deploy`, `taxonomy`, `type` |
| 자산 관리 | `asset` | `asset`, `category` |
| 사이트 관리 | `site` | `author`, `banner`, `cache`, `css`, `geo`, `popup`, `post`, `search`, `seo`, `tag` |
| 시스템 관리 | `system` | `code`, `group`, `license`, `rbac`, `request`, `template`, `user` |
| 로그 관리 | `log` | `audit`, `export` |
| 인박스 | `inbox` | `notification` |

- 그룹 패키지 바로 아래에 단위 계층(`controller/service/mapper/dto`)을 두지 않는다. 예: 자산 단위는 `asset/asset`, 분류 단위는 `asset/category`다.
- 단위 아래에 다른 단위를 중첩하지 않는다. 예: 콘텐츠 이용 통계는 `stat/content/usage`가 아니라 `stat/usage`다.
- 프론트엔드도 같은 그룹핑을 쓴다: `features/assets/asset`+`assets/categories`, `features/site/geo`, `features/home/dashboard`, `features/inbox/notifications`, `features/stats/*` 형제 단위. 프론트엔드 폴더명은 복수형 관례를 유지한다.
- 메뉴가 아닌 횡단 코드는 `cms-common`/`cms-infra`, 인증은 `auth`, 공개 API 단위는 `publish` 아래 1단계, worker 단위는 `processing` 아래 형제 단위로 둔다.

```
com.sunset.cms.<앱>.<그룹>.<메뉴>/
├── controller/   XxxController
├── service/      XxxService (+ 역할별 분리 서비스)
├── mapper/       XxxMapper (인터페이스)  ← XML은 resources/mapper/<같은 경로>/XxxMapper.xml
└── dto/
    ├── request/  XxxCreateRequest, XxxUpdateRequest … (API 입력)
    │             XxxInsertInternalRequest, XxxListInternalRequest … (매퍼 입력)
    └── response/ XxxResponse, XxxListItemResponse … (API 출력)
                  XxxInternalResponse … (매퍼 조회 결과)
```

- **dto는 `request`와 `response` 두 하위 패키지만 둔다.** 어느 메뉴 단위를 열어도 같은 구조여야 하며, 두 폴더는 내용이 비어도 `.gitkeep`으로 유지한다. `row`, `params`, `query`, `entity`, `model`, `vo` 패키지를 만들지 않는다. 매퍼 입력은 `*InternalRequest`로 `dto/request`에, 매퍼 조회 결과는 `*InternalResponse`로 `dto/response`에 흡수한다.
- **계층 폴더 파일명 규칙**: `controller/`에는 `*Controller.java`만, `service/`에는 `*Service.java`만, `mapper/`에는 `*Mapper.java`만 둔다. 서비스 지원 클래스는 `service/support/`에 둔다. 설정 클래스는 `*Configuration.java`로 통일한다(`*Config` 금지).
- **매퍼 XML 경로**는 매퍼 인터페이스 패키지를 그대로 미러링한다: `resources/mapper/com/sunset/cms/<앱>/<그룹>/<메뉴>/mapper/XxxMapper.xml`. 파일명은 인터페이스명과 같다.

- 패키지 이름은 **단수형 소문자 한 단어**가 원칙이다(`asset`, `banner`, `popup`, `author`). 붙여쓰기(`approvalline`, `contentdeploy`)와 복수형(`assets`, `logs`)을 만들지 않는다. 두 단어면 패키지를 나눈다(`content.deploy`).
- `dto` 바로 아래에 클래스를 두지 않는다. 반드시 `request`/`response` 중 하나에 둔다.
- `query`, `entity`, `model`, `vo`, `dto`, `row`, `params` 접미사 패키지·클래스를 만들지 않는다. 조회 조건·매퍼 입력은 `InternalRequest`, 조회 결과는 `InternalResponse`다.
- 패키지 이름의 붙여쓰기 금지 예: `apiblock`→`api.block`, `contentusage`→`content.usage`, `hitrollup`→`hit.rollup`. 구현체 패키지는 `impl`이 아니라 `adapter`로 통일한다.
- 설정·보안·감사 같은 횡단 코드는 메뉴 패키지에 넣지 않고 `cms-common`(공유) / `cms-infra`(API 프로세스 전용)에 둔다.

## 3. DTO 역할 고정

| 종류 | 접미사 | 위치 | 역할 | 규칙 |
|---|---|---|---|---|
| 입력 | `Request` | `dto/request` | HTTP 요청 본문·쿼리 | 검증 어노테이션은 여기에만 |
| 출력 | `Response` | `dto/response` | HTTP 응답 본문 | JSON 필드명이 곧 API 계약 |
| 매퍼 조회 결과 | `InternalResponse` | `dto/response` | 매퍼 조회 결과 | **API 응답으로 직접 노출 금지**, 서비스에서 `Response`로 변환 |
| 매퍼 입력 | `InternalRequest` | `dto/request` | 매퍼 insert/update/조회 조건 | 컨트롤러가 만들지 않는다(서비스가 조립) |

- 전부 **`record`** 로 만든다. 가변 클래스 DTO, Lombok `@Data` DTO를 만들지 않는다. (MyBatis 생성자 매핑·Jackson 역직렬화 모두 record로 동작한다.)
- `InternalResponse → Response` 변환은 `Response`의 정적 팩토리 `from(InternalResponse)` 하나로 통일한다. 필드가 같아도 변환을 생략하고 InternalResponse를 그대로 내보내지 않는다.
- 매퍼는 API `Response`를 반환하지 않는다. 매퍼 반환은 `InternalResponse`(또는 스칼라)뿐이고, 매퍼 입력은 `InternalRequest`다.
- **`Map<String, Object>` 반환 금지.** 서비스·컨트롤러의 반환 타입에 Map을 쓰지 않는다. 응답 구조는 항상 `Response` 레코드로 고정한다.
  - 예외: JSONB 컬럼의 자유 구조 메타데이터(`metadata`, `configJson`)와 검색 엔진 문서처럼 **스키마가 데이터 자체인 경우**는 필드 타입으로만 허용한다. 이 경우에도 바깥 구조(응답·행)는 레코드로 감싼다.
  - 검증 오류 응답처럼 키가 필드명인 경우도 `ApiResponse`의 오류 상세 규약을 따른다.
- API 응답 JSON 필드명은 계약이다. 내부 클래스명을 바꿀 때 필드명을 바꾸지 않는다. 필드명을 바꿔야 하면 프론트엔드를 같은 커밋에서 함께 맞춘다.

## 4. 이름 규칙

### 4.1 컨트롤러 메서드

CRUD는 아래 동사로 시작한다. 뒤에 대상을 붙인다(`listGroups`, `getItem`).

| 동작 | 동사 | HTTP |
|---|---|---|
| 목록 | `list` | GET (컬렉션) |
| 단건 | `get` | GET (단건) |
| 생성 | `create` | POST |
| 수정 | `update` (부분 수정도 `update`, `patch` 금지) | PUT/PATCH |
| 삭제 | `delete` | DELETE |

CRUD가 아닌 동작은 동작 그대로 쓴다(`approve`, `reject`, `export`, `reindex`, `restore`). `find`, `search`(검색 전용 엔드포인트 제외), `fetch`, `retrieve`를 컨트롤러 동사로 쓰지 않는다.

### 4.2 서비스 메서드

컨트롤러와 같은 동사 체계를 쓴다(`list/get/create/update/delete` + 동작 동사). 조회 실패는 `null` 반환이 아니라 `BusinessException(ErrorCode.RESOURCE_NOT_FOUND)`로 알린다 (존재 여부 확인이 목적인 경우만 `exists` 계열로 분리한다).

### 4.3 매퍼 메서드

| 동작 | 동사 |
|---|---|
| 조회(단건·목록) | `select` |
| 건수 | `count` |
| 등록 | `insert` |
| 수정 | `update` |
| 삭제 | `delete` |

`find`, `list`, `get`, `search`를 매퍼 동사로 쓰지 않는다. 상태 전이처럼 의미가 분명한 경우만 동작 동사를 허용한다(`markProcessed`, `upsert`, `increment`). XML statement id는 매퍼 메서드명과 **항상 동일**하게 유지한다.

### 4.4 그 밖의 이름

- 클래스명은 파일명과 같고, 공개 타입은 파일당 하나다.
- 약어는 제품 고유명사만 허용한다(`Geo`, `Seo`, `Rbac`, `Api`). 임의 축약(`Mgr`, `Svc`) 금지.
- 불리언은 `is/has/can` 또는 상태 형용사로 읽히게 짓는다.

## 5. 백엔드 코드 작성 규칙

- **주입은 `private final` 필드 + `@RequiredArgsConstructor` 하나로 통일한다.** `@Autowired` 필드 주입, 세터 주입, 수동 생성자를 만들지 않는다. (`@Value` 설정값은 생성자 파라미터 주입 또는 `@ConfigurationProperties`로 받는다. 필드 `@Value`를 쓰지 않는다.)
- **`var` 금지.** 타입을 항상 명시한다. 제네릭이 길어도 명시한다.
- **예외는 `BusinessException` 단일 체계.** 업무 오류는 `new BusinessException(ErrorCode.XXX[, 메시지])`로 던지고, 새 오류가 필요하면 `ErrorCode`에 항목을 추가한다. 메뉴별 예외 클래스를 만들지 않는다. (인증 실패처럼 프레임워크가 요구하는 예외 타입만 예외로 한다.)
- **응답은 `ApiResponse<T>` 단일 형식.** 컨트롤러 반환은 `ResponseEntity<ApiResponse<T>>`로 통일하고, 성공 본문은 `ApiResponse.ok(...)`로 만든다. 파일 다운로드·리다이렉트·공개 텍스트 파일(robots.txt 등)처럼 형식이 정해진 응답만 예외다.
- 트랜잭션 경계는 서비스 메서드에 둔다. 조회는 `@Transactional(readOnly = true)`.
- 권한 검사는 컨트롤러 어노테이션(메뉴 권한 코드)과 서비스의 소유·상태 검사로 한다. 새 권한 체계를 만들지 않는다.
- SQL은 매퍼 XML에만 둔다. 자바 코드에 SQL 문자열을 넣지 않는다.
- 주석은 "왜"를 적는다. 클래스마다 책임 한 줄, 복잡한 규칙은 근거를 남긴다. 자동 생성형 상투 주석을 새로 만들지 않는다.

## 6. 프론트엔드 공통 규칙

상세는 [frontend-guide.md](frontend-guide.md)를 따르고, 아래는 전 화면 공통 강제 규칙이다.

- **구조**: 앱(`apps/cms-author`, `apps/cms-publish`)은 화면 조립만 하고, 공유 컴포넌트·로직은 `packages/`에 한 번만 둔다. 같은 컴포넌트를 앱마다 복제하지 않는다.
- **기능 단위 구조**: 모든 기능 단위(`features/<그룹>/<단위>`)는 `components/`, `hooks/`, `lib/`, `services/`, `types/` 다섯 폴더를 모두 둔다(비어도 `.gitkeep` 유지). 단위 루트에 파일을 두지 않는다(배럴 `index.ts` 제외). 표·모델·스토어·컨텍스트·상수·설정 같은 보조 코드는 다섯 폴더 아래 하위 폴더로 둔다(예: `components/table/`, `lib/model/`, `lib/stores/`, `lib/context/`, `lib/constants/`, `lib/config/`). 타입 파일은 `types/` 아래에 두고, 단위 루트 `types.ts`를 만들지 않는다.
- **파일명 규칙**: 컴포넌트 TSX는 PascalCase(`AuthorsManagementPage.tsx`), 훅 파일은 `useXxx.ts(x)`, 그 외 TS는 kebab-case(`asset-categories.ts`)로 통일한다. 테스트는 대상 파일명 + `.test`다. Next 고정 파일(`page/layout/loading/error/not-found/template/global-error/route/providers`)과 프레임워크 설정 파일(`next.config.ts`, `tailwind.config.ts`, `vitest.config.ts` 등)만 예외다. 폴더명은 kebab-case로 통일한다(Next 라우트 폴더 `[id]`, `(auth)`, `ai.txt` 등 프레임워크 규약 제외).
- **타입명 규칙**: API 데이터 타입은 백엔드와 같은 `*Request`/`*Response`로 통일한다. `*Dto`, 데이터 `*Row`, `*Params` 타입명을 만들지 않는다(UI 행 컴포넌트명과 JSON 필드명 `bindingParams`·`routeParams` 같은 API 계약 필드는 예외).
- **export**: named export로 통일한다. Next 고정 파일(`page/layout/loading/error/not-found/ template/global-error/route`)만 default를 허용하고, 그 경우도 `export { X as default } from '...'` 형태로 실제 컴포넌트는 named로 둔다.
- **Props**: `type XProps = Readonly<{...}>`로 선언한다. 익명 `Props`·인라인 객체 타입 금지.
- **파일명**: 컴포넌트 TSX는 PascalCase, 그 외 TS는 kebab-case. 테스트는 대상 파일명 + `.test`.
- **API·에러**: 호출은 `apiFetchJson` 단일 경로, 실패는 `ApiError`(code/status/message)로 던지고 화면 표시는 `getErrorMessage`로 통일한다. raw `fetch`는 presigned PUT·blob·상태 분기 등 계약이 다른 경우만 허용하고 이유를 주석으로 남긴다.
- **디자인**: [design-benchmark.md](design-benchmark.md) 기준. 보라 그라데이션·글래스모피즘· 카드 반복·과한 그림자/라운드를 금지한다.
- **API 호출**은 각 기능의 `services/`(또는 공통 api 클라이언트)를 통해서만 한다. 컴포넌트에서 `fetch`를 직접 부르지 않는다. 응답 타입은 백엔드 `Response` 필드명과 1:1로 맞춘 타입으로 선언하고 `any`를 쓰지 않는다.
- **상태·효과**: 설정·필터·토글을 바꾸면 화면·동작이 실제로 바뀌어야 한다. 저장만 되고 반영이 안 되는 컨트롤을 만들지 않는다.
- **레이아웃**: 오와 열이 맞아야 한다. 칩·탭은 전체 폭을 균등하게 채우고, 카드 버튼은 하단에 붙여 줄을 맞추며, 같은 기능의 진입점은 하나만 둔다. 핵심 내용은 한 화면에 들어오게 하고, 팝업은 맨 앞에 즉시 띄운다.
- **네이티브 UI 금지**: 흰색 기본 입력박스·셀렉트, 평면 버튼을 쓰지 않고 디자인 시스템 컴포넌트로 통일한다. 라벨 없는 수치·아이콘을 두지 않는다.
- **버튼 아이콘**: 모든 액션 버튼은 라벨 앞에 의미에 맞는 아이콘을 둔다(수정=연필, 삭제=휴지통, 저장=디스크, 검색=돋보기 등). 공통 `Button`이 라벨을 보고 아이콘을 자동으로 앞에 붙이므로 화면에서 따로 넣지 않으며, 특정 아이콘이 필요하면 `icon` prop으로 지정한다. 네이티브 `<button>`으로 만드는 액션 버튼·탭·메뉴 항목도 같은 규칙을 따른다.
- **링크**: 로고는 홈(`/`), 외부 링크는 실제 목적지가 있을 때만 둔다. 플레이스홀더 도메인 링크를 만들지 않는다.
- 타입 검사·린트·단위 테스트 경고를 0건으로 유지한다.

## 7. 검증 (CI 강제)

`scripts/check-code-guide.sh`가 아래를 검사하고, 위반 시 CI가 실패한다.

1. 컨트롤러의 매퍼 직접 주입
2. `InternalResponse` 타입의 API 응답 노출(`ApiResponse<...InternalResponse...>`)
3. 매퍼의 API `Response` 반환(매퍼 반환은 `InternalResponse`만)
4. 서비스·컨트롤러의 `Map` 반환(예외 규약 §3 참조)
5. `var` 선언
6. dto 구조: 모든 dto에 `request`/`response`만 존재하고 둘 다 있으며, `dto/request` 파일은 `*Request.java`, `dto/response` 파일은 `*Response.java`만 허용. `row/params/query/entity/model/vo` 패키지와 `Row/Params/Query/Entity/VO/Dto` 접미사 클래스 금지
7. 파일당 공개 타입 2개 이상, `XxxRows` 컨테이너
8. 계층 파일명: `controller/*Controller.java`, `service/*Service.java`(지원 클래스는 `service/support/`), `mapper/*Mapper.java`, 설정 `*Configuration.java`(`*Config` 금지), 패키지명 소문자 한 단어·붙여쓰기 금지, 매퍼 XML 경로 미러링
9. 프론트엔드 단위 구조(`components/hooks/lib/services/types` 전부 존재)와 파일명 규칙(컴포넌트 PascalCase, 훅 `useXxx`, 그 외 TS kebab-case, 폴더 kebab-case)
10. 플레이스홀더 도메인 링크(`sunset.com`, 화면·기본값의 `example.com`)
11. 500줄 초과 자바 파일(허용 목록 없음. 백엔드 전 파일이 상한을 지킨다)
12. 프론트 Next 고정 파일 외 default export
13. 보라 그라데이션·글래스모피즘 표현
14. 동작 없는 버튼·링크(빈 onClick, `href="#"`)

로컬 확인:

```bash
bash scripts/check-code-guide.sh
cd backend && ./gradlew --no-daemon compileJava compileTestJava test
cd frontend && npm run typecheck && npm run lint:author && npm run lint:publish && npm test
```

## 8. 변경 원칙

- 동작을 깨뜨리지 않는다. 이름·구조 변경은 API JSON 계약을 유지한 채 한다.
- 커밋은 의미 단위로 나눈다.
- 확인하지 않은 것을 완료라고 하지 않는다. 컴파일·테스트·CI 결과를 근거로 보고하고, 확인 못 한 항목(실기기·실계정 등)은 그대로 밝힌다.
