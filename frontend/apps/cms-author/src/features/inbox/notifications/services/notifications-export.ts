import type { NotificationInboxFilterState } from '@/features/inbox/notifications/types';
import { toIsoQueryParam } from '@/shared/lib/date-time';

function appendTrimIfNonEmpty(body: Record<string, unknown>, key: string, value: string): void {
  const t = value.trim();
  if (t.length > 0) {
    // eslint-disable-next-line security/detect-object-injection -- key is fixed per call site
    body[key] = t;
  }
}

function appendIsoIfNonEmpty(body: Record<string, unknown>, key: string, raw: string): void {
  const v = toIsoQueryParam(raw);
  if (v.length > 0) {
    // eslint-disable-next-line security/detect-object-injection -- key is fixed per call site
    body[key] = v;
  }
}

/** 인박스 목록 내보내기 POST 바디 (Jackson → InboxExportRequest). */
export function buildNotificationsExportBody(
  mode: 'PAGE' | 'FILTERED_ALL',
  reason: string,
  page: number,
  pageSize: number,
  f: NotificationInboxFilterState,
): Record<string, unknown> {
  const body: Record<string, unknown> = {
    reason,
    mode,
    box: f.box,
    readStatus: f.readStatus,
  };
  if (mode === 'PAGE') {
    body.page = page;
    body.pageSize = pageSize;
  }
  appendTrimIfNonEmpty(body, 'templateCode', f.templateCode);
  appendTrimIfNonEmpty(body, 'counterpartyName', f.counterpartyName);
  appendIsoIfNonEmpty(body, 'from', f.from);
  appendIsoIfNonEmpty(body, 'to', f.to);
  return body;
}
