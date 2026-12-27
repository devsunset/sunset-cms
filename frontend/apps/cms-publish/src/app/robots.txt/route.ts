import { NextResponse } from 'next/server';

import { getPublishApiOrigin } from '@/shared/server/publish-api-origin';

export const dynamic = 'force-dynamic';

export async function GET() {
  const upstream = await fetch(`${getPublishApiOrigin()}/robots.txt`, { cache: 'no-store' });
  const body = await upstream.text();
  return new NextResponse(body, {
    status: upstream.status,
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': upstream.headers.get('cache-control') ?? 'no-store',
    },
  });
}

