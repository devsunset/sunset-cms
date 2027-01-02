'use client';

import type { ReactNode } from 'react';

import type { MenuIconKey } from '@/features/system/rbac/services/rbac';

export function buildAdminNavIconsSecondary(cls: string): Partial<Record<MenuIconKey, ReactNode>> {
  return {
    posts: (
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
    popups: (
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
    banners: (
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
    tags: (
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
    authors: (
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
    geo: (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        className={cls}
        aria-hidden
      >
        <circle cx="12" cy="12" r="9" />
        <path d="M3 12h18" strokeLinecap="round" />
        <path d="M12 3a15 15 0 0 1 0 18" strokeLinecap="round" />
        <path d="M12 3a15 15 0 0 0 0 18" strokeLinecap="round" />
      </svg>
    ),
    'stats-overview': (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        className={cls}
        aria-hidden
      >
        <path d="M21.21 15.89A10 10 0 1 1 8 2.83" strokeLinecap="round" />
        <path d="M22 12A10 10 0 0 0 12 2v10h10z" strokeLinejoin="round" />
      </svg>
    ),
    'stats-content': (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        className={cls}
        aria-hidden
      >
        <path d="M4 20V4" strokeLinecap="round" />
        <path d="M4 20h16" strokeLinecap="round" />
        <rect x="7" y="12" width="3" height="8" rx="0.5" />
        <rect x="12" y="7" width="3" height="13" rx="0.5" />
        <rect x="17" y="14" width="3" height="6" rx="0.5" />
      </svg>
    ),
    'stats-users': (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        className={cls}
        aria-hidden
      >
        <path d="M4 20V4" strokeLinecap="round" />
        <path d="M4 20h16" strokeLinecap="round" />
        <path
          d="M4 16l4-4 4 2 4-6 4 3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    ),
    'stats-work': (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        className={cls}
        aria-hidden
      >
        <path
          d="M22 12h-4l-3 9L9 3l-3 9H2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    ),
    'stats-assets': (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        className={cls}
        aria-hidden
      >
        <circle cx="12" cy="12" r="9" />
        <circle cx="12" cy="12" r="4" />
        <path d="M12 3v5" strokeLinecap="round" />
        <path d="M20 8l-5 2" strokeLinecap="round" />
      </svg>
    ),
    'common-codes': (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        className={cls}
        aria-hidden
      >
        <path d="M8 9l-3 3 3 3" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M16 9l3 3-3 3" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M10 19l4-14" strokeLinecap="round" />
      </svg>
    ),
    'access-log': (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        className={cls}
        aria-hidden
      >
        <path d="M12 6v6l4 2" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M21 12a9 9 0 1 1-9-9" strokeLinecap="round" />
      </svg>
    ),
    inbox: (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        className={cls}
        aria-hidden
      >
        <path d="M4 4h16v10l-3 4H7l-3-4V4z" strokeLinejoin="round" />
        <path d="M8 14h8" strokeLinecap="round" />
      </svg>
    ),
    'inbox-approvers': (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        className={cls}
        aria-hidden
      >
        <path
          d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"
          strokeLinecap="round"
        />
        <circle cx="9" cy="7" r="4" />
        <path d="m16 11 2 2 4-4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
    audit: (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        className={cls}
        aria-hidden
      >
        <path
          d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"
          strokeLinejoin="round"
        />
        <path d="M9 12l2 2 4-4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
    users: (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        className={cls}
        aria-hidden
      >
        <path
          d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"
          strokeLinecap="round"
        />
        <circle cx="9" cy="7" r="4" />
        <path d="M23 21v-2a4 4 0 0 0-3-3.87" strokeLinecap="round" />
        <path d="M16 3.13a4 4 0 0 1 0 7.75" strokeLinecap="round" />
      </svg>
    ),
    rbac: (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        className={cls}
        aria-hidden
      >
        <rect x="5" y="11" width="14" height="10" rx="2" />
        <path d="M12 15v3" strokeLinecap="round" />
        <path
          d="M8 11V7a4 4 0 0 1 8 0v4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    ),
    download: (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        className={cls}
        aria-hidden
      >
        <path
          d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"
          strokeLinecap="round"
        />
        <path d="M7 10l5 5 5-5" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M12 15V3" strokeLinecap="round" />
      </svg>
    ),
    'site-branding': (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        className={cls}
        aria-hidden
      >
        <circle cx="12" cy="12" r="9" />
        <circle cx="8.5" cy="10" r="1" fill="currentColor" stroke="none" />
        <circle cx="12" cy="7.5" r="1" fill="currentColor" stroke="none" />
        <circle cx="15.5" cy="10" r="1" fill="currentColor" stroke="none" />
        <path d="M12 21a2.5 2.5 0 0 1 0-5h2.5a4 4 0 0 0 4-4" strokeLinecap="round" />
      </svg>
    ),
    'site-settings': (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        className={cls}
        aria-hidden
      >
        <path d="M4 7h10M18 7h2M4 17h4M12 17h8" strokeLinecap="round" />
        <circle cx="16" cy="7" r="2" />
        <circle cx="10" cy="17" r="2" />
      </svg>
    ),
    'site-consent': (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        className={cls}
        aria-hidden
      >
        <path
          d="M12 3l7 3v5c0 4.5-3 8.5-7 10-4-1.5-7-5.5-7-10V6l7-3z"
          strokeLinejoin="round"
        />
        <path d="M9 12l2 2 4-4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
      'system-identity': (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        className={cls}
        aria-hidden
      >
        <circle cx="8" cy="8" r="4" />
        <path d="M11 11l9 9" strokeLinecap="round" />
        <path d="M16 16l3-3M13.5 18.5l2.5-2.5" strokeLinecap="round" />
      </svg>
    ),
    'site-cdn': (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        className={cls}
        aria-hidden
      >
        <circle cx="12" cy="12" r="3" />
        <path
          d="M12 2a15 15 0 0 1 0 20M12 2a15 15 0 0 0 0 20M2 12h20"
          strokeLinecap="round"
        />
        <circle cx="12" cy="12" r="10" />
      </svg>
    ),
    'system-health': (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        className={cls}
        aria-hidden
      >
        <path d="M3 12h4l2.5-6 4 12L16 12h5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
    'system-api-token': (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        className={cls}
        aria-hidden
      >
        <circle cx="8" cy="15" r="4.5" />
        <path d="M11.2 11.8L20 3" strokeLinecap="round" />
        <path d="M16.5 6.5l3 3" strokeLinecap="round" />
      </svg>
    ),
    'site-embed': (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        className={cls}
        aria-hidden
      >
        <path d="M8 6l-5 6 5 6M16 6l5 6-5 6" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
  };
}
