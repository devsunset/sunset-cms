/** `cms_site_node.binding_ref` — 경로 prefix 기준 발행 목록을 서버에서 주입해 렌더하는 APP_SCREEN 키. */
export const PATH_PREFIX_APP_SCREEN_KEYS = [
  'DEFAULT',
  'MENU1',
  'MENU2',
  'MENU3',
  'MENU4',
  'MENU5',
] as const;

export type PathPrefixAppScreenKey = (typeof PATH_PREFIX_APP_SCREEN_KEYS)[number];

export function isPathPrefixAppScreenKey(ref: string | null | undefined): ref is PathPrefixAppScreenKey {
  return ref != null && PATH_PREFIX_APP_SCREEN_KEYS.includes(ref as PathPrefixAppScreenKey);
}
