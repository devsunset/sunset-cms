'use client';

import { use, useMemo } from 'react';

import { ContentRevisionDiffPanel } from '@/features/content/diff';
import { ContentDiffForcePopupGate } from '@/features/content/diff/components/ContentDiffForcePopupGate';

type PageProps = Readonly<{
  params: Promise<{ id: string }>;
}>;

export default function ContentDiffWindowPage({ params }: PageProps) {
  const { id } = use(params);
  const contentId = useMemo(() => {
    const n = Number(id);
    return Number.isFinite(n) && n > 0 ? n : null;
  }, [id]);

  return (
    <div className="mx-auto w-full max-w-[90rem] p-4 md:p-6">
      {contentId != null && contentId >= 1 ? <ContentDiffForcePopupGate contentId={contentId} /> : null}
      <div className="mb-4">
        <h2 className="text-lg font-semibold text-slate-900">콘텐츠 Diff</h2>
        <p className="text-xs text-slate-500">라이브(cms_content) ↔ 활성 리비전(cms_content_revision)</p>
      </div>

      <ContentRevisionDiffPanel contentId={contentId} />
    </div>
  );
}

