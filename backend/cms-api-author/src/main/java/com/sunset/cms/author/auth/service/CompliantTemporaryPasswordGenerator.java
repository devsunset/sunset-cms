package com.sunset.cms.author.auth.service;

import com.sunset.cms.common.exception.BusinessException;
import com.sunset.cms.common.exception.ErrorCode;
import com.sunset.cms.common.validation.FinancialPassword;
import jakarta.validation.ConstraintViolation;
import jakarta.validation.Validator;
import java.security.SecureRandom;
import java.util.Set;
import org.springframework.stereotype.Component;

/**
 * 금융권 복잡도 규칙({@link FinancialPassword})을 만족하는 임시 평문 비밀번호를 생성한다.
 * <p>관리자 임시 발급·이메일 기반 신규 계정 등에서 공통 사용한다.</p>
 */
@Component
/**
 * CompliantTemporaryPasswordGenerator 클래스.
 *
 * 도메인 규칙을 조합하고 트랜잭션 경계를 관리하는 비즈니스 서비스이다.
 * Mapper/외부 연동을 묶어 유스케이스 단위로 처리 결과와 실패 조건을 통제한다.
 */
public class CompliantTemporaryPasswordGenerator {

    private static final String RANDOM_ALPHABET =
            "abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789!@#$%^&*-_=+";

    private final SecureRandom secureRandom = new SecureRandom();
    private final Validator validator;

    public CompliantTemporaryPasswordGenerator(Validator validator) {
        this.validator = validator;
    }

    public String generate() {
        for (int attempt = 0; attempt < 800; attempt++) {
            String candidate = randomCandidate(secureRandom);
            Set<ConstraintViolation<PasswordProbe>> violations = validator.validate(new PasswordProbe(candidate));
            if (violations.isEmpty()) {
                return candidate;
            }
        }
        throw new BusinessException(ErrorCode.INTERNAL_ERROR, "임시 비밀번호 생성에 실패했습니다.");
    }

    private static String randomCandidate(SecureRandom random) {
        int len = 16;
        StringBuilder sb = new StringBuilder(len);
        for (int i = 0; i < len; i++) {
            sb.append(RANDOM_ALPHABET.charAt(random.nextInt(RANDOM_ALPHABET.length())));
        }
        return sb.toString();
    }

    private record PasswordProbe(@FinancialPassword String password) {}
}
