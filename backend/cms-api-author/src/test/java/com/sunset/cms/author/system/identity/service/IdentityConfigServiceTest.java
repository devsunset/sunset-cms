package com.sunset.cms.author.system.identity.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.sunset.cms.author.system.identity.dto.request.IdentityConfigUpdateRequest;
import com.sunset.cms.author.system.identity.dto.request.IdentityConnectionTestRequest;
import com.sunset.cms.author.system.identity.dto.response.IdentityConfigInternalResponse;
import com.sunset.cms.author.system.identity.dto.response.IdentityConfigResponse;
import com.sunset.cms.author.system.identity.dto.response.IdentityConnectionTestResponse;
import com.sunset.cms.author.system.identity.dto.response.ScimTokenResponse;
import com.sunset.cms.author.system.identity.mapper.IdentityMapper;
import com.sunset.cms.author.system.identity.service.support.OidcConnectionTester;
import com.sunset.cms.common.exception.BusinessException;
import com.sunset.cms.common.security.SecretCipher;
import java.util.Base64;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

/** SSO 설정 검증(필수값·암호화 저장)과 SCIM 토큰 발급 검증. */
class IdentityConfigServiceTest {

    private IdentityMapper identityMapper;
    private SecretCipher cipher;
    private OidcConnectionTester connectionTester;
    private IdentityConfigService service;

    private static IdentityConfigInternalResponse emptyConfig() {
        return new IdentityConfigInternalResponse(
                false, "SSO 로그인", null, null, null, "openid profile email",
                "preferred_username", "email", "name", "groups", Map.of(), "VIEWER",
                false, false, null, null, null, null);
    }

    @BeforeEach
    void setUp() {
        identityMapper = mock(IdentityMapper.class);
        byte[] key = new byte[32];
        java.util.Arrays.fill(key, (byte) 7);
        cipher = new SecretCipher(Base64.getEncoder().encodeToString(key));
        connectionTester = mock(OidcConnectionTester.class);
        service = new IdentityConfigService(identityMapper, cipher, connectionTester);
        when(identityMapper.selectConfig()).thenReturn(emptyConfig());
        when(identityMapper.countRoleById("VIEWER")).thenReturn(1L);
    }

    private static IdentityConfigUpdateRequest request(boolean ssoEnabled, String issuer, String secret) {
        return new IdentityConfigUpdateRequest(
                ssoEnabled, "회사 계정으로 로그인", issuer, "sunset-cms", secret, false,
                "openid profile email", "preferred_username", "email", "name", "groups",
                Map.of("cms-editors", "EDITOR"), "VIEWER", true, true);
    }

    @Test
    void enablingSsoRequiresHttpsIssuerAndSecret() {
        assertThatThrownBy(() -> service.updateConfig(
                        request(true, "http://idp.your-company.kr", "secret"),
                        "https://cms.your-company.kr/api/auth/sso/callback", null))
                .isInstanceOf(BusinessException.class)
                .hasMessageContaining("https");
        assertThatThrownBy(() -> service.updateConfig(
                        request(true, "https://idp.your-company.kr", ""),
                        "https://cms.your-company.kr/api/auth/sso/callback", null))
                .isInstanceOf(BusinessException.class)
                .hasMessageContaining("client secret");
    }

    @Test
    void secretIsStoredEncryptedAndNeverReturned() {
        IdentityConfigResponse saved = service.updateConfig(
                request(true, "https://idp.your-company.kr", "plain-secret"),
                "https://cms.your-company.kr/api/auth/sso/callback", null);
        ArgumentCaptor<com.sunset.cms.author.system.identity.dto.request.IdentityConfigWriteInternalRequest>
                captor = ArgumentCaptor.forClass(
                        com.sunset.cms.author.system.identity.dto.request.IdentityConfigWriteInternalRequest.class);
        verify(identityMapper).updateConfig(captor.capture());
        assertThat(captor.getValue().clientSecretEncrypted())
                .startsWith("v1:")
                .doesNotContain("plain-secret");
        assertThat(cipher.decrypt(captor.getValue().clientSecretEncrypted())).isEqualTo("plain-secret");
        assertThat(saved.toString()).doesNotContain("plain-secret");
    }

    @Test
    void connectionTestUsesInputIssuerOrFallsBackToSavedIssuer() {
        IdentityConnectionTestResponse result = new IdentityConnectionTestResponse(
                true, "https://idp.your-company.kr", null, 12L, null, java.util.List.of());
        when(connectionTester.test("https://input.your-company.kr")).thenReturn(result);
        when(connectionTester.test("https://saved.your-company.kr")).thenReturn(result);

        assertThat(service.testConnection(
                        new IdentityConnectionTestRequest(" https://input.your-company.kr ")))
                .isSameAs(result);
        verify(connectionTester).test("https://input.your-company.kr");

        when(identityMapper.selectConfig()).thenReturn(new IdentityConfigInternalResponse(
                true, "SSO 로그인", "https://saved.your-company.kr", "sunset-cms", "v1:encrypted",
                "openid profile email", "preferred_username", "email", "name", "groups",
                Map.of(), "VIEWER", true, false, null, null, null, null));
        assertThat(service.testConnection(new IdentityConnectionTestRequest("  "))).isSameAs(result);
        assertThat(service.testConnection(null)).isSameAs(result);
        verify(connectionTester, org.mockito.Mockito.times(2)).test("https://saved.your-company.kr");
    }

    @Test
    void scimTokenIsIssuedOnceAndStoredHashed() {
        ScimTokenResponse issued = service.issueScimToken(null);
        assertThat(issued.token()).startsWith("scim_");
        ArgumentCaptor<String> hashCaptor = ArgumentCaptor.forClass(String.class);
        verify(identityMapper).updateScimTokenHash(hashCaptor.capture(), any());
        assertThat(hashCaptor.getValue()).isEqualTo(SecretCipher.sha256Hex(issued.token()));
        assertThat(hashCaptor.getValue()).doesNotContain(issued.token());
    }
}
