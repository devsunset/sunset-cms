import { NextRequest } from 'next/server';

import { proxyAuthorRedirect } from '@/shared/server/proxy-author-redirect';

/**
 * 과거 버전 원본 미리보기 — Author `GET /api/assets/{id}/versions/{versionNo}/original` (302 → 스토리지).
 * {@link AssetDetailsPanel} 오른쪽 `<Image src={...} />` 가 이 경로를 사용한다.
 */
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string; versionNo: string }> },
) {
  const { id, versionNo } = await params;
  return proxyAuthorRedirect(`/api/assets/${id}/versions/${versionNo}/original`, req);
}
