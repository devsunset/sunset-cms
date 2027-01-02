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
