'use client';

import { useMemo } from 'react';
import { usePathname } from 'next/navigation';

import { getAdminPageHeading } from '@/features/admin-layout/lib/admin-page-heading';
import { useOptionalAdminHeadingOverride } from '@/features/admin-layout/lib/context/AdminHeadingOverrideContext';
import { useOptionalSystemAdminHeaderActionsSlot } from '@/features/admin-layout/lib/context/SystemAdminHeaderActionsContext';
import { isSystemAdminPath } from '@/features/admin-layout/lib/system-admin-routes';
import type { RbacSessionResponse } from '@/features/system/rbac/types';

import { cn,PageTitle } from '@sunset/ui';

type AdminRouteHeadingProps = Readonly<{
  session: RbacSessionResponse | null;
  loading: boolean;
  error: boolean;
}>;

/** `/admin/content/contents/[id]` · `/admin/content/contents/studio/[id]` 편집(미리보기 등 하위 경로 제외) — 헤더 툴바 폭 */
function isContentNumericEditPath(pathname: string): boolean {
  return /^\/admin\/content\/contents\/\d+$/.test(pathname) || /^\/admin\/content\/contents\/studio\/\d+$/.test(pathname);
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

  // 전 메뉴 공통 페이지 헤더: 제목·설명 왼쪽, 액션 오른쪽, 아래 헤어라인.
  // (시스템/일반/편집 화면이 서로 다른 헤더 모양을 쓰지 않게 하나로 통일한다.)
  return (
    <div
      className={cn(
        'mb-5 w-full shrink-0 border-b border-border pb-4',
        systemCompact && 'mb-4 pb-3.5',
        wideToolbar && 'pb-4',
      )}
    >
      <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-3">
        <div className="min-w-0 flex-1">
          <PageTitle
            title={meta.label}
            description={meta.description}
            titleClassName="pr-2"
          />
        </div>
        {headerActionsSlot ? (
          <div className="flex min-w-0 shrink-0 flex-wrap items-center justify-end gap-2">
            {headerActionsSlot}
          </div>
        ) : null}
      </div>
    </div>
  );
}
