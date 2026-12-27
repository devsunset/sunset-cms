package com.sunset.cms.common.audit;

import java.lang.annotation.Documented;
import java.lang.annotation.Retention;
import java.lang.annotation.Target;

import static java.lang.annotation.ElementType.METHOD;
import static java.lang.annotation.RetentionPolicy.RUNTIME;

/**
 * 컨트롤러 <b>메서드</b>에 붙이면 해당 API는 감사 로그(Audit) 대상에서 제외됩니다.
 * <p>예: 헬스체크성 API, 대량 조회로 DB 부하가 큰 API, 반복 폴링 엔드포인트 등.</p>
 * <p>실제 포인트컷은 cms-infra의 Aspect 구현을 참고하세요.</p>
 */
@Documented
@Target(METHOD)
@Retention(RUNTIME)
public @interface NoAudit {
}

