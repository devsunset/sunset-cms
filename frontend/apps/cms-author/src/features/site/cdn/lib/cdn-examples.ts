import type { CdnProvider } from '@/features/site/cdn/types';

export type CdnProviderGuide = Readonly<{
  provider: CdnProvider;
  label: string;
  summary: string;
  steps: readonly string[];
  receiverExample: string;
}>;

/**
 * 주요 CDN 연동 예제. SUNSET CMS는 서명된 purge 웹훅을 보내고,
 * 수신 측(고객 인프라의 작은 수신기)이 각 CDN purge API를 호출하는 구조다.
 * CDN API 토큰을 CMS에 저장하지 않으므로 토큰 유출 범위가 수신기로 한정된다.
 */
export const CDN_PROVIDER_GUIDES: readonly CdnProviderGuide[] = [
  {
    provider: 'GENERIC',
    label: '범용 웹훅',
    summary: '자체 수신기가 urls 목록을 받아 캐시를 비우는 가장 단순한 방식입니다.',
    steps: [
      '수신기 URL을 웹훅 URL에 등록하고 서명 키를 설정합니다.',
      '수신기는 X-Sunset-Cdn-Signature 서명을 검증한 뒤 urls를 무효화합니다.',
      '2xx 응답을 반환하면 성공으로 기록되고, 5xx는 자동 재시도됩니다.',
    ],
    receiverExample: [
      '// Node.js 수신기 예제 (서명 검증 + 무효화)',
      "import { createHmac, timingSafeEqual } from 'node:crypto';",
      '',
      '// signatureHeader는 요청 헤더 X-Sunset-Cdn-Signature 값이다.',
      'export function verify(rawBody, signatureHeader, secret) {',
      "  const [tPart, vPart] = signatureHeader.split(',');",
      "  const timestamp = tPart.replace('t=', '');",
      "  const expected = createHmac('sha256', secret)",
      "    .update(`${timestamp}.${rawBody}`).digest('hex');",
      "  const given = vPart.replace('v1=', '');",
      '  return timingSafeEqual(Buffer.from(expected), Buffer.from(given));',
      '}',
    ].join('\n'),
  },
  {
    provider: 'CLOUDFLARE',
    label: 'Cloudflare',
    summary: '수신기가 Cloudflare Purge Cache API로 URL 단위 무효화를 호출합니다.',
    steps: [
      'Cloudflare 대시보드에서 Zone ID와 Cache Purge 권한 API 토큰을 발급합니다.',
      '수신기가 웹훅 urls를 받아 아래 API를 호출하게 합니다.',
      '토큰은 수신기 환경변수에만 두고 CMS에는 저장하지 않습니다.',
    ],
    receiverExample: [
      '// Cloudflare Purge Cache API 호출 예제',
      'await fetch(',
      '  `https://api.cloudflare.com/client/v4/zones/${ZONE_ID}/purge_cache`,',
      '  {',
      "    method: 'POST',",
      '    headers: {',
      '      Authorization: `Bearer ${CF_API_TOKEN}`,',
      "      'Content-Type': 'application/json',",
      '    },',
      '    body: JSON.stringify({ files: urls }), // 웹훅 payload.urls',
      '  },',
      ');',
    ].join('\n'),
  },
  {
    provider: 'CLOUDFRONT',
    label: 'Amazon CloudFront',
    summary: '수신기가 CloudFront CreateInvalidation으로 경로 단위 무효화를 호출합니다.',
    steps: [
      '배포(Distribution) ID를 확인하고 수신기에 cloudfront:CreateInvalidation 권한을 부여합니다.',
      '웹훅 urls에서 경로만 추출해 InvalidationBatch Paths에 넣습니다.',
      'CallerReference에는 웹훅 deliveryId를 써서 중복 무효화를 막습니다.',
    ],
    receiverExample: [
      '// AWS SDK v3 CreateInvalidation 예제',
      'await cloudfront.send(new CreateInvalidationCommand({',
      '  DistributionId: DISTRIBUTION_ID,',
      '  InvalidationBatch: {',
      '    CallerReference: deliveryId, // 웹훅 payload.deliveryId',
      '    Paths: { Quantity: paths.length, Items: paths },',
      '  },',
      '}));',
    ].join('\n'),
  },
  {
    provider: 'FASTLY',
    label: 'Fastly',
    summary: '수신기가 Fastly Purge API로 URL 단위 무효화를 호출합니다.',
    steps: [
      'Fastly API 토큰(purge 권한)을 발급해 수신기 환경변수에 둡니다.',
      '웹훅 urls마다 POST /purge/{host}/{path}를 호출합니다.',
      'soft purge가 필요하면 Fastly-Soft-Purge: 1 헤더를 추가합니다.',
    ],
    receiverExample: [
      '// Fastly URL purge 예제',
      'for (const url of urls) {',
      '  const u = new URL(url);',
      '  await fetch(`https://api.fastly.com/purge/${u.host}${u.pathname}`, {',
      "    method: 'POST',",
      "    headers: { 'Fastly-Key': FASTLY_API_TOKEN },",
      '  });',
      '}',
    ].join('\n'),
  },
  {
    provider: 'AKAMAI',
    label: 'Akamai',
    summary: '수신기가 Akamai Fast Purge API로 URL 단위 무효화를 호출합니다.',
    steps: [
      'Akamai Control Center에서 Fast Purge 권한 API 클라이언트를 만듭니다.',
      '수신기가 EdgeGrid 서명으로 /ccu/v3/invalidate/url/{network}를 호출합니다.',
      'objects에 웹훅 urls를 그대로 넣습니다.',
    ],
    receiverExample: [
      '// Akamai Fast Purge 요청 본문 예제 (EdgeGrid 서명은 수신기에서)',
      'POST /ccu/v3/invalidate/url/production',
      '{ "objects": urls } // 웹훅 payload.urls',
    ].join('\n'),
  },
];

export function guideForProvider(provider: CdnProvider): CdnProviderGuide {
  return CDN_PROVIDER_GUIDES.find((guide) => guide.provider === provider) ?? CDN_PROVIDER_GUIDES[0];
}

export const CDN_EVENT_LABELS: Readonly<Record<string, string>> = {
  CONTENT_PUBLISHED: '발행',
  CONTENT_PUBLISHED_SCHEDULED: '예약 발행',
  CONTENT_ARCHIVED: '발행 취소',
  CONTENT_UNPUBLISHED: '발행 취소',
  CONTENT_EXPIRED: '만료',
  CONTENT_DELETED: '삭제',
  CONTENT_SEARCH_INDEX_UPSERT: '검색 색인 갱신',
  MANUAL_PURGE: '수동 무효화',
  TEST: '테스트',
};

export function cdnEventLabel(eventType: string): string {
  // eslint-disable-next-line security/detect-object-injection -- 고정 라벨 사전 조회다.
  return CDN_EVENT_LABELS[eventType] ?? eventType;
}
