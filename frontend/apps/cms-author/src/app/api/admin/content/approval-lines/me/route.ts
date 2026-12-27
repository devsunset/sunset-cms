import { NextRequest } from 'next/server';

import { proxyAuthorGet } from '@/shared/server/proxy-author-get';
import { proxyAuthorPutJson } from '@/shared/server/proxy-author-put-json';

export async function GET(req: NextRequest) {
  return proxyAuthorGet('api/admin/content/approval-lines/me', req);
}

export async function PUT(req: NextRequest) {
  return proxyAuthorPutJson('api/admin/content/approval-lines/me', req);
}

