import { type NextRequest } from 'next/server';

import { proxyAuthorDelete } from '@/shared/server/proxy-author-delete';
import { proxyAuthorGet } from '@/shared/server/proxy-author-get';
import { proxyAuthorPutJson } from '@/shared/server/proxy-author-put-json';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  return proxyAuthorGet(
    `/api/admin/site/css-themes/${encodeURIComponent(id)}`,
    req,
  );
}

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  return proxyAuthorPutJson(
    `/api/admin/site/css-themes/${encodeURIComponent(id)}`,
    req,
  );
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  return proxyAuthorDelete(
    `/api/admin/site/css-themes/${encodeURIComponent(id)}`,
    req,
  );
}
