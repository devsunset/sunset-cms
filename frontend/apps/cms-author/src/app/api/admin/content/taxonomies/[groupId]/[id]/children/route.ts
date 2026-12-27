import { NextRequest } from 'next/server';

import { proxyAuthorGet } from '@/shared/server/proxy-author-get';

/**
 * 텍사녈미 자식 노드(lazy-load). Backend: GET …/taxonomies/{groupId}/{parentId}/children
 * Next 동적 세그먼트 이름은 `[groupId]/[id]` 로 통일(parentId·taxonomyId와 같은 깊이 슬롯 공유 불가).
 */
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ groupId: string; id: string }> },
) {
  const { groupId, id } = await params;
  return proxyAuthorGet(
    `api/admin/content/taxonomies/${encodeURIComponent(groupId)}/${encodeURIComponent(id)}/children`,
    req,
  );
}
