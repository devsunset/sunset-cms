export type DeployFlowType = 'DEPLOY' | 'CANCEL' | 'SCHEDULE_DEPLOY' | 'SCHEDULE_CANCEL';
export type DeployPriority = 'NORMAL' | 'URGENT';

export type DeployCheckItem = Readonly<{
  checkCode: string;
  status: 'PASS' | 'FAIL' | 'WARN';
  message: string | null;
}>;

export type DeployCheckResponse = Readonly<{
  contentId: number;
  checks: readonly DeployCheckItem[];
}>;

export type DeployCreateResponse = Readonly<{
  id: number;
  requestType: string;
  priority: string;
  status: string;
  requestedAt: string;
  scheduleAt: string | null;
  contentIds: readonly number[];
}>;

export type DeployLatestRequestByContentResponse = Readonly<{
  contentId: number;
  deployRequestId: number;
  requestType: string;
  status: string;
  requestedAt: string;
  currentStageNo: number | null;
}>;

export type ApprovalLineMeResponse = Readonly<{
  approvalLineId: number | null;
  scopeType: string;
  stages: ReadonlyArray<{
    stageNo: number;
    rule: 'ALL' | 'ANY';
    approvers: ReadonlyArray<{
      userId: string;
      username: string | null;
    }>;
  }>;
}>;

// --- 발행 결재 큐·상세 (`/api/admin/content/deploy/queue`, `GET /api/admin/content/deploy/{id}`) ---

export type DeployQueueResponse = Readonly<{
  id: number;
  requestType: string;
  priority: string;
  status: string;
  requestedBy: string;
  requestedByUserid: string;
  requestedByUsername: string | null;
  requestedAt: string;
  scheduleAt: string | null;
  itemCount: number;
  currentStageNo: number | null;
  firstContentTitle: string | null;
  firstApproverUsername: string | null;
  currentStageApproverCount: number;
  /** 결재 기한(SLA) 시각. 결재 대기 상태가 아니면 null. */
  approvalDueAt: string | null;
  /** NONE(대기 아님) | OK | DUE_SOON(임박) | OVERDUE(초과) */
  slaStatus: string;
}>;

export type DeployQueueSummaryResponse = Readonly<{
  total: number;
  countByStatus: Record<string, number>;
  /** 결재 기한 초과 건수. 집계하지 않은 경로(대시보드)는 null. */
  slaOverdueCount: number | null;
  /** 결재 기한 임박 건수. 집계하지 않은 경로는 null. */
  slaDueSoonCount: number | null;
}>;

export type DeployQueueFilterState = Readonly<{
  status: string;
  requestType: string;
  priority: string;
  requestedFrom: string;
  requestedTo: string;
  requesterQuery: string;
  contentTitleQuery: string;
  approverNameQuery: string;
  stageNo: string;
}>;

export const EMPTY_DEPLOY_QUEUE_FILTERS: DeployQueueFilterState = {
  status: '',
  requestType: '',
  priority: '',
  requestedFrom: '',
  requestedTo: '',
  requesterQuery: '',
  contentTitleQuery: '',
  approverNameQuery: '',
  stageNo: '',
};

export const DEPLOY_QUEUE_STATUS_OPTIONS: readonly { value: string; label: string }[] = [
  { value: '', label: '전체' },
  { value: 'SUBMITTED', label: '접수' },
  { value: 'IN_REVIEW', label: '결재중' },
  { value: 'APPROVED', label: '승인' },
  { value: 'REJECTED', label: '반려' },
  { value: 'CANCELLED', label: '요청취소' },
  { value: 'PROCESSING', label: '처리중' },
  { value: 'DONE', label: '완료' },
  { value: 'FAILED', label: '실패' },
];

export const DEPLOY_QUEUE_REQUEST_TYPE_OPTIONS: readonly { value: string; label: string }[] = [
  { value: '', label: '전체' },
  { value: 'DEPLOY', label: '즉시 발행' },
  { value: 'SCHEDULE_DEPLOY', label: '예약 발행' },
  { value: 'CANCEL', label: '발행 취소' },
  { value: 'SCHEDULE_CANCEL', label: '예약 취소' },
];

export const DEPLOY_QUEUE_PRIORITY_OPTIONS: readonly { value: string; label: string }[] = [
  { value: '', label: '전체' },
  { value: 'NORMAL', label: '일반' },
  { value: 'URGENT', label: '긴급' },
];

export const DEPLOY_QUEUE_STAGE_NO_OPTIONS: readonly { value: string; label: string }[] = [
  { value: '', label: '전체' },
  { value: '1', label: '1단계' },
  { value: '2', label: '2단계' },
  { value: '3', label: '3단계' },
  { value: '4', label: '4단계' },
  { value: '5', label: '5단계' },
];

export type DeployDetailApprover = Readonly<{
  id: number;
  userId: string;
  username: string | null;
  decision: string;
  decidedAt: string | null;
  comment: string | null;
}>;

export type DeployDetailStage = Readonly<{
  stageNo: number;
  rule: string;
  status: string;
  approvers: readonly DeployDetailApprover[];
}>;

export type DeployDetailItem = Readonly<{
  itemId: number;
  contentId: number;
  revisionId: number | null;
  title: string;
  slug: string | null;
  siteNodePath: string | null;
}>;

export type DeployDetailResponse = Readonly<{
  id: number;
  requestType: string;
  priority: string;
  status: string;
  requestedBy: string;
  requestedByUsername: string | null;
  requestedAt: string;
  scheduleAt: string | null;
  message: string | null;
  currentStageNo: number;
  approvalLineId: number | null;
  items: readonly DeployDetailItem[];
  stages: readonly DeployDetailStage[];
  canApprove: boolean;
  canReject: boolean;
  canCancelRequest: boolean;
}>;
