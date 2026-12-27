export function maskIpForDisplay(raw: string | null | undefined): string | null {
  if (raw == null) return null;
  const s = raw.trim();
  if (s.length === 0) return null;
  // IPv4: 마지막 옥텟 마스킹
  const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(s);
  if (m != null) {
    return `${m[1]}.${m[2]}.${m[3]}.*`;
  }
  // 기타(IPv6/호스트명 등): 앞부분만 노출
  const head = s.slice(0, Math.min(12, s.length));
  return `${head}***`;
}

export function maskUserAgentForDisplay(raw: string | null | undefined): string | null {
  if (raw == null) return null;
  const s = raw.trim();
  if (s.length === 0) return null;
  const max = 80;
  if (s.length <= max) return s;
  return `${s.slice(0, max)}…`;
}

/** 목록 그리드 표시용 (백엔드 내보내기 `PiiDisplayMaskUtil.maskEmailForExport` 와 동일 규칙). */
export function maskEmailForDisplay(raw: string | null | undefined): string | null {
  if (raw == null) return null;
  const s = raw.trim();
  if (s.length === 0) return null;
  const at = s.indexOf('@');
  if (at <= 0 || at === s.length - 1) return '***';
  const local = s.slice(0, at);
  const domain = s.slice(at + 1);
  if (local.length === 0) return '***';
  const visible = local.length <= 2 ? local.slice(0, 1) : local.slice(0, 2);
  return `${visible}***@${domain}`;
}

/** 목록 그리드 표시용 (백엔드 내보내기 `PiiDisplayMaskUtil.maskPhoneForExport` 와 동일 규칙). */
export function maskPhoneForDisplay(raw: string | null | undefined): string | null {
  if (raw == null) return null;
  const s = raw.trim();
  if (s.length === 0) return null;
  const digits = s.replaceAll(/\D/g, '');
  if (digits.length < 4) return '****';
  if (digits.length >= 10) {
    const head = digits.slice(0, 3);
    const tail = digits.slice(-4);
    return `${head}-****-${tail}`;
  }
  return `${digits.slice(0, 1)}***`;
}

