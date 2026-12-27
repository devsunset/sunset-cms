import type { ReactNode } from 'react';

/** 공통코드 관리 하위 화면 래퍼(탭 없음 — 단일 목록) */
export default function CommonCodesLayout({ children }: Readonly<{ children: ReactNode }>) {
  return <div className="min-h-0 min-w-0 flex-1">{children}</div>;
}
