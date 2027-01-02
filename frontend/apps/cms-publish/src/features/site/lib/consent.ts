/**
 * 쿠키·개인정보 동의 상태(브라우저 로컬 저장).
 *
 * 결정은 처리방침 버전과 함께 저장한다. 관리자가 처리방침을 저장해
 * 버전이 오르면 이전 결정은 무효가 되어 배너가 다시 표시된다.
 * 서버 기록(동의·거부·철회)과 별개로, 배너 재표시 판정은 이 로컬
 * 상태가 담당한다.
 */

export type ConsentDecision = 'GRANT' | 'DENY' | 'WITHDRAW';

export type StoredConsent = Readonly<{
  decision: ConsentDecision;
  policyVersion: number;
  decidedAt: string;
}>;

export const CONSENT_STORAGE_KEY = 'sunset-consent';
export const VISITOR_KEY_STORAGE_KEY = 'sunset-visitor-key';
/** 푸터 철회 버튼이 배너를 다시 여는 이벤트 이름. */
export const CONSENT_REOPEN_EVENT = 'sunset:consent-reopen';

export function parseStoredConsent(raw: string | null): StoredConsent | null {
  if (raw == null || raw === '') return null;
  try {
    const parsed = JSON.parse(raw) as Partial<StoredConsent>;
    if (
      (parsed.decision === 'GRANT' ||
        parsed.decision === 'DENY' ||
        parsed.decision === 'WITHDRAW') &&
      typeof parsed.policyVersion === 'number' &&
      parsed.policyVersion > 0
    ) {
      return {
        decision: parsed.decision,
        policyVersion: parsed.policyVersion,
        decidedAt: typeof parsed.decidedAt === 'string' ? parsed.decidedAt : '',
      };
    }
    return null;
  } catch {
    return null;
  }
}

/** 현재 버전에 대한 결정이 없을 때만 배너를 보여 준다. */
export function shouldShowConsentBanner(
  stored: StoredConsent | null,
  policyVersion: number,
): boolean {
  if (policyVersion <= 0) return false;
  return stored == null || stored.policyVersion !== policyVersion;
}

export function serializeConsent(
  decision: ConsentDecision,
  policyVersion: number,
  now: Date = new Date(),
): string {
  const stored: StoredConsent = {
    decision,
    policyVersion,
    decidedAt: now.toISOString(),
  };
  return JSON.stringify(stored);
}

/** 방문자 키: 브라우저가 만든 무작위 값. 서버에는 해시만 저장된다. */
export function createVisitorKey(random: () => number = Math.random): string {
  const chunk = () =>
    Math.floor(random() * 0xffffffff)
      .toString(16)
      .padStart(8, '0');
  return `${chunk()}-${chunk()}-${chunk()}-${chunk()}`;
}

export function isValidVisitorKey(value: string | null): value is string {
  return value != null && /^[A-Za-z0-9-]{16,128}$/.test(value);
}
