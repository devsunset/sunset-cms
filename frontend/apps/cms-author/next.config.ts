import type { NextConfig } from 'next';
import { PHASE_DEVELOPMENT_SERVER } from 'next/constants';
import path from 'node:path';

/** next dev 가 컴파일 시 process.title 을 바꿔 CMD 창 제목이 npm/next 로 보이는 것을 완화 (instrumentation.ts 와 동일 문자열) */
if (process.env.NODE_ENV === 'development') {
  process.title = 'sunset-cms-frontend-author-3001';
}

const createNextConfig = (isDevServer: boolean): NextConfig => ({
  // 블록 렌더러가 저장된 공개 자산 경로(/assets/...)를 Author 프록시 경로로
  // 바꿀 수 있게 셸을 빌드 산출물에 고정한다. 빌드 환경변수 누락에 기대지 않는다.
  env: {
    NEXT_PUBLIC_CMS_SHELL: 'author',
  },
  // dev/build가 동일 .next를 공유하면(특히 Windows) manifest ENOENT가 간헐 발생할 수 있어 산출물 경로를 분리한다.
  distDir: isDevServer ? '.next-dev' : '.next',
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
      "frame-ancestors 'self'",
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
      { key: 'Referrer-Policy', value: 'no-referrer' },
      {
        key: 'Permissions-Policy',
        value: 'camera=(), microphone=(), geolocation=()',
      },
      { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
      { key: 'Cross-Origin-Resource-Policy', value: 'same-origin' },
      /** 동출처 미리보기(iframe) 허용 — DENY 이면 모바일 미리보기가 로드되지 않음 */
      { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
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
});

export default function nextConfig(phase: string) {
  return createNextConfig(phase === PHASE_DEVELOPMENT_SERVER);
}
