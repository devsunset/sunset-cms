import {
  deployRequestTypeLabel,
  deployRequestTypePillClassName,
  deployStatusLabel,
  deployStatusPillClassName,
} from '@/features/content/deploy/lib/deploy-status-display';

/** 최신 발행요청 행(또는 null) — 목록·스튜디오 공통 검증에 사용 */
export type DeployApprovalLike = Readonly<{
  requestType?: string | null;
  status?: string | null;
}> | null;

function isInProgressStatus(status: string): boolean {
  const s = status.trim().toUpperCase();
  return s === 'SUBMITTED' || s === 'IN_REVIEW' || s === 'PROCESSING';
}

/**
 * 즉시/예약 발행 결재가 진행 중이면 추가 발행신청·저장을 막는다.
 * (`EditContentStudioPage` 저장 차단과 동일 규칙)
 */
export function isDeployPublishApprovalInProgress(
  req: DeployApprovalLike,
): boolean {
  if (req == null) {
    return false;
  }
  const requestType = (req.requestType ?? '').trim().toUpperCase();
  const status = (req.status ?? '').trim().toUpperCase();
  return (
    isInProgressStatus(status) &&
    (requestType === 'DEPLOY' || requestType === 'SCHEDULE_DEPLOY')
  );
}

/**
 * 발행 취소/예약 취소 결재가 진행 중이면 추가 발행취소 신청을 막는다.
 */
export function isDeployCancelApprovalInProgress(
  req: DeployApprovalLike,
): boolean {
  if (req == null) {
    return false;
  }
  const requestType = (req.requestType ?? '').trim().toUpperCase();
  const status = (req.status ?? '').trim().toUpperCase();
  return (
    isInProgressStatus(status) &&
    (requestType === 'CANCEL' || requestType === 'SCHEDULE_CANCEL')
  );
}

export function computeDeployApprovalPolicy(req: DeployApprovalLike): Readonly<{
  requestTypeCode: string;
  statusCode: string;
  requestTypeLabel: string;
  statusLabel: string;
  requestTypePillClassName: string;
  statusPillClassName: string;
  saveBlocked: boolean;
  publishInProgress: boolean;
  cancelInProgress: boolean;
  reason?: string;
}> {
  const requestType = (req?.requestType ?? '').trim().toUpperCase();
  const status = (req?.status ?? '').trim().toUpperCase();
  const saveBlocked = isDeployPublishApprovalInProgress(req);
  return {
    requestTypeCode: requestType,
    statusCode: status,
    requestTypeLabel: requestType ? deployRequestTypeLabel(requestType) : '',
    statusLabel: status ? deployStatusLabel(status) : '',
    requestTypePillClassName: requestType
      ? deployRequestTypePillClassName(requestType)
      : '',
    statusPillClassName: status ? deployStatusPillClassName(status) : '',
    saveBlocked,
    publishInProgress: saveBlocked,
    cancelInProgress: isDeployCancelApprovalInProgress(req),
    reason: saveBlocked
      ? '발행 승인 요청이 진행 중(접수/결재중/처리중)인 콘텐츠는 수정/저장할 수 없습니다.'
      : undefined,
  };
}
