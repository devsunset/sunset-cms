/**
 * 공개 사이트 다국어(언어 전환) 기준.
 *
 * - 지원 언어는 한국어(ko, 기본)와 영어(en)다. 언어를 늘릴 때는 이 목록과
 *   CHROME_STRINGS, 메뉴 name_i18n, 배너 locale을 함께 늘린다.
 * - 선택 언어는 쿠키(sunset-locale)에 저장하고, 쿠키가 없으면 브라우저
 *   Accept-Language의 첫 언어로 판단한다.
 * - 메뉴 이름은 사이트 노드 name_i18n, 배너는 locale 컬럼으로 언어별 표시를
 *   나누고, 게시물(콘텐츠)은 metadata.page.meta.language와
 *   metadata.page.i18n.alternate(hreflang·href)로 언어본을 연결한다.
 */
import { withPublicPathSuffix } from '@sunset/cms-pages';

export const SUPPORTED_LOCALES = ['ko', 'en'] as const;
export type SiteLocale = (typeof SUPPORTED_LOCALES)[number];
export const DEFAULT_LOCALE: SiteLocale = 'ko';
export const LOCALE_COOKIE = 'sunset-locale';

export const LOCALE_LABELS: Record<SiteLocale, string> = {
  ko: '한국어',
  en: 'English',
};

/** URL 첫 구간이 지원 언어 접두사(/ko·/en)면 그 언어를 돌려준다. */
export function localeFromPathname(pathname: string): SiteLocale | null {
  const first = pathname.split('/').filter(Boolean)[0];
  return isSiteLocale(first) ? first : null;
}

/** 언어 접두사를 뺀 내부 경로. 접두사가 없으면 그대로 돌려준다. */
export function stripLocalePrefix(pathname: string): string {
  if (!localeFromPathname(pathname)) return pathname || '/';
  return pathname.replace(/^\/(?:ko|en)(?=\/|$)/, '') || '/';
}

/**
 * 내부 링크는 슬러그 기반 URL을 유지한다(언어 접두사 없음).
 * 표시 언어는 KO/EN 버튼 선택(쿠키)이 결정하므로, 링크에 접두사가
 * 섞여 있으면 떼어 내고 그 외 경로는 그대로 돌려준다.
 */
export function localizedHref(href: string, _locale: SiteLocale): string {
  if (!href.startsWith('/') || href.startsWith('//')) return href;
  const tailIndex = href.search(/[?#]/);
  const rawPath = tailIndex >= 0 ? href.slice(0, tailIndex) : href;
  const suffix = tailIndex >= 0 ? href.slice(tailIndex) : '';
  const path = stripLocalePrefix(rawPath);
  // 내부 페이지 링크는 공개 URL 규칙(.html 접미사)에 맞춘다.
  // 자산·API·파일(확장자 있는 경로)과 루트는 그대로 둔다.
  const lastSegment = path.slice(path.lastIndexOf('/') + 1);
  const isPageLink =
    path !== '/' &&
    !path.startsWith('/assets/') &&
    !path.startsWith('/asset/') &&
    !path.startsWith('/api/') &&
    !path.startsWith('/seed/') &&
    !lastSegment.includes('.');
  return `${isPageLink ? withPublicPathSuffix(path) : path}${suffix}`;
}

/** 언어 전환 목적지: 슬러그 URL·쿼리·해시를 그대로 유지한다. */
export function languageSwitchHref(
  pathname: string,
  search: string,
  hash: string,
  _next: SiteLocale,
): string {
  return `${stripLocalePrefix(pathname || '/')}${search}${hash}`;
}

export function isSiteLocale(
  value: string | null | undefined,
): value is SiteLocale {
  return (
    value != null && (SUPPORTED_LOCALES as readonly string[]).includes(value)
  );
}

/** 'en-US'·'EN' 등을 지원 언어 코드로 정규화한다. 지원하지 않으면 null. */
export function normalizeSiteLocale(
  value: string | null | undefined,
): SiteLocale | null {
  if (!value) return null;
  const primary = value.trim().toLowerCase().split('-')[0];
  return isSiteLocale(primary) ? primary : null;
}

/**
 * 표시 언어 결정: 쿠키(사용자 선택) → Accept-Language 첫 지원 언어 → 기본(ko).
 * Accept-Language는 품질값(q) 순서를 존중한다.
 */
export function resolveSiteLocale(
  cookieValue: string | null | undefined,
  acceptLanguage: string | null | undefined,
): SiteLocale {
  const fromCookie = normalizeSiteLocale(cookieValue);
  if (fromCookie) return fromCookie;
  if (acceptLanguage) {
    const candidates = acceptLanguage
      .split(',')
      .map((part) => {
        const [tag, ...params] = part.trim().split(';');
        const q = params
          .map((p) => p.trim())
          .find((p) => p.startsWith('q='))
          ?.slice(2);
        return { tag: tag.trim(), quality: q ? Number(q) || 0 : 1 };
      })
      .filter((c) => c.tag.length > 0 && c.quality > 0)
      .sort((a, b) => b.quality - a.quality);
    for (const candidate of candidates) {
      const locale = normalizeSiteLocale(candidate.tag);
      if (locale) return locale;
    }
  }
  return DEFAULT_LOCALE;
}

/** 헤더·푸터 등 사이트 크롬 문구. 콘텐츠 본문은 언어별 콘텐츠가 담당한다. */
export const CHROME_STRINGS = {
  ko: {
    allContents: '전체 콘텐츠',
    search: '통합검색',
    sitemap: '사이트맵',
    utilityNav: '보조 메뉴',
    mainNav: '주 메뉴',
    homeAria: 'SUNSET CMS 홈으로 이동',
    searchPlaceholder: '무엇을 찾으세요?',
    searchButton: '검색',
    allMenu: '전체 메뉴',
    allMenuOpen: '전체 메뉴 열기',
    viewAll: (name: string) => `${name} 전체 보기`,
    viewSectionAll: (name: string) => `${name} 전체`,
    sectionNav: (name: string) => `${name} 하위 메뉴`,
    home: '홈',
    skipToContent: '본문으로 바로가기',
    footerShortcutNav: '푸터 바로가기',
    footerIntro:
      '작성, 결재, 발행, 검색·AI 노출까지 콘텐츠 운영의 전 과정을 하나의 흐름으로 관리합니다.',
    copyrightNote: '게시된 콘텐츠의 저작권은 각 작성자와 운영 주체에 있습니다.',
    languageNav: '언어 선택',
    bannerRegion: '배너',
    heroBannerRegion: '주요 배너',
    bannerMore: '자세히 보기',
    bannerLink: '배너 링크',
    topBannerClose: '띠배너 닫기 (오늘 하루 보지 않기)',
    carouselSelect: '배너 선택',
    carouselItem: (index: number, title: string) =>
      `${index}번째 배너: ${title}`,
    carouselPlay: '배너 자동 재생',
    carouselPause: '배너 자동 재생 일시정지',
    carouselPrev: '이전 배너',
    carouselNext: '다음 배너',
    play: '재생',
    pause: '일시정지',
    privacyPolicy: '개인정보 처리방침',
    consentWithdraw: '쿠키·개인정보 동의 철회',
  },
  en: {
    allContents: 'All contents',
    search: 'Search',
    sitemap: 'Sitemap',
    utilityNav: 'Utility menu',
    mainNav: 'Main menu',
    homeAria: 'Go to SUNSET CMS home',
    searchPlaceholder: 'What are you looking for?',
    searchButton: 'Search',
    allMenu: 'All menus',
    allMenuOpen: 'Open all menus',
    viewAll: (name: string) => `View all ${name}`,
    viewSectionAll: (name: string) => `All ${name}`,
    sectionNav: (name: string) => `${name} sub menu`,
    home: 'Home',
    skipToContent: 'Skip to content',
    footerShortcutNav: 'Footer shortcuts',
    footerIntro:
      'Manage the whole content workflow in one flow: authoring, approval, publishing, and search/AI visibility.',
    copyrightNote:
      'Published content belongs to its authors and the site operator.',
    languageNav: 'Language',
    bannerRegion: 'Banner',
    heroBannerRegion: 'Featured banners',
    bannerMore: 'Learn more',
    bannerLink: 'Banner link',
    topBannerClose: 'Close banner (hide for today)',
    carouselSelect: 'Choose banner',
    carouselItem: (index: number, title: string) => `Banner ${index}: ${title}`,
    carouselPlay: 'Play banners automatically',
    carouselPause: 'Pause banner autoplay',
    carouselPrev: 'Previous banner',
    carouselNext: 'Next banner',
    play: 'Play',
    pause: 'Pause',
    privacyPolicy: 'Privacy policy',
    consentWithdraw: 'Withdraw cookie consent',
  },
} as const;

export type ChromeStrings = (typeof CHROME_STRINGS)[SiteLocale];

export function chromeStrings(locale: SiteLocale): ChromeStrings {
  return locale === 'en' ? CHROME_STRINGS.en : CHROME_STRINGS.ko;
}

export function localeLabel(locale: SiteLocale): string {
  return locale === 'en' ? LOCALE_LABELS.en : LOCALE_LABELS.ko;
}

/** 클라이언트 컴포넌트용: 쿠키(버튼 선택) → 기본(ko) 순으로 읽는다. */
export function clientSiteLocale(): SiteLocale {
  if (typeof document === 'undefined') return DEFAULT_LOCALE;
  const match = document.cookie.match(
    new RegExp(`(?:^|;\\s*)${LOCALE_COOKIE}=([^;]+)`),
  );
  return normalizeSiteLocale(match?.[1]) ?? DEFAULT_LOCALE;
}

/** 홈·목록·검색·상세·사이트맵·팝업 등 본문 화면 문구. */
export const PAGE_STRINGS = {
  ko: {
    breadcrumb: '현재 위치',
    homeIntro: '최신 게시 콘텐츠를 확인하세요.',
    latestContents: '최신 콘텐츠',
    viewAll: '전체 보기',
    noContents: '게시된 콘텐츠가 없습니다.',
    contentsIntro: '게시된 모든 안내와 공지를 최신순으로 확인하세요.',
    categoryNav: '카테고리',
    totalCount: (total: number) => `전체 ${total}건`,
    contentNotFound: '콘텐츠를 찾을 수 없습니다.',
    backToList: '목록으로 돌아가기',
    backToHome: '홈으로 돌아가기',
    searchIntro: '게시된 모든 안내와 공지를 제목과 본문으로 한 번에 찾으세요.',
    searchPlaceholder: '예: 처음 시작하기, 템플릿, 발행 절차',
    searchClear: '검색어 지우기',
    searchKeyword: '검색어',
    searching: '검색 중',
    searchGuide: '검색 안내',
    suggestedSearches: '추천 검색어',
    suggestedTerms: [
      '처음 시작하기',
      '템플릿',
      '발행 절차',
      '공지사항',
      'GEO 점수',
    ],
    searchGuideText:
      '찾으시는 안내의 핵심 단어를 입력해 보세요. 예를 들어 가이드 제목, 템플릿 이름, 공지 주제를 입력하면 관련 콘텐츠를 찾아드립니다.',
    recentSearches: '최근 검색어',
    clearAll: '전체 삭제',
    searchFallbackPrefix: '무엇을 찾을지 정하지 못했다면',
    searchFallbackSuffix: '에서 최신 글을 먼저 살펴보세요.',
    searchResults: '검색 결과',
    resultCount: (total: number) => `${total}건`,
    untitled: '(제목 없음)',
    loadingMore: '불러오는 중...',
    loadMore: '더 보기',
    noSearchResults: (q: string) => `"${q}"에 대한 검색 결과가 없습니다.`,
    noSearchResultsHint: '검색어를 줄이거나 다른 표현으로 다시 검색해 보세요.',
    viewAllContents: '전체 콘텐츠 보기',
    sitemapIntro: '공개 사이트의 전체 메뉴를 한눈에 확인하세요.',
    shortcutNav: '바로가기',
    xmlSitemap: 'XML 사이트맵',
    popupClose: '팝업 닫기',
    articleNav: '글 이동',
    previousArticle: '이전 글',
    nextArticle: '다음 글',
    otherLanguages: '다른 언어로 보기',
    close: '닫기',
    cssPreviewing: 'CSS 테마 미리보기 중',
    cssPreviewStop: '미리보기 해제',
  },
  en: {
    breadcrumb: 'Breadcrumb',
    homeIntro: 'See the latest published contents.',
    latestContents: 'Latest contents',
    viewAll: 'View all',
    noContents: 'No published contents yet.',
    contentsIntro: 'Browse all published guides and notices, newest first.',
    categoryNav: 'Categories',
    totalCount: (total: number) => `${total} total`,
    contentNotFound: 'Content not found.',
    backToList: 'Back to list',
    backToHome: 'Back to home',
    searchIntro: 'Search all published guides and notices by title and body.',
    searchPlaceholder: 'e.g. getting started, template, publishing',
    searchClear: 'Clear search term',
    searchKeyword: 'Search term',
    searching: 'Searching',
    searchGuide: 'Search guide',
    suggestedSearches: 'Suggested searches',
    suggestedTerms: [
      'getting started',
      'template',
      'publishing',
      'notice',
      'GEO score',
    ],
    searchGuideText:
      'Enter a keyword from the guide you are looking for, such as a guide title, template name, or notice topic.',
    recentSearches: 'Recent searches',
    clearAll: 'Clear all',
    searchFallbackPrefix:
      'Not sure what to look for? Start with the latest posts in',
    searchFallbackSuffix: '.',
    searchResults: 'Search results',
    resultCount: (total: number) => `${total} results`,
    untitled: '(Untitled)',
    loadingMore: 'Loading...',
    loadMore: 'Load more',
    noSearchResults: (q: string) => `No results for "${q}".`,
    noSearchResultsHint: 'Try a shorter term or different wording.',
    viewAllContents: 'View all contents',
    sitemapIntro: 'See the whole public site menu at a glance.',
    shortcutNav: 'Shortcuts',
    xmlSitemap: 'XML sitemap',
    popupClose: 'Close popup',
    articleNav: 'Article navigation',
    previousArticle: 'Previous article',
    nextArticle: 'Next article',
    otherLanguages: 'View in another language',
    close: 'Close',
    cssPreviewing: 'Previewing CSS theme',
    cssPreviewStop: 'Exit preview',
  },
} as const;

export type PageStrings = (typeof PAGE_STRINGS)[SiteLocale];

export function pageStrings(locale: SiteLocale): PageStrings {
  return locale === 'en' ? PAGE_STRINGS.en : PAGE_STRINGS.ko;
}
