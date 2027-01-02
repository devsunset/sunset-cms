'use client';

import { useCallback, useEffect, useState } from 'react';

import { IdentityConnectionTestPanel } from '@/features/system/identity/components/IdentityConnectionTestPanel';
import {
  parseRoleMappingText,
  ROLE_OPTIONS,
  roleMappingToText,
} from '@/features/system/identity/lib/identity-format';
import {
  fetchIdentityConfig,
  issueScimToken,
  updateIdentityConfig,
} from '@/features/system/identity/services/identity';
import type { IdentityConfig } from '@/features/system/identity/types';
import { canPermission, useRbacSession } from '@/features/system/rbac/hooks/useRbacSession';
import { useToast } from '@/shared/components/toast/ToastProvider';
import { IconCheck, IconCopy, IconSave } from '@/shared/components/UiIcons';
import { confirmAction } from '@/shared/lib/confirm-action';

import { Button, EmptyState, ErrorState, formatDateTimeDisplay, Input, LoadingState } from '@sunset/ui';

type FormState = {
  ssoEnabled: boolean;
  displayName: string;
  issuer: string;
  clientId: string;
  clientSecret: string;
  clearClientSecret: boolean;
  scopes: string;
  usernameClaim: string;
  emailClaim: string;
  nameClaim: string;
  groupsClaim: string;
  roleMappingText: string;
  defaultRole: string;
  jitProvisioning: boolean;
  scimEnabled: boolean;
};

function toForm(config: IdentityConfig): FormState {
  return {
    ssoEnabled: config.ssoEnabled,
    displayName: config.displayName,
    issuer: config.issuer ?? '',
    clientId: config.clientId ?? '',
    clientSecret: '',
    clearClientSecret: false,
    scopes: config.scopes,
    usernameClaim: config.usernameClaim,
    emailClaim: config.emailClaim,
    nameClaim: config.nameClaim,
    groupsClaim: config.groupsClaim,
    roleMappingText: roleMappingToText(config.roleMapping),
    defaultRole: config.defaultRole,
    jitProvisioning: config.jitProvisioning,
    scimEnabled: config.scimEnabled,
  };
}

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

function Toggle({
  label,
  description,
  checked,
  disabled,
  onChange,
}: Readonly<{
  label: string;
  description: string;
  checked: boolean;
  disabled: boolean;
  onChange: (next: boolean) => void;
}>) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-lg border border-border bg-card px-4 py-3">
      <div className="min-w-0">
        <p className="text-sm font-medium text-foreground">{label}</p>
        <p className="mt-0.5 text-xs text-muted-foreground">{description}</p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={`relative h-6 w-11 shrink-0 rounded-full transition-colors disabled:opacity-50 ${
          checked ? 'bg-foreground' : 'bg-muted-foreground/30'
        }`}
      >
        <span
          className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${
            checked ? 'left-[1.375rem]' : 'left-0.5'
          }`}
        />
      </button>
    </div>
  );
}

export function IdentitySettingsPage() {
  const { session } = useRbacSession();
  const canUpdate = canPermission(session, 'SYSTEM_IDENTITY', 'UPDATE');
  const { push: toast } = useToast();
  const [config, setConfig] = useState<IdentityConfig | null>(null);
  const [form, setForm] = useState<FormState | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [issuedToken, setIssuedToken] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const loaded = await fetchIdentityConfig();
      setConfig(loaded);
      setForm(toForm(loaded));
    } catch (e) {
      setError(e instanceof Error ? e.message : '설정을 불러오지 못했습니다.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading) return <LoadingState title="SSO·SCIM 설정을 불러오는 중입니다." />;
  if (error != null || config == null || form == null) {
    return <ErrorState description={error ?? '설정을 불러오지 못했습니다.'} onRetry={() => void load()} />;
  }

  const patch = (partial: Partial<FormState>) => setForm({ ...form, ...partial });
  const scimTokenIssuedAt = config.scimTokenCreatedAt
    ? ` (${formatDateTimeDisplay(config.scimTokenCreatedAt)})`
    : '';

  const save = async () => {
    const parsed = parseRoleMappingText(form.roleMappingText);
    if (parsed.error != null) {
      toast({ title: parsed.error, variant: 'destructive' });
      return;
    }
    setSaving(true);
    try {
      const saved = await updateIdentityConfig({
        ssoEnabled: form.ssoEnabled,
        displayName: form.displayName,
        issuer: form.issuer,
        clientId: form.clientId,
        clientSecret: form.clientSecret,
        clearClientSecret: form.clearClientSecret,
        scopes: form.scopes,
        usernameClaim: form.usernameClaim,
        emailClaim: form.emailClaim,
        nameClaim: form.nameClaim,
        groupsClaim: form.groupsClaim,
        roleMapping: parsed.mapping,
        defaultRole: form.defaultRole,
        jitProvisioning: form.jitProvisioning,
        scimEnabled: form.scimEnabled,
      });
      setConfig(saved);
      setForm(toForm(saved));
      toast({ title: 'SSO·SCIM 설정이 저장됐습니다.', variant: 'success' });
    } catch (e) {
      toast({
        title: e instanceof Error ? e.message : '설정 저장에 실패했습니다.',
        variant: 'destructive',
      });
    } finally {
      setSaving(false);
    }
  };

  const issueToken = async () => {
    if (config.scimTokenConfigured) {
      const ok = await confirmAction(
        '새 SCIM 토큰을 발급하면 기존 토큰은 즉시 무효가 됩니다. 계속하시겠습니까?',
      );
      if (!ok) return;
    }
    try {
      const issued = await issueScimToken();
      setIssuedToken(issued.token);
      await load();
      toast({ title: 'SCIM 토큰이 발급됐습니다. 지금 복사하세요.', variant: 'success' });
    } catch (e) {
      toast({
        title: e instanceof Error ? e.message : '토큰 발급에 실패했습니다.',
        variant: 'destructive',
      });
    }
  };

  const copyText = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast({ title: `${label}을(를) 복사했습니다.`, variant: 'success' });
    } catch {
      toast({ title: '복사에 실패했습니다. 직접 선택해 복사하세요.', variant: 'warning' });
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6">
      {config.secretEncryptionConfigured ? null : (
        <div className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          비밀값 암호화 키(<code>CMS_SECRET_ENCRYPTION_KEY</code>)가 설정되지 않아 client secret을
          저장할 수 없습니다. Base64 인코딩 32바이트 키를 환경변수로 설정한 뒤 다시 여세요.
        </div>
      )}

      <section className="flex flex-col gap-4">
        <h2 className="text-base font-semibold text-foreground">OIDC 싱글사인온 (SSO)</h2>
        <Toggle
          label="SSO 로그인 사용"
          description="켜면 로그인 화면에 SSO 버튼이 표시됩니다. 기존 아이디·비밀번호 로그인은 그대로 유지됩니다."
          checked={form.ssoEnabled}
          disabled={!canUpdate}
          onChange={(next) => patch({ ssoEnabled: next })}
        />
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Field label="버튼 표시 이름">
            <Input
              value={form.displayName}
              disabled={!canUpdate}
              onChange={(e) => patch({ displayName: e.target.value })}
              placeholder="회사 계정으로 로그인"
            />
          </Field>
          <Field label="Issuer URL" hint="디스커버리 문서는 {issuer}/.well-known/openid-configuration에서 읽습니다.">
            <Input
              value={form.issuer}
              disabled={!canUpdate}
              onChange={(e) => patch({ issuer: e.target.value })}
              placeholder="https://idp.your-company.kr/realms/cms"
            />
          </Field>
          <Field label="Client ID">
            <Input
              value={form.clientId}
              disabled={!canUpdate}
              onChange={(e) => patch({ clientId: e.target.value })}
              placeholder="sunset-cms"
            />
          </Field>
          <Field
            label="Client Secret"
            hint={
              config.clientSecretConfigured
                ? '이미 저장돼 있습니다. 비워 두면 기존 값을 유지합니다.'
                : '암호화해 저장합니다. 저장 후 다시 표시되지 않습니다.'
            }
          >
            <Input
              type="password"
              value={form.clientSecret}
              disabled={!canUpdate}
              onChange={(e) => patch({ clientSecret: e.target.value, clearClientSecret: false })}
              placeholder={config.clientSecretConfigured ? '변경할 때만 입력' : 'client secret 입력'}
              autoComplete="new-password"
            />
          </Field>
          <Field label="Scope">
            <Input
              value={form.scopes}
              disabled={!canUpdate}
              onChange={(e) => patch({ scopes: e.target.value })}
            />
          </Field>
          <Field label="기본 역할" hint="그룹 매핑이 맞지 않을 때 JIT 생성 계정에 부여합니다.">
            <select
              className="h-10 rounded-md border border-input bg-background px-3 text-sm text-foreground disabled:opacity-50"
              value={form.defaultRole}
              disabled={!canUpdate}
              onChange={(e) => patch({ defaultRole: e.target.value })}
            >
              {ROLE_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <IdentityConnectionTestPanel
          issuer={form.issuer}
          savedIssuer={config.issuer}
          canUpdate={canUpdate}
        />
        <div className="rounded-lg border border-border bg-muted/40 px-4 py-3">
          <p className="text-sm font-medium text-foreground">IdP에 등록할 Redirect URI</p>
          <div className="mt-2 flex items-center gap-2">
            <code className="min-w-0 flex-1 truncate rounded bg-background px-2 py-1.5 text-xs text-foreground">
              {config.redirectUri}
            </code>
            <Button type="button" variant="outline" size="sm" onClick={() => void copyText(config.redirectUri, 'Redirect URI')}>
              <IconCopy className="mr-1 h-4 w-4" aria-hidden />
              복사
            </Button>
          </div>
          <p className="mt-2 text-xs text-muted-foreground">
            Authorization Code Flow + PKCE(S256)를 사용합니다. 공개 클라이언트라면 client secret 없이도
            동작하지만, 기밀 클라이언트 설정을 권장합니다.
          </p>
        </div>
        <Toggle
          label="최초 로그인 시 계정 자동 생성 (JIT)"
          description="끄면 이미 등록된 계정(이메일 일치)만 SSO로 로그인할 수 있습니다."
          checked={form.jitProvisioning}
          disabled={!canUpdate}
          onChange={(next) => patch({ jitProvisioning: next })}
        />
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
          <Field label="아이디 클레임">
            <Input value={form.usernameClaim} disabled={!canUpdate} onChange={(e) => patch({ usernameClaim: e.target.value })} />
          </Field>
          <Field label="이메일 클레임">
            <Input value={form.emailClaim} disabled={!canUpdate} onChange={(e) => patch({ emailClaim: e.target.value })} />
          </Field>
          <Field label="이름 클레임">
            <Input value={form.nameClaim} disabled={!canUpdate} onChange={(e) => patch({ nameClaim: e.target.value })} />
          </Field>
          <Field label="그룹 클레임">
            <Input value={form.groupsClaim} disabled={!canUpdate} onChange={(e) => patch({ groupsClaim: e.target.value })} />
          </Field>
        </div>
        <Field
          label="그룹 → 역할 매핑"
          hint="한 줄에 하나씩 그룹=역할 형식으로 입력합니다. 여러 그룹이 맞으면 가장 높은 권한이 적용되고, 로그인할 때마다 동기화됩니다."
        >
          <textarea
            className="min-h-24 rounded-md border border-input bg-background px-3 py-2 font-mono text-sm text-foreground disabled:opacity-50"
            value={form.roleMappingText}
            disabled={!canUpdate}
            onChange={(e) => patch({ roleMappingText: e.target.value })}
            placeholder={'cms-admins=SUPER_ADMIN\ncms-editors=EDITOR'}
          />
        </Field>
      </section>

      <section className="flex flex-col gap-4">
        <h2 className="text-base font-semibold text-foreground">SCIM 사용자 프로비저닝</h2>
        <Toggle
          label="SCIM 사용"
          description="켜고 토큰을 발급하면 IdP가 사용자 생성·수정·비활성화를 자동으로 동기화할 수 있습니다."
          checked={form.scimEnabled}
          disabled={!canUpdate}
          onChange={(next) => patch({ scimEnabled: next })}
        />
        <div className="rounded-lg border border-border bg-muted/40 px-4 py-3">
          <p className="text-sm font-medium text-foreground">SCIM 엔드포인트</p>
          <code className="mt-2 block truncate rounded bg-background px-2 py-1.5 text-xs text-foreground">
            {config.scimBasePath} (예: POST {config.scimBasePath}/Users, Authorization: Bearer 토큰)
          </code>
          <p className="mt-2 text-xs text-muted-foreground">
            {config.scimTokenConfigured
              ? `토큰이 발급돼 있습니다${scimTokenIssuedAt}. 원문은 다시 볼 수 없습니다.`
              : '아직 토큰이 발급되지 않았습니다.'}
          </p>
          {issuedToken ? (
            <div className="mt-3 flex items-center gap-2">
              <code className="min-w-0 flex-1 truncate rounded bg-background px-2 py-1.5 text-xs text-foreground">
                {issuedToken}
              </code>
              <Button type="button" variant="outline" size="sm" onClick={() => void copyText(issuedToken, 'SCIM 토큰')}>
                <IconCopy className="mr-1 h-4 w-4" aria-hidden />
                복사
              </Button>
            </div>
          ) : null}
          {canUpdate ? (
            <Button type="button" variant="outline" size="sm" className="mt-3" onClick={() => void issueToken()}>
              <IconCheck className="mr-1 h-4 w-4" aria-hidden />
              {config.scimTokenConfigured ? '토큰 재발급' : '토큰 발급'}
            </Button>
          ) : null}
        </div>
        <p className="text-xs text-muted-foreground">
          SCIM 삭제 요청은 계정 비활성화로 처리해 작성 이력을 보존합니다. CMS 역할은 SCIM 그룹
          (SUPER_ADMIN, EDITOR, REVIEWER, AUTHOR, VIEWER)으로 동기화됩니다.
        </p>
      </section>

      {canUpdate ? (
        <div className="flex justify-end">
          <Button type="button" disabled={saving} onClick={() => void save()}>
            <IconSave className="mr-1 h-4 w-4" aria-hidden />
            {saving ? '저장 중…' : '설정 저장'}
          </Button>
        </div>
      ) : (
        <EmptyState title="조회 전용 권한입니다." description="설정 변경은 SYSTEM_IDENTITY UPDATE 권한이 필요합니다." compact />
      )}
    </div>
  );
}
