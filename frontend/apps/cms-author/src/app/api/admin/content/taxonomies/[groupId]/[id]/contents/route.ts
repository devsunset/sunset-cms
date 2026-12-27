import { NextRequest } from 'next/server';

import { proxyAuthorGet } from '@/shared/server/proxy-author-get';

/**
 * 분류 기준 콘텐츠 목록. Backend: GET …/taxonomies/{groupId}/{taxonomyId}/contents
 * `[id]` 는 분류(taxonomy) 노드 id.
 */
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ groupId: string; id: string }> },
) {
  const { groupId, id } = await params;
  return proxyAuthorGet(
    `api/admin/content/taxonomies/${encodeURIComponent(groupId)}/${encodeURIComponent(id)}/contents`,
    req,
  );
}
