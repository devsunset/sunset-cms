import type { ReactElement } from 'react';

import { DefaultNodeContentsScreen } from './features/default/components/DefaultNodeContentsScreen';
import type { DefaultNodeContentsProps } from './features/default/types/default.types';
import { SectionHubScreen } from './features/landing/components/SectionHubScreen';
import type { ListStyle } from './lib/binding-params';
import type { PathPrefixAppScreenKey } from './path-prefix-screen-keys';

function listStyleForKey(key: PathPrefixAppScreenKey): ListStyle | undefined {
  switch (key) {
    case 'BOARD':
      return 'board';
    case 'CARD_LIST':
      return 'card';
    case 'GALLERY_LIST':
      return 'gallery';
    default:
      return undefined;
  }
}

/**
 * 경로 prefix 템플릿 렌더링. menu1~5와 DEFAULT는 기사 행 목록,
 * BOARD/CARD_LIST/GALLERY_LIST는 목록 형태만 다르고,
 * SECTION_HUB는 코딩 히어로 아래 목록을 붙인다.
 */
export function renderPathPrefixNodeScreen(
  key: PathPrefixAppScreenKey,
  props: DefaultNodeContentsProps,
): ReactElement {
  if (key === 'SECTION_HUB') {
    return <SectionHubScreen {...props} />;
  }
  return (
    <DefaultNodeContentsScreen
      {...props}
      listStyle={props.listStyle ?? listStyleForKey(key)}
    />
  );
}
