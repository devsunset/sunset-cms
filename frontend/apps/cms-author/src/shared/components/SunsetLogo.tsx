import { cn } from '@sunset/ui';

/**
 * SUNSET 브랜드 마크: 콘텐츠 블록 그리드(3x3).
 * 가운데 셀만 브론즈, 오른쪽 가운데 셀은 빈 아웃라인으로 비워 둔다.
 * 셀 색은 currentColor라 어두운 레일·밝은 패널 모두에서 읽히고,
 * 파비콘(icon.svg)·공개 사이트 로고와 같은 도형을 쓴다.
 */
export function SunsetMark({
  className,
}: Readonly<{ className?: string }>) {
  return (
    <svg viewBox="0 0 64 64" className={cn('h-8 w-8 shrink-0', className)} aria-hidden>
      <rect x="10.24" y="10.24" width="12.8" height="12.8" rx="2.56" fill="currentColor" />
      <rect x="25.6" y="10.24" width="12.8" height="12.8" rx="2.56" fill="currentColor" />
      <rect x="40.96" y="10.24" width="12.8" height="12.8" rx="2.56" fill="currentColor" />
      <rect x="10.24" y="25.6" width="12.8" height="12.8" rx="2.56" fill="currentColor" />
      <rect x="25.6" y="25.6" width="12.8" height="12.8" rx="2.56" fill="#B08D57" />
      <rect x="41.96" y="26.6" width="10.8" height="10.8" rx="2" fill="none" stroke="currentColor" stroke-opacity="0.35" stroke-width="2" />
      <rect x="10.24" y="40.96" width="12.8" height="12.8" rx="2.56" fill="currentColor" />
      <rect x="25.6" y="40.96" width="12.8" height="12.8" rx="2.56" fill="currentColor" />
      <rect x="40.96" y="40.96" width="12.8" height="12.8" rx="2.56" fill="currentColor" />
    </svg>
  );
}

/** 마크 + SUNSET 워드마크(대문자 유지). */
export function SunsetLogo({
  className,
  subtitle,
}: Readonly<{ className?: string; subtitle?: string }>) {
  return (
    <span className={cn('flex min-w-0 items-center gap-2.5', className)}>
      <SunsetMark />
      <span className="min-w-0">
        <span className="block truncate text-sm font-semibold leading-tight tracking-[0.08em] text-foreground">
          SUNSET
        </span>
        {subtitle ? (
          <span className="block truncate text-[11px] leading-tight text-muted-foreground">
            {subtitle}
          </span>
        ) : null}
      </span>
    </span>
  );
}
