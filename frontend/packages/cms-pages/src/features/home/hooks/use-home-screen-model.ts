import { use } from 'react';

import {
  getHomeMenus,
  getLatestContents,
} from '../services/home-content-service';

export function useHomeScreenModel(locale: 'ko' | 'en' = 'ko') {
  const [{ contents, error }, menus] = use(
    Promise.all([getLatestContents(12, locale), getHomeMenus(locale)]),
  );
  return {
    contents,
    menus,
    error,
    hasContents: contents.length > 0,
  };
}
