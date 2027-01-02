import { HomeScreen } from './features/home/components/HomeScreen';
import { LandingScreen } from './features/landing/components/LandingScreen';
import { createMenuRegistryScreen } from './features/menu/components/MenuRegistryScreen';
import type { SiteScreenComponent, SiteScreenRegistry } from './types';

type AppScreenDefinition = Readonly<{
  value: string;
  label: string;
  component: SiteScreenComponent;
  visibleInSelect: boolean;
}>;

const APP_SCREEN_DEFINITIONS: readonly AppScreenDefinition[] = [
  {
    value: 'HOME_MAIN',
    label: '홈',
    component: HomeScreen,
    visibleInSelect: false,
  },
  {
    value: 'MENU1',
    label: '제품 소개 (/menu1)',
    component: createMenuRegistryScreen({ label: '제품 소개', path: '/menu1' }),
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
    label: '사용설명서 (/menu3)',
    component: createMenuRegistryScreen({ label: '사용설명서', path: '/menu3' }),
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
    label: '메뉴 5 (/menu5)',
    component: createMenuRegistryScreen({ label: '메뉴 5', path: '/menu5' }),
    visibleInSelect: true,
  },
  // 대형 사이트 템플릿. BOARD/CARD_LIST/GALLERY_LIST/SECTION_HUB는
  // 경로 prefix 목록 주입이 필요해 path-prefix-node-screens가 렌더하고,
  // 여기서는 작성 화면 선택 목록 노출과 키 검증만 담당한다.
  {
    value: 'LANDING',
    label: 'LANDING — 코딩 구성 랜딩 페이지',
    component: LandingScreen,
    visibleInSelect: true,
  },
  {
    value: 'SECTION_HUB',
    label: 'SECTION_HUB — 섹션 허브(히어로+최신 목록)',
    component: createMenuRegistryScreen({ label: '섹션 허브', path: '' }),
    visibleInSelect: true,
  },
  {
    value: 'BOARD',
    label: 'BOARD — 게시판형 목록',
    component: createMenuRegistryScreen({ label: '게시판', path: '' }),
    visibleInSelect: true,
  },
  {
    value: 'CARD_LIST',
    label: 'CARD_LIST — 카드형 목록',
    component: createMenuRegistryScreen({ label: '카드 목록', path: '' }),
    visibleInSelect: true,
  },
  {
    value: 'GALLERY_LIST',
    label: 'GALLERY_LIST — 갤러리형 목록',
    component: createMenuRegistryScreen({ label: '갤러리 목록', path: '' }),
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
    ...APP_SCREEN_DEFINITIONS.filter((def) => def.visibleInSelect).map(
      (def) => ({
        value: def.value,
        label: def.label,
      }),
    ),
  ];
}

export function isKnownAppScreenBindingRef(value: string): boolean {
  if (value === 'DEFAULT') {
    return true;
  }
  return APP_SCREEN_DEFINITIONS.some((def) => def.value === value);
}
