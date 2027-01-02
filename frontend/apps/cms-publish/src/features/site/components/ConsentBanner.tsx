'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';

import {
  CONSENT_REOPEN_EVENT,
  CONSENT_STORAGE_KEY,
  type ConsentDecision,
  createVisitorKey,
  isValidVisitorKey,
  parseStoredConsent,
  serializeConsent,
  shouldShowConsentBanner,
  VISITOR_KEY_STORAGE_KEY,
} from '../lib/consent';
import type { SiteLocale } from '../lib/locale';

const STRINGS = {
  ko: {
    region: '쿠키·개인정보 동의',
    title: '쿠키 사용 동의',
    agree: '동의',
    deny: '거부',
    withdraw: '동의 철회',
    policyLink: '개인정보 처리방침 보기',
    saving: '기록 중…',
    failed: '동의 기록에 실패했습니다. 잠시 후 다시 시도해 주세요.',
    withdrawn: '동의를 철회했습니다. 분석용 쿠키 사용이 중단됩니다.',
  },
  en: {
    region: 'Cookie and privacy consent',
    title: 'Cookie consent',
    agree: 'Accept',
    deny: 'Decline',
    withdraw: 'Withdraw consent',
    policyLink: 'View privacy policy',
    saving: 'Saving…',
    failed: 'Failed to record your choice. Please try again shortly.',
    withdrawn: 'Your consent has been withdrawn.',
  },
} as const;

function visitorKey(): string {
  const existing = window.localStorage.getItem(VISITOR_KEY_STORAGE_KEY);
  if (isValidVisitorKey(existing)) return existing;
  const created = createVisitorKey();
  window.localStorage.setItem(VISITOR_KEY_STORAGE_KEY, created);
  return created;
}

/**
 * 쿠키·개인정보 동의 배너.
 *
 * 현재 처리방침 버전에 대한 결정이 없을 때만 하단에 표시한다. 동의·거부는
 * 서버에 기록하고 로컬에도 저장한다. 푸터의 철회 버튼은
 * CONSENT_REOPEN_EVENT로 이 배너를 다시 열어 철회를 기록한다.
 */
export function ConsentBanner({
  policyVersion,
  bannerMessage,
  privacyHref,
  locale = 'ko',
}: Readonly<{
  policyVersion: number;
  bannerMessage: string | null;
  privacyHref: string;
  locale?: SiteLocale;
}>) {
  const strings = locale === 'en' ? STRINGS.en : STRINGS.ko;
  const [visible, setVisible] = useState(false);
  const [reopenedForWithdraw, setReopenedForWithdraw] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    const stored = parseStoredConsent(
      window.localStorage.getItem(CONSENT_STORAGE_KEY),
    );
    setVisible(shouldShowConsentBanner(stored, policyVersion));
    const onReopen = () => {
      setReopenedForWithdraw(true);
      setError(null);
      setNotice(null);
      setVisible(true);
    };
    window.addEventListener(CONSENT_REOPEN_EVENT, onReopen);
    return () => window.removeEventListener(CONSENT_REOPEN_EVENT, onReopen);
  }, [policyVersion]);

  const decide = useCallback(
    async (decision: ConsentDecision) => {
      setBusy(true);
      setError(null);
      try {
        const res = await fetch('/api/site/consent', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            visitorKey: visitorKey(),
            action: decision,
            policyVersion,
          }),
        });
        const body = (await res.json().catch(() => null)) as {
          success?: boolean;
          message?: string;
        } | null;
        if (!res.ok || body?.success !== true) {
          throw new Error(body?.message ?? strings.failed);
        }
        window.localStorage.setItem(
          CONSENT_STORAGE_KEY,
          serializeConsent(decision, policyVersion),
        );
        if (decision === 'WITHDRAW') {
          setNotice(strings.withdrawn);
          setReopenedForWithdraw(false);
          window.setTimeout(() => setVisible(false), 2500);
        } else {
          setVisible(false);
        }
      } catch (e) {
        setError(e instanceof Error ? e.message : strings.failed);
      } finally {
        setBusy(false);
      }
    },
    [policyVersion, strings],
  );

  if (!visible) return null;

  return (
    <div
      role="region"
      aria-label={strings.region}
      className="border-border bg-card fixed inset-x-0 bottom-0 z-50 border-t shadow-[0_-8px_30px_rgb(15_23_42/0.12)]"
    >
      <div className="mx-auto flex w-full max-w-[var(--sunset-content-width,1240px)] flex-col gap-3 px-4 py-4 sm:px-6 lg:flex-row lg:items-center lg:px-8">
        <div className="min-w-0 flex-1">
          <p className="text-foreground text-sm font-semibold">{strings.title}</p>
          <p className="text-muted-foreground mt-1 text-sm leading-relaxed break-keep">
            {bannerMessage ??
              '이 사이트는 서비스 제공과 이용 통계 분석을 위해 쿠키를 사용합니다.'}{' '}
            <Link
              href={privacyHref}
              className="text-foreground font-medium underline underline-offset-2"
            >
              {strings.policyLink}
            </Link>
          </p>
          {notice != null && (
            <p role="status" className="mt-1 text-sm font-medium text-emerald-700">
              {notice}
            </p>
          )}
          {error != null && (
            <p role="alert" className="mt-1 text-sm font-medium text-rose-700">
              {error}
            </p>
          )}
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          {reopenedForWithdraw ? (
            <>
              <button
                type="button"
                disabled={busy}
                onClick={() => void decide('WITHDRAW')}
                className="inline-flex min-h-11 items-center rounded-full bg-rose-700 px-5 text-sm font-semibold text-white transition-colors hover:bg-rose-800 disabled:opacity-50"
              >
                {busy ? strings.saving : strings.withdraw}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void decide('GRANT')}
                className="border-border text-foreground hover:border-foreground inline-flex min-h-11 items-center rounded-full border px-5 text-sm font-medium transition-colors disabled:opacity-50"
              >
                {strings.agree}
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                disabled={busy}
                onClick={() => void decide('GRANT')}
                className="inline-flex min-h-11 items-center rounded-full px-5 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-50"
                style={{
                  backgroundColor:
                    'var(--brand-primary, hsl(var(--sunset-amber, 38 38% 52%)))',
                }}
              >
                {busy ? strings.saving : strings.agree}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void decide('DENY')}
                className="border-border text-foreground hover:border-foreground inline-flex min-h-11 items-center rounded-full border px-5 text-sm font-medium transition-colors disabled:opacity-50"
              >
                {busy ? strings.saving : strings.deny}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
