import { NextRequest, NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

import { getPublishApiOrigin } from '@/shared/server/publish-api-origin';

/**

 * Proxies to Spring cms-api-publish `GET /api/asset/{filekey}/{resourcePath}` (filekey = 32hex storageUuid).

 * Browser calls same-origin `/api/asset/...` only; upstream serves **last APPROVED** snapshot bytes.

 */

export async function GET(
  req: NextRequest,
  ctx: Readonly<{ params: Promise<{ storageUuid: string; resource: string }> }>,
): Promise<NextResponse> {
  const { storageUuid, resource } = await ctx.params;
  let upstreamUrl: string;
  try {
    upstreamUrl = `${getPublishApiOrigin()}/api/asset/${encodeURIComponent(storageUuid)}/${encodeURIComponent(resource)}`;
  } catch (e) {
    const message = e instanceof Error ? e.message : '설정 오류';
    const status = message.includes('PUBLISH_API_URL') ? 500 : 502;
    return NextResponse.json({ success: false, message }, { status });
  }

  try {
    const accept = req.headers.get('accept');
    const upstream = await fetch(upstreamUrl, {
      cache: 'no-store',
      headers: accept != null && accept.length > 0 ? { Accept: accept } : undefined,
    });

    const headers = new Headers();
    const contentType = upstream.headers.get('content-type');
    if (contentType != null && contentType.length > 0) {
      headers.set('Content-Type', contentType);
    }
    // SVG 스크립트 격리(CSP sandbox)를 BFF에서 버리지 않는다.
    headers.set('Content-Security-Policy', upstream.headers.get('content-security-policy') ?? 'sandbox');
    headers.set('X-Content-Type-Options', 'nosniff');
    const cacheControl = upstream.headers.get('cache-control');
    if (cacheControl != null && cacheControl.length > 0) {
      headers.set('Cache-Control', cacheControl);
    }

    if (upstream.body != null) {
      return new NextResponse(upstream.body, { status: upstream.status, headers });
    }
    const buf = await upstream.arrayBuffer();
    return new NextResponse(buf, { status: upstream.status, headers });
  } catch (e) {
    const message = e instanceof Error ? e.message : '발행 API에 연결할 수 없습니다.';
    return NextResponse.json({ success: false, message }, { status: 502 });
  }
}
