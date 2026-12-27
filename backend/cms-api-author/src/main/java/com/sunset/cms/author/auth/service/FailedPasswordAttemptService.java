package com.sunset.cms.author.auth.service;

import com.sunset.cms.author.auth.mapper.AuthMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/**
 * 로그인 비밀번호 오류 시 DB 반영을 {@link AuthService#authenticateUser}의 바깥 트랜잭션과 분리한다.
 *
 * <p>{@link AuthService#authenticateUser}는 실패 시 {@code BusinessException}으로 롤백되는데,
 * 같은 트랜잭션 안에서 호출한 {@code incrementFailedPasswordForActiveUser} UPDATE까지 같이 롤백되어
 * 계정 잠금이 동작하지 않는 문제가 있었다. 별도 트랜잭션으로 커밋한다.</p>
 */
@Service
@RequiredArgsConstructor
/**
 * FailedPasswordAttemptService 클래스.
 *
 * 도메인 규칙을 조합하고 트랜잭션 경계를 관리하는 비즈니스 서비스이다.
 * Mapper/외부 연동을 묶어 유스케이스 단위로 처리 결과와 실패 조건을 통제한다.
 */
public class FailedPasswordAttemptService {

    private final AuthMapper authMapper;

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void incrementFailedPasswordForActiveUser(String userId, int maxFailures) {
        authMapper.incrementFailedPasswordForActiveUser(userId, maxFailures);
    }
}
