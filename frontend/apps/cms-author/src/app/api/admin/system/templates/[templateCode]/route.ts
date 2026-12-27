import { type NextRequest, NextResponse } from 'next/server';

import { proxyAuthorDelete } from '@/shared/server/proxy-author-delete';
import { proxyAuthorGet } from '@/shared/server/proxy-author-get';
import { proxyAuthorPatchJson } from '@/shared/server/proxy-author-patch-json';
import { proxyAuthorPostRaw } from '@/shared/server/proxy-author-post-raw';
import { proxyAuthorPutJson } from '@/shared/server/proxy-author-put-json';

/** Author API GET /api/admin/system/templates/:templateCode 프록시 */
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ templateCode: string }> },
) {
  try {
    const { templateCode } = await params;
    return await proxyAuthorGet(
      `/api/admin/system/templates/${encodeURIComponent(templateCode)}`,
      req,
    );
  } catch (e) {
    const msg = e instanceof Error ? e.message : '서버 설정 오류';
    return NextResponse.json({ success: false, code: 'CONFIG', message: msg }, { status: 500 });
  }
}

/** Author API POST /api/admin/system/templates/:templateCode 프록시 — upsert */
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ templateCode: string }> },
) {
  try {
    const { templateCode } = await params;
    return await proxyAuthorPostRaw(
      `/api/admin/system/templates/${encodeURIComponent(templateCode)}`,
      req,
    );
  } catch (e) {
    const msg = e instanceof Error ? e.message : '서버 설정 오류';
    return NextResponse.json({ success: false, code: 'CONFIG', message: msg }, { status: 500 });
  }
}

/** Author API PATCH /api/admin/system/templates/:templateCode 프록시 — update */
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ templateCode: string }> },
) {
  try {
    const { templateCode } = await params;
    return await proxyAuthorPatchJson(`/api/admin/system/templates/${encodeURIComponent(templateCode)}`, req);
  } catch (e) {
    const msg = e instanceof Error ? e.message : '서버 설정 오류';
    return NextResponse.json({ success: false, code: 'CONFIG', message: msg }, { status: 500 });
  }
}

/** Author API PUT /api/admin/system/templates/:templateCode 프록시 — update */
export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ templateCode: string }> },
) {
  try {
    const { templateCode } = await params;
    return await proxyAuthorPutJson(`/api/admin/system/templates/${encodeURIComponent(templateCode)}`, req);
  } catch (e) {
    const msg = e instanceof Error ? e.message : '서버 설정 오류';
    return NextResponse.json({ success: false, code: 'CONFIG', message: msg }, { status: 500 });
  }
}

/** Author API DELETE /api/admin/system/templates/:templateCode 프록시 — delete */
export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ templateCode: string }> },
) {
  try {
    const { templateCode } = await params;
    return await proxyAuthorDelete(`/api/admin/system/templates/${encodeURIComponent(templateCode)}`, req);
  } catch (e) {
    const msg = e instanceof Error ? e.message : '서버 설정 오류';
    return NextResponse.json({ success: false, code: 'CONFIG', message: msg }, { status: 500 });
  }
}

