'use client';

import {
  createContext,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
  useContext,
  useState,
} from 'react';

const SystemAdminHeaderSetActionsContext = createContext<Dispatch<SetStateAction<ReactNode>> | null>(null);

const SystemAdminHeaderActionsSlotContext = createContext<ReactNode>(null);

export function SystemAdminHeaderActionsProvider({ children }: { readonly children: ReactNode }) {
  const [actions, setActions] = useState<ReactNode>(null);
  return (
    <SystemAdminHeaderSetActionsContext.Provider value={setActions}>
      <SystemAdminHeaderActionsSlotContext.Provider value={actions}>{children}</SystemAdminHeaderActionsSlotContext.Provider>
    </SystemAdminHeaderSetActionsContext.Provider>
  );
}

/** 다운로드 버튼 등 — setter만 사용하는 페이지는 `actions` 변경 시 리렌더되지 않음 */
export function useSystemAdminHeaderSetActions(): Dispatch<SetStateAction<ReactNode>> {
  const ctx = useContext(SystemAdminHeaderSetActionsContext);
  if (ctx == null) {
    throw new Error('useSystemAdminHeaderSetActions must be used within SystemAdminHeaderActionsProvider');
  }
  return ctx;
}

/** 헤더 우측 슬롯(구독 시 actions 변경마다 리렌더) */
export function useOptionalSystemAdminHeaderActionsSlot(): ReactNode {
  return useContext(SystemAdminHeaderActionsSlotContext);
}
