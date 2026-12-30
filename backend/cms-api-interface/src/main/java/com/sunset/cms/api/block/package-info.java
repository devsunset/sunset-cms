/**
 * <h2>cms-api-interface 모듈 (계약 전용, 현재 엔드포인트 없음)</h2>
 * <p>
 * 외부 연동 API(B2B·웹훅·서드파티)의 계약(DTO·인터페이스)을 두는 자리다.
 * 4단계 개편에서 무인증 샘플 엔드포인트({@code GET /api/api-interface/sample})와
 * SecurityConfig의 permitAll 규칙을 제거했다. 샘플은 author·publish 양쪽에 탑재되어
 * 실기능 없이 공격 표면만 넓히고 있었다.
 * </p>
 * <p>
 * <b>실기능 추가 전 결정 사항:</b> (1) 호스트 앱(author/publish/전용 앱),
 * (2) 인증 방식(API 키·HMAC· mTLS 중 택일, permitAll 재도입 금지),
 * (3) rate limit·감사 로그 적용 범위. 결정 없이 컨트롤러를 추가하지 않는다.
 * 모듈 경계 문서는 docs/architecture/module-boundaries.md 참조.
 * </p>
 */
package com.sunset.cms.api.block;
