# 백엔드 모듈 경계

모듈 경계와 책임을 정한다. 패키지·계층 규칙은 `docs/dev/code-guide.md`를 참조한다.

## 모듈 경계

```
cms-common (java-library, 최하위)
   ↑ api
cms-infra (java-library) ── 보안·감사·스토리지·ES·MyBatis·Flyway 기준선
   ↑ implementation
cms-api-author (bootJar)   cms-api-publish (bootJar)
cms-api-interface (외부 연동 API 계약 DTO)
cms-worker (bootJar) ── cms-common만 의존하는 별도 데몬(cms-infra 탑재 없음)
```

| 모듈 | 책임 | 경계 규칙 |
|------|------|-----------|
| cms-common | 응답 규약·예외·검증·유틸·메일·캐시 설정·JsonbTypeHandler·자산 키 규칙·CSS 테마 검증과 해시 | infra·Spring Web 구현에 의존하지 않는다. worker와 공유하는 단일 원본이다 |
| cms-infra | author/publish 공통 웹 인프라(보안 필터 체인, 감사, 스토리지, ES, Flyway) | 도메인 규칙을 넣지 않는다. 두 앱이 함께 탑재하므로 한쪽 전용 빈은 조건부로 등록한다 |
| cms-api-author | 관리자/작성 API 전체(컨트롤러 62개, CSS 테마 관리 포함), Flyway 기준선 실행 주체 | publish 전용 공개 조회 로직을 넣지 않는다 |
| cms-api-publish | 공개 발행 조회·검색·SEO 파일·조회수 수집·CSS 테마 해석과 본문(컨트롤러 11개), Flyway validate 전용 | DDL 실행 금지. 관리자 기능 중복 구현 금지 |
| cms-api-interface | 외부 연동 API 계약 DTO | 구현은 publish 앱, 인증은 X-API-Key(`CMS_EXTERNAL_API_KEY`) 필수 |
| cms-worker | Quartz 배치(배포 후처리·조회수·롤업·SEO 아티팩트·AI 인용) | 컨트롤러 없음. 별도 데몬으로 동작하며 cms-infra를 탑재하지 않는다 |

주의 사항:

- author/publish는 `scanBasePackages="com.sunset.cms"`라 탑재 모듈의 빈이 전부 스캔된다. infra/common에 빈을 추가하면 탑재 앱 모두에 들어간다는 전제로 조건을 설계한다(예: `FlywayValidateOnlyConfiguration`은 `cms.flyway.mode=validate`일 때만 등록).
- 같은 이름의 빈이 common과 infra에 중복 등록되면 기동이 실패한다. `Jackson2ObjectMapperConfiguration`, `RedisCacheConfiguration`, `JsonbTypeHandler`는 worker와 공유하므로 `cms-common` 단일 원본만 둔다.

## 운영 규칙

- 스토리지 타입 기본값은 전 앱·전 프로필 `cloud`다 (`CMS_STORAGE_TYPE`로 전환 가능하되 전 앱 동일 설정 필수).
- worker Redis는 기본 활성화이며 설치 옵션(`CMS_REDIS_ENABLED=false`)으로 끌 수 있다. 끄면 조회수 flush는 DB 직접 집계로, publish 캐시 무효화는 no-op으로 동작한다(캐시 자체가 없어 무효화 대상도 없다).
- 외부 연동 API(`/api/external/v1/**`)는 경로만 열고 X-API-Key 인증을 서비스가 강제한다.
- DB 스키마는 최초 등록 기준선 하나로 관리한다. 상세는 `docs/operations/database-migration.md`를 본다.
