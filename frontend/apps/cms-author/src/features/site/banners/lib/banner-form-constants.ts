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
