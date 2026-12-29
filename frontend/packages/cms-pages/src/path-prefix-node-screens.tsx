import type { ReactElement } from 'react';

import { DefaultNodeContentsScreen } from './features/default/components/DefaultNodeContentsScreen';
import type { DefaultNodeContentsProps } from './features/default/types/default.types';
import type { PathPrefixAppScreenKey } from './path-prefix-screen-keys';

/** menu1~5와 DEFAULT는 같은 목록 화면을 쓴다(메뉴 차이는 경로 데이터가 만든다). */
export function renderPathPrefixNodeScreen(
  _key: PathPrefixAppScreenKey,
  props: DefaultNodeContentsProps,
): ReactElement {
  return <DefaultNodeContentsScreen {...props} />;
}
