import { NextResponse } from 'next/server';

/** Container/Kubernetes probe endpoint. No auth, no downstream calls. */
export function GET() {
  return NextResponse.json({ status: 'ok' });
}
