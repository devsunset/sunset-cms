# GEO 운영 가이드 (5단계)

금융 콘텐츠 GEO(생성형 엔진 최적화) 백엔드의 운영 규칙이다.
API 베이스는 `/api/admin/geo`, 스키마는 Flyway `V4__geo_core.sql`
(author가 실행, publish는 validate 전용, worker는 미실행).

## 1. 평가 대상 스냅샷

점수·JSON-LD·배포 준비 상태는 **활성 리비전(작업본)이 있으면 리비전,
없으면 마스터(LIVE)** 를 평가한다. 응답의 `source` 필드(REVISION/MASTER)로
어느 쪽인지 확인할 수 있다. 배포 검사는 "배포될 내용"을 봐야 하므로
작업본 우선이 맞다.

## 2. JSON-LD

`GET /contents/{id}/jsonld` → `{contentId, schemaType, jsonLd, warnings, valid}`

- 스키마 타입: `page.meta.contentType` → 콘텐츠 유형 코드 순으로 판정.
  NEWS/PRESS→`NewsArticle`, FAQ→`FAQPage`, HOWTO/GUIDE→`HowTo`, 그 외 `Article`.
- Article 계열에 완성된 FAQ(`page.geo.faqSchema`)가 있으면 `@graph`에
  FAQPage를 함께 넣는다. HowTo 단계는 본문 소제목, 없으면 핵심 포인트로 만든다.
- `jsonLd`는 JSON 객체다(문자열 아님). 공개 페이지 삽입 시 직렬화해서 쓴다.
- 경고 코드: `MISSING_HEADLINE`, `MISSING_DESCRIPTION`, `MISSING_IMAGE`,
  `MISSING_DATE_PUBLISHED`, `MISSING_AUTHOR`, `MISSING_URL`,
  `FAQ_INCOMPLETE`, `FAQ_EMPTY`, `HOWTO_STEPS_MISSING`.
- `valid=false`: headline 없음, FAQPage인데 완성된 FAQ 없음,
  HowTo인데 단계 없음.
- 공개 URL은 `page.seo.canonicalUrl` 우선, 없으면 SEO/GEO 설정(DEFAULT)의
  `siteBaseUrl` + `/contents/{slug}`. 발행자명은 설정의
  `publisherName`/`organizationName`/`siteName` 순으로 읽는다.
- 금융 출처 URL이 있으면 `isBasedOn`/`citation`으로 연결한다.

## 3. GEO 점수 규칙 (100점)

`GET /contents/{id}/score`(즉시 계산), `POST /contents/{id}/score/evaluate`
(이력 저장), `GET /contents/{id}/score/history`, `GET /scores`.
등급: A 85+, B 70+, C 55+, D 40+, F 그 미만.
규칙을 바꾸면 `GeoScoreEvaluator`, 이 문서, 단위 테스트를 함께 고친다.

| 항목 | 배점 | 만점 조건 | 부분 점수 |
| --- | --- | --- | --- |
| TITLE 제목 | 10 | 제목 10~60자 | 10자 미만 5, 60자 초과 7, 없음 0 |
| SUMMARY 요약 | 15 | AI 요약(`page.geo.aiSummary`) 80자 이상 | 30자 이상 10, 있음 5, SEO 설명만 50자 이상 8 / 있음 4 |
| SOURCE 출처 | 15 | 출처명+출처 URL 모두 | 출처명만 10, URL만 8 |
| STRUCTURED_DATA 구조화 데이터 | 15 | JSON-LD 유효 + 경고 0건 | 경고 1~2건 11, 3건 이상 8, 무효 0 |
| FAQ | 10 | 완성된 질문/답변 쌍 3개 이상 | 1~2개 6, 미완성만 2 |
| FRESHNESS 최신성 | 10 | 기준일 90일 이내 | 180일 7, 365일 4, 초과 1, 미래 기준일 0. 기준일 없으면 수정일 기준(90일 이내여도 7) |
| CITABILITY 인용 가능성 | 15 | 핵심 포인트 3개+(5) + 엔터티 1개+(3) + 소제목 2개+(3) + 본문 1,000자+(4) | 각 요소 부분 점수 |
| DISCLAIMER 면책 | 10 | 면책 문구 명시 20자 이상 | 명시 짧음 6, 본문 면책성 문구만 5 |

각 항목은 `evidence`(실측 근거: 글자 수·개수·경과일 등)와
`guidance`(개선 가이드)를 함께 반환한다.

## 4. 금융 콘텐츠 규칙과 배포 게이트

금융 필드 정식 위치는 **`page.financial`** 이다.

```json
{
  "page": {
    "financial": {
      "applicable": true,
      "source": "한국은행",
      "sourceUrl": "https://www.bok.or.kr",
      "asOfDate": "2026-12-20",
      "disclaimer": "본 콘텐츠는 투자 권유가 아니며 …",
      "reviewStatus": "APPROVED",
      "reviewedBy": "reviewer1"
    }
  }
}
```

주의: 콘텐츠 폼 저장 시 `page.geo`는 폼 값으로 통째로 교체되지만
`page`의 미지정 키는 보존된다. 그래서 금융 필드를 `page.geo` 하위에
두면 다음 폼 저장에서 사라진다. 백엔드는 하위 호환으로
`page.geo.financial`, `metadata.financial`도 폴백으로 읽는다.
프론트에 금융 필드 입력 UI가 생기면 `page.financial`에 저장해야 한다.

- `GET /contents/{id}/publish-readiness` → `{contentId, ready, mode, issues}`.
  이슈 코드: `MISSING_SOURCE`, `MISSING_SOURCE_URL`, `MISSING_AS_OF_DATE`,
  `INVALID_AS_OF_DATE`, `FUTURE_AS_OF_DATE`, `MISSING_DISCLAIMER`,
  `REVIEW_NOT_APPROVED`.
- 검수 판정: `reviewStatus`가 APPROVED/REVIEWED/검수완료 계열이거나,
  활성 리비전이 MERGED이거나, 이미 PUBLISHED인 콘텐츠는 검수 완료로 본다.
- 면책은 전용 필드가 없어도 본문에 면책성 문구(면책, 또는 투자+책임/유의/손실)가
  있으면 충족으로 본다. 점수에서는 전용 필드 명시가 더 높은 점수를 받는다.
- 금융 콘텐츠가 아니면 `applicable: false`로 명시하면 검사를 건너뛴다.
- 모드: 환경 변수 `CMS_GEO_PUBLISH_GATE_MODE` = `WARN`(기본) | `BLOCK`.
  기본값이 WARN인 이유: 금융 필드가 신규 도입이라 기존 콘텐츠 대부분이
  미입력 상태이며, 처음부터 BLOCK이면 정상 배포까지 막힌다. 필드 입력이
  자리 잡은 뒤 운영에서 BLOCK으로 전환한다.
  - WARN: 이슈 severity=WARN, `ready=true`, 배포 검사 WARN 기록, 배포 진행.
  - BLOCK: 이슈 severity=ERROR, `ready=false`, 배포 검사 FAIL,
    배포 신청 생성 자체를 거부한다(발행 취소 신청은 막지 않는다).

배포 검사(`checkMetadata`/배포 신청)는 무조건 PASS가 아니라 실제 판정을
기록한다. 코드 8종: `SEO_TITLE`, `SEO_DESCRIPTION`, `KEYWORDS`,
`GEO_TARGET`(WARN까지만), `FINANCIAL_SOURCE`, `FINANCIAL_AS_OF_DATE`,
`FINANCIAL_DISCLAIMER`, `FINANCIAL_REVIEW`(BLOCK 모드에서 FAIL).
콘텐츠 여러 건이면 코드별 최악 상태로 합쳐 `cms_deploy_request_check`에
기록하고 메시지에 콘텐츠 ID를 남긴다.

## 5. AI 인용 추적 운영

- 질의 세트: `GET/POST /citation-queries`, `PUT/DELETE /citation-queries/{id}`.
  엔진은 `CHATGPT|PERPLEXITY|GEMINI|CLAUDE|OTHER`.
- 기록: `GET /citations?engine=&from=&to=`(from/to는 ISO 일시 또는
  yyyy-MM-dd, 날짜만 오면 해당 날짜 포함), `POST /citations`(수동),
  `DELETE /citations/{id}`.
- CSV 가져오기: `POST /citations/import`, `Content-Type: text/csv`,
  헤더 `engine,queryText,contentId,cited,citedUrl,checkedAt,note`
  (열 순서 무관, 따옴표 셀 지원). 행 단위 부분 성공:
  `{imported, failed, errors:[{line, message}]}`.
  `cited`는 true/false/1/0/Y/N/예/아니오 허용. `checkedAt`은 ISO 일시
  또는 yyyy-MM-dd(Asia/Seoul), 비우면 적재 시각.
- 대시보드: `GET /citations/dashboard?days=30`. 최근 N일(Asia/Seoul 날짜,
  오늘 포함) 엔진별·일자별 확인 수/인용 수/인용률. 기록 없는 엔진·날짜도
  0으로 채운다. 인용률은 소수 4자리 반올림.
- 자동 확인: worker Quartz 잡(`geoCitation`, 기본 매일 06:00,
  `CMS_GEO_CITATION_CRON`으로 변경)이 활성 질의를 순회한다.
  **엔진별 공식 API 연동은 약관·비용 정책 결정이 선행돼야 하므로 현재는
  수동 모드다.** 키 환경 변수가 있어도 실제 클라이언트 구현 전에는
  기록을 만들지 않고 로그만 남긴다(가짜 데이터 금지). 연동 시
  author `GeoCitationProvider`와 worker `GeoCitationCheckProvider`
  구현을 추가하면 기록 source=PROVIDER로 적재된다.
- 운영 절차(수동 모드): 질의 세트를 등록하고, 담당자가 각 엔진에서
  질의해 인용 여부를 화면 입력 또는 CSV로 주기 기록한다.
  대시보드 인용률을 주 단위로 확인한다.

## 6. AI 글쓰기 보조와 비용 관리

- 제공자: OpenAI 호환 Chat Completions. 환경 변수로만 설정한다.
  키를 코드·DB·문서에 넣지 않는다.
- `GET /ai/status`: 설정 여부, 제공자/모델(미설정 시 null),
  월 토큰 한도와 이번 달 사용량(Asia/Seoul 월 경계).
- `POST /ai/generate` `{contentId?, task: DRAFT|SUMMARY|TITLE|FAQ, prompt, sourceText}`.
  prompt와 sourceText 중 하나는 필수. 결과는 `PENDING_APPROVAL`로 저장되며
  **승인 전에는 콘텐츠에 반영되지 않는다.**
- 미설정 시 가짜 생성을 만들지 않고 `GEO-AI-001`(503)로 거부한다.
  월 한도 초과는 `GEO-AI-002`(429), 제공자 호출 실패는 `GEO-AI-003`(502,
  실패 이력도 FAILED로 기록), 승인 반영 불가 `GEO-AI-004`(409),
  승인 대기 아님 `GEO-AI-005`(409), FAQ 해석 불가 `GEO-AI-006`(422).
- 승인 `POST /ai/generations/{id}/approve`, 반려 `.../reject`,
  이력 `GET /ai/generations?contentId=`.
- 승인 반영 위치(작업본 우선, 발행 중 마스터 직접 수정 금지):
  - 편집 가능한 활성 리비전(DRAFT/EDITING_IN_PROGRESS/REJECTED)이 있으면
    그 리비전 메타데이터, 없으면 미발행 콘텐츠 마스터 메타데이터.
  - 발행 중인데 편집 가능 리비전이 없으면 GEO-AI-004로 거부하고
    승인 대기 상태를 유지한다. 작업 리비전을 만든 뒤 다시 승인한다.
  - SUMMARY→`page.geo.aiSummary`, TITLE→`page.seo.title`,
    FAQ→`page.geo.faqSchema`(JSON 배열 또는 Q:/A: 줄 패턴 해석),
    DRAFT→`page.aiDraft`(본문 블록은 직접 교체하지 않는다.
    편집자가 확인 후 본문에 옮긴다).
  - contentId 없는 생성물은 승인해도 반영 없이 APPROVED만 기록한다.
- 비용 관리: 기본 월 한도 1,000,000토큰(`CMS_AI_MONTHLY_TOKEN_LIMIT`).
  한도는 호출 전에 검사하고 실제 사용량(제공자 usage.total_tokens,
  미제공 시 문자 수 추정)을 이력에 기록해 합산한다. 호출 1건이 한도를
  넘겨 소비한 경우에도 실제 사용량은 기록되므로 다음 호출부터 차단된다.
  월 사용량은 `/ai/status`와 `cms_geo_ai_generation` 합계로 확인한다.
- 감사: 컨트롤러 감사 Aspect(`cms.audit.enabled=true`)가 생성/승인/반려
  요청을 감사 로그에 남긴다. API 키는 로그·예외·DB에 남기지 않는다.
- 시스템 프롬프트는 출처 없는 수치 생성을 금지하고, DRAFT에는
  투자 유의·면책 문구 포함을 지시한다. 그래도 최종 검수는 사람이 한다.

## 7. 권한

| 리소스 | 액션 | SUPER_ADMIN | EDITOR | REVIEWER | AUTHOR | VIEWER |
| --- | --- | --- | --- | --- | --- | --- |
| GEO_SCORE | READ/UPDATE | 전부 | 전부 | READ | 전부 | READ |
| GEO_CITATION | READ/CREATE/UPDATE/DELETE | 전부 | 전부 | READ | READ/CREATE | READ |
| GEO_AI | READ/CREATE/UPDATE | 전부 | 전부 | READ/UPDATE(승인·반려) | READ/CREATE | 없음 |

V4가 권한과 함께 메뉴 행(GEO 점수/GEO 인용 추적/GEO AI 글쓰기,
`sidebar_visible=FALSE`)과 역할×메뉴 접근/액션 시드를 만든다.
RBAC 매트릭스 저장 시 권한이 메뉴 기준으로 재구성되므로 메뉴 행이
없으면 GEO 권한이 삭제된다. 프론트 화면 경로가 확정되면 메뉴 href
(현재 `/admin/geo/scores`, `/admin/geo/citations`, `/admin/geo/ai`)와
`sidebar_visible`을 실제 경로에 맞게 UPDATE한다.

## 8. 환경 변수 목록

| 변수 | 기본값 | 설명 |
| --- | --- | --- |
| `CMS_GEO_PUBLISH_GATE_MODE` | `WARN` | 금융 배포 게이트 WARN/BLOCK |
| `CMS_AI_BASE_URL` | (없음) | OpenAI 호환 베이스 URL. 예: `https://api.openai.com/v1` |
| `CMS_AI_API_KEY` | (없음) | AI 제공자 API 키. 비밀값, 환경 변수로만 주입 |
| `CMS_AI_MODEL` | (없음) | 모델명 |
| `CMS_AI_PROVIDER` | `openai-compatible` | 제공자 표시명 |
| `CMS_AI_MONTHLY_TOKEN_LIMIT` | `1000000` | 월 토큰 한도 |
| `CMS_AI_TIMEOUT_SECONDS` | `60` | AI 호출 타임아웃 |
| `CMS_GEO_CITATION_CHATGPT_API_KEY` | (없음) | 인용 자동 확인용(현재 수동 모드, 연동 시 사용) |
| `CMS_GEO_CITATION_PERPLEXITY_API_KEY` | (없음) | 동일 |
| `CMS_GEO_CITATION_GEMINI_API_KEY` | (없음) | 동일 |
| `CMS_GEO_CITATION_CLAUDE_API_KEY` | (없음) | 동일 |
| `CMS_GEO_CITATION_CRON` | `0 0 6 * * ?` | worker 인용 추적 잡 주기(Quartz cron) |

세 값(`CMS_AI_BASE_URL`/`CMS_AI_API_KEY`/`CMS_AI_MODEL`)이 모두 있어야
AI가 설정된 것으로 본다. 하나라도 없으면 상태는 미설정, 생성은 거부된다.

## 9. 테이블

- `cms_geo_score_history`: 점수 평가 이력(items는 `{"items":[...]}` 객체)
- `cms_geo_citation_query`: 인용 질의 세트
- `cms_geo_citation_record`: 인용 기록(source=MANUAL/CSV_IMPORT/PROVIDER)
- `cms_geo_ai_generation`: AI 생성 이력(승인 상태·반영 위치·토큰 사용량)
