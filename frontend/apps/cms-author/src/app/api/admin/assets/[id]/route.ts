import { NextRequest, NextResponse } from 'next/server';

import { getAuthorSessionCookie } from '@/shared/server/author-session-cookie';
import { proxyAuthorGet } from '@/shared/server/proxy-author-get';
import { proxyAuthorPatchJson } from '@/shared/server/proxy-author-patch-json';

const CLIENT_UA_HEADER = 'X-Client-User-Agent';

function forwardBrowserUaFromRequest(req: NextRequest): Record<string, string> {
  const ua = req.headers.get('user-agent');
  return ua ? { [CLIENT_UA_HEADER]: ua } : {};
}

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  return proxyAuthorGet(`/api/assets/${id}`, req);
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  return proxyAuthorPatchJson(`/api/assets/${id}`, req);
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const authorApi = process.env.AUTHOR_API_URL;
  if (!authorApi) throw new Error('Missing AUTHOR_API_URL');
  const authorSessionCookie = await getAuthorSessionCookie();
  if (!authorSessionCookie)
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { id } = await params;
  const base = authorApi.replace(/\/$/, '');
  const url = `${base}/api/assets/${id}`;

  const res = await fetch(url, {
    method: 'DELETE',
    headers: {
      Cookie: authorSessionCookie,
      ...forwardBrowserUaFromRequest(req),
    },
  });

  const data = await res.json();
  return NextResponse.json(data, { status: res.status });
}

