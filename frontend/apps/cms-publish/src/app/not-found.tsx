import type { Metadata } from 'next';

import { CmsNotFoundPage } from '@sunset/cms-common';

export const metadata: Metadata = {
  title: '페이지를 찾을 수 없습니다 | Sunset CMS',
};

export default function NotFound() {
  return <CmsNotFoundPage />;
}
