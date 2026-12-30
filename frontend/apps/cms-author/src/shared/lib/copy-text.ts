/**
 * 클립보드 복사 공용 유틸.
 *
 * navigator.clipboard는 보안 컨텍스트(HTTPS/localhost)에서만 동작하므로,
 * 실패하면 숨긴 textarea + execCommand('copy')로 폴백한다. 관리 화면과
 * 가이드 모달이 같은 폴백을 쓰도록 한곳에 둔다.
 */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // clipboard API가 없거나 권한이 거부된 경우 아래 폴백으로 시도한다.
  }
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    textarea.setSelectionRange(0, text.length);
    const ok = document.execCommand('copy');
    textarea.remove();
    return ok;
  } catch {
    return false;
  }
}
