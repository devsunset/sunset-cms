'use client';

import type { ReactNode } from 'react';

import type { MenuIconKey } from '@/features/system/rbac/services/rbac';

export function buildAdminNavIconsPrimary(cls: string): Partial<Record<MenuIconKey, ReactNode>> {
  return {
    home: (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        className={cls}
        aria-hidden
      >
        <path
          d="M3 10.5L12 3l9 7.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M5 10v10a2 2 0 0 0 2 2h4v-7h2v7h4a2 2 0 0 0 2-2V10"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    ),
    contents: (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        className={cls}
        aria-hidden
      >
        <path
          d="M12 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M18.4 2.6a2.1 2.1 0 0 1 3 3L12 15l-4 1 1-4 9.4-9.4z"
          strokeLinejoin="round"
        />
      </svg>
    ),
    new: (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        className={cls}
        aria-hidden
      >
        <path d="M12 5v14" strokeLinecap="round" />
        <path d="M5 12h14" strokeLinecap="round" />
      </svg>
    ),
    'content-type': (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        className={cls}
        aria-hidden
      >
        <rect x="4" y="3" width="16" height="18" rx="2" />
        <path d="M8 7h8" strokeLinecap="round" />
        <path d="M8 11h8" strokeLinecap="round" />
        <path d="M8 15h5" strokeLinecap="round" />
      </svg>
    ),
    'content-category': (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        className={cls}
        aria-hidden
      >
        <path
          d="M3 7h5l2 2h11v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7z"
          strokeLinejoin="round"
        />
        <path d="M3 7V5a2 2 0 0 1 2-2h4l2 2" strokeLinejoin="round" />
        <path d="M8 13h8" strokeLinecap="round" />
        <path d="M8 17h5" strokeLinecap="round" />
      </svg>
    ),
    deploy: (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        className={cls}
        aria-hidden
      >
        <path d="M12 3v10" strokeLinecap="round" />
        <path d="M8 9l4 4 4-4" strokeLinecap="round" strokeLinejoin="round" />
        <path
          d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"
          strokeLinecap="round"
        />
      </svg>
    ),
    assets: (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        className={cls}
        aria-hidden
      >
        <path d="M21 15V6a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9" />
        <path d="M8 21h8" strokeLinecap="round" />
        <path d="M12 17v4" strokeLinecap="round" />
      </svg>
    ),
    'asset-list': (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        className={cls}
        aria-hidden
      >
        <path d="M4 6h16" strokeLinecap="round" />
        <path d="M4 12h10" strokeLinecap="round" />
        <path d="M4 18h16" strokeLinecap="round" />
        <path d="M18 12l2 2-2 2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
    'asset-edit': (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        className={cls}
        aria-hidden
      >
        <path d="M12 20h9" strokeLinecap="round" />
        <path
          d="M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4 11.5-11.5z"
          strokeLinejoin="round"
        />
      </svg>
    ),
    'asset-trash': (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        className={cls}
        aria-hidden
      >
        <path d="M4 7h16" strokeLinecap="round" />
        <path d="M10 11v6" strokeLinecap="round" />
        <path d="M14 11v6" strokeLinecap="round" />
        <path
          d="M6 7l1 14a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-14"
          strokeLinejoin="round"
        />
        <path
          d="M9 7V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v3"
          strokeLinecap="round"
        />
      </svg>
    ),
    'asset-version': (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        className={cls}
        aria-hidden
      >
        <path d="M12 8V4l-4 4 4 4V8z" strokeLinejoin="round" />
        <path d="M20 12a8 8 0 1 1-2.34-5.66" strokeLinecap="round" />
      </svg>
    ),
    'asset-category': (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        className={cls}
        aria-hidden
      >
        <path
          d="M3 7h6l2 2h10v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7z"
          strokeLinejoin="round"
        />
        <path d="M7 13h10" strokeLinecap="round" />
        <path d="M7 17h6" strokeLinecap="round" />
      </svg>
    ),
    'site-menus': (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        className={cls}
        aria-hidden
      >
        <path d="M4 6h16" strokeLinecap="round" />
        <path d="M8 12h12" strokeLinecap="round" />
        <path d="M8 18h12" strokeLinecap="round" />
        <path d="M4 12h1" strokeLinecap="round" />
        <path d="M4 18h1" strokeLinecap="round" />
      </svg>
    ),
    'site-pages': (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        className={cls}
        aria-hidden
      >
        <path
          d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"
          strokeLinejoin="round"
        />
        <path d="M14 2v6h6" strokeLinejoin="round" />
      </svg>
    ),
    'site-banners': (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        className={cls}
        aria-hidden
      >
        <path d="M4 3v18" strokeLinecap="round" />
        <path d="M4 3h12l-3 4.5L16 12H4" strokeLinejoin="round" />
      </svg>
    ),
    'site-popups': (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        className={cls}
        aria-hidden
      >
        <rect x="2" y="7" width="13" height="11" rx="2" />
        <path
          d="M7 7V5a2 2 0 0 1 2-2h11a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-2"
          strokeLinejoin="round"
        />
      </svg>
    ),
    'site-tags': (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        className={cls}
        aria-hidden
      >
        <path d="M20.59 13.41L11 3H4v7l9.59 9.59a2 2 0 0 0 2.82 0l4.18-4.18a2 2 0 0 0 0-2.82z" />
        <circle cx="7.5" cy="7.5" r="1.5" />
      </svg>
    ),
    'site-authors': (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        className={cls}
        aria-hidden
      >
        <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" strokeLinecap="round" />
        <path
          d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"
          strokeLinejoin="round"
        />
        <path d="M8 7h8" strokeLinecap="round" />
        <path d="M8 11h6" strokeLinecap="round" />
        <path d="M12 15l2 2 4-4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
    'site-posts': (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        className={cls}
        aria-hidden
      >
        <rect x="3" y="3" width="18" height="18" rx="2" />
        <rect x="6" y="6" width="5" height="5" rx="1" />
        <path d="M14 7h4" strokeLinecap="round" />
        <path d="M14 11h4" strokeLinecap="round" />
        <path d="M6 15h12" strokeLinecap="round" />
        <path d="M6 19h8" strokeLinecap="round" />
      </svg>
    ),
    'site-css-themes': (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        className={cls}
        aria-hidden
      >
        <circle cx="12" cy="12" r="9" />
        <circle cx="8.5" cy="10" r="1.4" fill="currentColor" stroke="none" />
        <circle cx="12" cy="7.5" r="1.4" fill="currentColor" stroke="none" />
        <circle cx="15.5" cy="10" r="1.4" fill="currentColor" stroke="none" />
        <path
          d="M12 21c-1.2-1.8.4-3.4 2.2-3.6 1.5-.2 2.3-1 2.3-2.4"
          strokeLinecap="round"
        />
      </svg>
    ),
    'site-quality-check': (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        className={cls}
        aria-hidden
      >
        <path
          d="M10 14a5 5 0 0 0 7.07 0l2.83-2.83a5 5 0 0 0-7.07-7.07L11.5 5.43"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M14 10a5 5 0 0 0-7.07 0L4.1 12.83a5 5 0 0 0 7.07 7.07l1.33-1.33"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path d="m15.5 15.5 2 2 3.5-3.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
    'managements-posts': (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        className={cls}
        aria-hidden
      >
        <rect x="3" y="3" width="18" height="18" rx="2" />
        <rect x="6" y="6" width="5" height="5" rx="1" />
        <path d="M14 7h4" strokeLinecap="round" />
        <path d="M14 11h4" strokeLinecap="round" />
        <path d="M6 15h12" strokeLinecap="round" />
        <path d="M6 19h8" strokeLinecap="round" />
      </svg>
    ),
    'managements-popups': (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        className={cls}
        aria-hidden
      >
        <rect x="2" y="7" width="13" height="11" rx="2" />
        <path
          d="M7 7V5a2 2 0 0 1 2-2h11a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-2"
          strokeLinejoin="round"
        />
      </svg>
    ),
    'managements-banners': (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        className={cls}
        aria-hidden
      >
        <path d="M4 3v18" strokeLinecap="round" />
        <path d="M4 3h12l-3 4.5L16 12H4" strokeLinejoin="round" />
      </svg>
    ),
    'managements-tags': (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        className={cls}
        aria-hidden
      >
        <path d="M20.59 13.41L11 3H4v7l9.59 9.59a2 2 0 0 0 2.82 0l4.18-4.18a2 2 0 0 0 0-2.82z" />
        <circle cx="7.5" cy="7.5" r="1.5" />
      </svg>
    ),
    'managements-authors': (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        className={cls}
        aria-hidden
      >
        <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" strokeLinecap="round" />
        <path
          d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"
          strokeLinejoin="round"
        />
        <path d="M8 7h8" strokeLinecap="round" />
        <path d="M8 11h6" strokeLinecap="round" />
        <path d="M12 15l2 2 4-4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
  };
}
