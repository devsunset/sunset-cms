/**
 * `cms_site_node.binding_ref` — 경로 prefix 기준 발행 목록을 서버에서 주입해
 * 렌더하는 APP_SCREEN 키(목록·섹션 템플릿).
 * - DEFAULT/MENU1~5: 기사 행 목록
 * - BOARD: 게시판형, CARD_LIST: 카드형, GALLERY_LIST: 갤러리형
 * - SECTION_HUB: 코딩 히어로 + 바로가기 + 최신 목록
 * 목록 형태·페이지 크기는 binding_params(listStyle/pageSize)로도 바꿀 수 있다.
 */
export const PATH_PREFIX_APP_SCREEN_KEYS = [
  'DEFAULT',
  'MENU1',
  'MENU2',
  'MENU3',
  'MENU4',
  'MENU5',
  'BOARD',
  'CARD_LIST',
  'GALLERY_LIST',
  'SECTION_HUB',
] as const;

export type PathPrefixAppScreenKey =
  (typeof PATH_PREFIX_APP_SCREEN_KEYS)[number];

export function isPathPrefixAppScreenKey(
  ref: string | null | undefined,
): ref is PathPrefixAppScreenKey {
  return (
    ref != null &&
    PATH_PREFIX_APP_SCREEN_KEYS.includes(ref as PathPrefixAppScreenKey)
  );
}
