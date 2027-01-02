import { NextRequest } from 'next/server';

import { getPublishApiOrigin } from '@/shared/server/publish-api-origin';

/**
 * Public asset streaming: `/assets/{storageUuid}/{resource}`.
 * - `storageUuid`: stable spec `{filekey}` (32 hex in storage path).
 * - `resource`: filename; upstream API serves bytes for the **last APPROVED** snapshot.
 */
export async function GET(
  req: NextRequest,
  ctx: Readonly<{ params: Promise<{ storageUuid: string; resource: string }> }>,
) {
  const { storageUuid, resource } = await ctx.params;
  const accept = req.headers.get('accept');
  const upstreamUrl = `${getPublishApiOrigin()}/api/asset/${encodeURIComponent(storageUuid)}/${encodeURIComponent(resource)}`;
  const upstream = await fetch(upstreamUrl, {
    cache: 'no-store',
    headers: accept ? { Accept: accept } : undefined,
  });

  const headers = new Headers();
  for (const key of ['content-type', 'cache-control']) {
    const v = upstream.headers.get(key);
    if (v) headers.set(key, v);
  }
  // /api/asset 라우트와 같은 폴백: upstream이 보안 헤더를 빠뜨려도
  // SVG 스크립트 격리(CSP sandbox)와 nosniff는 항상 붙인다.
  headers.set(
    'content-security-policy',
    upstream.headers.get('content-security-policy') ?? 'sandbox',
  );
  headers.set('x-content-type-options', 'nosniff');
  return new Response(upstream.body, { status: upstream.status, headers });
}

