import { NextRequest, NextResponse } from 'next/server';

import { forwardedForHeader } from '@/shared/server/client-ip';
import { getPublishApiOrigin } from '@/shared/server/publish-api-origin';

export const dynamic = 'force-dynamic';

/**
 * 배너 노출·클릭 기록 BFF. A/B 성과 집계용이며, 기록 실패가 화면에
 * 영향을 주지 않도록 항상 성공 형태로 응답한다.
 */
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  if (!/^\d+$/.test(id)) {
    return NextResponse.json({ success: true, data: false });
  }
  try {
    const body = await req.text();
    const res = await fetch(
      `${getPublishApiOrigin()}/api/site/banners/${id}/events`,
      {
        method: 'POST',
        headers: { 'content-type': 'application/json', ...forwardedForHeader(req) },
        body,
        cache: 'no-store',
      },
    );
    const data = await res.json().catch(() => ({ success: true, data: false }));
    return NextResponse.json(data, { status: res.ok ? 200 : res.status });
  } catch {
    return NextResponse.json({ success: true, data: false });
  }
}
