import { type NextRequest, NextResponse } from 'next/server';

import { proxyAuthorDelete } from '@/shared/server/proxy-author-delete';
import { proxyAuthorGet } from '@/shared/server/proxy-author-get';
import { proxyAuthorPostJson } from '@/shared/server/proxy-author-post-json';
import { proxyAuthorPutJson } from '@/shared/server/proxy-author-put-json';

/**
 * GEO API BFF 프록시: `/api/admin/geo/**` → Author API `api/admin/geo/**`.
 * 본문(Content-Type 포함)은 기존 프록시 헬퍼가 그대로 전달하므로
 * JSON 요청과 CSV 가져오기(`text/csv`)를 모두 처리한다.
 */
type RouteContext = Readonly<{ params: Promise<{ path: string[] }> }>;

/** 경로 세그먼트 검증 후 Author API 경로를 만든다. 잘못된 세그먼트는 null. */
async function resolveApiPath(context: RouteContext): Promise<string | null> {
  const { path } = await context.params;
  if (!Array.isArray(path) || path.length === 0) {
    return null;
  }
  for (const segment of path) {
    if (
      segment.length === 0 ||
      segment === '.' ||
      segment === '..' ||
      segment.includes('/')
    ) {
      return null;
    }
  }
  const encoded = path.map((segment) => encodeURIComponent(segment)).join('/');
  return `api/admin/geo/${encoded}`;
}

function badPathResponse() {
  return NextResponse.json(
    {
      success: false,
      code: 'BAD_PATH',
      message: '잘못된 GEO API 경로입니다.',
      data: null,
    },
    { status: 400 },
  );
}

function configErrorResponse(e: unknown) {
  const msg = e instanceof Error ? e.message : '서버 설정 오류';
  return NextResponse.json(
    { success: false, code: 'CONFIG', message: msg },
    { status: 500 },
  );
}

export async function GET(req: NextRequest, context: RouteContext) {
  const apiPath = await resolveApiPath(context);
  if (apiPath == null) return badPathResponse();
  try {
    return await proxyAuthorGet(apiPath, req);
  } catch (e) {
    return configErrorResponse(e);
  }
}

export async function POST(req: NextRequest, context: RouteContext) {
  const apiPath = await resolveApiPath(context);
  if (apiPath == null) return badPathResponse();
  try {
    return await proxyAuthorPostJson(apiPath, req);
  } catch (e) {
    return configErrorResponse(e);
  }
}

export async function PUT(req: NextRequest, context: RouteContext) {
  const apiPath = await resolveApiPath(context);
  if (apiPath == null) return badPathResponse();
  try {
    return await proxyAuthorPutJson(apiPath, req);
  } catch (e) {
    return configErrorResponse(e);
  }
}

export async function DELETE(req: NextRequest, context: RouteContext) {
  const apiPath = await resolveApiPath(context);
  if (apiPath == null) return badPathResponse();
  try {
    return await proxyAuthorDelete(apiPath, req);
  } catch (e) {
    return configErrorResponse(e);
  }
}
