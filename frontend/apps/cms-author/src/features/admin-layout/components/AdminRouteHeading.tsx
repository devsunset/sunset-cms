'use client';

import { useMemo } from 'react';
import { usePathname } from 'next/navigation';

import { useOptionalAdminHeadingOverride } from '@/features/admin-layout/context/AdminHeadingOverrideContext';
import { useOptionalSystemAdminHeaderActionsSlot } from '@/features/admin-layout/context/SystemAdminHeaderActionsContext';
import { getAdminPageHeading } from '@/features/admin-layout/lib/admin-page-heading';
import { isSystemAdminPath } from '@/features/admin-layout/lib/system-admin-routes';
import type { RbacSessionDto } from '@/features/system/rbac/types';

import { cn,PageTitle } from '@sunset/ui';

type AdminRouteHeadingProps = Readonly<{
  session: RbacSessionDto | null;
  loading: boolean;
  error: boolean;
}>;

/** `/admin/content/contents/[id]` · `/admin/content/contents/studio/[id]` 편집(미리보기 등 하위 경로 제외) — 헤더 툴바 폭 */
function isContentNumericEditPath(pathname: string): boolean {
  return /^\/admin\/contents\/\d+$/.test(pathname) || /^\/admin\/contents\/studio\/\d+$/.test(pathname);
}

export function AdminRouteHeading({ session, loading, error }: AdminRouteHeadingProps) {
  const pathname = usePathname();
  const safePathname = pathname ?? '';
  const headerActionsSlot = useOptionalSystemAdminHeaderActionsSlot();
  const headingOverride = useOptionalAdminHeadingOverride();
  const systemCompact = isSystemAdminPath(safePathname);
  const wideToolbar = isContentNumericEditPath(safePathname);

  const meta = useMemo(() => {
    if (headingOverride != null) {
      return { label: headingOverride.label, description: headingOverride.description };
    }
    if (loading) {
      return null;
    }
    // 폴백 제목 목록 선택용 표시 판단일 뿐 인가가 아니다. 백엔드 세션 플래그를 쓴다.
    const isSuper = session?.superAdmin === true;
    if (session?.menus?.length) {
      const m = getAdminPageHeading(safePathname, session.menus, isSuper);
      if (m) {
        return m;
      }
    }
    if (error || (!loading && !session?.menus?.length)) {
      return getAdminPageHeading(safePathname, null, isSuper);
    }
    return null;
  }, [headingOverride, safePathname, session, loading, error]);

  if (meta == null) {
    return null;
  }

  if (systemCompact) {
    return (
      <div className="mb-4 w-full max-w-full shrink-0 border-b border-slate-200 pb-3.5">
        <PageTitle
          title={meta.label}
          description={meta.description}
          actions={headerActionsSlot ?? undefined}
          titleClassName="pr-2"
        />
      </div>
    );
  }

  if (headerActionsSlot) {
    return (
      <div className="mb-5 w-full shrink-0">
        <div
          className={cn(
            wideToolbar &&
              'rounded-xl border border-slate-200 bg-white px-4 py-4 shadow-[0_1px_2px_hsl(var(--sunset-shadow)/0.06)] sm:px-5',
          )}
        >
          <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-3">
            <div className="min-w-0 flex-1">
              <PageTitle title={meta.label} description={meta.description} />
            </div>
            <div className="flex min-w-0 shrink-0 flex-wrap items-center justify-end gap-2">{headerActionsSlot}</div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mb-5 max-w-5xl shrink-0">
      <PageTitle title={meta.label} description={meta.description} />
    </div>
  );
}
