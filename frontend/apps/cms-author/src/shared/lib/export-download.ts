/**
 * BFF 내보내기(파일 다운로드) 공통 — features와 무관한 순수 유틸.
 */

/** 내보내기 확인 다이얼로그에서 사용하는 모드 (null = 닫힘). */
export type ExportReasonDialogMode = 'page' | 'all' | null;

/**
 * ExportReasonDialog 제목 문자열 (중첩 삼항 대신 if 체인).
 */
export function exportReasonDialogTitle(exportOpen: ExportReasonDialogMode): string {
  if (exportOpen === 'page') {
    return '현재 페이지 다운로드';
  }
  if (exportOpen === 'all') {
    return '전체 다운로드';
  }
  return '';
}

/**
 * Content-Disposition에서 파일명 추출 (RFC 5987 filename* 우선).
 */
export function parseContentDispositionFilename(cd: string | null): string | null {
  if (cd == null || cd.length === 0) return null;
  const star = /filename\*=UTF-8''([^;\s]+)/i.exec(cd);
  if (star?.[1]) {
    try {
      return decodeURIComponent(star[1].replaceAll('"', '').trim());
    } catch {
      return star[1];
    }
  }
  const quoted = /filename="([^"]+)"/i.exec(cd);
  if (quoted?.[1]) return quoted[1];
  const plain = /filename=([^;\s]+)/i.exec(cd);
  if (plain?.[1]) return plain[1].replaceAll(/^"|"$/g, '');
  return null;
}

/**
 * BFF 내보내기 POST 후 Blob 저장. 실패 시 JSON 메시지를 읽어 Error throw.
 */
export async function runExportPost(path: string, body: Record<string, unknown>): Promise<void> {
  const res = await fetch(path, {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const ct = res.headers.get('content-type') ?? '';
    if (ct.includes('application/json')) {
      const j = (await res.json()) as { message?: string };
      throw new Error(j.message ?? `요청 실패 (${res.status})`);
    }
    throw new Error(`요청 실패 (${res.status})`);
  }

  const blob = await res.blob();
  const name = parseContentDispositionFilename(res.headers.get('content-disposition')) ?? 'export.bin';
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

/**
 * 새 창 없이 브라우저 다운로드를 시도합니다.
 * `download` 속성은 cross-origin URL에서 무시될 수 있습니다.
 */
export function triggerDownloadFromUrl(url: string, suggestedFilename: string): void {
  const safe = suggestedFilename.replace(/[/\\?%*:|"<>]/g, '_').trim() || 'download';
  const a = document.createElement('a');
  a.href = url;
  a.download = safe;
  a.rel = 'noopener noreferrer';
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  a.remove();
}
