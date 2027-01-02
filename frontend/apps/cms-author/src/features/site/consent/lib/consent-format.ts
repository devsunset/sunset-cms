/** 동의·개인정보 화면 표시 문구와 검증. */

export type ConsentAction = 'GRANT' | 'DENY' | 'WITHDRAW';

export const CONSENT_ACTION_OPTIONS: readonly Readonly<{
  value: '' | ConsentAction;
  label: string;
}>[] = [
  { value: '', label: '전체' },
  { value: 'GRANT', label: '동의' },
  { value: 'DENY', label: '거부' },
  { value: 'WITHDRAW', label: '철회' },
];

export function consentActionLabel(action: string): string {
  switch (action) {
    case 'GRANT':
      return '동의';
    case 'DENY':
      return '거부';
    case 'WITHDRAW':
      return '철회';
    default:
      return action;
  }
}

export function formatConsentRate(rate: number | null): string {
  if (rate == null || Number.isNaN(rate)) return '아직 없음';
  return `${(rate * 100).toFixed(1)}%`;
}

export type PrivacyPolicyForm = Readonly<{
  title: string;
  body: string;
  bannerMessage: string;
  effectiveAt: string;
  published: boolean;
}>;

export function validatePrivacyPolicyForm(form: PrivacyPolicyForm): string | null {
  if (form.title.trim() === '') return '제목을 입력해 주세요.';
  if (form.title.trim().length > 200) return '제목은 200자 이하여야 합니다.';
  if (form.body.trim() === '') return '처리방침 본문을 입력해 주세요.';
  if (form.body.length > 100_000) return '본문은 100,000자 이하여야 합니다.';
  if (form.bannerMessage.trim() === '') return '동의 배너 안내 문구를 입력해 주세요.';
  if (form.bannerMessage.trim().length > 500) return '배너 문구는 500자 이하여야 합니다.';
  if (form.effectiveAt !== '' && !/^\d{4}-\d{2}-\d{2}$/.test(form.effectiveAt)) {
    return '시행일은 YYYY-MM-DD 형식이어야 합니다.';
  }
  return null;
}
