import type { ScreenProps } from '../../../types';

type MenuRegistryScreenConfig = Readonly<{ label: string; path: string }>;

/** menu1~5 레지스트리 안내 화면의 단일 구현. 메뉴별 차이는 label/path뿐이다. */
export function createMenuRegistryScreen(config: MenuRegistryScreenConfig) {
  return function MenuRegistryScreen(_props: ScreenProps) {
    return (
      <section className="mx-auto max-w-4xl px-4 py-6 text-sm text-muted-foreground sm:px-6">
        <p>
          {config.label} 메뉴 화면은{' '}
          <code className="rounded bg-muted px-1 font-mono text-foreground">{config.path}</code>{' '}
          경로로 접속할 때 하위 발행 콘텐츠 목록이 표시됩니다.
        </p>
      </section>
    );
  };
}
