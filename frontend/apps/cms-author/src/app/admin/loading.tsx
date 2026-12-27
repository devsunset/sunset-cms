import { Skeleton, TableSkeleton } from '@sunset/ui';

/**
 * 관리자 화면 전환 로딩. 실제 화면과 같은 골격(제목 → 검색 패널 → 목록)을
 * 스켈레톤으로 잡아 화면이 튀지 않게 한다.
 */
export default function AdminLoading() {
  return (
    <div
      role="status"
      aria-busy
      aria-label="화면을 불러오는 중"
      className="flex min-h-0 flex-1 flex-col gap-4"
    >
      <div className="space-y-2">
        <Skeleton className="h-6 w-44" />
        <Skeleton className="h-3.5 w-72 max-w-full" />
      </div>
      <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-sm">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }, (_, i) => (
            <div key={i} className="space-y-1.5">
              <Skeleton className="h-3 w-16" />
              <Skeleton className="h-9 w-full" />
            </div>
          ))}
        </div>
      </div>
      <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow">
        <div className="border-b-2 border-b-amber-500/70 bg-slate-800 px-4 py-3">
          <Skeleton className="h-3 w-40 bg-white/25" />
        </div>
        <TableSkeleton rows={7} columns={5} />
      </div>
    </div>
  );
}
