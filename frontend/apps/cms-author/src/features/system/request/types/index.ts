export type AccountRequestResponse = Readonly<{
  id: number;
  status: string;
  /** 백엔드 SQL CASE 표시명. 없으면 status로 클라이언트 매핑 */
  statusDisplayLabel?: string | null;
  requestedUserid: string;
  username: string | null;
  email: string;
  phone: string | null;
  reason: string | null;
  createdAt: string;
  processedAt: string | null;
  processedByUserid: string | null;
}>;

export type AccountRequestDetail = Readonly<{
  id: number;
  status: string;
  requestedUserid: string;
  username: string | null;
  email: string;
  phone: string | null;
  reason: string | null;
  requestedRoleId: number | null;
  requestedRoleLabel: string | null;
  requestedRoleName: string | null;
  departmentId: number | null;
  validFrom: string | null;
  validUntil: string | null;
  groupIds: number[];
  defaultGroupId: number | null;
  createdUserId: number | null;
  rejectReason: string | null;
  createdAt: string;
  updatedAt: string;
  processedAt: string | null;
  processedBy: number | null;
  processedByUserid: string | null;
}>;

export const ACCOUNT_REQUEST_STATUS_OPTIONS = [
  { value: '', label: '전체' },
  { value: 'PENDING', label: '대기' },
  { value: 'APPROVED', label: '승인' },
  { value: 'REJECTED', label: '거절' },
] as const;

export type AccountRequestFilterState = Readonly<{
  status: string;
  /** 로그인 ID 부분 일치 */
  requestedUserid: string;
  username: string;
  email: string;
  phone: string;
  createdFrom: string;
  createdTo: string;
}>;

export const EMPTY_ACCOUNT_REQUEST_FILTERS: AccountRequestFilterState = {
  status: '',
  requestedUserid: '',
  username: '',
  email: '',
  phone: '',
  createdFrom: '',
  createdTo: '',
};
