package com.sunset.cms.author.system.identity.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.sunset.cms.author.system.identity.dto.response.IdentityConfigInternalResponse;
import com.sunset.cms.author.system.identity.dto.response.IdentityUserInternalResponse;
import com.sunset.cms.author.system.identity.mapper.IdentityMapper;
import com.sunset.cms.author.system.identity.service.support.ScimException;
import com.sunset.cms.common.security.SecretCipher;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;

/** SCIM 토큰 인증, 사용자 생성·비활성화, 그룹 역할 동기화 검증. */
class ScimProvisioningServiceTest {

    private final ObjectMapper objectMapper = new ObjectMapper();
    private IdentityMapper identityMapper;
    private ScimProvisioningService service;

    private static IdentityConfigInternalResponse config(boolean scimEnabled, String tokenHash) {
        return new IdentityConfigInternalResponse(
                false, "SSO 로그인", null, null, null, "openid profile email",
                "preferred_username", "email", "name", "groups", Map.of(), "VIEWER",
                false, scimEnabled, tokenHash, null, null, null);
    }

    @BeforeEach
    void setUp() {
        identityMapper = mock(IdentityMapper.class);
        service = new ScimProvisioningService(identityMapper, new BCryptPasswordEncoder());
    }

    @Test
    void authenticateRequiresEnabledAndMatchingToken() {
        when(identityMapper.selectConfig()).thenReturn(config(false, SecretCipher.sha256Hex("token-1")));
        assertThatThrownBy(() -> service.authenticate("Bearer token-1"))
                .isInstanceOf(ScimException.class)
                .extracting(e -> ((ScimException) e).status()).isEqualTo(401);

        when(identityMapper.selectConfig()).thenReturn(config(true, SecretCipher.sha256Hex("token-1")));
        assertThatThrownBy(() -> service.authenticate("Bearer wrong"))
                .isInstanceOf(ScimException.class);
        assertThatThrownBy(() -> service.authenticate(null)).isInstanceOf(ScimException.class);
        service.authenticate("Bearer token-1");
    }

    @Test
    void createUserMapsEmailNameAndRole() throws Exception {
        when(identityMapper.selectConfig()).thenReturn(config(true, "hash"));
        IdentityUserInternalResponse created = new IdentityUserInternalResponse(
                "hong-your-company.kr", "홍길동", "hong@your-company.kr", "EDITOR", "ACTIVE", "ext-1", "SCIM");
        when(identityMapper.selectUserById("hong-your-company.kr")).thenReturn(null, created);
        JsonNode payload = objectMapper.readTree("""
                {
                  "userName": "hong@your-company.kr",
                  "externalId": "ext-1",
                  "displayName": "홍길동",
                  "emails": [{"value": "hong@your-company.kr", "primary": true}],
                  "groups": [{"value": "EDITOR"}],
                  "active": true
                }
                """);
        JsonNode result = service.createUser(payload);
        assertThat(result.path("id").asText()).isEqualTo("hong-your-company.kr");
        assertThat(result.path("active").asBoolean()).isTrue();
        verify(identityMapper).insertUser(any());
    }

    @Test
    void createDuplicateUserConflicts() throws Exception {
        when(identityMapper.selectUserById("hong")).thenReturn(
                new IdentityUserInternalResponse("hong", "홍길동", null, "VIEWER", "ACTIVE", null, "LOCAL"));
        JsonNode payload = objectMapper.readTree("{\"userName\":\"hong\"}");
        assertThatThrownBy(() -> service.createUser(payload))
                .isInstanceOf(ScimException.class)
                .extracting(e -> ((ScimException) e).status()).isEqualTo(409);
    }

    @Test
    void patchActiveFalseSuspendsAndDeleteSuspends() throws Exception {
        IdentityUserInternalResponse user = new IdentityUserInternalResponse(
                "hong", "홍길동", "hong@your-company.kr", "EDITOR", "ACTIVE", null, "SCIM");
        when(identityMapper.selectUserById("hong")).thenReturn(user);
        JsonNode payload = objectMapper.readTree("""
                {"Operations":[{"op":"replace","path":"active","value":false}]}
                """);
        service.patchUser("hong", payload);
        verify(identityMapper).updateUserAccountStatus("hong", "SUSPENDED");

        service.deleteUser("hong");
        verify(identityMapper, org.mockito.Mockito.times(2))
                .updateUserAccountStatus("hong", "SUSPENDED");
    }

    @Test
    void listUsersFilterAndGroupPatch() throws Exception {
        IdentityUserInternalResponse user = new IdentityUserInternalResponse(
                "hong", "홍길동", "hong@your-company.kr", "VIEWER", "ACTIVE", null, "SCIM");
        when(identityMapper.countUsers("hong@your-company.kr")).thenReturn(1L);
        when(identityMapper.selectUsers("hong@your-company.kr", 0, 100)).thenReturn(List.of(user));
        JsonNode list = service.listUsers("userName eq \"hong@your-company.kr\"", 1, 100);
        assertThat(list.path("totalResults").asLong()).isEqualTo(1L);
        assertThat(list.path("Resources").get(0).path("id").asText()).isEqualTo("hong");

        assertThatThrownBy(() -> service.listUsers("displayName co \"홍\"", 1, 100))
                .isInstanceOf(ScimException.class)
                .extracting(e -> ((ScimException) e).scimType()).isEqualTo("invalidFilter");

        when(identityMapper.selectUserById("hong")).thenReturn(user);
        when(identityMapper.selectUsersByRole("EDITOR")).thenReturn(List.of(user));
        JsonNode patch = objectMapper.readTree("""
                {"Operations":[{"op":"add","path":"members","value":[{"value":"hong"}]}]}
                """);
        service.patchGroup("EDITOR", patch);
        verify(identityMapper).updateUserRole("hong", "EDITOR");
    }
}
