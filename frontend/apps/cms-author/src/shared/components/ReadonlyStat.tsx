'use client';

type ReadonlyStatProps = Readonly<{
  label: string;
  value: string;
}>;

/** 사용자 상세·계정 신청 등 읽기 전용 필드 블록(그리드·감사 영역 공통). */
export function ReadonlyStat({ label, value }: ReadonlyStatProps) {
  return (
    <div className="rounded-md border border-border bg-card px-3 py-2">
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      <p className="mt-1 font-mono text-[13px] tabular-nums text-foreground">{value}</p>
    </div>
  );
}
