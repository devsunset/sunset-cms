# Publish 구조: 코딩 구성 페이지와 게시물 authoring

대형 사이트를 SUNSET CMS로 구축하는 경우의 공개(publish) 구조 기준이다.

## 두 가지 구성 방식

| 구분 | 홈·서브페이지 | 게시물 |
|---|---|---|
| 구성 | 개발자 코딩 구성 (`@sunset/cms-pages` 화면 템플릿) | 운영자 authoring (블록 21종) |
| 선택 | 사이트 노드 `binding_type=APP_SCREEN`, `binding_ref`=템플릿 키 | 사이트 노드 하위 콘텐츠 또는 `CMS_CONTENT` 바인딩 |
| 운영자 조정 | 노드 `binding_params`(JSON) | 템플릿 5종 + 메타데이터 |
| CSS | publish 셸 + 코딩 섹션 컴포넌트, CSS 테마 오버레이 | `cms-theme/article.css` 단일 상속, CSS 테마 오버레이 |

게시물 본문 CSS(`.sunset-article-body`)는 `frontend/packages/cms-theme/src/styles/article.css` 한 곳에서 정의하고, publish와 author 미리보기(`public-themes.css` 경유)가 같은 파일을 상속한다. 여기를 바꾸면 작성 미리보기와 공개 화면이 함께 바뀐다.

## 화면 템플릿 (binding_ref)

작성 화면의 화면 선택 목록에 그대로 노출된다.

| 키 | 용도 |
|---|---|
| `HOME_MAIN` | 홈. 히어로 문구·섹션 순서·지표·기능은 루트 노드 binding_params |
| `DEFAULT`, `MENU1`~`MENU5` | 기사 행 목록 (기본) |
| `BOARD` | 게시판형 목록 (번호·구분·제목·게시일) |
| `CARD_LIST` | 카드형 목록 (이미지·제목·요약 격자) |
| `GALLERY_LIST` | 갤러리형 목록 (이미지 격자) |
| `SECTION_HUB` | 섹션 첫 화면: 히어로 + 바로가기/기능/지표 + 최신 목록 |
| `LANDING` | 코딩 구성 랜딩 (캠페인·서비스 소개, 목록 없음) |

목록 템플릿은 페이지네이션(`?page=2`)을 지원한다.

## binding_params 키

잘못된 타입·값은 무시하고 기본값으로 표시된다.

```json
{
  "eyebrow": "Service",
  "title": "서비스",
  "subtitle": "홈 히어로 부제목 (HOME_MAIN 전용)",
  "description": "섹션 설명",
  "heroImageUrl": "/assets/{storageUuid}/hero.jpg",
  "ctaLabel": "시작하기",
  "ctaHref": "/menu3",
  "secondaryLabel": "소개",
  "secondaryHref": "/menu1",
  "listStyle": "board",
  "pageSize": 10,
  "showSearch": true,
  "sections": ["hero", "stats", "latest", "quickMenu", "features", "cta"],
  "features": [{ "title": "기능", "description": "설명", "href": "/menu3", "label": "보기" }],
  "stats": [{ "value": "5종", "label": "기본 템플릿" }],
  "quickLinks": [{ "label": "예금", "href": "/service/deposit", "description": "설명" }]
}
```

- `listStyle`: `article` | `board` | `card` | `gallery` (템플릿 키보다 우선)
- `pageSize`: 5~50
- `subtitle`: 홈(`HOME_MAIN`) 히어로 제목 아래 큰 문구. 비우면 기본 문구. 홈 히어로 제목·CTA·이미지도 같은 키(`title`·`ctaLabel`/`ctaHref`· `secondaryLabel`/`secondaryHref`·`heroImageUrl`)로 바꾸며, 하단 CTA 밴드 주 버튼도 같은 CTA를 쓴다.
- `heroImageUrl`: 자산 관리(DAM)에서 고르면 공개 경로 `/assets/{storageUuid}/{파일명}`로 저장된다(Author 프록시 경로 아님).
- `sections`: 홈 전용. `hero`, `quickMenu`, `stats`, `latest`, `features`, `cta` 중 표시할 섹션을 순서대로 나열한다.
- 링크는 내부 경로·`https://`·`mailto:`·`tel:`만 허용한다.

## author 설정 폼

사이트 노드 편집(개발 콘텐츠 노드)에서 템플릿을 선택하면 그 템플릿이 실제로 쓰는 키만 폼으로 편집한다. 홈 루트 노드(`HOME_MAIN`)도 같은 모달에서 히어로 문구·섹션 순서·기능·지표를 수정할 수 있다(slug 없음).

| 템플릿 | 폼 항목 |
|---|---|
| `HOME_MAIN` | 히어로 라벨·제목·부제목·설명·이미지(DAM 선택)·CTA, 홈 섹션 표시·순서, 기능 소개, 지표 |
| `LANDING` | 라벨·제목·설명·히어로 이미지(DAM 선택)·CTA, 바로가기, 기능, 지표 |
| `SECTION_HUB` | 위 히어로 항목 + 목록 형태·페이지당 개수·검색, 바로가기, 기능, 지표 |
| `DEFAULT`·`MENU1`~`MENU5`·`BOARD`·`CARD_LIST`·`GALLERY_LIST` | 라벨·제목·설명, 목록 형태·페이지당 개수·검색 |

- 고급(JSON) 편집으로 `binding_params` 전체를 직접 입력할 수 있고, 적용하면 폼에 반영된다. 폼이 다루지 않는 키는 보존된다.
- 저장 시 빈 값·미완성 항목(제목 없는 기능, 값만 있는 지표 등)은 정리되고, 위험 링크·범위 밖 `pageSize`·짝 없는 CTA는 저장 전에 막는다.
- 템플릿을 바꿔도 다른 템플릿 키는 지워지지 않는다.

## 메뉴 구조

- 사이트 트리(`cms_site_node`)가 메뉴의 기준이다. 루트 하위가 1단계 메뉴이며 `FOLDER` 섹션 노드도 메뉴로 쓸 수 있다.
- publish API `GET /api/content/contents/modules/tree`가 ACTIVE 노드 전체를 반환하고, 프론트가 펼침형 전체 메뉴(2~3단계)·섹션 LNB·모바일 아코디언·HTML 사이트맵(`/sitemap`)을 조립한다.
- 트리 API가 없으면 1단계 모듈 메뉴만으로 폴백한다.

## 배너·팝업 슬롯

배너 관리에서 `placementCode`를 아래 값으로 등록한다.

| placementCode | 위치·형태 |
|---|---|
| `TOP_BAR` | 헤더 위 띠배너 (첫 배너, 오늘 하루 닫기) |
| `HOME_HERO` | 홈 히어로 캐러셀 (자동 재생·일시정지·인디케이터) |
| `HOME_TOP` | 홈 상단 카드 배너 |
| `COMMON_TOP` | 모든 페이지 본문 상단 |
| `COMMON_BOTTOM` | 모든 페이지 본문 하단 |

팝업은 경로·채널(웹/모바일)·우선순위·다시 보지 않기 정책을 지원하고, 여러 개면 큐 순서로 하나씩 표시한다.

배너 개인화는 유지 범위가 정해진 기능이다. 타게팅 조건은 신규/재방문(`visitor`), 기기 구간(`device`: 모바일·태블릿·데스크톱), 노출 시간대(`hourFrom`·`hourTo`), 요일(`weekdays`)과 언어, A/B 그룹·변형·가중치까지만 지원한다. 방문자 식별은 브라우저 로컬 키 기준이며, 회원 속성·행동 이력 기반 개인화나 페이지 단위 개인화는 제공하지 않는다. 조건 판정은 공개 화면에서 수행하므로 타게팅 배너가 있어도 공개 페이지 캐시는 방문자별로 나뉘지 않는다.

## 게시물 템플릿과 레이아웃

- 템플릿 5종(기본 글·일반 페이지·공지·FAQ·가이드)은 `metadata.page.meta.contentType`으로 구분한다.
- 본문 폭은 템플릿·콘텐츠 종류와 무관하게 960px 하나로 통일한다.
- 소제목이 3개 이상인 글은 목차가 자동 생성되고, FAQ는 아코디언, 가이드는 단계 목차로 표시된다.
- 상세 하단에서 공유(링크 복사·시스템 공유)와 인쇄를 지원한다.

## CSS 테마 구조

CSS 테마는 공개 사이트의 디자인을 코드 배포 없이 교체하는 오버레이 스타일시트다. 관리자 스킨(다크·라이트·선셋 개인 설정)과는 별개이며, 공개 화면에만 적용된다.

| 구성 | 역할 |
|---|---|
| 관리자 화면 | 사이트 관리 > CSS 테마. 목록·검색, 미리보기(적용 전후 비교), 등록·수정·삭제, 적용·해제, 버전 이력·롤백, 키 목록과 작성 가이드 |
| 관리자 API | `cms-api-author`의 `/api/admin/site/css-themes`. `SITE_CSS_THEME` 권한으로 조회와 쓰기를 분리한다 |
| 저장소 | `cms_css_theme`(본문·버전·SHA-256 해시), `cms_css_theme_assignment`(범위·대상별 할당), `cms_css_theme_version`(본문 스냅샷 이력) |
| 공개 API | `cms-api-publish`의 `GET /api/publish/css-theme`(적용 테마 해석)와 `GET /api/publish/css-theme/{해시}.css`(본문) |
| 공개 화면 | publish 레이아웃이 해석된 해시 URL을 `<link id="sunset-css-theme">`로 주입하고, 화면 이동 시 경로 기준으로 다시 해석해 링크를 교체한다 |

- 적용 테마 해석 응답은 캐시하지 않아 할당 변경이 바로 반영되고, 본문은 해시 URL로 장기 캐시(`immutable`)한다. 본문이 바뀌면 해시가 바뀌므로 옛 캐시가 새 본문을 가리지 않는다.
- 적용된 테마가 없거나 해석에 실패하면 기본 디자인으로 렌더링한다. 테마 장애가 공개 화면 표시를 막지 않는다.
- 공개 화면은 백엔드가 준 `/api/publish/css-theme/{64자리 해시}.css` 형태의 URL만 허용한다. 임의의 외부 CSS 주소는 주입되지 않는다.
- 관리자 미리보기는 테마 선택자를 미리보기 영역 하위로 격리해 관리자 화면 자체의 스타일을 바꾸지 않는다.
- 샘플 테마 7종(기본, 딥 네이비 기업형, 웜 페이퍼 매거진형, 모노크롬 미니멀형, 하이 콘트라스트 접근성형, 프리미엄 금융 포털형, 디지털 뱅킹형)은 등록 상태로 제공되며, 운영자가 범위에 적용하기 전에는 공개 화면이 기본 디자인을 유지한다. 프리미엄 금융 포털형은 흰 배경·고정 헤더·탭 밑줄·대형 둥근 히어로 카드·순위 리스트로, 디지털 뱅킹형은 네이비 풀블리드 히어로·가운데 정렬 제목·해시태그 칩·원형 카테고리 아이콘·가로 캐러셀·순위 목록으로 CSS만으로 대형 금융 사이트 골격으로 바꾸는 샘플이다. 콘텐츠와 HTML은 그대로 두고 CSS만 교체해도 전혀 다른 사이트처럼 보인다.

적용 범위와 우선순위, 롤백 운영 절차는 [운영 정책](../operations/policy.md)의 "CSS 테마 운영"을, 저장 전 검증 기준은 [보안 정책](../operations/security.md)의 "CSS 테마 검증"을 참조한다.

## CSS 테마 키 계약

키 계약의 단일 기준은 `frontend/packages/cms-theme/src/css-theme-keys.ts`다. 관리자 가이드와 키 목록, 공개 화면 클래스, 샘플 테마 7종, CI 키 누락 검사(`scripts/check-css-theme-keys.mjs`)가 모두 이 목록을 기준으로 한다. 키를 추가·변경할 때는 공개 화면에 실제로 붙이고 계약과 가이드를 함께 고치며, CI 검사가 토큰 기본값·참조와 선택자 부착 누락을 막는다.

| 키 종류 | 형태 | 개수 | 용도 |
|---|---|---|---|
| 토큰 | `--sunset-*` | 32종 | 색상·반경·폰트·너비 등 디자인 토큰 |
| 블록 키 | `.sunset-block-*` | 21종 | 게시물 블록 21종 각각의 루트 |
| 영역 키 | `.sunset-region-*` | 21종 | 헤더·푸터·메뉴·본문 등 레이아웃 구역 |
| 화면 키 | `.sunset-screen-*` | 12종 | 홈·목록·게시물 등 페이지 종류 루트 |

### 토큰 (`--sunset-*`)

`:root`에 선언한다. 바꾸지 않은 토큰은 기본값이 그대로 적용되므로 바꾸고 싶은 키만 선언하면 된다. 공개 화면의 내부 토큰(`--background` 등)이 `--sunset-*`를 참조하므로 테마가 `--sunset-*`만 바꿔도 전체가 바뀐다.

```css
:root {
  --sunset-amber: 221 83% 53%;
  --sunset-primary: 221 83% 45%;
  --sunset-radius: 0.75rem;
}
```

- 색상 토큰은 `#hex`가 아니라 HSL 삼중값(예: `32 92% 50%`)으로 쓴다. 화면 코드는 `hsl(var(--sunset-amber))` 형태로 읽는다.
- `--sunset-radius`, `--sunset-content-width`, `--sunset-article-width`는 길이 값이고, `--sunset-font-sans`는 폰트 목록 값이다.
- 토큰 그룹은 기본 표면, 강조·버튼, 보조·경계, 브랜드, 게시물 본문, 타이포·너비로 나뉜다. 전체 키와 기본값은 관리자 화면의 키 목록에서 확인한다.

### 블록 키 (`.sunset-block-*`)

블록 21종 루트에 `sunset-block-{종류}` 클래스와 `data-sunset-block="{TYPE}"` 속성이 붙는다. 예를 들어 카드 블록은 `.sunset-block-card`, 아코디언은 `.sunset-block-accordion`, 2단 레이아웃은 `.sunset-block-layout-row`다. 블록 종류별 세부 스타일은 이 루트 하위 선택자로 지정한다. 빠른 메뉴(`.sunset-block-quick-links`), 지표 카드(`.sunset-block-stats`), 공지 목록(`.sunset-block-notice-list`), 타이틀 배너(`.sunset-block-title-banner`)도 같은 규칙을 따른다. 게시물 제목 영역은 큰 배너 모양 타이틀 컴포넌트이며 `.sunset-region-article-header` 키로 테마마다 배너 색과 모양을 바꾼다.

### 영역 키 (`.sunset-region-*`)

헤더(`.sunset-region-header`), 유틸리티 바(`.sunset-region-utility`), 마스헤드(`.sunset-region-masthead`), 주 메뉴(`.sunset-region-gnb`), 전체 메뉴 패널(`.sunset-region-megamenu`), 하위 메뉴(`.sunset-region-lnb`), 본문(`.sunset-region-main`), 게시물(`.sunset-region-article`), 게시물 타이틀 배너(`.sunset-region-article-header`), 배너(`.sunset-region-banner`), 팝업(`.sunset-region-popup`), 히어로(`.sunset-region-hero`), 최신 소식 패널(`.sunset-region-notice-panel`), 빠른 메뉴(`.sunset-region-quick-menu`), 지표 밴드(`.sunset-region-stat-band`), 최신 콘텐츠(`.sunset-region-latest`), 기능 소개(`.sunset-region-features`), 섹션 제목(`.sunset-region-section-header`), CTA 밴드(`.sunset-region-cta-band`), 브레드크럼(`.sunset-region-breadcrumb`), 푸터(`.sunset-region-footer`) 구역의 루트 클래스다.

### 화면 키 (`.sunset-screen-*`)

홈(`.sunset-screen-home`), 목록(`.sunset-screen-list`), 게시판(`.sunset-screen-board`), 카드 목록(`.sunset-screen-card-list`), 갤러리 목록(`.sunset-screen-gallery-list`), 섹션 허브(`.sunset-screen-section-hub`), 랜딩(`.sunset-screen-landing`), 게시물 상세(`.sunset-screen-article`), 검색(`.sunset-screen-search`), 사이트맵(`.sunset-screen-sitemap`), 찾을 수 없음(`.sunset-screen-not-found`), 오류(`.sunset-screen-error`) 화면의 루트 클래스다. 화면 키와 블록·영역 키를 조합하면 같은 블록을 화면별로 다르게 꾸밀 수 있다.

```css
.sunset-region-header {
  background: hsl(var(--sunset-ink));
}

.sunset-block-card {
  border: 1px solid hsl(var(--sunset-border));
  border-radius: var(--sunset-radius);
}

.sunset-screen-home .sunset-block-cta {
  background: hsl(var(--sunset-paper));
}
```

계약에 없는 `--sunset-*` 변수나 `sunset-*` 클래스는 공개 화면에 반영되지 않는다. 관리자 화면이 저장 전에 알 수 없는 키를 경고하므로 경고를 확인하고 저장한다.
