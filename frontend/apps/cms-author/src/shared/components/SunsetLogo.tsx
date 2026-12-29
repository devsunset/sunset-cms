import { cn } from '@sunset/ui';

/**
 * SUNSET 브랜드 마크: 지평선 위로 지는 해(앰버 반원) + 지평선.
 * 앰버는 로고·활성 인디케이터·차트 강조에만 쓰는 브랜드 색이다.
 * 파비콘(icon.svg)·공개 사이트 로고와 같은 도형을 쓴다.
 */
export function SunsetMark({
  className,
}: Readonly<{ className?: string }>) {
  return (
    <svg viewBox="0 0 64 64" className={cn('h-8 w-8 shrink-0', className)} aria-hidden>
      <rect x="2" y="2" width="60" height="60" rx="14" fill="#18181B" />
      <path d="M19 39a13 13 0 0 1 26 0Z" fill="#E29E28" />
      <rect x="13" y="39" width="38" height="3.5" rx="1.75" fill="#FAFAFA" />
      <rect x="22" y="47" width="20" height="3" rx="1.5" fill="#E29E28" opacity="0.55" />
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
