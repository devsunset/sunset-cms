import { revalidateTag } from 'next/cache';
import { NextRequest, NextResponse } from 'next/server';
import { timingSafeEqual } from 'node:crypto';

export const dynamic = 'force-dynamic';

/**
 * 발행 후처리(worker)가 콘텐츠 발행·삭제·만료·예약 반영 시 호출하는
 * Next 데이터 캐시 무효화 엔드포인트.
 *
 * 공유 비밀(CMS_REVALIDATE_SECRET)이 없거나 틀리면 거부한다. 비밀이
 * 설정되지 않은 배포에서는 무효화가 동작하지 않고 시간 기반 revalidate
 * (60~180초)만으로 갱신되므로, 운영 배포에서는 worker와 같은 값을 설정한다.
 */
export async function POST(req: NextRequest) {
  const secret = process.env.CMS_REVALIDATE_SECRET ?? '';
  const provided = req.headers.get('x-cms-revalidate-secret') ?? '';
  const secretBuf = Buffer.from(secret);
  const providedBuf = Buffer.from(provided);
  if (
    secret.length === 0 ||
    secretBuf.length !== providedBuf.length ||
    !timingSafeEqual(secretBuf, providedBuf)
  ) {
    return NextResponse.json({ success: false }, { status: 401 });
  }
  // 삭제·만료된 콘텐츠가 stale로 남지 않게 expire 0으로 즉시 만료시킨다.
  revalidateTag('cms-content', { expire: 0 });
  revalidateTag('cms-banners', { expire: 0 });
  return NextResponse.json({ success: true });
}
