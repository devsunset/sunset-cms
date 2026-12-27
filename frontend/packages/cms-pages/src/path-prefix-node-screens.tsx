import type { ReactElement } from 'react';

import { DefaultNodeContentsScreen } from './features/default/components/DefaultNodeContentsScreen';
import type { DefaultNodeContentsProps } from './features/default/types/default.types';
import { Menu1NodeContentsScreen } from './features/menu1/components/Menu1NodeContentsScreen';
import { Menu2NodeContentsScreen } from './features/menu2/components/Menu2NodeContentsScreen';
import { Menu3NodeContentsScreen } from './features/menu3/components/Menu3NodeContentsScreen';
import { Menu4NodeContentsScreen } from './features/menu4/components/Menu4NodeContentsScreen';
import { Menu5NodeContentsScreen } from './features/menu5/components/Menu5NodeContentsScreen';
import type { PathPrefixAppScreenKey } from './path-prefix-screen-keys';

export function renderPathPrefixNodeScreen(
  key: PathPrefixAppScreenKey,
  props: DefaultNodeContentsProps,
): ReactElement {
  switch (key) {
    case 'DEFAULT':
      return <DefaultNodeContentsScreen {...props} />;
    case 'MENU1':
      return <Menu1NodeContentsScreen {...props} />;
    case 'MENU2':
      return <Menu2NodeContentsScreen {...props} />;
    case 'MENU3':
      return <Menu3NodeContentsScreen {...props} />;
    case 'MENU4':
      return <Menu4NodeContentsScreen {...props} />;
    case 'MENU5':
      return <Menu5NodeContentsScreen {...props} />;
    default: {
      const _exhaustive: never = key;
      throw new Error(`Unhandled path prefix screen: ${String(_exhaustive)}`);
    }
  }
}
