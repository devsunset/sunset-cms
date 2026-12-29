import { NextRequest } from 'next/server';

import { proxyAuthorGet } from '@/shared/server/proxy-author-get';
import { proxyAuthorPutJson } from '@/shared/server/proxy-author-put-json';

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return proxyAuthorGet(`api/content/contents/${encodeURIComponent(id)}/taxonomies`, req);
}

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return proxyAuthorPutJson(`api/content/contents/${encodeURIComponent(id)}/taxonomies`, req);
}

