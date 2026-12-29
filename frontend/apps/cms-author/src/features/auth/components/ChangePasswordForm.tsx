'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { signOut } from 'next-auth/react';
import { z } from 'zod';

import { useToast } from '@/shared/components/toast/ToastProvider';
import { confirmAction } from '@/shared/lib/confirm-action';

import { zodResolver } from '@hookform/resolvers/zod';
import { apiFetchJson } from '@sunset/api-common';
import { Button, Input } from '@sunset/ui';

const schema = z
  .object({
    currentPassword: z.string().min(1, '현재 비밀번호를 입력하세요'),
    newPassword: z.string().min(10, '새 비밀번호는 10자 이상입니다'),
    confirmPassword: z.string().min(1, '확인을 입력하세요'),
  })
  .refine((v) => v.newPassword === v.confirmPassword, {
    message: '새 비밀번호 확인이 일치하지 않습니다.',
    path: ['confirmPassword'],
  });

type FormValues = z.infer<typeof schema>;

export function ChangePasswordForm() {
  const router = useRouter();
  const { push: toast } = useToast();
  const [loading, setLoading] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
  });

  const onSubmit = async (data: FormValues) => {
    const ok = await confirmAction('비밀번호를 변경하시겠습니까?\n변경 후 현재 세션은 로그아웃됩니다.');
    if (!ok) {
      return;
    }
    setLoading(true);
    try {
      const json = await apiFetchJson<null>('/api/auth/change-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          currentPassword: data.currentPassword,
          newPassword: data.newPassword,
        }),
      });
      if (!json.success) {
        toast({
          title: '비밀번호 변경 실패',
          description: json.message ?? '요청을 처리할 수 없습니다.',
          variant: 'destructive',
        });
        return;
      }
      toast({ title: '비밀번호가 변경되었습니다', description: '다시 로그인합니다.', variant: 'success' });
      await signOut({ redirect: false });
      router.push('/login');
      router.refresh();
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative min-h-screen overflow-hidden bg-[#0B1120] text-white">
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_27%_45%,rgba(245,158,11,0.30),rgba(11,17,32,0)_47%),radial-gradient(ellipse_at_62%_58%,rgba(228,87,46,0.22),rgba(11,17,32,0)_56%),linear-gradient(180deg,#141C30_0%,#0B1120_100%)]" />
      </div>

      <a
        href="https://www.sunset.com/"
        target="_blank"
        rel="noreferrer"
        className="absolute right-4 top-4 sm:right-10 sm:top-6 inline-flex items-center text-white/95 hover:text-white"
        title="SUNSET"
      >
        <Image src="/sunset-logo.svg" alt="SUNSET" width={132} height={40} priority />
      </a>

      <div className="relative z-10 mx-auto flex min-h-screen w-full max-w-[520px] items-center px-4 py-10">
        <div className="w-full overflow-hidden rounded-3xl border border-white/15 bg-black/40 p-8 shadow-2xl ring-1 ring-amber-400/20 lg:p-10">
          <h1 className="text-center text-xl font-bold text-slate-100">비밀번호 변경</h1>
          <p className="mt-3 break-keep text-center text-sm leading-relaxed text-slate-300">
            임시 비밀번호로 로그인했습니다. 비밀번호 복잡도 규칙(10~20자, 대·소문자·숫자·특수문자 등)을 만족하는 새 비밀번호를
            설정하세요.
          </p>
          <form method="post" onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-3">
            <div>
              <label htmlFor="currentPassword" className="mb-1 block text-left text-xs font-medium text-slate-200">
                현재 비밀번호(임시)
              </label>
              <Input
                id="currentPassword"
                type="password"
                autoComplete="current-password"
                placeholder="현재 비밀번호(임시)"
                className="h-11 w-full rounded-lg border-white/25 bg-white/10 px-3 py-2 shadow-inner text-sm text-white placeholder:text-slate-400 focus-visible:ring-1 focus-visible:ring-amber-400"
                aria-required="true" aria-invalid={!!errors.currentPassword} {...register('currentPassword')}
              />
              {errors.currentPassword && (
                <p role="alert" className="mt-1 text-xs text-red-300">{errors.currentPassword.message}</p>
              )}
            </div>
            <div>
              <label htmlFor="newPassword" className="mb-1 block text-left text-xs font-medium text-slate-200">
                새 비밀번호
              </label>
              <Input
                id="newPassword"
                type="password"
                autoComplete="new-password"
                placeholder="새 비밀번호"
                className="h-11 w-full rounded-lg border-white/25 bg-white/10 px-3 py-2 shadow-inner text-sm text-white placeholder:text-slate-400 focus-visible:ring-1 focus-visible:ring-amber-400"
                aria-required="true" aria-invalid={!!errors.newPassword} {...register('newPassword')}
              />
              {errors.newPassword && <p role="alert" className="mt-1 text-xs text-red-300">{errors.newPassword.message}</p>}
            </div>
            <div>
              <label htmlFor="confirmPassword" className="mb-1 block text-left text-xs font-medium text-slate-200">
                새 비밀번호 확인
              </label>
              <Input
                id="confirmPassword"
                type="password"
                autoComplete="new-password"
                placeholder="새 비밀번호 확인"
                className="h-11 w-full rounded-lg border-white/25 bg-white/10 px-3 py-2 shadow-inner text-sm text-white placeholder:text-slate-400 focus-visible:ring-1 focus-visible:ring-amber-400"
                aria-required="true" aria-invalid={!!errors.confirmPassword} {...register('confirmPassword')}
              />
              {errors.confirmPassword && (
                <p role="alert" className="mt-1 text-xs text-red-300">{errors.confirmPassword.message}</p>
              )}
            </div>
            <div className="pt-1.5">
              <Button
                type="submit"
                className="h-11 w-full rounded-lg bg-primary px-5 text-sm font-bold text-primary-foreground shadow-md hover:brightness-110"
                disabled={loading}
              >
                {loading ? '처리 중…' : '비밀번호 저장'}
              </Button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
