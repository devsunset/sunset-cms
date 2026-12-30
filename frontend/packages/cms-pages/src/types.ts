import type { ComponentType } from 'react';

import type { ScreenLocale } from './lib/locale';

export type ScreenBindingValues = Readonly<
  Record<string, unknown> | null | undefined
>;

export type ScreenProps = Readonly<{
  bindingParams?: ScreenBindingValues;
  locale?: ScreenLocale;
}>;

export type SiteScreenComponent = ComponentType<ScreenProps>;

export type SiteScreenRegistry = Readonly<Record<string, SiteScreenComponent>>;

export type { ScreenLocale };
