'use client';

import { useEffect, useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { getSession, signIn } from 'next-auth/react';
import { z } from 'zod';

import { purgeStaleContentLocalDraftsAfterLogin } from '@/features/content/content/lib/content-local-draft';
import { useToast } from '@/shared/components/toast/ToastProvider';
import { IconPlus } from '@/shared/components/ui-icons';
import { normalizeCallbackUrl } from '@/shared/lib/callback-url';
import { confirmAction } from '@/shared/lib/confirm-action';
import { resetSessionInvalidationDispatchLock } from '@/shared/lib/global-fetch-install';

import { zodResolver } from '@hookform/resolvers/zod';
import { Button, Input } from '@sunset/ui';

/** 다른 기기 로그인으로 유입 시 토스트 1회만( Strict Mode 이중 effect 방지 ) */
const SESSION_INVALIDATED_TOAST_FLAG = 'rp_sessionInvalidatedToastShown';

function clearSessionInvalidatedToastGate() {
  globalThis.sessionStorage?.removeItem(SESSION_INVALIDATED_TOAST_FLAG);
  resetSessionInvalidationDispatchLock();
}

/** 로그인 성공 후 LS 정리 — 실패해도 로그인/이동에는 영향 없음(이중 방어) */
function runStaleDraftPurgeBestEffort(): void {
  try {
    purgeStaleContentLocalDraftsAfterLogin();
  } catch {
    // purge 내부에서도 삼키지만, 호출부에서 한 번 더 보호
  }
}

const signInSchema = z.object({
  userId: z.string().min(1, '아이디를 입력하세요'),
  password: z.string().min(1, '비밀번호를 입력하세요'),
});

type SignInValues = z.infer<typeof signInSchema>;

function normalizeClientCallbackUrl(raw: string | null): string {
  return normalizeCallbackUrl(raw);
}

type SignInFormProps = Readonly<{
  /** 서버에서 검증·정규화한 callbackUrl (로그인 페이지에서 전달) */
  defaultCallbackUrl?: string;
}>;

export function SignInForm({ defaultCallbackUrl }: SignInFormProps = {}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { push: toast } = useToast();
  const safeSearchParams = useMemo(
    () => searchParams ?? new URLSearchParams(),
    [searchParams],
  );
  const callbackUrl = normalizeClientCallbackUrl(
    defaultCallbackUrl ?? safeSearchParams.get('callbackUrl'),
  );
  const [loading, setLoading] = useState(false);

  const runForceLoginFlow = async (
    trySignIn: (force: boolean) => Promise<unknown>,
    label: string,
  ) => {
    const ok = await confirmAction(
      '이미 로그인된 세션이 있습니다.\n기존 로그인 세션을 종료하고 로그인하시겠습니까?',
    );
    if (!ok) return false;
    setLoading(true);
    const forced = (await trySignIn(true)) as
      { error?: string | null } | null | undefined;
    setLoading(false);
    if (forced?.error) {
      toast({
        title: label,
        description: '아이디와 비밀번호를 확인하세요.',
        variant: 'destructive',
      });
      return false;
    }
    clearSessionInvalidatedToastGate();
    runStaleDraftPurgeBestEffort();
    router.push(callbackUrl);
    router.refresh();
    return true;
  };

  /**
   * Auth.js는 Credentials 실패 시 `result.error`를 커스텀 코드 대신 `CredentialsSignin`으로만 줄 때가 많다.
   * 백엔드 `/api/auth/login/probe` 응답(code + HTTP status)으로 세션 충돌·계정 잠금을 구분한다.
   * `apiFetchJson`은 비-2xx에서 throw하므로 **409/401 등 HTTP 상태 코드로 분기**해야 하는 이 호출만 raw `fetch`를 유지한다.
   */
  const probeLoginFailureKind = async (
    userId: string,
    password: string,
  ): Promise<'SESSION_ALREADY_ACTIVE' | 'ACCOUNT_LOCKED' | null> => {
    const probeRes = await fetch('/api/auth/login-probe', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId, password }),
    });
    const probeBody = (await probeRes
      .json()
      .catch(() => null)) as null | Readonly<{ code?: unknown }>;
    const probeCode =
      typeof probeBody?.code === 'string' ? probeBody.code : null;
    if (probeRes.status === 409 && probeCode === 'SESSION_ALREADY_ACTIVE') {
      return 'SESSION_ALREADY_ACTIVE';
    }
    if (probeRes.status === 401 && probeCode === 'ACCOUNT_LOCKED') {
      return 'ACCOUNT_LOCKED';
    }
    return null;
  };

  const extractSignInErrorCode = (
    url: string | null | undefined,
  ): string | null => {
    if (!url) return null;
    try {
      const origin =
        typeof globalThis !== 'undefined' && 'location' in globalThis
          ? globalThis.location.origin
          : 'http://localhost';
      const u = new URL(url, origin);
      return u.searchParams.get('code') ?? u.searchParams.get('error');
    } catch {
      return null;
    }
  };

  useEffect(() => {
    const invalidated = safeSearchParams.get('sessionInvalidated');
    if (invalidated !== '1') return;

    const stripInvalidatedParam = () => {
      const sp = new URLSearchParams(safeSearchParams.toString());
      if (!sp.has('sessionInvalidated')) return;
      sp.delete('sessionInvalidated');
      const q = sp.toString();
      router.replace(q.length > 0 ? `/login?${q}` : '/login');
    };

    const storage = globalThis.sessionStorage;
    if (storage != null) {
      if (storage.getItem(SESSION_INVALIDATED_TOAST_FLAG) === '1') {
        stripInvalidatedParam();
        return;
      }
      storage.setItem(SESSION_INVALIDATED_TOAST_FLAG, '1');
    }

    toast({
      title: '세션이 만료되었거나 인증에 실패했습니다',
      description: '다시 로그인해 주세요.',
      variant: 'warning',
      durationMs: 6000,
    });
    stripInvalidatedParam();
  }, [safeSearchParams, toast, router]);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<SignInValues>({
    resolver: zodResolver(signInSchema),
  });

  const onSubmit = async (data: SignInValues) => {
    setLoading(true);
    const trySignIn = async (force: boolean) => {
      return await signIn('credentials', {
        ...data,
        force: String(force),
        redirect: false,
        callbackUrl,
      });
    };

    const result = await trySignIn(false);
    setLoading(false);

    const errCode = extractSignInErrorCode(result?.url);
    if (process.env.NODE_ENV !== 'production') {
      console.info('[SignInForm] signIn result', {
        ok: result?.ok,
        status: result?.status,
        error: result?.error,
        url: result?.url,
        urlCode: errCode,
      });
    }
    const isSessionAlreadyActive =
      result?.error === 'SESSION_ALREADY_ACTIVE' ||
      errCode === 'SESSION_ALREADY_ACTIVE' ||
      result?.status === 409;

    if (isSessionAlreadyActive) {
      await runForceLoginFlow(trySignIn, '로그인 실패');
      return;
    }

    const locked =
      result?.error === 'ACCOUNT_LOCKED' || errCode === 'ACCOUNT_LOCKED';
    if (locked) {
      toast({
        title: '계정 잠금',
        description:
          '비밀번호 오류 횟수 초과로 계정이 잠겼습니다. 관리자에게 문의하세요.',
        variant: 'destructive',
      });
      return;
    }

    if (result?.error) {
      // Auth.js가 CredentialsProvider 실패를 "CredentialsSignin"으로만 반환하는 케이스가 있어,
      // 백엔드 probe로 409(세션 충돌) / 401(ACCOUNT_LOCKED) 등을 추가 구분한다.
      const probeKind = await probeLoginFailureKind(
        data.userId,
        data.password,
      ).catch(() => null);
      if (process.env.NODE_ENV !== 'production') {
        console.info('[SignInForm] login-probe', { probeKind });
      }
      if (probeKind === 'SESSION_ALREADY_ACTIVE') {
        await runForceLoginFlow(trySignIn, '로그인 실패');
        return;
      }
      if (probeKind === 'ACCOUNT_LOCKED') {
        toast({
          title: '계정 잠금',
          description:
            '비밀번호 오류 횟수 초과로 계정이 잠겼습니다. 관리자에게 문의하세요.',
          variant: 'destructive',
        });
        return;
      }
      toast({
        title: '로그인 실패',
        description: '아이디와 비밀번호를 확인하세요.',
        variant: 'destructive',
      });
      return;
    }

    clearSessionInvalidatedToastGate();
    runStaleDraftPurgeBestEffort();
    const sess = await getSession();
    if (
      sess?.user != null &&
      'mustChangePassword' in sess.user &&
      sess.user.mustChangePassword === true
    ) {
      router.push('/login/change-password');
      router.refresh();
      return;
    }
    router.push(callbackUrl);
    router.refresh();
  };

  return (
    <div className="relative flex min-h-dvh flex-col overflow-hidden bg-[hsl(var(--sunset-ink))] text-white">
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_27%_45%,rgba(245,158,11,0.30),rgba(11,17,32,0)_47%),radial-gradient(ellipse_at_62%_58%,rgba(228,87,46,0.22),rgba(11,17,32,0)_56%),linear-gradient(180deg,#141C30_0%,#0B1120_100%)]" />
        <div className="absolute top-[54%] left-[43%] h-[76rem] w-[76rem] -translate-x-1/2 -translate-y-1/2 rounded-full border border-amber-200/20" />
        <div className="absolute top-[54%] left-[43%] h-[50rem] w-[50rem] -translate-x-1/2 -translate-y-1/2 rounded-full border border-amber-200/25" />
        <div className="absolute top-[54%] left-[43%] h-[30rem] w-[30rem] -translate-x-1/2 -translate-y-1/2 rounded-full border border-amber-100/20 shadow-[0_0_125px_rgba(245,158,11,0.30)]" />
        <div className="absolute top-[54%] left-[43%] h-[20rem] w-[20rem] -translate-x-1/2 -translate-y-1/2 rounded-full border border-amber-100/20" />
      </div>

      <a
        href="/"
        className="absolute top-4 right-4 inline-flex items-center text-white/95 hover:text-white sm:top-6 sm:right-10"
        title="SUNSET"
      >
        <Image
          src="/sunset-logo.svg"
          alt="SUNSET"
          width={132}
          height={40}
          priority
        />
      </a>

      <div className="relative z-10 mx-auto flex w-full max-w-[1320px] flex-1 items-center justify-center px-4 pt-20 pb-8 sm:py-10">
        <div className="mx-auto grid w-full max-w-[980px] grid-cols-1 items-stretch overflow-hidden rounded-3xl border border-white/15 bg-black/40 shadow-2xl ring-1 ring-amber-400/20 lg:grid-cols-[1.1fr_0.9fr]">
          <section className="p-8 lg:p-10">
            <h1 className="max-w-[20ch] text-[32px] leading-[1.15] font-extrabold text-slate-100 sm:text-[40px]">
              SUNSET에 오신 것을
              <br />
              환영합니다
            </h1>
            <p className="mt-5 text-sm leading-relaxed text-slate-300">
              생성형 엔진 최적화(GEO)에 맞춘 콘텐츠 관리 시스템입니다.
            </p>
          </section>

          <section className="flex h-full min-h-0 flex-col items-center border-t border-white/10 bg-black/20 p-8 lg:border-t-0 lg:border-l lg:p-10">
            <p className="mb-4 w-full shrink-0 text-center text-xl font-bold text-slate-100">
              로그인
            </p>
            <form
              method="post"
              onSubmit={handleSubmit(onSubmit)}
              className="flex min-h-0 w-full flex-1 flex-col items-center gap-2"
            >
              <div className="w-full max-w-[18rem] min-w-0 space-y-3">
                <div>
                  <label
                    htmlFor="username"
                    className="mb-1 block text-left text-xs font-medium text-slate-200"
                  >
                    아이디
                  </label>
                  <Input
                    id="username"
                    autoComplete="username"
                    placeholder="아이디를 입력하세요"
                    className="h-11 w-full rounded-lg border-white/25 bg-white/10 px-3 py-2 text-sm text-white shadow-inner placeholder:text-slate-400 focus-visible:ring-1 focus-visible:ring-amber-400"
                    aria-required="true"
                    aria-invalid={!!errors.userId}
                    {...register('userId')}
                  />
                  {errors.userId && (
                    <p role="alert" className="mt-1 text-xs text-red-300">
                      {errors.userId.message}
                    </p>
                  )}
                </div>
                <div>
                  <label
                    htmlFor="password"
                    className="mb-1 block text-left text-xs font-medium text-slate-200"
                  >
                    비밀번호
                  </label>
                  <Input
                    id="password"
                    type="password"
                    autoComplete="current-password"
                    placeholder="비밀번호를 입력하세요"
                    className="h-11 w-full rounded-lg border-white/25 bg-white/10 px-3 py-2 text-sm text-white shadow-inner placeholder:text-slate-400 focus-visible:ring-1 focus-visible:ring-amber-400"
                    aria-required="true"
                    aria-invalid={!!errors.password}
                    {...register('password')}
                  />
                  {errors.password && (
                    <p role="alert" className="mt-1 text-xs text-red-300">
                      {errors.password.message}
                    </p>
                  )}
                </div>
                <div className="shrink-0 pt-1.5">
                  <Button
                    type="submit"
                    className="bg-primary text-primary-foreground h-11 w-full rounded-lg px-5 text-sm font-bold shadow-md hover:brightness-110"
                    disabled={loading}
                  >
                    {loading ? '로그인 중…' : '로그인'}
                  </Button>
                </div>
              </div>
              <div className="mt-auto w-full max-w-[18rem] shrink-0 pt-6 pb-1">
                <Button
                  asChild
                  variant="outline"
                  size="sm"
                  className="h-9 w-full rounded-lg border border-white/25 bg-white/[0.06] px-4 text-xs font-medium text-amber-100 shadow-sm transition-colors hover:border-amber-400/50 hover:bg-amber-500/10 hover:text-white"
                >
                  <Link
                    href="/request-account"
                    className="inline-flex items-center justify-center gap-1.5 no-underline"
                  >
                    <IconPlus className="h-3.5 w-3.5 opacity-90" aria-hidden />
                    계정 신청
                  </Link>
                </Button>
              </div>
            </form>
          </section>
        </div>
      </div>

      <footer className="relative z-10 flex flex-col items-center gap-1.5 px-4 py-4 text-center text-[11px] text-slate-400 sm:flex-row sm:items-center sm:justify-between sm:text-left">
        <span>© {new Date().getFullYear()} SUNSET. 모든 권리 보유.</span>
      </footer>
    </div>
  );
}
