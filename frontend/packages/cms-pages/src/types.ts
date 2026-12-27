import type { ComponentType } from 'react';

export type ScreenBindingParams = Readonly<Record<string, unknown> | null | undefined>;

export type ScreenProps = Readonly<{
  bindingParams?: ScreenBindingParams;
}>;

export type SiteScreenComponent = ComponentType<ScreenProps>;

export type SiteScreenRegistry = Readonly<Record<string, SiteScreenComponent>>;
