import { cn } from '@sunset/ui';

/**
 * SUNSET 브랜드 마크: 잉크 타일 + 앰버 반원(지는 해) + 지평선 + 콘텐츠 줄.
 * 앰버는 로고·활성 인디케이터·차트 강조에만 쓰는 브랜드 색이다.
 * 파비콘(icon.svg)·공개 사이트 로고와 같은 도형을 쓴다.
 */
export function SunsetMark({
  className,
}: Readonly<{ className?: string }>) {
  return (
    <svg viewBox="0 0 64 64" className={cn('h-8 w-8 shrink-0', className)} aria-hidden>
      <rect x="2" y="2" width="60" height="60" rx="13" fill="#18181B" />
      <path d="M19 36a13 13 0 0 1 26 0Z" fill="#F59E0B" />
      <rect x="13" y="36" width="38" height="3.5" rx="1.75" fill="#FFFFFF" />
      <rect x="20" y="44.5" width="24" height="3" rx="1.5" fill="#A1A1AA" />
      <rect x="25" y="51" width="14" height="3" rx="1.5" fill="#F59E0B" />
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
