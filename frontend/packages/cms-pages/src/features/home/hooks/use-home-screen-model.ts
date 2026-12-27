import { use } from 'react';

import { getLatestContents } from '../services/home-content.service';

export function useHomeScreenModel() {
  const { contents, error } = use(getLatestContents(6));
  return {
    contents,
    error,
    hasContents: contents.length > 0,
  };
}
