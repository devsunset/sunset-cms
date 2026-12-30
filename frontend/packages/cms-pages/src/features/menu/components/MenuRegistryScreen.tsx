import { screenText } from '../../../lib/locale';
import type { ScreenProps } from '../../../types';

type MenuRegistryScreenConfig = Readonly<{ label: string; path: string }>;

/**
 * 목록 템플릿 키의 안내 화면.
 * 실제 공개 렌더링은 경로 prefix 목록 주입(renderPathPrefixNodeScreen)이
 * 담당하고, 이 화면은 노드 역할이 목록형이 아닐 때의 폴백이다.
 */
export function createMenuRegistryScreen(config: MenuRegistryScreenConfig) {
  return function MenuRegistryScreen(props: ScreenProps) {
    const locale = props.locale ?? 'ko';
    return (
      <section className="text-muted-foreground mx-auto max-w-4xl px-4 py-6 text-sm sm:px-6">
        <p>
          {screenText(
            locale,
            `${config.label} 메뉴 화면은 ${config.path ? `${config.path} 경로로 접속할 때 ` : ''}하위 발행 콘텐츠 목록이 표시됩니다.`,
            `The ${config.label} menu shows its published contents${config.path ? ` at ${config.path}` : ''}.`,
          )}
        </p>
      </section>
    );
  };
}
