export type CdnProvider = 'GENERIC' | 'CLOUDFLARE' | 'CLOUDFRONT' | 'FASTLY' | 'AKAMAI';

export type CdnTarget = Readonly<{
  id: number;
  name: string;
  provider: CdnProvider;
  webhookUrl: string;
  publicBaseUrl: string | null;
  signingSecretConfigured: boolean;
  enabled: boolean;
  timeoutSeconds: number;
  maxAttempts: number;
  createdAt: string | null;
  updatedAt: string | null;
}>;

export type CdnTargetUpsertRequest = Readonly<{
  name: string;
  provider: CdnProvider;
  webhookUrl: string;
  publicBaseUrl: string;
  signingSecret: string;
  clearSigningSecret: boolean;
  enabled: boolean;
  timeoutSeconds: number;
  maxAttempts: number;
}>;

export type CdnPurgeLog = Readonly<{
  id: number | null;
  targetId: number | null;
  targetName: string;
  eventType: string;
  contentId: number | null;
  deliveryId: string;
  urls: readonly string[];
  success: boolean;
  attempts: number;
  httpStatus: number | null;
  errorMessage: string | null;
  elapsedMs: number;
  requestedBy: string | null;
  createdAt: string | null;
}>;
