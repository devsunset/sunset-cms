import { beforeEach, describe, expect, it, vi } from 'vitest';

import { IdentityConnectionTestPanel } from './IdentityConnectionTestPanel';

import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const testIdentityConnection = vi.fn();

vi.mock('@/features/system/identity/services/identity', () => ({
  testIdentityConnection: (issuer: string) => testIdentityConnection(issuer),
}));

vi.mock('@/shared/components/toast/ToastProvider', () => ({
  useToast: () => ({ push: vi.fn() }),
}));

describe('IdentityConnectionTestPanel', () => {
  beforeEach(() => {
    testIdentityConnection.mockReset();
  });

  it('입력한 issuer로 테스트하고 항목별 결과를 보여준다', async () => {
    testIdentityConnection.mockResolvedValue({
      success: false,
      issuer: 'https://idp.your-company.kr',
      discoveryUrl:
        'https://idp.your-company.kr/.well-known/openid-configuration',
      elapsedMillis: 42,
      checkedAt: '2027-01-02T18:00:00+09:00',
      checks: [
        {
          code: 'REACHABILITY',
          label: '디스커버리 문서 도달성',
          status: 'PASS',
          detail: '디스커버리 문서를 조회했습니다(HTTP 200).',
        },
        {
          code: 'JWKS_URI',
          label: 'JWKS 엔드포인트 (jwks_uri)',
          status: 'FAIL',
          detail: '디스커버리 문서에 jwks_uri가 없습니다.',
        },
      ],
    });
    render(
      <IdentityConnectionTestPanel
        issuer=" https://idp.your-company.kr "
        savedIssuer={null}
        canUpdate
      />,
    );

    await userEvent.click(screen.getByRole('button', { name: /연결 테스트/ }));

    expect(testIdentityConnection).toHaveBeenCalledWith(
      'https://idp.your-company.kr',
    );
    expect(await screen.findByText(/연결 테스트 실패/)).toBeInTheDocument();
    expect(screen.getByText('디스커버리 문서 도달성')).toBeInTheDocument();
    expect(screen.getByText(/jwks_uri가 없습니다/)).toBeInTheDocument();
    expect(screen.getByText(/42ms/)).toBeInTheDocument();
    // 실제 로그인까지 보장하지 않음을 화면에 명시한다.
    expect(
      screen.getByText(/client secret 유효성까지는 확인하지 않으니/),
    ).toBeInTheDocument();
  });

  it('issuer가 비어 있으면 저장된 값으로 테스트할 수 있다고 안내한다', () => {
    render(
      <IdentityConnectionTestPanel
        issuer=""
        savedIssuer="https://saved.your-company.kr"
        canUpdate
      />,
    );
    expect(screen.getByText(/저장된 값 사용/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /연결 테스트/ })).toBeEnabled();
  });

  it('issuer가 전혀 없으면 버튼이 비활성화된다', () => {
    render(
      <IdentityConnectionTestPanel issuer="" savedIssuer={null} canUpdate />,
    );
    expect(screen.getByRole('button', { name: /연결 테스트/ })).toBeDisabled();
    expect(screen.getByText(/Issuer URL을 입력하면/)).toBeInTheDocument();
  });

  it('조회 전용 권한이면 버튼 대신 권한 안내를 보여준다', () => {
    render(
      <IdentityConnectionTestPanel
        issuer="https://idp.your-company.kr"
        savedIssuer={null}
        canUpdate={false}
      />,
    );
    expect(screen.queryByRole('button', { name: /연결 테스트/ })).toBeNull();
    expect(
      screen.getByText(/SYSTEM_IDENTITY UPDATE 권한이 필요합니다/),
    ).toBeInTheDocument();
  });
});
