/** 주요 관리 페이지 33종이 API 오류 응답에도 크래시·unhandled rejection 없이 렌더링되는지 검증한다. */
import { describe, expect, it, vi } from 'vitest';

import '@testing-library/jest-dom/vitest';

const stableSearchParams = new URLSearchParams();
const stableRouter = {
  push: vi.fn(),
  replace: vi.fn(),
  refresh: vi.fn(),
  back: vi.fn(),
  prefetch: vi.fn(),
};
vi.mock('next/navigation', () => ({
  useRouter: () => stableRouter,
  useSearchParams: () => stableSearchParams,
  usePathname: () => '/admin',
  useParams: () => ({ id: '1' }),
  redirect: vi.fn(),
  notFound: vi.fn(),
}));
vi.mock('next-auth/react', () => ({
  useSession: () => ({
    data: { user: { name: '관리자', email: 'a@b.c', role: 'SUPER_ADMIN' } },
    status: 'authenticated',
  }),
  getSession: async () => ({ user: { name: '관리자' } }),
  signIn: vi.fn(async () => ({ ok: true, error: null })),
  signOut: vi.fn(async () => undefined),
  SessionProvider: ({ children }: { children: React.ReactNode }) => (
    <>{children}</>
  ),
}));

process.env.AUTHOR_API_URL =
  process.env.AUTHOR_API_URL ?? 'http://127.0.0.1:18080';
import { AdminHeadingOverrideProvider } from '@/features/admin-layout/lib/context/AdminHeadingOverrideContext';
import { SystemAdminHeaderActionsProvider } from '@/features/admin-layout/lib/context/SystemAdminHeaderActionsContext';
import { ConfirmProvider } from '@/shared/components/ConfirmProvider';
import { ToastProvider } from '@/shared/components/toast/ToastProvider';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render } from '@testing-library/react';

const pages: Array<
  [
    string,
    () => Promise<{ default?: React.ComponentType; [k: string]: unknown }>,
  ]
> = [
  ['AssetsPage', () => import('@/features/assets/asset/components/AssetsPage')],
  [
    'AssetTrashPage',
    () => import('@/features/assets/asset/components/AssetTrashPage'),
  ],
  [
    'AssetCategoriesPage',
    () => import('@/features/assets/categories/components/AssetCategoriesPage'),
  ],
  [
    'ContentsPage',
    () => import('@/features/content/content/components/ContentsPage'),
  ],
  [
    'PendingApprovalsPage',
    () => import('@/features/content/content/components/PendingApprovalsPage'),
  ],
  [
    'NewContentPage',
    () => import('@/features/content/content/components/NewContentPage'),
  ],
  [
    'ContentDeployApprovalPage',
    () =>
      import('@/features/content/deploy/components/ContentDeployApprovalPage'),
  ],
  [
    'ContentTaxonomiesPage',
    () =>
      import('@/features/content/taxonomy/components/ContentTaxonomiesPage'),
  ],
  [
    'ContentTypesListPage',
    () => import('@/features/content/types/components/ContentTypesListPage'),
  ],
  [
    'DashboardHome',
    () => import('@/features/home/dashboard/components/DashboardHome'),
  ],
  [
    'GeoPage',
    async () => {
      const m = await import('@/features/site/geo/components/GeoPage');
      return { default: m.GeoPage };
    },
  ],
  [
    'AuditLogsPage',
    () => import('@/features/logs/audit/components/AuditLogsPage'),
  ],
  [
    'ExportDownloadLogsPage',
    () => import('@/features/logs/audit/components/ExportDownloadLogsPage'),
  ],
  [
    'NotificationTemplatesPage',
    () =>
      import('@/features/inbox/notifications/components/NotificationTemplatesPage'),
  ],
  [
    'NotificationsPage',
    () => import('@/features/inbox/notifications/components/NotificationsPage'),
  ],
  [
    'AuthorsManagementPage',
    () => import('@/features/site/authors/components/AuthorsManagementPage'),
  ],
  [
    'BannersManagementPage',
    () => import('@/features/site/banners/components/BannersManagementPage'),
  ],
  [
    'PopupsManagementPage',
    () => import('@/features/site/popups/components/PopupsManagementPage'),
  ],
  [
    'PostsManagementPage',
    () => import('@/features/site/posts/components/PostsManagementPage'),
  ],
  [
    'TagsManagementPage',
    () => import('@/features/site/tags/components/TagsManagementPage'),
  ],
  [
    'AssetsStatsPage',
    async () => {
      const m =
        await import('@/features/stats/assets/components/AssetsStatsPage');
      return { default: m.AssetsStatsPage };
    },
  ],
  [
    'ContentStatsPage',
    async () => {
      const m =
        await import('@/features/stats/content/components/ContentStatsPage');
      return { default: m.ContentStatsPage };
    },
  ],
  [
    'ContentUsageStatsPage',
    async () => {
      const m =
        await import('@/features/stats/content-usage/components/ContentUsageStatsPage');
      return { default: m.ContentUsageStatsPage };
    },
  ],
  [
    'CommonCodePage',
    () => import('@/features/system/code/components/CommonCodePage'),
  ],
  [
    'GroupsPage',
    () => import('@/features/system/groups/components/GroupsPage'),
  ],
  [
    'RbacMenusAdminPage',
    () => import('@/features/system/rbac/components/RbacMenusAdminPage'),
  ],
  [
    'AccountRequestsPage',
    () => import('@/features/system/request/components/AccountRequestsPage'),
  ],
  [
    'RequestAccountPage',
    () => import('@/features/system/request/components/RequestAccountPage'),
  ],
  ['UsersPage', () => import('@/features/system/user/components/UsersPage')],
  [
    'UserCreatePage',
    () => import('@/features/system/user/components/UserCreatePage'),
  ],
  [
    'UserDetailPage',
    () => import('@/features/system/user/components/UserDetailPage'),
  ],
  [
    'SignInForm',
    async () => {
      const m = await import('@/features/auth/components/SignInForm');
      return { default: m.SignInForm };
    },
  ],
  [
    'ChangePasswordForm',
    async () => {
      const m = await import('@/features/auth/components/ChangePasswordForm');
      return { default: m.ChangePasswordForm };
    },
  ],
];

describe('smoke pages error path', () => {
  it('각 페이지가 API 오류에도 크래시 없이 렌더링된다', async () => {
    const body = JSON.stringify({
      success: false,
      code: 'ERR',
      message: '목 오류',
      data: null,
    });
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({
        ok: false,
        status: 500,
        statusText: 'Error',
        headers: new Headers({ 'content-type': 'application/json' }),
        text: async () => body,
        json: async () => JSON.parse(body),
      })),
    );
    // jsdom missing APIs
    window.matchMedia =
      window.matchMedia ??
      (vi
        .fn()
        .mockReturnValue({
          matches: false,
          addEventListener: vi.fn(),
          removeEventListener: vi.fn(),
        }) as never);
    globalThis.ResizeObserver =
      globalThis.ResizeObserver ??
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
      };
    const results: string[] = [];
    for (const [name, load] of pages) {
      try {
        const mod = await load();
        const Comp = (mod.default ?? Object.entries(mod).find(([k]) => k === name)?.[1]) as React.ComponentType;
        const qc = new QueryClient({
          defaultOptions: { queries: { retry: false } },
        });
        const { container, unmount } = render(
          <QueryClientProvider client={qc}>
            <AdminHeadingOverrideProvider>
              <SystemAdminHeaderActionsProvider>
                <ToastProvider>
                  <ConfirmProvider>
                    <Comp />
                  </ConfirmProvider>
                </ToastProvider>
              </SystemAdminHeaderActionsProvider>
            </AdminHeadingOverrideProvider>
          </QueryClientProvider>,
        );
        await act(async () => {
          await new Promise((r) => setTimeout(r, 10));
        });
        results.push(
          `${name}: OK text=${(container.textContent ?? '').trim().length}`,
        );
        unmount();
      } catch (e) {
        results.push(
          `${name}: FAIL ${e instanceof Error ? e.message.slice(0, 200) : String(e)}`,
        );
      }
    }
    const failures = results.filter((r) => r.includes(': FAIL'));
    expect(failures).toEqual([]);
    expect(results.length).toBe(pages.length);
  }, 90000);
});
