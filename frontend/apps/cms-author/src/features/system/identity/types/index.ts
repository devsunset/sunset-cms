export type IdentityConfig = Readonly<{
  ssoEnabled: boolean;
  displayName: string;
  issuer: string | null;
  clientId: string | null;
  clientSecretConfigured: boolean;
  scopes: string;
  usernameClaim: string;
  emailClaim: string;
  nameClaim: string;
  groupsClaim: string;
  roleMapping: Readonly<Record<string, string>>;
  defaultRole: string;
  jitProvisioning: boolean;
  scimEnabled: boolean;
  scimTokenConfigured: boolean;
  scimTokenCreatedAt: string | null;
  secretEncryptionConfigured: boolean;
  redirectUri: string;
  scimBasePath: string;
  updatedBy: string | null;
  updatedAt: string | null;
}>;

export type IdentityConfigUpdateRequest = Readonly<{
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
  roleMapping: Readonly<Record<string, string>>;
  defaultRole: string;
  jitProvisioning: boolean;
  scimEnabled: boolean;
}>;

export type ScimTokenIssue = Readonly<{
  token: string;
  scimBasePath: string;
}>;

export type IdentityConnectionTestCheckStatus = 'PASS' | 'WARN' | 'FAIL' | 'SKIP';

export type IdentityConnectionTestCheck = Readonly<{
  code: string;
  label: string;
  status: IdentityConnectionTestCheckStatus;
  detail: string;
}>;

/**
 * SSO 연결 테스트 결과. 디스커버리 문서 도달성·설정 정합성 검증 범위이며
 * 실제 로그인(client secret 유효성 등)까지 보장하지 않는다.
 */
export type IdentityConnectionTestResult = Readonly<{
  success: boolean;
  issuer: string;
  discoveryUrl: string | null;
  elapsedMillis: number;
  checkedAt: string;
  checks: readonly IdentityConnectionTestCheck[];
}>;
