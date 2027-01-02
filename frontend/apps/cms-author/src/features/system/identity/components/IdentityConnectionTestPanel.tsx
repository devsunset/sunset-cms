'use client';

import { useState } from 'react';

import { testIdentityConnection } from '@/features/system/identity/services/identity';
import type {
  IdentityConnectionTestCheckStatus,
  IdentityConnectionTestResult,
} from '@/features/system/identity/types';
import { useToast } from '@/shared/components/toast/ToastProvider';
import {
  IconAlertTriangle,
  IconCheck,
  IconMinusCircle,
  IconPlug,
  IconX,
} from '@/shared/components/UiIcons';

import { Button, formatDateTimeDisplay } from '@sunset/ui';

const STATUS_META: Readonly<
  Record<
    IdentityConnectionTestCheckStatus,
    Readonly<{ label: string; className: string; Icon: typeof IconCheck }>
  >
> = {
  PASS: { label: '정상', className: 'text-emerald-600', Icon: IconCheck },
  WARN: { label: '주의', className: 'text-amber-600', Icon: IconAlertTriangle },
  FAIL: { label: '실패', className: 'text-red-600', Icon: IconX },
  SKIP: {
    label: '미검사',
    className: 'text-muted-foreground',
    Icon: IconMinusCircle,
  },
};

/**
 * IdP 연결 테스트 패널.
 * 입력한 issuer(비어 있으면 저장값)의 디스커버리 문서를 서버에서 실제로 조회해
 * 항목별 결과를 보여준다. 실제 로그인·client secret 유효성까지는 확인하지 않음을 명시한다.
 */
export function IdentityConnectionTestPanel({
  issuer,
  savedIssuer,
  canUpdate,
}: Readonly<{
  issuer: string;
  savedIssuer: string | null;
  canUpdate: boolean;
}>) {
  const { push: toast } = useToast();
  const [testing, setTesting] = useState(false);
  const [result, setResult] = useState<IdentityConnectionTestResult | null>(
    null,
  );
  const [testedInput, setTestedInput] = useState<string | null>(null);

  const inputIssuer = issuer.trim();
  const effectiveIssuer =
    inputIssuer === '' ? (savedIssuer ?? '').trim() : inputIssuer;
  const usingSavedIssuer = inputIssuer === '' && effectiveIssuer !== '';
  const stale = result != null && testedInput !== inputIssuer;

  const runTest = async () => {
    setTesting(true);
    setResult(null);
    try {
      const tested = await testIdentityConnection(inputIssuer);
      setResult(tested);
      setTestedInput(inputIssuer);
      toast({
        title: tested.success
          ? '연결 테스트를 통과했습니다. 실제 로그인도 한 번 확인하세요.'
          : '연결 테스트에서 실패 항목이 있습니다. 아래 결과를 확인하세요.',
        variant: tested.success ? 'success' : 'warning',
      });
    } catch (e) {
      toast({
        title: e instanceof Error ? e.message : '연결 테스트에 실패했습니다.',
        variant: 'destructive',
      });
    } finally {
      setTesting(false);
    }
  };

  return (
    <div className="border-border bg-muted/40 rounded-lg border px-4 py-3">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-foreground text-sm font-medium">IdP 연결 테스트</p>
          <p className="text-muted-foreground mt-1 text-xs leading-relaxed">
            입력한 Issuer URL
            {usingSavedIssuer ? '(비어 있어 저장된 값 사용)' : ''}의 OIDC
            디스커버리 문서를 서버에서 실제로 조회해 도달성·issuer 일치·필수
            엔드포인트·응답 시간을 확인합니다. 저장하지 않은 입력값도 테스트할
            수 있습니다. 다만 실제 로그인이나 client secret 유효성까지는
            확인하지 않으니, 통과 후에도 테스트 계정으로 실제 로그인을 한 번
            확인하세요. 내부 네트워크 주소(localhost·사설 IP)는 안전을 위해
            조회하지 않습니다.
          </p>
        </div>
        {canUpdate ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="shrink-0"
            disabled={testing || effectiveIssuer === ''}
            aria-busy={testing}
            onClick={() => void runTest()}
          >
            <IconPlug className="mr-1 h-4 w-4" aria-hidden />
            {testing ? '테스트 중…' : '연결 테스트'}
          </Button>
        ) : null}
      </div>
      {canUpdate && effectiveIssuer === '' ? (
        <p className="text-muted-foreground mt-2 text-xs">
          Issuer URL을 입력하면 연결 테스트를 실행할 수 있습니다.
        </p>
      ) : null}
      {!canUpdate && (
        <p className="text-muted-foreground mt-2 text-xs">
          연결 테스트 실행은 SYSTEM_IDENTITY UPDATE 권한이 필요합니다.
        </p>
      )}

      <div aria-live="polite">
        {testing ? (
          <p className="text-muted-foreground mt-3 text-sm">
            디스커버리 문서를 조회하고 있습니다…
          </p>
        ) : null}
        {result == null || testing ? null : (
          <div className="mt-3 flex flex-col gap-3">
            <div
              className={`rounded-md border px-3 py-2 text-sm ${
                result.success
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
                  : 'border-red-300 bg-red-50 text-red-900'
              }`}
            >
              <p className="font-medium">
                {result.success
                  ? '연결 테스트 통과 — 디스커버리 문서와 필수 설정이 확인됐습니다.'
                  : '연결 테스트 실패 — 아래 실패 항목을 먼저 해결하세요.'}
              </p>
              <p className="mt-1 text-xs break-all">
                대상 issuer: {result.issuer || '(없음)'}
                {result.discoveryUrl
                  ? ` · 조회 주소: ${result.discoveryUrl}`
                  : ''}
              </p>
              <p className="mt-0.5 text-xs">
                검사 시각: {formatDateTimeDisplay(result.checkedAt)} · 응답
                시간: {result.elapsedMillis}ms
              </p>
              {stale ? (
                <p className="mt-1 text-xs font-medium">
                  Issuer 입력값이 테스트 이후 바뀌었습니다. 현재 입력값으로 다시
                  테스트하세요.
                </p>
              ) : null}
            </div>
            <ul className="divide-border border-border bg-background divide-y rounded-md border">
              {result.checks.map((check) => {
                const meta = STATUS_META[check.status];
                const StatusIcon = meta.Icon;
                return (
                  <li
                    key={check.code}
                    className="grid grid-cols-1 gap-1 px-3 py-2 sm:grid-cols-[minmax(0,16rem)_minmax(0,1fr)] sm:gap-3"
                  >
                    <span className="text-foreground flex items-center gap-1.5 text-sm font-medium">
                      <StatusIcon
                        className={`h-4 w-4 shrink-0 ${meta.className}`}
                        aria-hidden
                      />
                      {check.label}
                      <span className={`text-xs font-normal ${meta.className}`}>
                        {meta.label}
                      </span>
                    </span>
                    <span className="text-muted-foreground min-w-0 text-sm break-all">
                      {check.detail}
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}
