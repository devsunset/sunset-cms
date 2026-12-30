'use client';

import { useState } from 'react';

import { useClientSiteLocale } from '@/features/site/lib/use-client-locale';


/** 게시물 공유(링크 복사·시스템 공유)와 인쇄. */
export function ArticleActions({ title }: Readonly<{ title: string }>) {
  const [copied, setCopied] = useState(false);
  const en = useClientSiteLocale() === 'en';
  const shareLabel = en ? 'Share' : '공유하기';
  const copiedLabel = en ? 'Link copied' : '링크가 복사됐습니다';

  const share = async () => {
    const url = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({ title, url });
        return;
      } catch {
        // 사용자가 취소하면 복사 폴백으로 넘어가지 않는다.
        return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const buttonClass =
    'border-border text-foreground hover:border-foreground inline-flex h-11 items-center rounded-full border px-5 text-sm font-medium transition-colors';
  return (
    <div className="flex flex-wrap items-center gap-3">
      <button
        type="button"
        onClick={() => void share()}
        className={buttonClass}
      >
        {copied ? copiedLabel : shareLabel}
      </button>
      <button
        type="button"
        onClick={() => window.print()}
        className={buttonClass}
      >
        {en ? 'Print' : '인쇄하기'}
      </button>
    </div>
  );
}
