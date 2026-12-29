'use client';

import { type ReactNode } from 'react';

import { type MenuIconKey } from '@/features/system/rbac/services/rbac';

import { buildAdminNavIconsPrimary } from './AdminNavIconsPrimary';
import { buildAdminNavIconsSecondary } from './AdminNavIconsSecondary';

export function NavIcon({ name }: { readonly name: MenuIconKey }) {
  const cls = 'h-[18px] w-[18px] shrink-0';
  const map: Partial<Record<MenuIconKey, ReactNode>> = {
    ...buildAdminNavIconsPrimary(cls),
    ...buildAdminNavIconsSecondary(cls),
  };

  const iconNode = Object.entries(map).find(([key]) => key === name)?.[1];
  return (
    iconNode ?? (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        className={cls}
        aria-hidden
      >
        <circle cx="12" cy="12" r="9" />
        <path d="M8 12h8" strokeLinecap="round" />
      </svg>
    )
  );
}
