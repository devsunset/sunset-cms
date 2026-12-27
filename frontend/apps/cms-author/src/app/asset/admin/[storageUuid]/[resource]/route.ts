import { NextRequest } from 'next/server';

import { proxyAuthorRedirect } from '@/shared/server/proxy-author-redirect';

/**
 * Author stable asset URL: `/asset/admin/{storageUuid}/{resource}`.
 * - `storageUuid`: same as spec `{filekey}` (32 hex). Server redirects using **current** snapshot.
 */

function normalizeResourceSegment(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.length === 0) {
    return '';
  }
  try {
    return decodeURIComponent(trimmed);
  } catch {
    return trimmed;
  }
}

export async function GET(
  req: NextRequest,
  ctx: Readonly<{ params: Promise<{ storageUuid: string; resource: string }> }>,
) {
  const { storageUuid, resource } = await ctx.params;
  const normalizedResource = normalizeResourceSegment(resource);
  return proxyAuthorRedirect(
    `/api/assets/by-storage/${encodeURIComponent(storageUuid)}/${encodeURIComponent(normalizedResource)}`,
    req,
  );
}

