import { HomeScreen } from './features/home/components/HomeScreen';
import { Menu1RegistryScreen } from './features/menu1/components/Menu1RegistryScreen';
import { Menu2RegistryScreen } from './features/menu2/components/Menu2RegistryScreen';
import { Menu3RegistryScreen } from './features/menu3/components/Menu3RegistryScreen';
import { Menu4RegistryScreen } from './features/menu4/components/Menu4RegistryScreen';
import { Menu5RegistryScreen } from './features/menu5/components/Menu5RegistryScreen';
import type { SiteScreenComponent, SiteScreenRegistry } from './types';

type AppScreenDefinition = Readonly<{
  value: string;
  label: string;
  component: SiteScreenComponent;
  visibleInSelect: boolean;
}>;

const APP_SCREEN_DEFINITIONS: readonly AppScreenDefinition[] = [
  { value: 'HOME_MAIN', label: '홈', component: HomeScreen, visibleInSelect: false },
  {
    value: 'MENU1',
    label: '소개 (/menu1)',
    component: Menu1RegistryScreen,
    visibleInSelect: true,
  },
  {
    value: 'MENU2',
    label: '공지사항 (/menu2)',
    component: Menu2RegistryScreen,
    visibleInSelect: true,
  },
  {
    value: 'MENU3',
    label: '가이드 (/menu3)',
    component: Menu3RegistryScreen,
    visibleInSelect: true,
  },
  {
    value: 'MENU4',
    label: 'FAQ (/menu4)',
    component: Menu4RegistryScreen,
    visibleInSelect: true,
  },
  {
    value: 'MENU5',
    label: '자료실 (/menu5)',
    component: Menu5RegistryScreen,
    visibleInSelect: true,
  },
];

const registry: Record<string, SiteScreenComponent> = {};
for (const def of APP_SCREEN_DEFINITIONS) {
  registry[def.value] = def.component;
}

export const APP_SCREEN_REGISTRY: SiteScreenRegistry = registry;

export function getAppScreen(screenKey: string): SiteScreenComponent | null {
  const def = APP_SCREEN_DEFINITIONS.find((d) => d.value === screenKey);
  return def?.component ?? null;
}

/** CMS Author: DEFAULT + manually registered keys. */
export function listAppScreenBindingSelectOptions(): readonly {
  value: string;
  label: string;
}[] {
  return [
    {
      value: 'DEFAULT',
      label: 'DEFAULT — 하위 제작 콘텐츠 목록',
    },
    ...APP_SCREEN_DEFINITIONS.filter((def) => def.visibleInSelect).map((def) => ({
      value: def.value,
      label: def.label,
    })),
  ];
}

export function isKnownAppScreenBindingRef(value: string): boolean {
  if (value === 'DEFAULT') {
    return true;
  }
  return APP_SCREEN_DEFINITIONS.some((def) => def.value === value);
}
