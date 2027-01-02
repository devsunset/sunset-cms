package com.sunset.cms.author.system.apitoken.service;

import com.sunset.cms.author.system.apitoken.dto.request.ApiTokenApproveRequest;
import com.sunset.cms.author.system.apitoken.dto.request.ApiTokenIssueRequest;
import com.sunset.cms.author.system.apitoken.dto.request.ApiTokenRejectRequest;
import com.sunset.cms.author.system.apitoken.dto.request.ApiTokenRequestCreateRequest;
import com.sunset.cms.author.system.apitoken.dto.request.ApiTokenRequestReviewInternalRequest;
import com.sunset.cms.author.system.apitoken.dto.request.ApiTokenRequestWriteInternalRequest;
import com.sunset.cms.author.system.apitoken.dto.request.ApiTokenRevokeInternalRequest;
import com.sunset.cms.author.system.apitoken.dto.request.ApiTokenRevokeRequest;
import com.sunset.cms.author.system.apitoken.dto.request.ApiTokenWriteInternalRequest;
import com.sunset.cms.author.system.apitoken.dto.response.ApiTokenInternalResponse;
import com.sunset.cms.author.system.apitoken.dto.response.ApiTokenIssuedResponse;
import com.sunset.cms.author.system.apitoken.dto.response.ApiTokenRequestInternalResponse;
import com.sunset.cms.author.system.apitoken.dto.response.ApiTokenRequestResponse;
import com.sunset.cms.author.system.apitoken.dto.response.ApiTokenRequestSubmitResponse;
import com.sunset.cms.author.system.apitoken.dto.response.ApiTokenResponse;
import com.sunset.cms.author.system.apitoken.dto.response.ApiTokenUsageDayResponse;
import com.sunset.cms.author.system.apitoken.dto.response.ApiTokenUsageResponse;
import com.sunset.cms.author.system.apitoken.mapper.ApiTokenMapper;
import com.sunset.cms.common.exception.BusinessException;
import com.sunset.cms.common.exception.ErrorCode;
import com.sunset.cms.infra.apitoken.service.support.ApiTokenSupport;
import com.sunset.cms.infra.security.UserPrincipal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * API 신청·토큰 관리. 공개 신청 접수, 관리자 승인 시 토큰 발급, 직접 발급,
 * 회수와 사용량 조회를 담당한다. 평문 토큰은 발급 응답에서 한 번만 노출한다.
 */
@Service
@Slf4j
@RequiredArgsConstructor
public class ApiTokenAdminService {

    private static final int DEFAULT_EXPIRY_DAYS = 90;
    private static final int SUBMIT_LIMIT = 5;
    private static final long SUBMIT_WINDOW_MS = 600_000L;

    private final ApiTokenMapper apiTokenMapper;
    private final ApiTokenSupport apiTokenSupport;
    private final Map<String, long[]> submitWindows = new ConcurrentHashMap<>();

    /** 외부 사용자의 공개 신청 접수. 같은 이메일의 대기 중 신청은 중복 접수하지 않는다. */
    @Transactional
    public ApiTokenRequestSubmitResponse submitRequest(
            ApiTokenRequestCreateRequest request, String clientIp) {
        enforceSubmitRateLimit(clientIp);
        String email = request.email().trim().toLowerCase();
        Long pending = apiTokenMapper.countPendingRequestByEmail(email);
        if (pending != null && pending > 0) {
            throw new BusinessException(ErrorCode.RESOURCE_CONFLICT,
                    "이미 심사 중인 신청이 있습니다. 승인 결과를 기다려 주세요.");
        }
        Long id;
        try {
            id = apiTokenMapper.insertRequest(new ApiTokenRequestWriteInternalRequest(
                    request.applicantName().trim(),
                    request.organization().trim(),
                    email,
                    request.purpose().trim(),
                    apiTokenSupport.normalizeScopes(request.scopes()),
                    apiTokenSupport.normalizeExpiryDays(request.expiryDays(), DEFAULT_EXPIRY_DAYS),
                    clientIp));
        } catch (DuplicateKeyException e) {
            throw new BusinessException(ErrorCode.RESOURCE_CONFLICT,
                    "이미 심사 중인 신청이 있습니다. 승인 결과를 기다려 주세요.");
        }
        log.info("[API-TOKEN] 신청 접수 id={} org={}", id, request.organization().trim());
        return new ApiTokenRequestSubmitResponse(
                id, "PENDING", "신청이 접수됐습니다. 관리자 승인 후 토큰이 발급됩니다.");
    }

    public List<ApiTokenRequestResponse> listRequests(String status) {
        List<ApiTokenRequestInternalResponse> rows = apiTokenMapper.selectRequests(normalizeStatus(status));
        if (rows == null) {
            return List.of();
        }
        return rows.stream().map(this::toRequestResponse).toList();
    }

    /** 신청 승인. 토큰을 발급하고 평문을 이 응답에서만 한 번 반환한다. */
    @Transactional
    public ApiTokenIssuedResponse approveRequest(
            long requestId, ApiTokenApproveRequest request, UserPrincipal principal) {
        ApiTokenRequestInternalResponse row = requirePendingRequest(requestId);
        String scopes = request != null && request.scopes() != null && !request.scopes().isEmpty()
                ? apiTokenSupport.normalizeScopes(request.scopes())
                : row.requestedScopes();
        int expiryDays = apiTokenSupport.normalizeExpiryDays(
                request == null ? null : request.expiryDays(),
                row.requestedExpiryDays() == null ? DEFAULT_EXPIRY_DAYS : row.requestedExpiryDays());
        ApiTokenIssuedResponse issued = issueToken(
                row.applicantName(), row.organization(), row.email(), row.purpose(),
                scopes, expiryDays, principal);
        int updated = apiTokenMapper.updateRequestReview(new ApiTokenRequestReviewInternalRequest(
                requestId, "APPROVED", actor(principal),
                request == null ? null : trimToNull(request.note()),
                issued.token().id()));
        if (updated == 0) {
            throw new BusinessException(ErrorCode.RESOURCE_CONFLICT,
                    "이미 처리된 신청입니다. 목록을 새로고침하세요.");
        }
        log.info("[API-TOKEN] 신청 승인 requestId={} tokenId={} by={}",
                requestId, issued.token().id(), actor(principal));
        return issued;
    }

    @Transactional
    public ApiTokenRequestResponse rejectRequest(
            long requestId, ApiTokenRejectRequest request, UserPrincipal principal) {
        requirePendingRequest(requestId);
        int updated = apiTokenMapper.updateRequestReview(new ApiTokenRequestReviewInternalRequest(
                requestId, "REJECTED", actor(principal), request.reason().trim(), null));
        if (updated == 0) {
            throw new BusinessException(ErrorCode.RESOURCE_CONFLICT,
                    "이미 처리된 신청입니다. 목록을 새로고침하세요.");
        }
        return toRequestResponse(apiTokenMapper.selectRequestById(requestId));
    }

    /** 관리자 직접 발급. 평문은 이 응답에서만 한 번 반환한다. */
    @Transactional
    public ApiTokenIssuedResponse issueDirect(ApiTokenIssueRequest request, UserPrincipal principal) {
        return issueToken(
                request.name().trim(),
                request.organization().trim(),
                request.email().trim().toLowerCase(),
                trimToNull(request.purpose()),
                apiTokenSupport.normalizeScopes(request.scopes()),
                apiTokenSupport.normalizeExpiryDays(request.expiryDays(), DEFAULT_EXPIRY_DAYS),
                principal);
    }

    public List<ApiTokenResponse> listTokens(String status) {
        List<ApiTokenInternalResponse> rows = apiTokenMapper.selectTokens(normalizeStatus(status));
        if (rows == null) {
            return List.of();
        }
        return rows.stream().map(this::toTokenResponse).toList();
    }

    @Transactional
    public ApiTokenResponse revokeToken(long tokenId, ApiTokenRevokeRequest request, UserPrincipal principal) {
        ApiTokenInternalResponse row = apiTokenMapper.selectTokenById(tokenId);
        if (row == null) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND, "토큰을 찾을 수 없습니다.");
        }
        if (!"ACTIVE".equals(row.status())) {
            throw new BusinessException(ErrorCode.RESOURCE_CONFLICT, "이미 회수된 토큰입니다.");
        }
        int updated = apiTokenMapper.updateTokenRevoke(new ApiTokenRevokeInternalRequest(
                tokenId, actor(principal), request == null ? null : trimToNull(request.reason())));
        if (updated == 0) {
            throw new BusinessException(ErrorCode.RESOURCE_CONFLICT,
                    "이미 회수된 토큰입니다. 목록을 새로고침하세요.");
        }
        log.info("[API-TOKEN] 토큰 회수 tokenId={} by={}", tokenId, actor(principal));
        return toTokenResponse(apiTokenMapper.selectTokenById(tokenId));
    }

    public ApiTokenUsageResponse usage(long tokenId, Integer rawDays) {
        ApiTokenInternalResponse row = apiTokenMapper.selectTokenById(tokenId);
        if (row == null) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND, "토큰을 찾을 수 없습니다.");
        }
        int limit = rawDays == null || rawDays < 1 ? 30 : Math.min(rawDays, 90);
        List<ApiTokenUsageDayResponse> days = apiTokenMapper.selectUsageDays(tokenId, limit).stream()
                .map(day -> new ApiTokenUsageDayResponse(day.usageDate(), day.requestCount()))
                .toList();
        return new ApiTokenUsageResponse(tokenId, row.usageCount(), days);
    }

    private ApiTokenIssuedResponse issueToken(
            String name, String organization, String email, String purpose,
            String scopesCsv, int expiryDays, UserPrincipal principal) {
        String plainToken = apiTokenSupport.generatePlainToken();
        Long tokenId = apiTokenMapper.insertToken(new ApiTokenWriteInternalRequest(
                name, organization, email, purpose, scopesCsv,
                apiTokenSupport.prefixOf(plainToken),
                apiTokenSupport.hash(plainToken),
                LocalDateTime.now().plusDays(expiryDays),
                actor(principal)));
        ApiTokenResponse token = toTokenResponse(apiTokenMapper.selectTokenById(tokenId));
        return new ApiTokenIssuedResponse(plainToken, token);
    }

    private ApiTokenRequestInternalResponse requirePendingRequest(long requestId) {
        ApiTokenRequestInternalResponse row = apiTokenMapper.selectRequestById(requestId);
        if (row == null) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND, "신청을 찾을 수 없습니다.");
        }
        if (!"PENDING".equals(row.status())) {
            throw new BusinessException(ErrorCode.RESOURCE_CONFLICT,
                    "이미 처리된 신청입니다. 목록을 새로고침하세요.");
        }
        return row;
    }

    private ApiTokenRequestResponse toRequestResponse(ApiTokenRequestInternalResponse row) {
        return new ApiTokenRequestResponse(
                row.id(), row.applicantName(), row.organization(), row.email(), row.purpose(),
                apiTokenSupport.parseScopes(row.requestedScopes()), row.requestedExpiryDays(),
                row.status(), row.reviewedBy(), row.reviewedAt(), row.reviewNote(),
                row.issuedTokenId(), row.createdAt());
    }

    private ApiTokenResponse toTokenResponse(ApiTokenInternalResponse row) {
        String status = row.status();
        if ("ACTIVE".equals(status) && row.expiresAt() != null
                && row.expiresAt().isBefore(LocalDateTime.now())) {
            status = "EXPIRED";
        }
        return new ApiTokenResponse(
                row.id(), row.name(), row.organization(), row.email(), row.purpose(),
                apiTokenSupport.parseScopes(row.scopes()), row.tokenPrefix(), status,
                row.expiresAt(), row.revokedAt(), row.revokeReason(), row.usageCount(),
                row.lastUsedAt(), row.lastUsedIp(), row.createdAt());
    }

    private void enforceSubmitRateLimit(String clientIp) {
        String key = clientIp == null || clientIp.isBlank() ? "unknown" : clientIp;
        long now = System.currentTimeMillis();
        long[] window = submitWindows.computeIfAbsent(key, k -> new long[] {now, 0L});
        synchronized (window) {
            if (now - window[0] >= SUBMIT_WINDOW_MS) {
                window[0] = now;
                window[1] = 0L;
            }
            window[1]++;
            if (window[1] > SUBMIT_LIMIT) {
                throw new BusinessException(ErrorCode.TOO_MANY_REQUESTS,
                        "신청이 너무 많습니다. 잠시 후 다시 시도하세요.");
            }
        }
    }

    private static String normalizeStatus(String status) {
        if (status == null || status.isBlank() || "ALL".equalsIgnoreCase(status.trim())) {
            return null;
        }
        return status.trim().toUpperCase();
    }

    private static String actor(UserPrincipal principal) {
        return principal != null ? principal.userId() : null;
    }

    private static String trimToNull(String value) {
        if (value == null || value.isBlank()) {
            return null;
        }
        return value.trim();
    }
}
