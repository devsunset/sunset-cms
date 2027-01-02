package com.sunset.cms.infra.apitoken.service;

import com.sunset.cms.common.exception.BusinessException;
import com.sunset.cms.common.exception.ErrorCode;
import com.sunset.cms.infra.apitoken.dto.request.ApiTokenUsageRecordRequest;
import com.sunset.cms.infra.apitoken.dto.response.ApiTokenPrincipalResponse;
import com.sunset.cms.infra.apitoken.dto.response.ApiTokenVerifyInternalResponse;
import com.sunset.cms.infra.apitoken.mapper.ApiTokenVerifyMapper;
import com.sunset.cms.infra.apitoken.service.support.ApiTokenSupport;
import java.time.LocalDateTime;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicInteger;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * 발급 토큰 인증. 제시 토큰의 해시로 조회해 상태·만료·권한 범위를 검사하고,
 * 성공 시 사용량을 기록한다. 토큰별 분당 요청 수도 제한한다.
 */
@Service
@Slf4j
@RequiredArgsConstructor
public class ApiTokenVerifyService {

    private static final int MAX_REQUESTS_PER_MINUTE = 120;

    private final ApiTokenVerifyMapper apiTokenVerifyMapper;
    private final ApiTokenSupport apiTokenSupport;
    private final Map<Long, long[]> windows = new ConcurrentHashMap<>();
    private final Map<Long, AtomicInteger> counts = new ConcurrentHashMap<>();

    @Transactional
    public ApiTokenPrincipalResponse verify(String presentedToken, String requiredScope, String clientIp) {
        if (presentedToken == null || presentedToken.isBlank()) {
            throw new BusinessException(ErrorCode.UNAUTHORIZED, "API 토큰이 필요합니다. X-API-Key 헤더에 발급 토큰을 넣어 주세요.");
        }
        ApiTokenVerifyInternalResponse token =
                apiTokenVerifyMapper.selectTokenByHash(apiTokenSupport.hash(presentedToken.trim()));
        if (token == null) {
            throw new BusinessException(ErrorCode.UNAUTHORIZED, "유효하지 않은 API 토큰입니다.");
        }
        if (!"ACTIVE".equals(token.status())) {
            throw new BusinessException(ErrorCode.UNAUTHORIZED, "회수된 API 토큰입니다. 관리자에게 재발급을 요청하세요.");
        }
        if (token.expiresAt() != null && token.expiresAt().isBefore(LocalDateTime.now())) {
            throw new BusinessException(ErrorCode.TOKEN_EXPIRED, "만료된 API 토큰입니다. 관리자에게 재발급을 요청하세요.");
        }
        if (!apiTokenSupport.hasScope(token.scopes(), requiredScope)) {
            throw new BusinessException(ErrorCode.ACCESS_DENIED,
                    "이 토큰에는 " + requiredScope + " 권한 범위가 없습니다.");
        }
        enforceRateLimit(token.id());
        ApiTokenUsageRecordRequest usage = new ApiTokenUsageRecordRequest(token.id(), clientIp);
        apiTokenVerifyMapper.updateTokenUsage(usage);
        apiTokenVerifyMapper.upsertTokenUsageDay(usage);
        return new ApiTokenPrincipalResponse(
                token.id(), token.name(), token.organization(), apiTokenSupport.parseScopes(token.scopes()));
    }

    private void enforceRateLimit(Long tokenId) {
        long minute = System.currentTimeMillis() / 60_000L;
        long[] window = windows.computeIfAbsent(tokenId, k -> new long[] {minute});
        AtomicInteger count = counts.computeIfAbsent(tokenId, k -> new AtomicInteger());
        synchronized (window) {
            if (window[0] != minute) {
                window[0] = minute;
                count.set(0);
            }
        }
        if (count.incrementAndGet() > MAX_REQUESTS_PER_MINUTE) {
            throw new BusinessException(ErrorCode.TOO_MANY_REQUESTS,
                    "API 토큰 요청 한도(분당 " + MAX_REQUESTS_PER_MINUTE + "회)를 초과했습니다.");
        }
    }
}
