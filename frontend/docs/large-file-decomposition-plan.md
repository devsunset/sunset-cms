# 거대 파일 분해 계획 (계획만, 미실행)

- 작성일: 2026-12-27
- 원칙: 이번 개편에서는 분해하지 않는다. 단위 테스트/E2E가 회귀 방지 수단으로
  자리 잡은 뒤, 파일 단위로 한 번에 하나씩, 동작 변경 없이 이동만 하는 커밋으로 진행한다.

## 현황 (실측, 700줄 이상)

| 줄 수 | 파일 | 성격 |
|---:|---|---|
| 2,729 | `apps/cms-author/src/features/assets/components/AssetsPage.tsx` | 자산 목록 페이지. 필터 계산·배지·그리드·모달이 한 파일 |
| 2,204 | `apps/cms-author/src/features/assets/components/AssetDetailsPanel.tsx` | 자산 상세 패널. 스키마 필드 포맷터·섹션 컴포넌트 다수 |
| 1,675 | `apps/cms-author/src/features/content/taxonomy/components/ContentTaxonomiesPage.tsx` | 분류체계 페이지. 트리 유틸 + 페이지 |
| 1,671 | `packages/cms-blocks/src/blocks/rich-text/LexicalPlaygroundToolbar.tsx` | Lexical 툴바. 포맷 명령 함수 + 툴바 UI |
| 1,304 | `apps/cms-author/src/features/assets/components/asset-upload/AssetUploadWizard.tsx` | 업로드 위저드. 파일 시스템 탐색 유틸 + 단계 UI |
| 1,206 | `apps/cms-author/src/features/content/content/components/ContentsPage.tsx` | 콘텐츠 목록 페이지 |
| 1,000 | `apps/cms-author/src/features/system/code/components/CommonCodePage.tsx` | 공통코드 페이지 |
| 1,000 | `apps/cms-author/src/features/content/content/components/EditContentStudioPage.tsx` | 스튜디오 편집 페이지 |
| 957 | `apps/cms-author/src/features/content/taxonomy/components/TaxonomyContentMappingPanel.tsx` | 분류 매핑 패널 |
| 938 | `packages/cms-blocks/src/blocks/rich-text/LexicalTableActionMenuPlugin.tsx` | Lexical 표 메뉴 플러그인 |
| 924 | `apps/cms-author/src/features/content/studio/components/canvas/StudioCanvas.tsx` | 스튜디오 캔버스 |
| 897 | `apps/cms-author/src/features/content/content/hooks/useContentsPageModel.ts` | 콘텐츠 목록 모델 훅 |
| 861 | `apps/cms-author/src/features/content/content/components/ContentFormPropertiesModalBody.tsx` | 콘텐츠 속성 모달 |
| 809 | `apps/cms-author/src/features/content/studio/components/ContentStudioWorkspace.tsx` | 스튜디오 워크스페이스 |
| 730 | `apps/cms-author/src/features/content/content/services/content-form.ts` | 폼 변환 서비스 |
| 724 | `packages/cms-blocks/src/blocks/rich-text/LexicalTableHoverActionsV2Plugin.tsx` | Lexical 표 호버 플러그인 |
| 710 | `apps/cms-author/src/features/admin-layout/components/AdminLayout.tsx` | 관리자 레이아웃 |

공통 패턴: 순수 함수(포맷터·계산·파싱)와 하위 컴포넌트, 페이지 본체가 한 파일에 섞여 있다.
파일 상단에 이미 함수 단위로 분리돼 있어(예: AssetsPage 상단 필터 계산 함수들)
이동만으로 분해 가능한 구조다.

## 분해 원칙

1. **이동만, 수정 없음**: 한 커밋에서는 코드 이동과 import 조정만 한다. 로직 변경은 별도 커밋.
2. **순수 함수부터**: 포맷터·계산·검증 같은 순수 함수를 `utils/`·`services/`로 먼저 빼고
   단위 테스트를 붙인다. 테스트가 생긴 뒤에 컴포넌트를 나눈다.
3. **목표 크기**: 파일당 500줄 이하, 페이지 컴포넌트는 조립(레이아웃+훅 연결)만 담당.
4. **검증 게이트**: 각 단계마다 `npm run lint`, `npm run typecheck`, `npm test` 통과.
   화면이 있는 파일은 해당 화면 E2E 스모크를 먼저 추가한 뒤 분해한다.
5. **공개 API 유지**: 다른 파일이 import하는 export 이름·경로는 re-export로 유지해
   분해 커밋이 호출부를 건드리지 않게 한다.

## 파일별 분해안 (우선순위순)

### 1. AssetsPage.tsx (2,729줄) — 최우선

- `assets/utils/asset-list-filters.ts`: `countFacetActiveFilters`, `computeHasNarrowingFilters`,
  `computeAssetGridEmptyListKind`, `mergeQueryStringUpdates` 등 필터/쿼리 계산 (순수 함수, 테스트 용이)
- `assets/components/ApprovalStatusBadge.tsx`: `approvalBadgeSpec`, `ApprovalStatusBadge`
- `assets/components/AssetGrid*.tsx`: 그리드/카드/빈 상태 렌더링
- 페이지 본체: 쿼리 훅 연결과 레이아웃 조립만 남김 (목표 600줄 이하)

### 2. AssetDetailsPanel.tsx (2,204줄)

- `assets/utils/asset-schema-format.ts`: `filterResolvedSchemaFields`,
  `formatCustomMetadataCellValue` 등 스키마 필드 포맷터 (순수 함수)
- 섹션 컴포넌트(`AssetPinnedKeyInfoSection`, `ReadonlyResolvedFieldsGrid` 등)를
  `assets/components/asset-details/` 아래 파일별로 분리

### 3. LexicalPlaygroundToolbar.tsx (1,671줄)

- `rich-text/toolbar/format-commands.ts`: `formatParagraph`, `formatHeading`,
  `selectionIsInListType` 등 Lexical 명령 함수
- 색상/폰트 피커 등 툴바 하위 컨트롤을 컴포넌트 파일로 분리
- 주의: Lexical 버전 업그레이드와 겹치면 충돌이 크므로 업그레이드 일정과 조율

### 4. ContentTaxonomiesPage.tsx (1,675줄)

- `taxonomy/utils/taxonomy-tree.ts`: `collectLoadedTaxonomyNodeMap`,
  `buildTaxonomyNamePath`, 코드 정규화/검증 함수 (순수 함수)
- 트리 패널/상세 패널 컴포넌트 분리

### 5. AssetUploadWizard.tsx (1,304줄)

- `asset-upload/file-system-entries.ts`: `readAllEntries`, `fileFromEntry` 등
  FileSystemEntry 탐색 유틸
- `asset-upload/validate-picked-files.ts`: `validatePickedFiles` (순수 함수, 테스트 우선)
- 단계별 UI(`UploadStepPreview` 등) 파일 분리

### 6. 그 외 (ContentsPage, CommonCodePage, EditContentStudioPage 등)

- 같은 패턴 적용: 순수 함수 → 하위 컴포넌트 → 페이지 조립 순으로 단계 분리.
- `useContentsPageModel.ts`(897줄)는 쿼리/선택/필터 상태 훅으로 나누되,
  반환 객체 형태는 유지해 호출부 변경을 피한다.
- `content-form.ts`(730줄)는 변환 방향별(서버→폼, 폼→서버, GEO 메타)로 나누고
  기존 `contentSchema` 테스트에 변환 테스트를 추가한다.

## 일정 제안

- GEO 핵심 기능(JSON-LD·GEO 점수·AI 인용률·AI 글쓰기) 개발과 같은 파일을 건드리는
  분해는 기능 작업 뒤로 미뤄 충돌을 피한다. 자산(Assets) 계열은 GEO와 겹치지 않아 먼저 가능.
- 파일 1개당 반나절~1일, 검증 포함. 전체 17개 파일이면 약 2~3주 분량이며,
  우선순위 1~5만 해도 800줄 초과 파일의 절반이 해소된다.
