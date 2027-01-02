export type ApiTokenScope = 'CONTENTS_READ' | 'HEADLESS_READ';
export type ApiTokenRequestStatus = 'PENDING' | 'APPROVED' | 'REJECTED';
export type ApiTokenStatus = 'ACTIVE' | 'REVOKED' | 'EXPIRED';

export type ApiTokenRequest = Readonly<{
  id: number;
  applicantName: string;
  organization: string;
  email: string;
  purpose: string;
  requestedScopes: readonly ApiTokenScope[];
  requestedExpiryDays: number;
  status: ApiTokenRequestStatus;
  reviewedBy: string | null;
  reviewedAt: string | null;
  reviewNote: string | null;
  issuedTokenId: number | null;
  createdAt: string | null;
}>;

export type ApiToken = Readonly<{
  id: number;
  name: string;
  organization: string;
  email: string;
  purpose: string | null;
  scopes: readonly ApiTokenScope[];
  tokenPrefix: string;
  status: ApiTokenStatus;
  expiresAt: string | null;
  revokedAt: string | null;
  revokeReason: string | null;
  usageCount: number;
  lastUsedAt: string | null;
  lastUsedIp: string | null;
  createdAt: string | null;
}>;

export type ApiTokenIssued = Readonly<{
  plainToken: string;
  token: ApiToken;
}>;

export type ApiTokenUsage = Readonly<{
  tokenId: number;
  totalUsageCount: number;
  days: readonly Readonly<{ usageDate: string; requestCount: number }>[];
}>;

export type ApiTokenIssueRequest = Readonly<{
  name: string;
  organization: string;
  email: string;
  purpose: string;
  scopes: readonly ApiTokenScope[];
  expiryDays: number;
}>;

export type ApiTokenApplyRequest = Readonly<{
  applicantName: string;
  organization: string;
  email: string;
  purpose: string;
  scopes: readonly ApiTokenScope[];
  expiryDays: number;
}>;
