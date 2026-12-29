'use client';


import { useCommonCodePage } from '@/features/system/code/hooks/useCommonCodePage';

import { CommonCodePageBodyPrimaryView } from './CommonCodePageBodyPrimaryView';
import { CommonCodePageBodySecondaryView } from './CommonCodePageBodySecondaryView';
import { useCommonCodePageBodyModel } from './useCommonCodePageBodyModel';

import { TableSkeleton } from '@sunset/ui';

function CommonCodePageBody({
  p,
}: Readonly<{ p: ReturnType<typeof useCommonCodePage> }>) {
  const model = useCommonCodePageBodyModel({ p });
  return (
    <div className="grid min-h-0 grid-cols-1 gap-4 lg:grid-cols-[32rem_1fr]">
        <CommonCodePageBodyPrimaryView model={model} />
        <CommonCodePageBodySecondaryView model={model} />
    </div>
  );
}

export function CommonCodePage() {
  const page = useCommonCodePage();
  if (page.loading) {
    return (
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <TableSkeleton rows={6} columns={4} />
      </div>
    );
  }
  if (!page.canRead) {
    return (
      <p className="text-sm text-slate-600">
        이 페이지에 접근할 권한이 없습니다.
      </p>
    );
  }
  return <CommonCodePageBody p={page} />;
}
