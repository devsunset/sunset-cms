package com.sunset.cms.common.validation;

import jakarta.validation.ConstraintValidator;
import jakarta.validation.ConstraintValidatorContext;

import java.lang.reflect.Method;

/**
 * PasswordNotContainUsernameValidator 클래스.
 *
 * 백엔드 모듈에서 핵심 책임을 수행하는 구성 요소이다.
 * 도메인 규칙과 기술 정책 사이의 경계를 명확히 유지하도록 설계되었다.
 */
public class PasswordNotContainUsernameValidator
        implements ConstraintValidator<PasswordNotContainUsername, Object> {

    @Override
    public boolean isValid(Object value, ConstraintValidatorContext context) {
        // 객체 자체가 없으면 다른 검증기가 필수값 여부를 처리한다.
        if (value == null) {
            return true;
        }
        // DTO 구조를 유연하게 지원하기 위해 필드명/게터명 둘 다 탐색한다.
        // 신규 계약: userId(로그인 식별자). 구버전 호환: username.
        String username = getStringProperty(value, "userId");
        if (username == null) {
            username = getStringProperty(value, "username");
        }
        String password = getStringProperty(value, "password");
        // username이 너무 짧으면 의미 있는 포함검사 신뢰도가 낮아 스킵
        if (username == null || password == null || username.length() < 2) {
            return true;
        }
        String u = username.toLowerCase();
        String p = password.toLowerCase();
        // 비밀번호가 아이디를 포함하거나(abc123), 반대로 아이디가 비밀번호를 포함하는 극단 케이스도 차단
        if (p.contains(u) || u.contains(p)) {
            context.disableDefaultConstraintViolation();
            context.buildConstraintViolationWithTemplate("비밀번호에 아이디를 포함할 수 없습니다.").addConstraintViolation();
            return false;
        }
        return true;
    }

    /**
     * 레코드/POJO/게터 스타일이 혼재된 요청 DTO를 수용하기 위한 반사 접근 헬퍼.
     * 먼저 record accessor/일반 메서드명(username), 실패 시 JavaBean getter(getUsername)를 시도한다.
     */
    private String getStringProperty(Object obj, String propertyName) {
        Class<?> clazz = obj.getClass();
        for (String name : new String[]{propertyName, "get" + propertyName.substring(0, 1).toUpperCase() + propertyName.substring(1)}) {
            try {
                Method m = clazz.getMethod(name);
                Object v = m.invoke(obj);
                return v != null ? v.toString() : null;
            } catch (ReflectiveOperationException ignored) {
                // 다음 접근자 이름(username -> getUsername)으로 폴백 시도
            }
        }
        return null;
    }
}
