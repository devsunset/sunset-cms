import { beforeEach, describe, expect, it, vi } from 'vitest';

import { PermissionGate } from './PermissionGate';

import { render, screen } from '@testing-library/react';

const sessionState = vi.hoisted(() => ({
  session: null as null | {
    menus: never[];
    permissionKeys: string[];
    superAdmin?: boolean;
  },
  loading: false,
  error: false,
}));

vi.mock('@/features/system/rbac/hooks/useRbacSession', () => ({
  useRbacSession: () => sessionState,
  canPermission: (
    session: typeof sessionState.session,
    resource: string,
    action: string,
  ) =>
    session?.superAdmin === true ||
    (session?.permissionKeys.includes(`${resource}:${action}`) ?? false),
}));

function renderGate() {
  return render(
    <PermissionGate resource="RBAC_ADMIN">
      <div>보호된 화면</div>
    </PermissionGate>,
  );
}

describe('PermissionGate', () => {
  beforeEach(() => {
    sessionState.session = null;
    sessionState.loading = false;
    sessionState.error = false;
  });

  it('세션 로딩 중에는 자식 화면을 마운트하지 않는다', () => {
    sessionState.loading = true;
    renderGate();
    expect(screen.getByText('세션을 확인하는 중...')).toBeTruthy();
    expect(screen.queryByText('보호된 화면')).toBeNull();
  });

  it('권한이 없으면 거부 화면만 보여주고 자식을 마운트하지 않는다', () => {
    sessionState.session = {
      menus: [],
      permissionKeys: ['DASHBOARD:READ', 'CONTENT:READ'],
    };
    renderGate();
    expect(screen.getByText(/RBAC_ADMIN 조회 권한이 필요합니다/)).toBeTruthy();
    expect(screen.queryByText('보호된 화면')).toBeNull();
  });

  it('권한이 있으면 자식 화면을 렌더한다', () => {
    sessionState.session = {
      menus: [],
      permissionKeys: ['RBAC_ADMIN:READ'],
    };
    renderGate();
    expect(screen.getByText('보호된 화면')).toBeTruthy();
  });

  it('최고 관리자는 권한 키가 없어도 통과한다', () => {
    sessionState.session = { menus: [], permissionKeys: [], superAdmin: true };
    renderGate();
    expect(screen.getByText('보호된 화면')).toBeTruthy();
  });

  it('세션 조회 실패 시 오류 안내를 보여주고 자식을 마운트하지 않는다', () => {
    sessionState.error = true;
    renderGate();
    expect(screen.getByText(/권한 정보를 불러오지 못했습니다/)).toBeTruthy();
    expect(screen.queryByText('보호된 화면')).toBeNull();
  });
});
