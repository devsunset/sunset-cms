'use client';

import type { ReactNode } from 'react';

/**
 * 자산 하위 라우트 공통 레이아웃. 화면 전환은 사이드바(자산 조회·삭제 관리)에서 처리한다.
 */
export default function AssetsLayout({ children }: Readonly<{ children: ReactNode }>) {
  /** 목록 본문에서 내부 스크롤만 쓰도록 바깥은 넘치지 않게 막는다. */
  return <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">{children}</div>;
}
