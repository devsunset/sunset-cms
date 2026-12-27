'use client';

import { createContext, type ReactNode, useCallback, useContext, useMemo, useState } from 'react';

export type AdminHeadingOverride = Readonly<{
  label: string;
  description: string;
}>;

type Ctx = Readonly<{
  override: AdminHeadingOverride | null;
  setOverride: (next: AdminHeadingOverride | null) => void;
}>;

const AdminHeadingOverrideContext = createContext<Ctx | null>(null);

export function AdminHeadingOverrideProvider({ children }: Readonly<{ children: ReactNode }>) {
  const [override, setOverrideState] = useState<AdminHeadingOverride | null>(null);
  const setOverride = useCallback((next: AdminHeadingOverride | null) => {
    setOverrideState(next);
  }, []);
  const value = useMemo(() => ({ override, setOverride }), [override, setOverride]);
  return <AdminHeadingOverrideContext.Provider value={value}>{children}</AdminHeadingOverrideContext.Provider>;
}

/** 레이아웃 헤더 제목·부제 덮어쓰기(예: 콘텐츠 단건 편집) */
export function useOptionalAdminHeadingOverride(): AdminHeadingOverride | null {
  return useContext(AdminHeadingOverrideContext)?.override ?? null;
}

export function useSetAdminHeadingOverride(): (next: AdminHeadingOverride | null) => void {
  const ctx = useContext(AdminHeadingOverrideContext);
  if (ctx == null) {
    throw new Error('useSetAdminHeadingOverride must be used within AdminHeadingOverrideProvider');
  }
  return ctx.setOverride;
}
