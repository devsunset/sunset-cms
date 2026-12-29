'use client';


import { type ContentsPageModel, useContentsPageModel } from '@/features/content/content/hooks/useContentsPageModel';

import { ContentsPageViewPrimaryView } from './ContentsPageViewPrimaryView';
import { ContentsPageViewSecondaryView } from './ContentsPageViewSecondaryView';
import { useContentsPageViewModel } from './useContentsPageViewModel';

function ContentsPageView(props: Readonly<ContentsPageModel>) {
  const model = useContentsPageViewModel(props);
  return (
    <div className="w-full space-y-6">
        <ContentsPageViewPrimaryView model={model} />
        <ContentsPageViewSecondaryView model={model} />
    </div>
  );
}

export function ContentsPage() {
  return <ContentsPageView {...useContentsPageModel()} />;
}
