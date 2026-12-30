import type { ComponentType } from 'react';

export type ScreenBindingValues = Readonly<Record<string, unknown> | null | undefined>;

export type ScreenProps = Readonly<{
  bindingParams?: ScreenBindingValues;
}>;

export type SiteScreenComponent = ComponentType<ScreenProps>;

export type SiteScreenRegistry = Readonly<Record<string, SiteScreenComponent>>;
