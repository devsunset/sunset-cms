import { NextRequest, NextResponse } from 'next/server';

/**
 * Public asset streaming: `/asset/{storageUuid}/{resource}`.
 * - `storageUuid`: stable spec `{filekey}` (32 hex in storage path).
 * - `resource`: filename; upstream API serves bytes for the **last APPROVED** snapshot.
 */
export async function GET(
  req: NextRequest,
  ctx: Readonly<{ params: Promise<{ storageUuid: string; resource: string }> }>,
) {
  const { storageUuid, resource } = await ctx.params;
  const to = new URL(`/assets/${encodeURIComponent(storageUuid)}/${encodeURIComponent(resource)}`, req.url);
  return NextResponse.redirect(to, 308);
}
