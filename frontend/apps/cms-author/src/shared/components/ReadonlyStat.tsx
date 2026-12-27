'use client';

type ReadonlyStatProps = Readonly<{
  label: string;
  value: string;
}>;

/** 사용자 상세·계정 신청 등 읽기 전용 필드 블록(그리드·감사 영역 공통). */
export function ReadonlyStat({ label, value }: ReadonlyStatProps) {
  return (
    <div className="rounded-lg border border-slate-200/80 bg-white/60 px-3 py-2.5">
      <p className="text-xs font-medium text-slate-500">{label}</p>
      <p className="mt-1 font-mono text-sm tabular-nums text-slate-800">{value}</p>
    </div>
  );
}
