import type { ScreenProps } from '../../../types';

/** Author 레지스트리·AppScreen 단독 진입용. 실제 목록은 Publish `[...slug]`에서 경로 데이터와 함께 렌더한다. */
export function Menu2RegistryScreen(_props: ScreenProps) {
  return (
    <section className="mx-auto max-w-4xl px-4 py-6 text-sm text-muted-foreground sm:px-6">
      <p>
        이 모듈 화면은 <code className="rounded bg-slate-100 px-1 font-mono text-slate-800">/menu2</code> 경로로 접속할 때
        하위 발행 콘텐츠 목록이 표시됩니다.
      </p>
    </section>
  );
}
