/**
 * <h2>cms-infra 모듈</h2>
 * <p>
 * API 모듈(cms-api-author, cms-api-publish)이 공통으로 의존하는 <b>인프라 계층</b>입니다.
 * 도메인 비즈니스 규칙은 여기 두지 않고, 아래 같은 횡단 관심사를 모읍니다.
 * </p>
 * <ul>
 *   <li><b>설정</b> {@code com.sunset.cms.infra.config} — MyBatis, Security, CORS, Redis 캐시, ES, 스토리지(S3) 등</li>
 *   <li><b>보안</b> {@code com.sunset.cms.infra.security} — 필터(XSS/CRLF/SQLi), Principal, 비밀번호 인코더</li>
 *   <li><b>MyBatis</b> {@code com.sunset.cms.infra.mybatis} — 인터셉터(감사/SQL 로그), JSONB·배열 TypeHandler</li>
 *   <li><b>감사</b> {@code com.sunset.cms.infra.audit} — AOP로 컨트롤러 호출 기록(Author에서 주로 사용)</li>
 *   <li><b>스토리지</b> {@code com.sunset.cms.infra.storage} — {@code ObjectStorage} 계약 및 S3/로컬 구현체</li>
 *   <li><b>검색·헬스</b> — Elasticsearch 클라이언트 래핑, Actuator HealthIndicator</li>
 * </ul>
 * <p>
 * <b>초급 개발자 팁:</b> 이 모듈을 수정하면 Author와 Publish <b>둘 다</b> 영향을 받을 수 있습니다.
 * 변경 후에는 두 API 모듈을 함께 기동해 스모크 테스트하는 것이 안전합니다.
 * </p>
 */
package com.sunset.cms.infra;
