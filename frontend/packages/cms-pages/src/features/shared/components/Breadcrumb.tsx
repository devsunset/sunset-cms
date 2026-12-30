import Link from 'next/link';

export type BreadcrumbItem = Readonly<{
  label: string;
  href?: string;
}>;

function HomeIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="size-3.5 shrink-0"
    >
      <path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z" />
    </svg>
  );
}

function ChevronIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="text-muted-foreground/60 size-3.5 shrink-0"
    >
      <path d="m9 6 6 6-6 6" />
    </svg>
  );
}

/**
 * 공개 사이트 현재 위치 표시. 홈을 제외한 모든 화면이 같은 자리·같은
 * 모양으로 쓴다. 마지막 항목이 현재 화면이며 링크를 걸지 않는다.
 */
export function Breadcrumb({
  items,
  ariaLabel,
  className = '',
}: Readonly<{
  items: readonly BreadcrumbItem[];
  ariaLabel: string;
  className?: string;
}>) {
  if (items.length === 0) return null;
  return (
    <nav aria-label={ariaLabel} className={className}>
      <ol className="border-border bg-muted/50 inline-flex max-w-full items-center gap-0.5 rounded-full border py-1 pr-3.5 pl-1.5 text-[13px] shadow-[inset_0_1px_0_rgba(255,255,255,0.6),0_1px_2px_rgba(15,23,42,0.05)]">
        {items.map((item, index) => {
          const isCurrent = index === items.length - 1;
          return (
            <li
              key={`${index}-${item.label}`}
              className="flex min-w-0 items-center gap-0.5"
            >
              {index > 0 ? <ChevronIcon /> : null}
              {isCurrent || !item.href ? (
                <span
                  aria-current={isCurrent ? 'page' : undefined}
                  title={item.label}
                  className="text-foreground inline-flex min-h-9 min-w-0 items-center gap-1.5 px-1.5 font-semibold"
                >
                  <span
                    aria-hidden="true"
                    className="size-1.5 shrink-0 rounded-full bg-[hsl(var(--sunset-amber))]"
                  />
                  <span className="truncate">{item.label}</span>
                </span>
              ) : (
                <Link
                  href={item.href}
                  className="text-muted-foreground hover:bg-background hover:text-foreground focus-visible:ring-ring inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-full px-2.5 font-medium transition-all hover:shadow-sm focus-visible:ring-2 focus-visible:outline-none"
                >
                  {index === 0 ? <HomeIcon /> : null}
                  {item.label}
                </Link>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
