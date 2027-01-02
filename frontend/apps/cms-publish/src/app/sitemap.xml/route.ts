import { NextResponse } from 'next/server';

import {
  EMPTY_SITEMAP_INDEX,
  EMPTY_SITEMAP_URLSET,
  normalizeSitemapXml,
} from '@/features/site/lib/sitemap-xml';
import { getPublishApiOrigin } from '@/shared/server/publish-api-origin';

export const dynamic = 'force-dynamic';

/** 브라우저·검색엔진이 XML로 해석하도록 Content-Type을 항상 XML로 고정한다. */
function xmlResponse(body: string, status: number, cacheControl: string) {
  return new NextResponse(body, {
    status,
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': cacheControl,
    },
  });
}

/** 요청이 들어온 공개 origin. nginx 뒤에서는 전달 헤더를 우선한다. */
function publicOrigin(request: Request): string {
  const url = new URL(request.url);
  const forwardedHost = request.headers.get('x-forwarded-host')?.split(',')[0]?.trim();
  const forwardedProto = request.headers.get('x-forwarded-proto')?.split(',')[0]?.trim();
  const host = forwardedHost || request.headers.get('host') || url.host;
  const proto =
    forwardedProto === 'https' || forwardedProto === 'http'
      ? forwardedProto
      : url.protocol.replace(':', '');
  return `${proto}://${host}`;
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const part = searchParams.get('part');
  const query = part != null && part.length > 0 ? `?part=${encodeURIComponent(part)}` : '';
  let upstream: Response;
  try {
    upstream = await fetch(`${getPublishApiOrigin()}/sitemap.xml${query}`, { cache: 'no-store' });
  } catch {
    return xmlResponse(part ? EMPTY_SITEMAP_URLSET : EMPTY_SITEMAP_INDEX, 502, 'no-store');
  }
  const body = await upstream.text();
  // 사이트 설정에서 사이트맵을 끈 경우 백엔드 404를 그대로 전달한다.
  if (upstream.status === 404) {
    return xmlResponse(body, 404, 'no-store');
  }
  return xmlResponse(
    normalizeSitemapXml(body, publicOrigin(request), part),
    upstream.status,
    upstream.headers.get('cache-control') ?? 'no-store',
  );
}
