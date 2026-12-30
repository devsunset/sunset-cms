export interface NotificationInboxResponse {
  /** 목록 조회 시 API가 SQL(ROW_NUMBER 등)으로 내려주는 표시 번호 */
  listNo?: number | null;
  box: 'RECEIVED' | 'SENT';
  /** 백엔드 SQL CASE로 계산한 구분 표시(수신/발신). 없으면 box로 클라이언트 표시 */
  boxDisplayLabel?: string | null;
  /** 백엔드 SQL CASE로 계산한 상태 표시 */
  statusDisplayLabel?: string | null;
  id: number;
  type: string;
  senderUserId: number | null;
  senderUsername: string | null;
  /** 수신함: 본인 표시명/ID, 발신함: 수신자 목록(쉼표 구분) */
  receiverSummary: string | null;
  title: string;
  body: string;
  routeKey: string | null;
  routeParams: Record<string, unknown>;
  createdAt: string;
  deliveredAt: string | null;
  readAt: string | null;
}

export interface NotificationRecipientStatusResponse {
  receiverUserId: number;
  readAt: string | null;
}

export interface NotificationInboxFilterState {
  box: 'RECEIVED' | 'SENT';
  readStatus: 'ALL' | 'UNREAD' | 'READ';
  templateCode: string;
  /** 구분(box)에 따라: 수신함=발신자명, 발신함=수신자명 (부분 일치) */
  counterpartyName: string;
  from: string;
  to: string;
}

export const EMPTY_NOTIFICATION_FILTERS: NotificationInboxFilterState = {
  box: 'RECEIVED',
  readStatus: 'ALL',
  templateCode: '',
  counterpartyName: '',
  from: '',
  to: '',
};

