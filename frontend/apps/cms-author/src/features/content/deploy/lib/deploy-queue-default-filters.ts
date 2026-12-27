import type { DeployQueueFilterState } from '@/features/content/deploy/types';

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

/** `datetime-local` 형식 문자열 (브라우저 로컬). */
function toDatetimeLocalString(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}T${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

/**
 * 발행 결재 큐 화면 기본 검색 조건: 요청일시 **시작만** 7일 전 00:00(로컬).
 * 끝 시각은 비워 두어 상한 없이 조회한다.
 */
export function createDefaultDeployQueueFilters(): DeployQueueFilterState {
  const start = new Date();
  start.setDate(start.getDate() - 7);
  start.setHours(0, 0, 0, 0);

  return {
    status: '',
    requestType: '',
    priority: '',
    requestedFrom: toDatetimeLocalString(start),
    requestedTo: '',
    requesterQuery: '',
    contentTitleQuery: '',
    approverNameQuery: '',
    stageNo: '',
  };
}
