import { type NextRequest } from 'next/server';

import { proxyAuthorPutJson } from '@/shared/server/proxy-author-put-json';

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ featureCode: string }> },
) {
  const { featureCode } = await params;
  return proxyAuthorPutJson(
    `/api/system/site-settings/${encodeURIComponent(featureCode)}`,
    req,
  );
}
