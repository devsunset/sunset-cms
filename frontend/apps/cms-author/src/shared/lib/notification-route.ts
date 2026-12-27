export type NotificationRouteKey =
  | 'CONTENT_STUDIO'
  | 'CONTENT_PENDING'
  | 'ACCOUNT_REQUEST_DETAIL'
  | 'USER_ADMIN_DETAIL'
  | 'DEPLOY_REQUEST_DETAIL';

function asNumber(v: unknown): number | null {
  if (typeof v === 'number' && Number.isFinite(v)) return v;
  if (typeof v === 'string' && v.trim().length > 0) {
    const n = Number(v);
    if (Number.isFinite(n)) return n;
  }
  return null;
}

export function resolveNotificationHref(
  routeKey: string | null | undefined,
  routeParams: Record<string, unknown> | null | undefined,
): string | null {
  const key = (routeKey ?? '').trim();
  const p = routeParams ?? {};

  switch (key as NotificationRouteKey) {
    case 'CONTENT_STUDIO': {
      const id = asNumber(p.id);
      if (id == null || id <= 0) return null;
      return `/admin/content/contents/studio/${encodeURIComponent(String(id))}`;
    }
    case 'CONTENT_PENDING': {
      return '/admin/content/contents/pending';
    }
    case 'ACCOUNT_REQUEST_DETAIL': {
      const rid = asNumber(p.id);
      if (rid == null || rid <= 0) return null;
      return `/admin/system/requests/${encodeURIComponent(String(rid))}`;
    }
    case 'USER_ADMIN_DETAIL': {
      const uid = asNumber(p.id);
      if (uid == null || uid <= 0) return null;
      return `/admin/system/users/${encodeURIComponent(String(uid))}`;
    }
    case 'DEPLOY_REQUEST_DETAIL': {
      const rid = asNumber(p.id);
      if (rid == null || rid <= 0) return null;
      return `/admin/content/deploy?openDeployRequest=${encodeURIComponent(String(rid))}`;
    }
    default:
      return null;
  }
}

