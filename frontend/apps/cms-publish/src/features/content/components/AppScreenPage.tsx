import Link from 'next/link';

import { getAppScreen } from '@sunset/cms-pages';

export default function AppScreenPage({
  screenKey,
  bindingParams,
}: Readonly<{ screenKey: string; bindingParams?: Record<string, unknown> | null }>) {
  const Screen = getAppScreen(screenKey);
  if (Screen != null) {
    return <Screen bindingParams={bindingParams} />;
  }
  return (
    <section className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <h1 className="break-keep text-3xl font-extrabold tracking-tight">화면 모듈 연결</h1>
      <p className="mt-3 text-sm text-muted-foreground">
        이 경로는 콘텐츠 상세가 아니라 기능 화면으로 연결된 노드입니다.
      </p>
      <p className="mt-2 rounded-md bg-slate-100 px-3 py-2 font-mono text-sm">
        screen: {screenKey}
      </p>
      <Link href="/" className="mt-6 inline-block text-primary hover:underline">
        홈으로 이동
      </Link>
    </section>
  );
}
