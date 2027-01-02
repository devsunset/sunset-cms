package com.sunset.cms.author.system.apitoken.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.sunset.cms.author.system.apitoken.dto.request.ApiTokenApproveRequest;
import com.sunset.cms.author.system.apitoken.dto.request.ApiTokenRejectRequest;
import com.sunset.cms.author.system.apitoken.dto.request.ApiTokenRequestCreateRequest;
import com.sunset.cms.author.system.apitoken.dto.request.ApiTokenRevokeRequest;
import com.sunset.cms.author.system.apitoken.dto.request.ApiTokenWriteInternalRequest;
import com.sunset.cms.author.system.apitoken.dto.response.ApiTokenInternalResponse;
import com.sunset.cms.author.system.apitoken.dto.response.ApiTokenIssuedResponse;
import com.sunset.cms.author.system.apitoken.dto.response.ApiTokenRequestInternalResponse;
import com.sunset.cms.author.system.apitoken.mapper.ApiTokenMapper;
import com.sunset.cms.common.exception.BusinessException;
import com.sunset.cms.infra.apitoken.service.support.ApiTokenSupport;
import com.sunset.cms.infra.security.UserPrincipal;
import java.time.LocalDateTime;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

/** 신청 접수·승인 발급(해시 저장)·반려·회수 검증. */
class ApiTokenAdminServiceTest {

    private ApiTokenMapper mapper;
    private ApiTokenSupport support;
    private ApiTokenAdminService service;
    private final UserPrincipal admin =
            new UserPrincipal("admin", "관리자", "최고관리자", "SUPER_ADMIN", false);

    @BeforeEach
    void setUp() {
        mapper = mock(ApiTokenMapper.class);
        support = new ApiTokenSupport();
        service = new ApiTokenAdminService(mapper, support);
    }

    private ApiTokenRequestInternalResponse pendingRequest() {
        return new ApiTokenRequestInternalResponse(
                3L, "김파트너", "협력사", "partner@corp.co.kr", "콘텐츠 연동",
                "CONTENTS_READ,HEADLESS_READ", 90, "PENDING", null, null, null, null,
                LocalDateTime.now());
    }

    private ApiTokenInternalResponse tokenRow(long id, String status) {
        return new ApiTokenInternalResponse(
                id, "김파트너", "협력사", "partner@corp.co.kr", "콘텐츠 연동",
                "CONTENTS_READ,HEADLESS_READ", "sunset_abcd1234", status,
                LocalDateTime.now().plusDays(90), null, null, null, 0L, null, null,
                "admin", LocalDateTime.now());
    }

    @Test
    void submitRejectsDuplicatePendingEmail() {
        when(mapper.countPendingRequestByEmail("partner@corp.co.kr")).thenReturn(1L);

        assertThatThrownBy(() -> service.submitRequest(new ApiTokenRequestCreateRequest(
                        "김파트너", "협력사", "Partner@Corp.co.kr", "연동",
                        List.of("CONTENTS_READ"), 90), "203.0.113.1"))
                .isInstanceOf(BusinessException.class)
                .hasMessageContaining("심사 중");
    }

    @Test
    void approveIssuesTokenAndStoresOnlyHash() {
        when(mapper.selectRequestById(3L)).thenReturn(pendingRequest());
        when(mapper.insertToken(any())).thenReturn(9L);
        when(mapper.selectTokenById(9L)).thenReturn(tokenRow(9L, "ACTIVE"));
        when(mapper.updateRequestReview(any())).thenReturn(1);

        ApiTokenIssuedResponse issued =
                service.approveRequest(3L, new ApiTokenApproveRequest(null, null, null), admin);

        assertThat(issued.plainToken()).startsWith("sunset_");
        ArgumentCaptor<ApiTokenWriteInternalRequest> captor =
                ArgumentCaptor.forClass(ApiTokenWriteInternalRequest.class);
        verify(mapper).insertToken(captor.capture());
        assertThat(captor.getValue().tokenHash()).isEqualTo(support.hash(issued.plainToken()));
        assertThat(captor.getValue().tokenHash()).doesNotContain(issued.plainToken());
        assertThat(captor.getValue().tokenPrefix())
                .isEqualTo(issued.plainToken().substring(0, 15));
        assertThat(issued.token().status()).isEqualTo("ACTIVE");
    }

    @Test
    void approveAlreadyReviewedRequestConflicts() {
        ApiTokenRequestInternalResponse approved = new ApiTokenRequestInternalResponse(
                3L, "김파트너", "협력사", "partner@corp.co.kr", "연동",
                "CONTENTS_READ", 90, "APPROVED", "admin", LocalDateTime.now(), null, 9L,
                LocalDateTime.now());
        when(mapper.selectRequestById(3L)).thenReturn(approved);

        assertThatThrownBy(() -> service.approveRequest(3L, null, admin))
                .hasMessageContaining("이미 처리된");
    }

    @Test
    void rejectRequiresPendingAndRecordsReason() {
        when(mapper.selectRequestById(3L)).thenReturn(pendingRequest());
        when(mapper.updateRequestReview(any())).thenReturn(1);
        ApiTokenRequestInternalResponse rejected = new ApiTokenRequestInternalResponse(
                3L, "김파트너", "협력사", "partner@corp.co.kr", "콘텐츠 연동",
                "CONTENTS_READ,HEADLESS_READ", 90, "REJECTED", "admin",
                LocalDateTime.now(), "목적 불명확", null, LocalDateTime.now());
        when(mapper.selectRequestById(eq(3L))).thenReturn(pendingRequest(), rejected);

        assertThat(service.rejectRequest(3L, new ApiTokenRejectRequest("목적 불명확"), admin)
                .status()).isEqualTo("REJECTED");
    }

    @Test
    void revokeActiveTokenAndRejectDoubleRevoke() {
        when(mapper.selectTokenById(9L))
                .thenReturn(tokenRow(9L, "ACTIVE"), tokenRow(9L, "REVOKED"));
        when(mapper.updateTokenRevoke(any())).thenReturn(1);

        assertThat(service.revokeToken(9L, new ApiTokenRevokeRequest("계약 종료"), admin)
                .status()).isEqualTo("REVOKED");

        when(mapper.selectTokenById(9L)).thenReturn(tokenRow(9L, "REVOKED"));
        assertThatThrownBy(() -> service.revokeToken(9L, null, admin))
                .hasMessageContaining("이미 회수된");
    }
}
