import { NextResponse } from 'next/server';

import { getPublishApiOrigin } from '@/shared/server/publish-api-origin';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const part = searchParams.get('part');
  const query = part != null && part.length > 0 ? `?part=${encodeURIComponent(part)}` : '';
  const upstream = await fetch(`${getPublishApiOrigin()}/sitemap.xml${query}`, { cache: 'no-store' });
  const body = await upstream.text();
  return new NextResponse(body, {
    status: upstream.status,
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': upstream.headers.get('cache-control') ?? 'no-store',
    },
  });
}

