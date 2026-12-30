import { NextRequest } from 'next/server';

import { getPublishApiOrigin } from '@/shared/server/publish-api-origin';

export const dynamic = 'force-dynamic';

const FILE_PATTERN = /^[0-9a-f]{64}\.css$/;

/**
 * CSS 테마 본문 프록시: 백엔드 해시 URL(/api/publish/css-theme/{hash}.css)을
 * 공개 오리진에서 그대로 제공한다. 해시가 바뀌면 URL이 바뀌므로 장기 캐시한다.
 */
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ file: string }> },
) {
  const { file } = await params;
  if (!FILE_PATTERN.test(file)) {
    return new Response('/* CSS theme not found. */\n', {
      status: 404,
      headers: { 'Content-Type': 'text/css; charset=utf-8' },
    });
  }
  try {
    const res = await fetch(
      `${getPublishApiOrigin()}/api/publish/css-theme/${file}`,
      { cache: 'force-cache' },
    );
    const body = await res.text();
    return new Response(body, {
      status: res.status,
      headers: {
        'Content-Type': 'text/css; charset=utf-8',
        'Cache-Control':
          res.status === 200
            ? 'public, max-age=31536000, immutable'
            : 'no-store',
        ETag: `"${file.slice(0, -'.css'.length)}"`,
      },
    });
  } catch {
    return new Response('/* CSS theme unavailable. */\n', {
      status: 502,
      headers: {
        'Content-Type': 'text/css; charset=utf-8',
        'Cache-Control': 'no-store',
      },
    });
  }
}
