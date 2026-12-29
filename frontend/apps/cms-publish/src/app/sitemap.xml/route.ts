import { NextResponse } from 'next/server';

import { getPublishApiOrigin } from '@/shared/server/publish-api-origin';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const part = searchParams.get('part');
  const query = part != null && part.length > 0 ? `?part=${encodeURIComponent(part)}` : '';
  let upstream: Response;
  try {
    upstream = await fetch(`${getPublishApiOrigin()}/sitemap.xml${query}`, { cache: 'no-store' });
  } catch {
    return new NextResponse('<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"></urlset>', {
      status: 502,
      headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'no-store' },
    });
  }
  const body = await upstream.text();
  const upstreamType = upstream.headers.get('content-type') ?? '';
  const isXml = upstreamType.includes('xml') || body.trimStart().startsWith('<');
  return new NextResponse(body, {
    status: upstream.status,
    headers: {
      'Content-Type': isXml ? 'application/xml; charset=utf-8' : 'text/plain; charset=utf-8',
      'Cache-Control': upstream.headers.get('cache-control') ?? 'no-store',
    },
  });
}

