'use client';

import type { ReactNode } from 'react';

import {
  canPermission,
  useRbacSession,
} from '@/features/system/rbac/hooks/useRbacSession';
import type { RbacAction } from '@/features/system/rbac/types';

const ACTION_LABEL: Record<RbacAction, string> = {
  READ: '조회',
  CREATE: '등록',
  UPDATE: '수정',
  DELETE: '삭제',
  EXPORT_EXCEL: '엑셀 다운로드',
  PUBLISH: '발행',
  APPROVE: '승인',
};

/** RBAC 세션을 확인하는 동안의 대기 화면 (발행 결재 화면과 동일 패턴). */
export function PermissionSessionLoading() {
  return (
    <div className="flex min-h-[8rem] items-center justify-center text-sm text-slate-500">
      세션을 확인하는 중...
    </div>
  );
}

/**
 * 권한 거부 화면. 메뉴에서 숨겨진 화면에 URL로 직접 접근했을 때
 * 셸(필터·버튼)이나 데이터 대신 이 안내만 보여준다.
 */
export function PermissionDenied({
  resource,
  action = 'READ',
  message,
}: Readonly<{
  resource: string;
  action?: RbacAction;
  /** 화면 고유 문구가 필요할 때만 지정한다. 기본은 리소스·액션 기준 문구. */
  message?: string;
}>) {
  return (
    <div
      role="alert"
      className="rounded-lg border border-border bg-muted p-4 text-sm text-foreground"
    >
      {message ??
        // eslint-disable-next-line security/detect-object-injection -- 액션은 고정 유니온 타입이다.
        `이 화면을 보려면 메뉴에 해당하는 ${resource} ${ACTION_LABEL[action]} 권한이 필요합니다.`}
    </div>
  );
}

/**
 * 라우트 단위 권한 게이트.
 *
 * 세션 로딩 중에는 대기 화면만, 권한이 없으면 거부 화면만 렌더하고
 * 자식 화면은 아예 마운트하지 않는다. 따라서 자식의 데이터 쿼리도
 * 권한 확인 전에는 실행되지 않는다(쿼리 enabled 게이트와 같은 효과).
 * 메뉴 숨김 기준(리소스:액션)과 같은 값을 넘겨야 한다.
 */
export function PermissionGate({
  resource,
  action = 'READ',
  message,
  children,
}: Readonly<{
  resource: string;
  action?: RbacAction;
  message?: string;
  children: ReactNode;
}>) {
  const { session, loading, error } = useRbacSession();

  if (loading) {
    return <PermissionSessionLoading />;
  }
  if (error) {
    return (
      <div
        role="alert"
        className="rounded-lg border border-border bg-muted p-4 text-sm text-foreground"
      >
        권한 정보를 불러오지 못했습니다. 잠시 후 다시 시도하세요.
      </div>
    );
  }
  if (!canPermission(session, resource, action)) {
    return (
      <PermissionDenied resource={resource} action={action} message={message} />
    );
  }
  return <>{children}</>;
}
