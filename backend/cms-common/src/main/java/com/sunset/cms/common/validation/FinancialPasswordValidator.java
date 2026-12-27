package com.sunset.cms.common.validation;

import jakarta.validation.ConstraintValidator;
import jakarta.validation.ConstraintValidatorContext;

import java.util.regex.Pattern;

/**
 * FinancialPasswordValidator 클래스.
 *
 * 백엔드 모듈에서 핵심 책임을 수행하는 구성 요소이다.
 * 도메인 규칙과 기술 정책 사이의 경계를 명확히 유지하도록 설계되었다.
 */
public class FinancialPasswordValidator implements ConstraintValidator<FinancialPassword, String> {

    private static final int MIN_LENGTH = 10;
    private static final int MAX_LENGTH = 20;

    private static final Pattern UPPER = Pattern.compile("[A-Z]");
    private static final Pattern LOWER = Pattern.compile("[a-z]");
    private static final Pattern DIGIT = Pattern.compile("\\d");
    private static final Pattern SPECIAL = Pattern.compile("[!@#$%^&*()_+\\-=\\[\\]{}|;':\",./<>?\\\\`~]");

    @Override
    public boolean isValid(String value, ConstraintValidatorContext context) {
        // null/blank는 필수값 어노테이션(@NotBlank)에서 처리하고 본 검증기는 규칙 검증만 담당한다.
        if (value == null || value.isEmpty()) {
            return true; // null/empty는 @NotBlank 등으로 처리
        }

        // 길이 정책: 운영 보안 기준(최소/최대) 고정값
        if (value.length() < MIN_LENGTH || value.length() > MAX_LENGTH) {
            context.disableDefaultConstraintViolation();
            context.buildConstraintViolationWithTemplate(
                    "비밀번호는 " + MIN_LENGTH + "자 이상 " + MAX_LENGTH + "자 이하여야 합니다."
            ).addConstraintViolation();
            return false;
        }
        // 문자군 조합 정책: 대/소문자/숫자/특수문자 모두 1개 이상
        if (!UPPER.matcher(value).find()) {
            context.disableDefaultConstraintViolation();
            context.buildConstraintViolationWithTemplate("비밀번호에 영문 대문자를 1개 이상 포함해야 합니다.").addConstraintViolation();
            return false;
        }
        if (!LOWER.matcher(value).find()) {
            context.disableDefaultConstraintViolation();
            context.buildConstraintViolationWithTemplate("비밀번호에 영문 소문자를 1개 이상 포함해야 합니다.").addConstraintViolation();
            return false;
        }
        if (!DIGIT.matcher(value).find()) {
            context.disableDefaultConstraintViolation();
            context.buildConstraintViolationWithTemplate("비밀번호에 숫자를 1개 이상 포함해야 합니다.").addConstraintViolation();
            return false;
        }
        if (!SPECIAL.matcher(value).find()) {
            context.disableDefaultConstraintViolation();
            context.buildConstraintViolationWithTemplate("비밀번호에 특수문자를 1개 이상 포함해야 합니다.").addConstraintViolation();
            return false;
        }
        if (hasThreeConsecutiveSame(value)) {
            context.disableDefaultConstraintViolation();
            context.buildConstraintViolationWithTemplate("비밀번호에 동일 문자가 3회 이상 연속될 수 없습니다.").addConstraintViolation();
            return false;
        }
        // 단순 증가 수열(123/abc) 금지: 예측 가능한 패턴 차단
        if (hasThreeConsecutiveSequence(value)) {
            context.disableDefaultConstraintViolation();
            context.buildConstraintViolationWithTemplate("비밀번호에 연속된 숫자 또는 문자가 3자 이상 올 수 없습니다.").addConstraintViolation();
            return false;
        }
        return true;
    }

    /** 동일 문자 3회 이상 연속 여부 */
    private boolean hasThreeConsecutiveSame(String s) {
        for (int i = 0; i <= s.length() - 3; i++) {
            char c = s.charAt(i);
            if (s.charAt(i + 1) == c && s.charAt(i + 2) == c) {
                return true;
            }
        }
        return false;
    }

    /** 연속된 숫자 또는 영문 3자 이상 (123, 234, abc, bcd 등) */
    private boolean hasThreeConsecutiveSequence(String s) {
        for (int i = 0; i <= s.length() - 3; i++) {
            char a = s.charAt(i);
            char b = s.charAt(i + 1);
            char c = s.charAt(i + 2);
            if (isDigit(a) && isDigit(b) && isDigit(c)
                    && (b == a + 1 && c == b + 1)) {
                return true;
            }
            if (isLetter(a) && isLetter(b) && isLetter(c)
                    && (b == a + 1 && c == b + 1)) {
                return true;
            }
        }
        return false;
    }

    private boolean isDigit(char c) {
        return c >= '0' && c <= '9';
    }

    private boolean isLetter(char c) {
        return (c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z');
    }
}
