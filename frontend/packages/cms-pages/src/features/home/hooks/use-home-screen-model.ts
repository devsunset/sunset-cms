import { use } from 'react';

import { getHomeMenus, getLatestContents } from '../services/home-content-service';

export function useHomeScreenModel() {
  const [{ contents, error }, menus] = use(
    Promise.all([getLatestContents(12), getHomeMenus()]),
  );
  return {
    contents,
    menus,
    error,
    hasContents: contents.length > 0,
  };
}
