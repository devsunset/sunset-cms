import type { ScreenProps } from '../../../types';

type MenuRegistryScreenConfig = Readonly<{ label: string; path: string }>;

/**
 * 목록 템플릿 키의 안내 화면.
 * 실제 공개 렌더링은 경로 prefix 목록 주입(renderPathPrefixNodeScreen)이
 * 담당하고, 이 화면은 노드 역할이 목록형이 아닐 때의 폴백이다.
 */
export function createMenuRegistryScreen(config: MenuRegistryScreenConfig) {
  return function MenuRegistryScreen(_props: ScreenProps) {
    return (
      <section className="text-muted-foreground mx-auto max-w-4xl px-4 py-6 text-sm sm:px-6">
        <p>
          {config.label} 메뉴 화면은{' '}
          {config.path ? (
            <>
              <code className="bg-muted text-foreground rounded px-1 font-mono">
                {config.path}
              </code>{' '}
              경로로 접속할 때{' '}
            </>
          ) : null}
          하위 발행 콘텐츠 목록이 표시됩니다.
        </p>
      </section>
    );
  };
}
