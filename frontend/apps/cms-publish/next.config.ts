import type { NextConfig } from 'next';
import path from 'node:path';

if (process.env.NODE_ENV === 'development') {
  process.title = 'sunset-cms-frontend-publish-3000';
}

const nextConfig: NextConfig = {
  // 블록 렌더러가 공개 자산 경로(/assets/...)를 그대로 쓰게 셸을 고정한다.
  env: {
    NEXT_PUBLIC_CMS_SHELL: 'publish',
  },
  output: 'standalone',
  // Next 16 dev: 127.0.0.1 접속(E2E 등) 시 dev 리소스/HMR cross-origin 차단 방지
  allowedDevOrigins: ['127.0.0.1', 'localhost'],
  outputFileTracingRoot: path.join(process.cwd(), '../..'),
  transpilePackages: ['@sunset/ui', '@sunset/cms-blocks'],
  logging: {
    fetches: {
      fullUrl: true,
    },
  },
  async headers() {
    const isProd = process.env.NODE_ENV === 'production';
    // 운영 기본은 enforce. 개발에서만 report-only로 둔다(CSP_MODE로 재정의 가능).
    const cspMode =
      process.env.CSP_MODE ?? (isProd ? 'enforce' : 'report-only');
    const cspReportTo = process.env.CSP_REPORT_TO; // optional

    const cspReportOnly = [
      "default-src 'self'",
      "base-uri 'self'",
      "frame-ancestors 'none'",
      "object-src 'none'",
      "img-src 'self' data: blob: https: http://localhost:* http://127.0.0.1:*",
      "style-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net",
      "font-src 'self' data: https://cdn.jsdelivr.net",
      isProd
        ? "script-src 'self' 'unsafe-inline'"
        : "script-src 'self' 'unsafe-eval' 'unsafe-inline'",
      "connect-src 'self' https: http://localhost:* http://127.0.0.1:*",
    ].join('; ');

    const csp = cspReportTo
      ? `${cspReportOnly}; report-to ${cspReportTo}`
      : cspReportOnly;

    const securityHeaders = [
      { key: 'X-Content-Type-Options', value: 'nosniff' },
      { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
      {
        key: 'Permissions-Policy',
        value: 'camera=(), microphone=(), geolocation=()',
      },
      { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
      { key: 'Cross-Origin-Resource-Policy', value: 'same-origin' },
      { key: 'X-Frame-Options', value: 'DENY' },
      ...(isProd
        ? [
            {
              key: 'Strict-Transport-Security',
              value: 'max-age=31536000; includeSubDomains',
            },
          ]
        : []),
      ...(cspMode === 'enforce'
        ? [{ key: 'Content-Security-Policy', value: csp }]
        : [{ key: 'Content-Security-Policy-Report-Only', value: csp }]),
    ];

    return [{ source: '/(.*)', headers: securityHeaders }];
  },
};

export default nextConfig;
