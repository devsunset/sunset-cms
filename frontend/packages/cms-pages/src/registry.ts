import { HomeScreen } from './features/home/components/HomeScreen';
import { createMenuRegistryScreen } from './features/menu/components/MenuRegistryScreen';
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
    component: createMenuRegistryScreen({ label: '소개', path: '/menu1' }),
    visibleInSelect: true,
  },
  {
    value: 'MENU2',
    label: '공지사항 (/menu2)',
    component: createMenuRegistryScreen({ label: '공지사항', path: '/menu2' }),
    visibleInSelect: true,
  },
  {
    value: 'MENU3',
    label: '가이드 (/menu3)',
    component: createMenuRegistryScreen({ label: '가이드', path: '/menu3' }),
    visibleInSelect: true,
  },
  {
    value: 'MENU4',
    label: 'FAQ (/menu4)',
    component: createMenuRegistryScreen({ label: 'FAQ', path: '/menu4' }),
    visibleInSelect: true,
  },
  {
    value: 'MENU5',
    label: '자료실 (/menu5)',
    component: createMenuRegistryScreen({ label: '자료실', path: '/menu5' }),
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
