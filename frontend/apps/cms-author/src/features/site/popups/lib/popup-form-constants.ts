/** DB `cms_popup.channel` CHECK — 사용자에게 의미를 함께 표기 */
export const POPUP_CHANNEL_OPTIONS: readonly { value: string; label: string }[] = [
  { value: 'WEB', label: '웹 사이트 (WEB)' },
  { value: 'MOBILE', label: '모바일 (MOBILE)' },
  { value: 'ALL', label: '웹·모바일 모두 (ALL)' },
];

/** DB `cms_popup.content_type` CHECK — 팝업 본문 표현 방식 */
export const POPUP_CONTENT_TYPE_OPTIONS: readonly { value: string; label: string }[] = [
  { value: 'HTML', label: 'HTML·에디터 본문 (HTML)' },
  { value: 'IMAGE', label: '이미지 중심 (IMAGE)' },
];
