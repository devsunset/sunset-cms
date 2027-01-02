# CDN 캐시 무효화(purge) 운영 가이드

콘텐츠를 발행·수정·취소·삭제하면 worker가 등록된 CDN 대상에 purge
웹훅을 발송합니다. 대상이 없거나 모두 비활성이면 아무것도 발송하지
않습니다. 설정은 관리자 **사이트 관리 > CDN 캐시 무효화**에서 합니다
(기본 권한: 최고 관리자 전체, 편집자 조회만).

## 동작 방식

- 발행 이벤트마다 콘텐츠 경로, 홈(`/`), 사이트맵(`/sitemap.xml`)을
  무효화 대상으로 보냅니다. 공개 기준 URL을 설정하면 절대 URL 목록이,
  비우면 경로 목록이 전송됩니다.
- 웹훅 본문은 JSON입니다.

```json
{
  "event": "CONTENT_PUBLISHED",
  "deliveryId": "9b1d...",
  "contentId": 42,
  "slug": "news/hello",
  "paths": ["/news/hello", "/", "/sitemap.xml"],
  "urls": ["https://www.your-company.kr/news/hello", "..."],
  "sentAt": "2027-01-02T03:00:00Z"
}
```

- 서명 키를 설정하면 `X-Sunset-Cdn-Signature: t=<unix초>,v1=<hex>`
  헤더가 붙습니다. 서명은 HMAC-SHA256이며 서명 대상은
  `<timestamp>.<본문 원문>`입니다. 수신기는 서명과 함께 타임스탬프가
  현재 시각과 5분 이내인지 확인해 재전송 공격을 막으십시오.
- 수신기가 5xx를 반환하거나 연결에 실패하면 지수 백오프로 재시도합니다
  (대상별 최대 시도 1~5회, 시도당 타임아웃 1~30초). 4xx는 설정 오류로
  보고 재시도하지 않습니다.
- 모든 발송은 이력에 남습니다. 실패 건은 화면에서 재발송할 수 있고,
  테스트 발송과 수동 경로 무효화도 같은 화면에서 합니다.
- purge 발송이 실패해도 발행 자체는 막히지 않습니다. 이력에서 실패를
  확인해 재발송하십시오.

## 설계 원칙: CDN API 토큰은 CMS에 저장하지 않습니다

Cloudflare·CloudFront·Fastly·Akamai API 토큰을 CMS DB에 넣지 않고,
고객이 운영하는 작은 수신기(서버리스 함수 등)에만 둡니다. CMS는 서명된
웹훅으로 무효화할 URL 목록만 전달하므로, CMS가 침해돼도 CDN 계정
권한까지 넘어가지 않습니다. 서명 키 자체는
`CMS_SECRET_ENCRYPTION_KEY`로 암호화해 저장합니다.

## CDN별 수신기 예제

관리자 화면의 **CDN별 설정 예제** 탭에 범용 웹훅, Cloudflare,
CloudFront, Fastly, Akamai 수신기 코드와 등록 절차가 있습니다.
요약하면 다음과 같습니다.

| CDN | 수신기가 호출하는 API |
|---|---|
| Cloudflare | `POST /client/v4/zones/{zone}/purge_cache` 본문 `{files: urls}` |
| CloudFront | `CreateInvalidation`에 경로 목록 전달(호스트 제외 경로 사용) |
| Fastly | surrogate key 또는 URL 단위 purge API |
| Akamai | CCU(Content Control Utility) purge API, EdgeGrid 서명 |

수신기는 서명 검증 → URL 목록 변환 → CDN API 호출 → 2xx 응답 순서로
구현하고, CDN API가 실패하면 5xx를 반환해 CMS 재시도를 받으십시오.

## 검증 범위

서명·재시도·이력 기록은 자동 테스트와 로컬 수신기로 검증합니다.
실제 CDN 계정의 purge API 호출은 수신기 쪽 코드이므로 도입 시 각 CDN
콘솔에서 무효화 반영을 확인하십시오.
