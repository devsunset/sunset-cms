/** 공개 화면에 실제 슬롯이 있는 배치 코드만 선택할 수 있다. */
export const BANNER_PLACEMENT_OPTIONS: readonly { value: string; label: string }[] = [
  { value: 'TOP_BAR', label: '상단 띠배너 (TOP_BAR)' },
  { value: 'HOME_HERO', label: '홈 히어로 캐러셀 (HOME_HERO)' },
  { value: 'HOME_TOP', label: '홈 상단 카드 (HOME_TOP)' },
  { value: 'COMMON_TOP', label: '모든 페이지 본문 상단 (COMMON_TOP)' },
  { value: 'COMMON_BOTTOM', label: '모든 페이지 본문 하단 (COMMON_BOTTOM)' },
];

/** DB `cms_banner.target_window` CHECK */
export const BANNER_TARGET_WINDOW_OPTIONS: readonly { value: string; label: string }[] = [
  { value: 'SELF', label: '현재 창 (SELF)' },
  { value: 'BLANK', label: '새 창 (BLANK)' },
];

/** 배너 노출 언어. 빈 값은 모든 언어. */
export const BANNER_LOCALE_OPTIONS: readonly { value: string; label: string }[] = [
  { value: '', label: '모든 언어' },
  { value: 'ko', label: '한국어 (ko)' },
  { value: 'en', label: 'English (en)' },
];

/** 개인화: 방문자 유형. 빈 값은 전체. */
export const BANNER_TARGET_VISITOR_OPTIONS: readonly { value: string; label: string }[] = [
  { value: '', label: '전체 방문자' },
  { value: 'NEW', label: '신규 방문자만' },
  { value: 'RETURNING', label: '재방문자만' },
];

/** 개인화: 기기. 빈 값은 전체. */
export const BANNER_TARGET_DEVICE_OPTIONS: readonly { value: string; label: string }[] = [
  { value: '', label: '모든 기기' },
  { value: 'MOBILE', label: '모바일' },
  { value: 'TABLET', label: '태블릿' },
  { value: 'DESKTOP', label: '데스크톱' },
];
