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
 * - COMMON_TOP: 모든 페이지 본문 상단
 * - HOME_TOP: 홈 화면 상단
 */
export const BANNER_PLACEMENTS = {
  commonTop: 'COMMON_TOP',
  homeTop: 'HOME_TOP',
} as const;
