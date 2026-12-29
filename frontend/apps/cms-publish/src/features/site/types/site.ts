/** 공개 배너 (GET /api/site/banners). bodyText는 서버에서 태그를 제거한 텍스트다. */
export type PublicBanner = Readonly<{
  id: number;
  title: string;
  placementCode: string;
  imageUrl: string | null;
  bodyText: string | null;
  linkUrl: string | null;
  targetWindow: 'SELF' | 'BLANK' | string;
  sortOrder: number;
}>;

export type PopupDismissPolicy = 'NONE' | 'ONE_DAY' | 'DAYS' | 'UNTIL_END';

/** 공개 팝업 (GET /api/site/popups). */
export type PublicPopup = Readonly<{
  id: number;
  title: string;
  channel: string;
  targetPath: string | null;
  contentType: 'HTML' | 'IMAGE' | string;
  bodyText: string | null;
  imageUrl: string | null;
  linkUrl: string | null;
  openInNewWindow: boolean;
  hideForDay: boolean;
  dismissPolicy: PopupDismissPolicy | string;
  dismissDays: number | null;
  priority: number;
  exposeTo: string | null;
}>;

/**
 * 배너 노출 슬롯 코드. author 배너 관리에서 같은 placementCode로 등록해야 노출된다.
 * - TOP_BAR: 헤더 위 띠배너(첫 배너, 오늘 하루 닫기)
 * - HOME_HERO: 홈 히어로 캐러셀
 * - HOME_TOP: 홈 화면 상단(카드형)
 * - COMMON_TOP: 모든 페이지 본문 상단
 * - COMMON_BOTTOM: 모든 페이지 본문 하단(푸터 위)
 */
export const BANNER_PLACEMENTS = {
  topBar: 'TOP_BAR',
  homeHero: 'HOME_HERO',
  commonTop: 'COMMON_TOP',
  homeTop: 'HOME_TOP',
  commonBottom: 'COMMON_BOTTOM',
} as const;
