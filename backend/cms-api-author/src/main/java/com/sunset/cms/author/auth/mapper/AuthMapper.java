package com.sunset.cms.author.auth.mapper;

import com.sunset.cms.author.auth.service.AuthService;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;
/**
 * AuthMapper 인터페이스.
 *
 * MyBatis SQL 매퍼와 연결되는 데이터 접근 계약을 정의한다.
 * 파라미터 바인딩과 결과 매핑 규약을 통해 DB 질의를 타입 안전하게 전달한다.
 */

@Mapper
public interface AuthMapper {

    AuthService.UserEntity selectByUsername(String username);

    AuthService.UserEntity selectByUserId(String userId);

    void updateLastLoginAt(String userId);

    /**
     * ACTIVE 계정만: 비밀번호 오류 1회 반영, 누적이 임계 이상이면 LOCKED로 전환.
     */
    void incrementFailedPasswordForActiveUser(@Param("userId") String userId, @Param("maxFailures") int maxFailures);

    void resetFailedLoginCount(String userId);

    /** 잠금 기간 만료 계정을 ACTIVE로 되돌리고 실패 횟수를 초기화한다. */
    void unlockExpiredAccount(String userId);

    void updatePasswordHashAndMustChange(
            @Param("userId") String userId,
            @Param("passwordHash") String passwordHash,
            @Param("mustChangePassword") boolean mustChangePassword);
}
