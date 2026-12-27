package com.sunset.cms.common.validation;

import jakarta.validation.Constraint;
import jakarta.validation.Payload;

import java.lang.annotation.Documented;
import java.lang.annotation.Retention;
import java.lang.annotation.Target;

import static java.lang.annotation.ElementType.FIELD;
import static java.lang.annotation.ElementType.PARAMETER;
import static java.lang.annotation.RetentionPolicy.RUNTIME;

/**
 * 금융권 수준에 가까운 <b>복잡도 규칙</b>을 비밀번호 필드·파라미터에 적용할 때 사용하는 Bean Validation 어노테이션입니다.
 * <ul>
 *   <li>10자 이상 20자 이하</li>
 *   <li>영문 대문자, 소문자, 숫자, 특수문자 각 1개 이상</li>
 *   <li>동일 문자 3회 이상 연속 불가</li>
 *   <li>연속된 숫자/문자 3자 이상 불가 (123, 234, abc, bcd 등)</li>
 * </ul>
 */
@Documented
@Constraint(validatedBy = FinancialPasswordValidator.class)
@Target({FIELD, PARAMETER})
@Retention(RUNTIME)
public @interface FinancialPassword {

    String message() default "비밀번호는 10~20자, 영문 대·소문자·숫자·특수문자를 각 1개 이상 포함하고, 동일/연속 문자 3자 이상을 사용할 수 없습니다.";

    Class<?>[] groups() default {};

    Class<? extends Payload>[] payload() default {};
}
