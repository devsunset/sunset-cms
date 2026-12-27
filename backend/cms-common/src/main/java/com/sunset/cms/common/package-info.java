/**
 * <h2>cms-common 모듈</h2>
 * <p>
 * API 모듈(cms-api-author, cms-api-publish)이 <b>공통으로 의존하는 순수 라이브러리</b>입니다.
 * Spring Web이나 DB에 직접 의존하지 않는 편이 좋고, 실제로 대부분의 타입은 다른 모듈에서 재사용됩니다.
 * </p>
 * <ul>
 *   <li><b>예외·응답</b> — {@code exception}, {@code dto.response}: {@code BusinessException}, {@code ApiResponse} 등</li>
 *   <li><b>검증</b> — Bean Validation 커스텀 제약({@code validation})</li>
 *   <li><b>유틸·정책</b> — 슬러그, 자산 업로드 MIME/용량 정책({@code util}, {@code assets})</li>
 *   <li><b>로깅</b> — 요청 단위 traceId({@code logging})</li>
 *   <li><b>감사</b> — {@link com.sunset.cms.common.audit.NoAudit} 등 공통 어노테이션</li>
 * </ul>
 * <p>
 * <b>주의:</b> 이 모듈은 <b>infra에 의존하지 않습니다</b>(의존 방향: api → infra, common은 최하위).
 * </p>
 */
package com.sunset.cms.common;
