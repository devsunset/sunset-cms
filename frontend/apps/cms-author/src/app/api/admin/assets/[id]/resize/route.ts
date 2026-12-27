import { NextRequest, NextResponse } from 'next/server';

import { getAuthorSessionCookie } from '@/shared/server/author-session-cookie';

const CLIENT_UA_HEADER = 'X-Client-User-Agent';

function forwardBrowserUaFromRequest(req: NextRequest): Record<string, string> {
  const ua = req.headers.get('user-agent');
  return ua ? { [CLIENT_UA_HEADER]: ua } : {};
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const authorApi = process.env.AUTHOR_API_URL;
  if (!authorApi) throw new Error('Missing AUTHOR_API_URL');
  const authorSessionCookie = await getAuthorSessionCookie();
  if (!authorSessionCookie) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await params;
  const base = authorApi.replace(/\/$/, '');
  const url = `${base}/api/assets/${id}/resize`;
  const body = await req.text();

  const res = await fetch(url, {
    method: 'POST',
    headers: {
      Cookie: authorSessionCookie,
      'Content-Type': 'application/json',
      ...forwardBrowserUaFromRequest(req),
    },
    body: body.length > 0 ? body : '{}',
  });

  const data = await res.json();
  return NextResponse.json(data, { status: res.status });
}
