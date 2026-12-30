/**
 * 이미지가 아닌 MIME(문서 등)에 대한 **플레이스홀더 아이콘** + 짧은 라벨.
 * 목록 카드·업로드 위저드에서 썸네일 대신 사용. SVG는 인라인(추가 아이콘 패키지 없음).
 */

export function documentTypeLabel(mimeLower: string): string {
  const m = mimeLower.trim().toLowerCase();
  if (m === 'application/pdf') return 'PDF';
  if (m === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') return 'Word';
  if (m === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet') return 'Excel';
  if (m === 'application/vnd.openxmlformats-officedocument.presentationml.presentation') return 'PowerPoint';
  if (m === 'text/plain') return '텍스트';
  if (m === 'text/csv') return 'CSV';
  if (m.startsWith('text/')) return '문서';
  return '파일';
}

type DocumentTypeIconProps = Readonly<{
  mimeType: string | null | undefined;
  className?: string;
  /** 카드(목록) / 업로드 단계(compact) */
  variant?: 'card' | 'compact';
  'aria-label'?: string;
}>;

export function DocumentTypeIcon({
  mimeType,
  className,
  variant = 'card',
  'aria-label': ariaLabel,
}: DocumentTypeIconProps) {
  const m = (mimeType ?? '').trim().toLowerCase();
  const label = documentTypeLabel(m);
  const iconClass = variant === 'card' ? 'h-14 w-14' : 'h-12 w-12';

  const svg = (() => {
    if (m === 'application/pdf') {
      return (
        <svg className={iconClass} viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
          <rect x="8" y="6" width="28" height="36" rx="2" fill="#B35547" />
          <path d="M14 16h20M14 22h20M14 28h14" stroke="white" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    }
    if (m === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') {
      return (
        <svg className={iconClass} viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
          <rect x="8" y="6" width="28" height="36" rx="2" fill="#3F3F46" />
          <path d="M14 14h14M14 20h18M14 26h18M14 32h12" stroke="white" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    }
    if (m === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet') {
      return (
        <svg className={iconClass} viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
          <rect x="8" y="6" width="28" height="36" rx="2" fill="#5C7A61" />
          <rect x="14" y="14" width="18" height="18" rx="1" stroke="white" strokeWidth="2" fill="none" />
          <path d="M22 14v18M14 22h18" stroke="white" strokeWidth="2" />
        </svg>
      );
    }
    if (m === 'application/vnd.openxmlformats-officedocument.presentationml.presentation') {
      return (
        <svg className={iconClass} viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
          <rect x="8" y="6" width="28" height="36" rx="2" fill="#B96F0D" />
          <rect x="12" y="16" width="24" height="14" rx="1" stroke="white" strokeWidth="2" fill="none" />
          <circle cx="18" cy="36" r="2" fill="white" />
        </svg>
      );
    }
    if (m === 'text/plain' || m === 'text/csv') {
      return (
        <svg className={iconClass} viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
          <rect x="10" y="8" width="24" height="32" rx="2" fill="#71717A" />
          <path d="M16 16h12M16 22h12M16 28h8" stroke="white" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    }
    return (
      <svg className={iconClass} viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <rect x="10" y="8" width="24" height="32" rx="2" fill="#A1A1AA" />
        <path d="M16 18h12M16 24h12M16 30h8" stroke="white" strokeWidth="2" strokeLinecap="round" />
      </svg>
    );
  })();

  const wrap =
    variant === 'card'
      ? 'flex h-36 w-full flex-col items-center justify-center gap-2 rounded-lg bg-slate-50 px-2'
      : 'flex min-h-[11rem] w-full flex-col items-center justify-center gap-2 rounded-md border border-slate-200 bg-slate-50 px-3 py-4';

  return (
    <div className={`${wrap} ${className ?? ''}`} role="img" aria-label={ariaLabel ?? `${label} 문서`}>
      {svg}
      {variant === 'card' ? (
        <span className="text-center text-[11px] font-medium text-slate-600">{label}</span>
      ) : null}
    </div>
  );
}
