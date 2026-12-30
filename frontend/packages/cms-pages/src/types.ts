import type { ComponentType } from 'react';

import type { ScreenLocale } from './lib/locale';

export type ScreenBindingValues = Readonly<
  Record<string, unknown> | null | undefined
>;

export type ScreenProps = Readonly<{
  bindingParams?: ScreenBindingValues;
  locale?: ScreenLocale;
  /** 바인딩된 사이트 노드 이름. 현재 위치 표시에 쓴다. */
  nodeName?: string | null;
}>;

export type SiteScreenComponent = ComponentType<ScreenProps>;

export type SiteScreenRegistry = Readonly<Record<string, SiteScreenComponent>>;

export type { ScreenLocale };
