package com.sunset.cms.common.validation;

import jakarta.validation.Constraint;
import jakarta.validation.Payload;

import java.lang.annotation.Documented;
import java.lang.annotation.Retention;
import java.lang.annotation.Target;

import static java.lang.annotation.ElementType.TYPE;
import static java.lang.annotation.RetentionPolicy.RUNTIME;

/**
 * Bean Validation 제약: <b>비밀번호 문자열에 로그인 아이디가 부분 문자열로 포함되면 실패</b>합니다.
 * <p>대상은 <b>클래스 레벨</b>({@link TYPE})이며, 검증기가 리플렉션으로 {@code username}/{@code password}를 찾습니다.</p>
 * <p>Record DTO({@code username()}, {@code password()})와 일반 getter({@code getUsername}) 모두 지원합니다.</p>
 */
@Documented
@Constraint(validatedBy = PasswordNotContainUsernameValidator.class)
@Target(TYPE)
@Retention(RUNTIME)
public @interface PasswordNotContainUsername {

    String message() default "비밀번호에 아이디를 포함할 수 없습니다.";

    Class<?>[] groups() default {};

    Class<? extends Payload>[] payload() default {};
}
