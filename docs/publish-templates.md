# Publish 구조: 코딩 구성 페이지와 게시물 authoring

대형 사이트(KB생각·SOL 같은 AEM/자체 CMS 수준)를 SUNSET CMS로 구축할 때의
공개(publish) 구조 기준이다.

## 두 가지 구성 방식

| 구분 | 홈·서브페이지 | 게시물 |
|---|---|---|
| 구성 | 개발자 코딩 구성 (`@sunset/cms-pages` 화면 템플릿) | 운영자 authoring (블록 17종) |
| 선택 | 사이트 노드 `binding_type=APP_SCREEN`, `binding_ref`=템플릿 키 | 사이트 노드 하위 콘텐츠 또는 `CMS_CONTENT` 바인딩 |
| 운영자 조정 | 노드 `binding_params`(JSON) | 템플릿 5종 + 메타데이터 |
| CSS | publish 셸 + 코딩 섹션 컴포넌트 | `cms-theme/article.css` 단일 상속 |

게시물 본문 CSS(`.sunset-article-body`)는
`frontend/packages/cms-theme/src/styles/article.css` 한 곳에서 정의하고,
publish와 author 미리보기(`public-themes.css` 경유)가 같은 파일을 상속한다.
여기를 바꾸면 작성 미리보기와 공개 화면이 함께 바뀐다.

## 화면 템플릿 (binding_ref)

작성 화면의 화면 선택 목록에 그대로 노출된다.

| 키 | 용도 |
|---|---|
| `HOME_MAIN` | 홈. 섹션 순서·지표·기능은 루트 노드 binding_params |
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
  "description": "섹션 설명",
  "heroImageUrl": "/seed/hero.jpg",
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
- `sections`: 홈 전용. `hero`, `quickMenu`, `stats`, `latest`, `features`, `cta`
  중 표시할 섹션을 순서대로 나열한다.
- 링크는 내부 경로·`https://`·`mailto:`·`tel:`만 허용한다.

## 메뉴 구조

- 사이트 트리(`cms_site_node`)가 메뉴의 기준이다. 루트 하위가 1단계 메뉴이며
  `FOLDER` 섹션 노드도 메뉴로 쓸 수 있다.
- publish API `GET /api/content/contents/modules/tree`가 ACTIVE 노드 전체를
  반환하고, 프론트가 메가메뉴(2~3단계)·섹션 LNB·모바일 아코디언·푸터
  사이트맵·HTML 사이트맵(`/sitemap`)을 조립한다.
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

팝업은 경로·채널(웹/모바일)·우선순위·다시 보지 않기 정책을 지원하고,
여러 개면 큐 순서로 하나씩 표시한다.

## 게시물 템플릿과 레이아웃

- 템플릿 5종(기본 글·일반 페이지·공지·FAQ·가이드)은
  `metadata.page.meta.contentType`으로 구분한다.
- 본문 폭은 `metadata.page.meta.layout`(`narrow`|`wide`|`full`)이 우선하고,
  없으면 일반 페이지(PAGE)는 와이드, 나머지는 기사 폭이다.
- 소제목이 3개 이상인 글은 목차가 자동 생성되고, FAQ는 아코디언,
  가이드는 단계 목차로 표시된다.
- 상세 하단에서 공유(링크 복사·시스템 공유)와 인쇄를 지원한다.
