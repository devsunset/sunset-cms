import type { ApprovalLineMeResponse } from '@/features/content/deploy/types';
import { confirmAction } from '@/shared/lib/confirm-action';

import { apiFetchJson } from '@sunset/api-common';

/** ConfirmProvider: 첫 줄=제목, 이후 줄=본문 */
export const APPROVAL_LINE_REQUIRED_CONFIRM =
  '결재라인 설정이 필요합니다.\n결재라인 설정 화면으로 이동하시겠습니까?';

type RouterPush = Readonly<{ push: (href: string) => void }>;

/**
 * 발행/발행 취소 위저드를 열기 전에 호출한다.
 * 결재라인이 없으면 확인 후 이동만 제안하고, 위저드는 열지 않는다.
 *
 * @returns 결재라인이 있으면 true, 없으면 false
 */
export async function ensureApprovalLineForDeploy(router: RouterPush): Promise<boolean> {
  const res = await apiFetchJson<ApprovalLineMeResponse>('/api/admin/content/approval-lines/me');
  if (!res.success) {
    throw new Error(res.message ?? '결재 라인을 불러오지 못했습니다.');
  }
  const line = res.data ?? { approvalLineId: null, scopeType: 'USER_DEFAULT', stages: [] };
  if (line.stages.length > 0) {
    return true;
  }
  const go = await confirmAction(APPROVAL_LINE_REQUIRED_CONFIRM);
  if (go) {
    router.push('/admin/content/approvers');
  }
  return false;
}
