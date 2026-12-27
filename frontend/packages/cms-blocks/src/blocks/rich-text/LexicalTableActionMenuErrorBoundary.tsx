'use client';

import { Component, type ErrorInfo, type ReactNode } from 'react';

type Props = Readonly<{
  children: ReactNode;
}>;

type State = Readonly<{ hasError: boolean }>;

/**
 * 테이블 셀 ⋁ 드롭다운 렌더/effect 중 예외가 Lexical/Next 전역 에러로 번지지 않도록 격리합니다.
 */
export class LexicalTableActionMenuErrorBoundary extends Component<Props, State> {
  public constructor(props: Props) {
    super(props);
    this.state = { hasError: false };
  }

  public static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  public override componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('[LexicalTableActionMenu] UI 오류(아래 스택 확인)', error, info.componentStack);
  }

  public override render(): ReactNode {
    if (this.state.hasError) {
      return (
        <p className="pointer-events-auto max-w-[12rem] rounded border border-destructive/50 bg-destructive/10 px-2 py-1 text-xs text-destructive">
          셀 메뉴를 표시하지 못했습니다. 콘솔 로그를 확인하세요.
        </p>
      );
    }
    return this.props.children;
  }
}
