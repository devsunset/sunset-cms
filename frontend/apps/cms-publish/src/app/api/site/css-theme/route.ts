import { NextRequest, NextResponse } from 'next/server';

import { resolveCssThemeUrlForPath } from '@/features/site/services/css-theme-server';
import { getSiteTree } from '@/features/site/services/site-server';

export const dynamic = 'force-dynamic';

/**
 * 경로 기준 적용 CSS 테마 조회 BFF(소프트 내비게이션 동기화용).
 * 실패해도 기본 디자인으로 렌더되게 cssUrl null로 응답한다.
 */
export async function GET(req: NextRequest) {
  const path = req.nextUrl.searchParams.get('path') ?? '/';
  try {
    const siteTree = await getSiteTree();
    const cssUrl = await resolveCssThemeUrlForPath(path, siteTree);
    return NextResponse.json(
      { success: true, data: cssUrl ? { cssUrl } : null },
      { headers: { 'Cache-Control': 'no-store' } },
    );
  } catch {
    return NextResponse.json(
      { success: true, data: null },
      { headers: { 'Cache-Control': 'no-store' } },
    );
  }
}
