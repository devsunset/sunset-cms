/**
 * 공개 화면 CSS 테마 키 계약(단일 기준).
 *
 * 관리자 가이드(css-theme-keys/css-theme-guide), 공개 화면 클래스,
 * 샘플 테마, CI 키 누락 검사(scripts/check-css-theme-keys.mjs)가 모두
 * 이 목록을 기준으로 한다. 키를 추가·변경하면 공개 화면에 실제로
 * 붙이고 이 목록과 가이드를 함께 고쳐야 하며, CI 검사가 누락을 막는다.
 *
 * - 토큰: `:root { --sunset-background: 0 0% 100%; }` (HSL 삼중값,
 *   --sunset-radius/너비/폰트만 길이·폰트 값). 공개 화면의 기존
 *   --background 등 내부 토큰은 --sunset-*를 참조하므로 테마가
 *   --sunset-*만 바꿔도 전체가 바뀐다.
 * - 블록: 블록 21종 루트에 `sunset-block-{종류}` 클래스와
 *   `data-sunset-block="{TYPE}"` 속성이 붙는다.
 * - 영역/화면: 레이아웃 구역과 페이지 종류 루트 클래스다.
 */

export type CssThemeTokenDef = Readonly<{
  key: string;
  label: string;
  group: string;
  defaultValue: string;
  description: string;
}>;

export type CssThemeSelectorDef = Readonly<{
  selector: string;
  label: string;
  description: string;
}>;

export const CSS_THEME_TOKEN_DEFS: readonly CssThemeTokenDef[] = [
  {
    key: '--sunset-background',
    label: '페이지 배경',
    group: '기본 표면',
    defaultValue: '0 0% 100%',
    description: '공개 사이트 전체 배경색',
  },
  {
    key: '--sunset-foreground',
    label: '기본 글자',
    group: '기본 표면',
    defaultValue: '222 38% 13%',
    description: '본문 기본 글자색',
  },
  {
    key: '--sunset-card',
    label: '카드 배경',
    group: '기본 표면',
    defaultValue: '0 0% 100%',
    description: '카드·패널 배경색',
  },
  {
    key: '--sunset-card-foreground',
    label: '카드 글자',
    group: '기본 표면',
    defaultValue: '222 38% 13%',
    description: '카드 안 글자색',
  },
  {
    key: '--sunset-popover',
    label: '팝오버 배경',
    group: '기본 표면',
    defaultValue: '0 0% 100%',
    description: '드롭다운·팝업 배경색',
  },
  {
    key: '--sunset-popover-foreground',
    label: '팝오버 글자',
    group: '기본 표면',
    defaultValue: '222 38% 13%',
    description: '드롭다운·팝업 글자색',
  },
  {
    key: '--sunset-primary',
    label: '주요 버튼 배경',
    group: '강조·버튼',
    defaultValue: '26 90% 37%',
    description: '주요 버튼·활성 상태·링크 강조색',
  },
  {
    key: '--sunset-primary-foreground',
    label: '주요 버튼 글자',
    group: '강조·버튼',
    defaultValue: '0 0% 100%',
    description: '주요 버튼 위 글자색',
  },
  {
    key: '--sunset-secondary',
    label: '보조 버튼 배경',
    group: '강조·버튼',
    defaultValue: '220 14% 96%',
    description: '보조 버튼·칩 배경색',
  },
  {
    key: '--sunset-secondary-foreground',
    label: '보조 버튼 글자',
    group: '강조·버튼',
    defaultValue: '222 32% 20%',
    description: '보조 버튼 위 글자색',
  },
  {
    key: '--sunset-accent',
    label: '호버 배경',
    group: '강조·버튼',
    defaultValue: '220 14% 96%',
    description: '메뉴·목록 호버 배경색',
  },
  {
    key: '--sunset-accent-foreground',
    label: '호버 글자',
    group: '강조·버튼',
    defaultValue: '222 32% 20%',
    description: '호버 상태 글자색',
  },
  {
    key: '--sunset-destructive',
    label: '위험·삭제',
    group: '강조·버튼',
    defaultValue: '4 58% 44%',
    description: '삭제·오류 표시 색',
  },
  {
    key: '--sunset-destructive-foreground',
    label: '위험 버튼 글자',
    group: '강조·버튼',
    defaultValue: '0 0% 100%',
    description: '위험 버튼 위 글자색',
  },
  {
    key: '--sunset-muted',
    label: '연한 배경',
    group: '보조·경계',
    defaultValue: '220 14% 96%',
    description: '연한 구역 배경색',
  },
  {
    key: '--sunset-muted-foreground',
    label: '보조 글자',
    group: '보조·경계',
    defaultValue: '220 10% 42%',
    description: '설명·날짜 등 보조 글자색',
  },
  {
    key: '--sunset-border',
    label: '경계선',
    group: '보조·경계',
    defaultValue: '220 13% 88%',
    description: '카드·표 경계선 색',
  },
  {
    key: '--sunset-input',
    label: '입력 경계선',
    group: '보조·경계',
    defaultValue: '220 13% 82%',
    description: '입력 상자 경계선 색',
  },
  {
    key: '--sunset-ring',
    label: '포커스 링',
    group: '보조·경계',
    defaultValue: '32 92% 45%',
    description: '키보드 포커스 표시 색',
  },
  {
    key: '--sunset-radius',
    label: '모서리 반경',
    group: '보조·경계',
    defaultValue: '0.5rem',
    description: '카드·버튼 모서리 둥글기(길이 값)',
  },
  {
    key: '--sunset-ink',
    label: '브랜드 잉크',
    group: '브랜드',
    defaultValue: '222 42% 11%',
    description: '헤더·푸터·배너 골격 색',
  },
  {
    key: '--sunset-ink-2',
    label: '브랜드 잉크 보조',
    group: '브랜드',
    defaultValue: '220 36% 16%',
    description: '히어로·지표 밴드 그라데이션 보조 골격 색',
  },
  {
    key: '--sunset-amber',
    label: '브랜드 앰버',
    group: '브랜드',
    defaultValue: '36 96% 48%',
    description: '로고·활성 표시 강조색',
  },
  {
    key: '--sunset-coral',
    label: '브랜드 코랄',
    group: '브랜드',
    defaultValue: '36 96% 48%',
    description: '보조 강조색',
  },
  {
    key: '--sunset-paper',
    label: '브랜드 종이',
    group: '브랜드',
    defaultValue: '0 0% 100%',
    description: '따뜻한 연한 배경색',
  },
  {
    key: '--sunset-shadow',
    label: '그림자 색',
    group: '브랜드',
    defaultValue: '222 30% 15%',
    description: '카드 그림자 기준 색',
  },
  {
    key: '--sunset-article-link',
    label: '본문 링크',
    group: '게시물 본문',
    defaultValue: '26 90% 37%',
    description: '게시물 본문 링크 색',
  },
  {
    key: '--sunset-article-accent',
    label: '본문 강조',
    group: '게시물 본문',
    defaultValue: '36 96% 48%',
    description: '게시물 라벨·강조 색',
  },
  {
    key: '--sunset-article-ink',
    label: '본문 제목',
    group: '게시물 본문',
    defaultValue: '222 42% 11%',
    description: '게시물 제목 글자색',
  },
  {
    key: '--sunset-font-sans',
    label: '기본 폰트',
    group: '타이포·너비',
    defaultValue:
      "'Pretendard Variable', Pretendard, -apple-system, 'Apple SD Gothic Neo', 'Malgun Gothic', sans-serif",
    description: '공개 화면 기본 글꼴(폰트 목록 값)',
  },
  {
    key: '--sunset-content-width',
    label: '콘텐츠 너비',
    group: '타이포·너비',
    defaultValue: '1240px',
    description: '헤더·본문 셸 최대 너비(길이 값)',
  },
  {
    key: '--sunset-article-width',
    label: '게시물 너비',
    group: '타이포·너비',
    defaultValue: '960px',
    description: '게시물 본문 최대 너비(길이 값)',
  },
];

/** 콘텐츠 블록 21종(cms-blocks 레지스트리 기준). 루트 클래스 + data-sunset-block. */
export const CSS_THEME_BLOCK_SELECTORS: readonly CssThemeSelectorDef[] = [
  {
    selector: '.sunset-block-heading',
    label: '제목',
    description: 'HEADING 블록',
  },
  {
    selector: '.sunset-block-rich-text',
    label: '본문 텍스트',
    description: 'RICH_TEXT 블록',
  },
  {
    selector: '.sunset-block-image',
    label: '이미지',
    description: 'IMAGE 블록',
  },
  {
    selector: '.sunset-block-gallery',
    label: '갤러리',
    description: 'GALLERY 블록',
  },
  {
    selector: '.sunset-block-video',
    label: '동영상',
    description: 'VIDEO 블록',
  },
  { selector: '.sunset-block-table', label: '표', description: 'TABLE 블록' },
  { selector: '.sunset-block-list', label: '목록', description: 'LIST 블록' },
  {
    selector: '.sunset-block-quote',
    label: '인용구',
    description: 'QUOTE 블록',
  },
  { selector: '.sunset-block-cta', label: '버튼/CTA', description: 'CTA 블록' },
  { selector: '.sunset-block-card', label: '카드', description: 'CARD 블록' },
  {
    selector: '.sunset-block-accordion',
    label: '아코디언(FAQ)',
    description: 'ACCORDION 블록',
  },
  { selector: '.sunset-block-tabs', label: '탭', description: 'TABS 블록' },
  {
    selector: '.sunset-block-divider',
    label: '구분선',
    description: 'DIVIDER 블록',
  },
  { selector: '.sunset-block-code', label: '코드', description: 'CODE 블록' },
  {
    selector: '.sunset-block-file-download',
    label: '파일 다운로드',
    description: 'FILE_DOWNLOAD 블록',
  },
  {
    selector: '.sunset-block-banner',
    label: '배너',
    description: 'BANNER 블록',
  },
  {
    selector: '.sunset-block-quick-links',
    label: '빠른 메뉴',
    description: 'QUICK_LINKS 블록',
  },
  {
    selector: '.sunset-block-stats',
    label: '지표 카드',
    description: 'STATS 블록',
  },
  {
    selector: '.sunset-block-notice-list',
    label: '공지 목록',
    description: 'NOTICE_LIST 블록',
  },
  {
    selector: '.sunset-block-title-banner',
    label: '타이틀 배너',
    description: 'TITLE_BANNER 블록(큰 배너 모양 제목)',
  },
  {
    selector: '.sunset-block-layout-row',
    label: '2단 레이아웃',
    description: 'LAYOUT_ROW 블록',
  },
];

/** 공개 사이트 영역(레이아웃 구역). */
export const CSS_THEME_REGION_SELECTORS: readonly CssThemeSelectorDef[] = [
  {
    selector: '.sunset-region-header',
    label: '헤더',
    description: '로고·상단 바 전체',
  },
  {
    selector: '.sunset-region-footer',
    label: '푸터',
    description: '하단 정보 영역',
  },
  {
    selector: '.sunset-region-gnb',
    label: '주 메뉴(GNB)',
    description: '헤더 주 메뉴 목록',
  },
  {
    selector: '.sunset-region-lnb',
    label: '하위 메뉴(LNB)',
    description: '메가메뉴·모바일 하위 메뉴 목록',
  },
  {
    selector: '.sunset-region-main',
    label: '본문 영역',
    description: '페이지 본문 컨테이너(main)',
  },
  {
    selector: '.sunset-region-article',
    label: '게시물 영역',
    description: '게시물 제목·본문 article',
  },
  {
    selector: '.sunset-region-article-header',
    label: '게시물 타이틀 배너',
    description: '게시물 제목·리드 문구가 들어가는 큰 배너 영역',
  },
  {
    selector: '.sunset-region-banner',
    label: '배너 영역',
    description: '상단·공통·홈 배너 슬롯',
  },
  {
    selector: '.sunset-region-popup',
    label: '팝업',
    description: '공개 사이트 팝업 다이얼로그',
  },
  {
    selector: '.sunset-region-hero',
    label: '히어로',
    description: '메인·랜딩 상단 소개 구역',
  },
  {
    selector: '.sunset-region-breadcrumb',
    label: '브레드크럼',
    description: '현재 위치 경로 표시',
  },
  {
    selector: '.sunset-region-utility',
    label: '유틸리티 바',
    description: '헤더 최상단 보조 링크·언어 바',
  },
  {
    selector: '.sunset-region-masthead',
    label: '마스헤드',
    description: '로고·검색이 있는 헤더 본행',
  },
  {
    selector: '.sunset-region-megamenu',
    label: '메가메뉴',
    description: 'GNB 호버 시 펼쳐지는 전체 메뉴 패널',
  },
  {
    selector: '.sunset-region-notice-panel',
    label: '최신 소식 패널',
    description: '히어로 옆 최신 소식·공지 패널',
  },
  {
    selector: '.sunset-region-quick-menu',
    label: '빠른 메뉴 영역',
    description: '홈·랜딩의 빠른 메뉴(바로가기) 섹션',
  },
  {
    selector: '.sunset-region-latest',
    label: '최신 콘텐츠 영역',
    description: '홈 최신 콘텐츠 목록 섹션',
  },
  {
    selector: '.sunset-region-features',
    label: '기능 소개 영역',
    description: '홈·랜딩 기능 카드 섹션',
  },
  {
    selector: '.sunset-region-stat-band',
    label: '지표 밴드',
    description: '코딩 구성 주요 지표 섹션',
  },
  {
    selector: '.sunset-region-cta-band',
    label: 'CTA 밴드',
    description: '홈·랜딩 하단 행동 유도 섹션',
  },
  {
    selector: '.sunset-region-section-header',
    label: '섹션 제목',
    description: '홈·랜딩 섹션 제목·설명·전체 보기 행',
  },
];

/** 공개 사이트 화면(페이지 종류). */
export const CSS_THEME_SCREEN_SELECTORS: readonly CssThemeSelectorDef[] = [
  {
    selector: '.sunset-screen-home',
    label: '메인(홈)',
    description: '홈 화면 루트',
  },
  {
    selector: '.sunset-screen-list',
    label: '목록',
    description: '기사 행 목록 화면',
  },
  {
    selector: '.sunset-screen-board',
    label: '게시판 목록',
    description: 'BOARD 목록 화면',
  },
  {
    selector: '.sunset-screen-card-list',
    label: '카드 목록',
    description: 'CARD_LIST 목록 화면',
  },
  {
    selector: '.sunset-screen-gallery-list',
    label: '갤러리 목록',
    description: 'GALLERY_LIST 목록 화면',
  },
  {
    selector: '.sunset-screen-section-hub',
    label: '섹션 허브',
    description: 'SECTION_HUB 화면',
  },
  {
    selector: '.sunset-screen-landing',
    label: '랜딩',
    description: 'LANDING 화면',
  },
  {
    selector: '.sunset-screen-article',
    label: '게시물 상세',
    description: '게시물 본문 화면',
  },
  {
    selector: '.sunset-screen-search',
    label: '검색',
    description: '검색 결과 화면',
  },
  {
    selector: '.sunset-screen-sitemap',
    label: '사이트맵',
    description: '사이트맵 화면',
  },
  {
    selector: '.sunset-screen-not-found',
    label: '404(없는 페이지)',
    description: '페이지를 찾을 수 없음 화면',
  },
  {
    selector: '.sunset-screen-error',
    label: '오류 화면',
    description: '일시적 오류 화면',
  },
];

/** 블록 타입(HEADING 등)을 루트 클래스 이름으로 바꾼다. */
export function sunsetBlockClassName(blockType: string): string {
  return `sunset-block-${blockType.trim().toLowerCase().replaceAll('_', '-')}`;
}
