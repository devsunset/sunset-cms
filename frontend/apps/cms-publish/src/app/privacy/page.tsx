import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { getPrivacyPolicy } from '@/features/site/services/site-config-server';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const policy = await getPrivacyPolicy();
  return {
    title: policy?.title ?? '개인정보 처리방침',
    description: '쿠키·개인정보 처리에 관한 안내입니다.',
  };
}

/**
 * 공개 개인정보 처리방침 페이지. 관리자가 비공개로 두면 404다.
 * 본문은 일반 텍스트이며 줄바꿈을 그대로 표시한다(HTML 주입 없음).
 */
export default async function PrivacyPolicyPage() {
  const policy = await getPrivacyPolicy();
  if (policy == null) {
    notFound();
  }
  const paragraphs = policy.body.split(/\n{2,}/).filter((part) => part.trim() !== '');
  return (
    <article className="mx-auto w-full max-w-3xl">
      <h1 className="text-foreground text-3xl font-semibold tracking-tight">
        {policy.title}
      </h1>
      <p className="text-muted-foreground mt-3 text-sm">
        버전 {policy.version}
        {policy.effectiveAt ? ` · 시행일 ${policy.effectiveAt}` : ''}
      </p>
      <div className="mt-8 space-y-5">
        {paragraphs.map((paragraph, index) => (
          <p
            key={index}
            className="text-foreground/90 text-[15px] leading-relaxed whitespace-pre-line break-keep"
          >
            {paragraph.trim()}
          </p>
        ))}
      </div>
    </article>
  );
}
