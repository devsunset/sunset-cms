'use client';

import { useState } from 'react';

import {
  API_TOKEN_SCOPE_OPTIONS,
  apiTokenScopeLabel,
} from '@/features/system/api-tokens/lib/api-token-labels';
import { applyApiToken } from '@/features/system/api-tokens/services/api-tokens';
import type { ApiTokenScope } from '@/features/system/api-tokens/types';
import { IconCheck } from '@/shared/components/UiIcons';

import { Button, Input } from '@sunset/ui';

type ApplyForm = {
  applicantName: string;
  organization: string;
  email: string;
  purpose: string;
  scopes: ApiTokenScope[];
  expiryDays: number;
};

const EMPTY_FORM: ApplyForm = {
  applicantName: '',
  organization: '',
  email: '',
  purpose: '',
  scopes: ['CONTENTS_READ'],
  expiryDays: 90,
};

function Field({
  label,
  hint,
  children,
}: Readonly<{ label: string; hint?: string; children: React.ReactNode }>) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-sm font-medium text-foreground">{label}</span>
      {children}
      {hint ? <span className="text-xs text-muted-foreground">{hint}</span> : null}
    </label>
  );
}

/** 비로그인 API 사용 신청 화면. 관리자 승인 후 토큰이 발급된다. */
export function ApiTokenApplyPage() {
  const [form, setForm] = useState<ApplyForm>(EMPTY_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [doneMessage, setDoneMessage] = useState<string | null>(null);

  const submit = async () => {
    setError(null);
    if (form.scopes.length === 0) {
      setError('사용할 권한 범위를 1개 이상 선택하세요.');
      return;
    }
    setSubmitting(true);
    try {
      const result = await applyApiToken(form);
      setDoneMessage(result.message);
      setForm(EMPTY_FORM);
    } catch (e) {
      setError(e instanceof Error ? e.message : '신청 접수에 실패했습니다. 잠시 후 다시 시도하세요.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-4 py-10">
      <header className="flex flex-col gap-2">
        <h1 className="text-2xl font-bold text-foreground">API 사용 신청</h1>
        <p className="text-sm text-muted-foreground">
          발행 콘텐츠를 외부 시스템과 연동하려면 API 토큰이 필요합니다. 신청 내용을 관리자가
          심사한 뒤 승인하면 연락 이메일로 토큰 전달 절차를 안내합니다.
        </p>
      </header>
      {doneMessage == null ? null : (
        <section className="flex items-start gap-3 rounded-lg border border-emerald-300 bg-emerald-50 p-4">
          <IconCheck className="mt-0.5 h-5 w-5 text-emerald-700" aria-hidden />
          <div>
            <h2 className="text-base font-semibold text-emerald-900">신청이 접수됐습니다.</h2>
            <p className="mt-1 text-sm text-emerald-900">{doneMessage}</p>
          </div>
        </section>
      )}
      {error == null ? null : (
        <p role="alert" className="rounded-lg border border-red-300 bg-red-50 p-4 text-sm text-red-800">
          {error}
        </p>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="신청자 이름">
          <Input
            value={form.applicantName}
            onChange={(event) => setForm({ ...form, applicantName: event.target.value })}
            autoComplete="name"
          />
        </Field>
        <Field label="소속 기관/회사">
          <Input
            value={form.organization}
            onChange={(event) => setForm({ ...form, organization: event.target.value })}
            autoComplete="organization"
          />
        </Field>
        <Field label="연락 이메일" hint="승인 결과와 토큰 전달 안내를 받을 주소입니다.">
          <Input
            type="email"
            value={form.email}
            onChange={(event) => setForm({ ...form, email: event.target.value })}
            autoComplete="email"
          />
        </Field>
        <Field label="희망 사용 기간(일)" hint="1일에서 730일 사이에서 신청할 수 있습니다.">
          <Input
            type="number"
            min={1}
            max={730}
            value={form.expiryDays}
            onChange={(event) =>
              setForm({ ...form, expiryDays: Number(event.target.value) || 90 })
            }
          />
        </Field>
      </div>
      <Field label="사용 목적" hint="어떤 서비스에서 어떤 콘텐츠를 어떻게 쓰는지 적어 주세요.">
        <Input
          value={form.purpose}
          onChange={(event) => setForm({ ...form, purpose: event.target.value })}
          placeholder="예: 자사 앱 뉴스 섹션에 발행 기사 목록 연동"
        />
      </Field>
      <Field label="사용할 권한 범위">
        <div className="flex flex-col gap-2">
          {API_TOKEN_SCOPE_OPTIONS.map((scope) => (
            <label key={scope} className="flex items-center gap-2 text-sm text-foreground">
              <input
                type="checkbox"
                className="h-4 w-4 accent-current"
                checked={form.scopes.includes(scope)}
                onChange={(event) =>
                  setForm({
                    ...form,
                    scopes: event.target.checked
                      ? [...form.scopes, scope]
                      : form.scopes.filter((item) => item !== scope),
                  })
                }
              />
              {apiTokenScopeLabel(scope)} ({scope})
            </label>
          ))}
        </div>
      </Field>
      <div>
        <Button type="button" onClick={() => void submit()} disabled={submitting}>
          <IconCheck className="mr-1.5 h-4 w-4" aria-hidden />
          {submitting ? '접수 중…' : 'API 사용 신청하기'}
        </Button>
      </div>
    </main>
  );
}
