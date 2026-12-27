import type { ReactNode } from 'react';

type DiffLayoutProps = Readonly<{
  children: ReactNode;
}>;

/** Diff 전용: 관리자 좌측 메뉴/상단바 없이 본문만. */
export default function DiffLayout({ children }: DiffLayoutProps) {
  return <div className="min-h-dvh bg-background">{children}</div>;
}

