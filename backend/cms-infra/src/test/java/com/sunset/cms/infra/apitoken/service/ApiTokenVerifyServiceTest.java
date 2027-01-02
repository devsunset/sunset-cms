package com.sunset.cms.infra.apitoken.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.sunset.cms.common.exception.BusinessException;
import com.sunset.cms.infra.apitoken.dto.response.ApiTokenPrincipalResponse;
import com.sunset.cms.infra.apitoken.dto.response.ApiTokenVerifyInternalResponse;
import com.sunset.cms.infra.apitoken.mapper.ApiTokenVerifyMapper;
import com.sunset.cms.infra.apitoken.service.support.ApiTokenSupport;
import java.time.LocalDateTime;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/** 토큰 해시 조회, 상태·만료·범위 검사와 사용량 기록 검증. */
class ApiTokenVerifyServiceTest {

    private ApiTokenVerifyMapper mapper;
    private ApiTokenSupport support;
    private ApiTokenVerifyService service;
    private String plainToken;

    @BeforeEach
    void setUp() {
        mapper = mock(ApiTokenVerifyMapper.class);
        support = new ApiTokenSupport();
        service = new ApiTokenVerifyService(mapper, support);
        plainToken = support.generatePlainToken();
    }

    private ApiTokenVerifyInternalResponse token(String status, String scopes, LocalDateTime expiresAt) {
        return new ApiTokenVerifyInternalResponse(7L, "파트너", "협력사", scopes, status, expiresAt);
    }

    @Test
    void validTokenRecordsUsage() {
        when(mapper.selectTokenByHash(support.hash(plainToken)))
                .thenReturn(token("ACTIVE", "CONTENTS_READ,HEADLESS_READ",
                        LocalDateTime.now().plusDays(30)));

        ApiTokenPrincipalResponse principal =
                service.verify(plainToken, ApiTokenSupport.SCOPE_HEADLESS_READ, "203.0.113.1");

        assertThat(principal.tokenId()).isEqualTo(7L);
        assertThat(principal.scopes()).containsExactly("CONTENTS_READ", "HEADLESS_READ");
        verify(mapper).updateTokenUsage(any());
        verify(mapper).upsertTokenUsageDay(any());
    }

    @Test
    void unknownTokenIsRejectedWithoutUsage() {
        when(mapper.selectTokenByHash(any())).thenReturn(null);

        assertThatThrownBy(() -> service.verify(plainToken, "CONTENTS_READ", "203.0.113.1"))
                .isInstanceOf(BusinessException.class)
                .hasMessageContaining("유효하지 않은");
        verify(mapper, never()).updateTokenUsage(any());
    }

    @Test
    void revokedAndExpiredTokensAreRejected() {
        when(mapper.selectTokenByHash(any()))
                .thenReturn(token("REVOKED", "CONTENTS_READ", LocalDateTime.now().plusDays(1)));
        assertThatThrownBy(() -> service.verify(plainToken, "CONTENTS_READ", "203.0.113.1"))
                .hasMessageContaining("회수된");

        when(mapper.selectTokenByHash(any()))
                .thenReturn(token("ACTIVE", "CONTENTS_READ", LocalDateTime.now().minusDays(1)));
        assertThatThrownBy(() -> service.verify(plainToken, "CONTENTS_READ", "203.0.113.1"))
                .hasMessageContaining("만료된");
    }

    @Test
    void missingScopeIsRejected() {
        when(mapper.selectTokenByHash(any()))
                .thenReturn(token("ACTIVE", "CONTENTS_READ", LocalDateTime.now().plusDays(1)));

        assertThatThrownBy(() -> service.verify(plainToken, "HEADLESS_READ", "203.0.113.1"))
                .hasMessageContaining("권한 범위가 없습니다");
        verify(mapper, never()).updateTokenUsage(any());
    }

    @Test
    void hashDoesNotRevealPlainToken() {
        assertThat(support.hash(plainToken)).hasSize(64).doesNotContain(plainToken);
        assertThat(support.prefixOf(plainToken)).startsWith("sunset_");
    }
}
