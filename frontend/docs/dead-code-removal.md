# 죽은 코드·미사용 의존성 제거 기록 (2026-12-27)

제거 전 참조 검색으로 미사용을 입증한 항목만 제거했다. 핵심 화면 동작 변경은 없다.

## 제거한 의존성 (apps/cms-author/package.json)

| 패키지 | 근거 |
|---|---|
| `@blocknote/core`, `@blocknote/react` | 전체 코드에서 import 0건. 제거로 전이 의존성 포함 183개 패키지가 lock에서 사라짐 |
| `@atlaskit/pragmatic-drag-and-drop`, `@floating-ui/react`, `react-colorful` | author 소스 import 0건. 실제 사용처는 `packages/cms-blocks`이며 그쪽에 자체 선언이 있음 |
| `@lexical/code`, `@lexical/html`, `@lexical/link`, `@lexical/list`, `@lexical/react`, `@lexical/rich-text`, `@lexical/selection`, `@lexical/utils` | author 소스 import 0건. cms-blocks 자체 선언으로 충분 |
| `lexical`, `@lexical/table` | author 내 사용처가 아래 복사본 유틸 2파일뿐이었고, 그 파일들을 제거해 import 0건이 됨 |
| `@playwright/test` (author devDep) | E2E 설정을 frontend 루트로 일원화해 루트 devDep으로 이동 |

중복 선언 제거가 안전한 이유: npm workspaces에서 cms-blocks가 선언한 의존성은
루트에 hoist되어 `transpilePackages` 번들링 시에도 resolve된다.
제거 후 lint/typecheck/단위 테스트/E2E 통과로 검증했다. (Next 프로덕션 빌드는 미실행)

## 제거한 파일

| 파일 | 근거 |
|---|---|
| `packages/cms-blocks/src/blocks/ai-summary/` (3파일, 91+48+46줄) | `manifest.ts`가 없어 codegen 레지스트리에 등록되지 않음. `types.ts`에 `AiSummaryBlockData` 타입 자체가 없어 현재 코드베이스와 타입이 맞지 않으며, 어디서도 import되지 않아 tsc 프로그램에도 포함되지 않음. 백엔드에도 `AI_SUMMARY` 참조 없음 |
| `packages/cms-blocks/src/blocks/promo-banner/` (3파일) | 위와 동일 (`PromoBannerBlockData` 부재, 백엔드 참조 없음) |
| `packages/cms-blocks/src/blocks/qa/` (3파일) | 위와 동일 (`QaBlockData` 부재) |
| `apps/cms-author/src/pages/_document.tsx` | App Router 앱의 Pages Router 잔재. `lang="ko"`는 루트 레이아웃이 담당 |
| `apps/cms-author/src/config/.gitkeep`, `apps/cms-publish/src/config/.gitkeep` | 빈 디렉터리 잔재 |
| `apps/cms-author/src/features/content/content/utils/getThemeSelector.ts`, `lexicalTableSimpleMove.ts` | cms-blocks 원본의 복사본. author 내 import 0건 (원본은 `packages/cms-blocks/src/blocks/rich-text/utils/`에 유지) |
| `apps/cms-author/playwright.config.ts` | 스펙 0개, `e2e/` 디렉터리 부재, webServer 없음. 루트 `playwright.config.ts` + `tests/`로 일원화. 주석에 있던 Lexical 툴바 E2E 계획은 로그인 계정·백엔드 준비 후 루트 스펙으로 추가할 것 |

### 미등록 블록 3종을 "등록"이 아닌 "제거"로 결정한 이유

- 등록하면 스튜디오 팔레트에 새 블록이 노출되는 **화면 동작 변경**이 되고,
  저장 시 백엔드가 해당 타입을 허용하는지 확인되지 않았다(백엔드 참조 0건).
- 타입 정의(`AiSummaryBlockData` 등)와 manifest, 아이콘 유니온 확장이 모두 필요해
  단순 등록이 아니라 신규 기능 개발에 해당한다.
- GEO/AI 개편에서 AI 요약 블록이 필요해지면 그때 타입·manifest·백엔드 검증을 갖춰
  새로 만드는 편이 안전하다. 기존 코드는 git 히스토리에 남아 있다.

## 함께 고친 것

- `packages/cms-blocks/src/index.ts` exports 정렬 오류(lint error 1건)를 autofix로 해소. 정렬만 변경.
- `useNotifications.ts` exhaustive-deps 경고 2건: 훅 내부 상수 3개
  (`ACTIVITY_IDLE_MS`, `POLLING_INTERVAL_MS`, `ACTIVITY_TICK_MS`)를 모듈 스코프로 이동.
  값은 불변 리터럴이라 동작 변경 없음.
- author `package.json`의 깨진 스크립트 `test:e2e:local`(없는 `e2e/_run-with-env.mjs` 참조) 등
  E2E 스크립트 4종 제거. 루트 `test:e2e`, `test:e2e:install`로 대체.

## 남겨 둔 것 (판단 필요)

- `.npmrc`의 `audit=false`, `legacy-peer-deps=true`: 이번에 실제로 peer 의존성
  (`@testing-library/dom`, `vite`)이 자동 설치되지 않는 폐해를 확인했다.
  해제하면 기존 의존성 트리 전체의 peer 충돌이 드러날 수 있어 별도 작업으로 분리한다.
- `lint-staged` 설정이 staged 파일과 무관하게 `npm run lint:fix`(전체)를 실행한다.
  커밋 시 예상 밖 파일이 수정될 수 있어 `eslint --fix`를 staged 파일에만 적용하도록
  바꾸는 것을 제안한다. 동작 변경이라 이번에는 건드리지 않았다.
- `RichTextView`의 `sanitizeHtml` prop이 선택 사항이라 호출자가 빠뜨리면 원본 HTML이
  주입된다. 현재 주요 경로는 sanitize를 전달하지만, 기본값을 `sanitizeRichTextHtml`로
  강제하는 수정을 제안한다. 동작 변경이라 이번에는 건드리지 않았다.
