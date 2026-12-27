type ConfirmRequester = (message: string) => Promise<boolean>;
type AlertRequester = (message: string) => Promise<void>;

let requester: ConfirmRequester | null = null;
let alertRequester: AlertRequester | null = null;

export function setConfirmRequester(next: ConfirmRequester | null) {
  requester = next;
}

export function setAlertRequester(next: AlertRequester | null) {
  alertRequester = next;
}

export async function confirmAction(message: string): Promise<boolean> {
  if (requester == null) {
    // Provider 미탑재(테스트/SSR) 상황에서는 차단하지 않음.
    return true;
  }
  return requester(message);
}

/** 확인 버튼 하나만 있는 안내 모달(세션 종료 등). Provider 미탑재 시 즉시 resolve. */
export async function alertAction(message: string): Promise<void> {
  if (alertRequester == null) {
    return;
  }
  return alertRequester(message);
}
