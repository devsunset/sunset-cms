import { type NextRequest, NextResponse } from 'next/server';

import { proxyAuthorPatchJson } from '@/shared/server/proxy-author-patch-json';

/** Author API PATCH /api/admin/system/rbac/menus/{id}/description 프록시 */
export async function PATCH(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    return await proxyAuthorPatchJson(`api/admin/system/rbac/menus/${id}/description`, req);
  } catch (e) {
    const msg = e instanceof Error ? e.message : '서버 설정 오류';
    return NextResponse.json({ success: false, code: 'CONFIG', message: msg }, { status: 500 });
  }
}
