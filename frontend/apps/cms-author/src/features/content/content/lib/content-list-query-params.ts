/**
 * 콘텐츠 목록 API(`/api/admin/content/contents`)와 동일한 필터·정렬 쿼리 파라미터 규칙.
 * 콘텐츠 그리드(useContents)와 분류 맵핑용 피커 등에서 공유한다.
 */
export type ContentListFilters = Readonly<{
  id: string;
  q: string;
  title: string;
  slug: string;
  author: string;
  status: string;
  serviceStatus: string;
  serviceStatusAtFrom: string;
  serviceStatusAtTo: string;
  workflowStatus: string;
  workflowStatusAtFrom: string;
  workflowStatusAtTo: string;
  serviceStatusActor: string;
  workflowStatusActor: string;
}>;

export function emptyContentListFilters(): ContentListFilters {
  return {
    id: '',
    q: '',
    title: '',
    slug: '',
    author: '',
    status: '',
    serviceStatus: '',
    serviceStatusAtFrom: '',
    serviceStatusAtTo: '',
    workflowStatus: '',
    workflowStatusAtFrom: '',
    workflowStatusAtTo: '',
    serviceStatusActor: '',
    workflowStatusActor: '',
  };
}

export function normalizeDatetimeLocalToIso(value: string): string {
  const v = value.trim();
  return v.length === 16 ? `${v}:00` : v;
}

export function appendContentListFilterParams(
  qp: URLSearchParams,
  filters: ContentListFilters | null | undefined,
): void {
  if (filters == null) {
    return;
  }
  const id = filters.id.trim();
  const q = filters.q.trim();
  const title = filters.title.trim();
  const slug = filters.slug.trim();
  const author = filters.author.trim();
  const status = filters.status.trim();
  const serviceStatus = filters.serviceStatus.trim();
  const serviceStatusAtFrom = filters.serviceStatusAtFrom.trim();
  const serviceStatusAtTo = filters.serviceStatusAtTo.trim();
  const workflowStatusAtFrom = filters.workflowStatusAtFrom.trim();
  const workflowStatusAtTo = filters.workflowStatusAtTo.trim();
  const workflowStatus = filters.workflowStatus.trim();
  const serviceStatusActor = filters.serviceStatusActor.trim();
  const workflowStatusActor = filters.workflowStatusActor.trim();
  if (/^\d+$/.test(id)) qp.set('id', id);
  if (q.length > 0) qp.set('q', q);
  if (title.length > 0) qp.set('title', title);
  if (slug.length > 0) qp.set('slug', slug);
  if (author.length > 0) qp.set('author', author);
  if (status.length > 0) qp.set('status', status);
  if (serviceStatus.length > 0) qp.set('serviceStatus', serviceStatus);
  if (serviceStatusAtFrom.length > 0) qp.set('serviceStatusAtFrom', normalizeDatetimeLocalToIso(serviceStatusAtFrom));
  if (serviceStatusAtTo.length > 0) qp.set('serviceStatusAtTo', normalizeDatetimeLocalToIso(serviceStatusAtTo));
  if (workflowStatus.length > 0) qp.set('workflowStatus', workflowStatus);
  if (workflowStatusAtFrom.length > 0) qp.set('workflowStatusAtFrom', normalizeDatetimeLocalToIso(workflowStatusAtFrom));
  if (workflowStatusAtTo.length > 0) qp.set('workflowStatusAtTo', normalizeDatetimeLocalToIso(workflowStatusAtTo));
  if (serviceStatusActor.length > 0) qp.set('serviceStatusActor', serviceStatusActor);
  if (workflowStatusActor.length > 0) qp.set('workflowStatusActor', workflowStatusActor);
}

export function contentListFilterKeyParts(filters: ContentListFilters | null | undefined): readonly string[] {
  if (filters == null) {
    return ['', '', '', '', '', '', '', '', '', '', '', '', '', ''];
  }
  return [
    filters.id,
    filters.q,
    filters.title,
    filters.slug,
    filters.author,
    filters.status,
    filters.serviceStatus,
    filters.serviceStatusAtFrom,
    filters.serviceStatusAtTo,
    filters.workflowStatus,
    filters.workflowStatusAtFrom,
    filters.workflowStatusAtTo,
    filters.serviceStatusActor,
    filters.workflowStatusActor,
  ];
}
