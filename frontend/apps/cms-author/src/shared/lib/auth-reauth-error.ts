import { fmtUnknownError } from '@/shared/lib/fmt-unknown-error';

/**
 * 세션 만료·미인증 등 "다시 로그인" 플로우로 처리해야 하는 API 오류인지 판별한다.
 * 이때 화면별 useToastQueryError 중복 토스트를 내지 않기 위해 사용한다.
 * (전역 fetch에서 세션 종료 모달/로그인 이동이 담당)
 */
export function isLikelyAuthReauthRequiredError(error: unknown): boolean {
  const msg = fmtUnknownError(error);
  if (msg.includes('AUTH-001') || msg.includes('AUTH-002') || msg.includes('AUTH-003')) {
    return true;
  }
  if (msg.includes('인증이 필요합니다')) return true;
  if (msg.includes('잘못된 인증 정보입니다')) return true;
  if (msg.includes('토큰이 만료')) return true;
  if (/\bstatus=401\b/i.test(msg)) return true;
  if (/\(401\)/.test(msg)) return true;
  if (msg.includes('Unauthorized')) return true;
  return false;
}
