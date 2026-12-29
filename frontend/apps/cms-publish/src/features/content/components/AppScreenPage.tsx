import Link from 'next/link';

import { getAppScreen } from '@sunset/cms-pages';

export function AppScreenPage({
  screenKey,
  bindingParams,
}: Readonly<{
  screenKey: string;
  bindingParams?: Record<string, unknown> | null;
}>) {
  const Screen = getAppScreen(screenKey);
  if (Screen != null) {
    return <Screen bindingParams={bindingParams} />;
  }
  return (
    <section className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <h1 className="text-3xl font-semibold tracking-tight break-keep">
        화면 모듈 연결
      </h1>
      <p className="text-muted-foreground mt-3 text-sm">
        이 경로는 콘텐츠 상세가 아니라 기능 화면으로 연결된 노드입니다.
      </p>
      <p className="bg-muted text-foreground mt-2 rounded-lg px-3 py-2 font-mono text-sm">
        screen: {screenKey}
      </p>
      <Link href="/" className="text-primary mt-6 inline-block hover:underline">
        홈으로 이동
      </Link>
    </section>
  );
}
