package com.sunset.cms.author.system.identity.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.sunset.cms.author.system.identity.dto.request.IdentityUserWriteInternalRequest;
import com.sunset.cms.author.system.identity.dto.response.IdentityConfigInternalResponse;
import com.sunset.cms.author.system.identity.dto.response.IdentityUserInternalResponse;
import com.sunset.cms.author.system.identity.mapper.IdentityMapper;
import com.sunset.cms.author.system.identity.service.support.ScimException;
import com.sunset.cms.common.security.SecretCipher;
import java.security.SecureRandom;
import java.util.Base64;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * SCIM 2.0 사용자·그룹 프로비저닝(RFC 7644 핵심 연산).
 *
 * <p>설정에서 SCIM을 켜고 토큰을 발급했을 때만 동작한다. 삭제는 계정 비활성화로 처리해
 * 콘텐츠 작성 이력의 참조를 깨지 않는다. CMS 역할은 SCIM 그룹으로 표현한다.</p>
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class ScimProvisioningService {

    private static final String USER_SCHEMA = "urn:ietf:params:scim:schemas:core:2.0:User";
    private static final String GROUP_SCHEMA = "urn:ietf:params:scim:schemas:core:2.0:Group";
    private static final String LIST_SCHEMA = "urn:ietf:params:scim:api:messages:2.0:ListResponse";
    private static final List<String> ROLES =
            List.of("SUPER_ADMIN", "EDITOR", "REVIEWER", "AUTHOR", "VIEWER");
    private static final Pattern FILTER_PATTERN =
            Pattern.compile("^(userName|externalId)\\s+eq\\s+\"([^\"]*)\"$", Pattern.CASE_INSENSITIVE);

    private final IdentityMapper identityMapper;
    private final PasswordEncoder passwordEncoder;
    private final ObjectMapper objectMapper = new ObjectMapper();
    private final SecureRandom secureRandom = new SecureRandom();

    /** Bearer 토큰 검증. SCIM이 꺼져 있거나 토큰이 없으면 모두 401로 거부한다. */
    @Transactional(readOnly = true)
    public void authenticate(String authorizationHeader) {
        IdentityConfigInternalResponse config = identityMapper.selectConfig();
        if (config == null || !Boolean.TRUE.equals(config.scimEnabled())
                || config.scimTokenHash() == null || config.scimTokenHash().isBlank()) {
            throw ScimException.unauthorized("SCIM 프로비저닝이 활성화되지 않았습니다.");
        }
        String token = bearerToken(authorizationHeader);
        if (token == null
                || !SecretCipher.constantTimeEquals(
                        config.scimTokenHash(), SecretCipher.sha256Hex(token))) {
            throw ScimException.unauthorized("SCIM 토큰이 올바르지 않습니다.");
        }
    }

    /** 사용자 목록. filter는 userName/externalId eq만 지원한다(IdP 조회 패턴). */
    @Transactional(readOnly = true)
    public ObjectNode listUsers(String filter, int startIndex, int count) {
        String userName = null;
        String externalId = null;
        if (filter != null && !filter.isBlank()) {
            Matcher matcher = FILTER_PATTERN.matcher(filter.trim());
            if (!matcher.matches()) {
                throw ScimException.invalidFilter(
                        "지원하지 않는 filter입니다. userName eq \"...\" 또는 externalId eq \"...\"만 지원합니다.");
            }
            if ("username".equalsIgnoreCase(matcher.group(1))) {
                userName = matcher.group(2);
            } else {
                externalId = matcher.group(2);
            }
        }
        int safeStart = Math.max(1, startIndex);
        int safeCount = Math.max(0, Math.min(200, count));
        List<IdentityUserInternalResponse> users;
        long total;
        if (externalId != null) {
            IdentityUserInternalResponse user = identityMapper.selectUserByExternalId(externalId);
            users = user == null ? List.of() : List.of(user);
            total = users.size();
        } else {
            total = identityMapper.countUsers(userName);
            users = safeCount == 0
                    ? List.of()
                    : identityMapper.selectUsers(userName, safeStart - 1, safeCount);
        }
        ObjectNode body = objectMapper.createObjectNode();
        body.putArray("schemas").add(LIST_SCHEMA);
        body.put("totalResults", total);
        body.put("startIndex", safeStart);
        body.put("itemsPerPage", users.size());
        ArrayNode resources = body.putArray("Resources");
        users.forEach(user -> resources.add(userNode(user)));
        return body;
    }

    /** 사용자 단건 조회. */
    @Transactional(readOnly = true)
    public ObjectNode getUser(String userId) {
        return userNode(mustFindUser(userId));
    }

    /** 사용자 생성. userName이 CMS 아이디가 되며 중복이면 409를 반환한다. */
    @Transactional
    public ObjectNode createUser(JsonNode payload) {
        String userName = text(payload, "userName");
        if (userName == null) {
            throw ScimException.invalidValue("userName이 필요합니다.");
        }
        String userId = OidcSsoService.sanitizeUserId(userName);
        if (userId.isEmpty()) {
            // 이메일 형태 userName은 로컬 파트로 아이디를 만든다.
            String local = userName.contains("@") ? userName.substring(0, userName.indexOf('@')) : userName;
            userId = OidcSsoService.sanitizeUserId(local);
        }
        if (userId.isEmpty()) {
            throw ScimException.invalidValue("userName에서 사용할 수 있는 아이디를 만들 수 없습니다.");
        }
        if (identityMapper.selectUserById(userId) != null
                || identityMapper.selectUserByEmail(userName) != null) {
            throw ScimException.conflict("이미 존재하는 사용자입니다: " + userName);
        }
        String externalId = text(payload, "externalId");
        if (externalId != null && identityMapper.selectUserByExternalId(externalId) != null) {
            throw ScimException.conflict("이미 존재하는 externalId입니다: " + externalId);
        }
        String email = emailOf(payload, userName);
        if (email != null && identityMapper.selectUserByEmail(email) != null) {
            throw ScimException.conflict("이미 사용 중인 이메일입니다: " + email);
        }
        IdentityConfigInternalResponse config = identityMapper.selectConfig();
        String role = roleOf(payload, config == null ? "VIEWER" : config.defaultRole());
        boolean active = payload.path("active").asBoolean(true);
        identityMapper.insertUser(
                new IdentityUserWriteInternalRequest(
                        userId,
                        displayNameOf(payload, userId),
                        email,
                        passwordEncoder.encode(randomSecret()),
                        role,
                        active ? "ACTIVE" : "SUSPENDED",
                        externalId,
                        "SCIM",
                        null));
        log.info("[SCIM] 사용자 생성 userId={} role={} active={}", userId, role, active);
        return userNode(mustFindUser(userId));
    }

    /** 사용자 전체 교체(PUT). userName 변경은 아이디 불변 정책으로 무시한다. */
    @Transactional
    public ObjectNode replaceUser(String userId, JsonNode payload) {
        IdentityUserInternalResponse existing = mustFindUser(userId);
        String email = emailOf(payload, null);
        assertEmailAvailable(email, userId);
        String role = roleOf(payload, existing.roleId());
        Boolean active = payload.has("active") ? payload.path("active").asBoolean() : null;
        identityMapper.updateUserProfile(
                new IdentityUserWriteInternalRequest(
                        userId,
                        displayNameOf(payload, existing.displayName()),
                        email,
                        null,
                        role,
                        active == null ? null : (active ? "ACTIVE" : "SUSPENDED"),
                        text(payload, "externalId"),
                        null,
                        null));
        return userNode(mustFindUser(userId));
    }

    /** 사용자 부분 수정(PATCH). active·displayName·emails·name·externalId 연산을 지원한다. */
    @Transactional
    public ObjectNode patchUser(String userId, JsonNode payload) {
        mustFindUser(userId);
        for (JsonNode operation : payload.path("Operations")) {
            String op = operation.path("op").asText("").toLowerCase(Locale.ROOT);
            if (!Set.of("add", "replace", "remove").contains(op)) {
                throw ScimException.invalidValue("지원하지 않는 PATCH 연산입니다: " + op);
            }
            String path = operation.path("path").asText("");
            JsonNode value = operation.path("value");
            if (path.isBlank() && value.isObject()) {
                applyUserAttributes(userId, value);
            } else {
                applyUserAttribute(userId, path, value, "remove".equals(op));
            }
        }
        return userNode(mustFindUser(userId));
    }

    /** 사용자 삭제는 비활성화로 처리한다(작성 이력 참조 보존). */
    @Transactional
    public void deleteUser(String userId) {
        mustFindUser(userId);
        identityMapper.updateUserAccountStatus(userId, "SUSPENDED");
        log.info("[SCIM] 사용자 비활성화(삭제 요청) userId={}", userId);
    }

    /** 역할 그룹 목록. CMS 역할 5종이 SCIM 그룹이다. */
    @Transactional(readOnly = true)
    public ObjectNode listGroups() {
        ObjectNode body = objectMapper.createObjectNode();
        body.putArray("schemas").add(LIST_SCHEMA);
        body.put("totalResults", ROLES.size());
        body.put("startIndex", 1);
        body.put("itemsPerPage", ROLES.size());
        ArrayNode resources = body.putArray("Resources");
        ROLES.forEach(role -> resources.add(groupNode(role)));
        return body;
    }

    /** 역할 그룹 단건 조회(구성원 포함). */
    @Transactional(readOnly = true)
    public ObjectNode getGroup(String roleId) {
        assertRole(roleId);
        return groupNode(roleId);
    }

    /** 그룹 구성원 추가·제거(PATCH). 사용자의 CMS 역할이 해당 그룹으로 바뀐다. */
    @Transactional
    public ObjectNode patchGroup(String roleId, JsonNode payload) {
        assertRole(roleId);
        for (JsonNode operation : payload.path("Operations")) {
            String op = operation.path("op").asText("").toLowerCase(Locale.ROOT);
            JsonNode value = operation.path("value");
            List<String> memberIds = memberIds(value);
            if ("add".equals(op) || "replace".equals(op)) {
                memberIds.forEach(memberId -> {
                    mustFindUser(memberId);
                    identityMapper.updateUserRole(memberId, roleId);
                });
            } else if ("remove".equals(op)) {
                // 그룹에서 빠진 사용자는 가장 낮은 권한으로 내린다(계정은 유지).
                memberIds.forEach(memberId -> {
                    IdentityUserInternalResponse user = mustFindUser(memberId);
                    if (roleId.equals(user.roleId())) {
                        identityMapper.updateUserRole(memberId, "VIEWER");
                    }
                });
            } else {
                throw ScimException.invalidValue("지원하지 않는 PATCH 연산입니다: " + op);
            }
        }
        return groupNode(roleId);
    }

    /** ServiceProviderConfig. 지원하는 연산만 사실대로 알린다. */
    public ObjectNode serviceProviderConfig() {
        ObjectNode body = objectMapper.createObjectNode();
        body.putArray("schemas").add("urn:ietf:params:scim:schemas:core:2.0:ServiceProviderConfig");
        body.putObject("patch").put("supported", true);
        body.putObject("bulk").put("supported", false).put("maxOperations", 0).put("maxPayloadSize", 0);
        body.putObject("filter").put("supported", true).put("maxResults", 200);
        body.putObject("changePassword").put("supported", false);
        body.putObject("sort").put("supported", false);
        body.putObject("etag").put("supported", false);
        ArrayNode authSchemes = body.putArray("authenticationSchemes");
        ObjectNode scheme = authSchemes.addObject();
        scheme.put("type", "oauthbearertoken");
        scheme.put("name", "OAuth Bearer Token");
        scheme.put("description", "관리자 화면에서 발급한 SCIM 토큰을 Bearer 헤더로 보냅니다.");
        return body;
    }

    private void applyUserAttributes(String userId, JsonNode value) {
        if (value.has("active")) {
            applyUserAttribute(userId, "active", value.path("active"), false);
        }
        if (value.has("displayName")) {
            applyUserAttribute(userId, "displayName", value.path("displayName"), false);
        }
        if (value.has("emails")) {
            applyUserAttribute(userId, "emails", value.path("emails"), false);
        }
        if (value.has("externalId")) {
            applyUserAttribute(userId, "externalId", value.path("externalId"), false);
        }
        if (value.has("name")) {
            applyUserAttribute(userId, "name.formatted", value.path("name").path("formatted"), false);
        }
    }

    private void applyUserAttribute(String userId, String path, JsonNode value, boolean remove) {
        String normalized = path.trim().toLowerCase(Locale.ROOT);
        IdentityUserInternalResponse existing = mustFindUser(userId);
        switch (normalized) {
            case "active" -> identityMapper.updateUserAccountStatus(
                    userId, !remove && value.asBoolean(true) ? "ACTIVE" : "SUSPENDED");
            case "displayname", "name.formatted" -> updateProfile(
                    userId, remove ? existing.displayName() : value.asText(existing.displayName()),
                    null, null, null);
            case "emails", "emails[type eq \"work\"].value", "emails[primary eq true].value" -> {
                String email = value.isArray() ? emailFromArray(value) : value.asText(null);
                assertEmailAvailable(email, userId);
                updateProfile(userId, null, email, null, null);
            }
            case "externalid" -> updateProfile(userId, null, null, null, value.asText(null));
            default -> throw ScimException.invalidValue("지원하지 않는 PATCH 경로입니다: " + path);
        }
    }

    private void updateProfile(
            String userId, String displayName, String email, String role, String externalId) {
        identityMapper.updateUserProfile(
                new IdentityUserWriteInternalRequest(
                        userId, displayName, email, null, role, null, externalId, null, null));
    }

    private ObjectNode userNode(IdentityUserInternalResponse user) {
        ObjectNode node = objectMapper.createObjectNode();
        node.putArray("schemas").add(USER_SCHEMA);
        node.put("id", user.userId());
        if (user.externalId() != null) {
            node.put("externalId", user.externalId());
        }
        node.put("userName", user.email() != null ? user.email() : user.userId());
        node.put("displayName", user.displayName() == null ? user.userId() : user.displayName());
        node.putObject("name").put("formatted", user.displayName() == null ? user.userId() : user.displayName());
        if (user.email() != null) {
            ArrayNode emails = node.putArray("emails");
            ObjectNode email = emails.addObject();
            email.put("value", user.email());
            email.put("type", "work");
            email.put("primary", true);
        }
        node.put("active", "ACTIVE".equals(user.accountStatus()));
        ArrayNode groups = node.putArray("groups");
        ObjectNode group = groups.addObject();
        group.put("value", user.roleId());
        group.put("display", user.roleId());
        group.put("$ref", "../Groups/" + user.roleId());
        ObjectNode meta = node.putObject("meta");
        meta.put("resourceType", "User");
        meta.put("location", "/scim/v2/Users/" + user.userId());
        return node;
    }

    private ObjectNode groupNode(String roleId) {
        ObjectNode node = objectMapper.createObjectNode();
        node.putArray("schemas").add(GROUP_SCHEMA);
        node.put("id", roleId);
        node.put("displayName", roleId);
        ArrayNode members = node.putArray("members");
        identityMapper.selectUsersByRole(roleId).forEach(user -> {
            ObjectNode member = members.addObject();
            member.put("value", user.userId());
            member.put("display", user.displayName() == null ? user.userId() : user.displayName());
            member.put("$ref", "../Users/" + user.userId());
        });
        ObjectNode meta = node.putObject("meta");
        meta.put("resourceType", "Group");
        meta.put("location", "/scim/v2/Groups/" + roleId);
        return node;
    }

    private IdentityUserInternalResponse mustFindUser(String userId) {
        IdentityUserInternalResponse user = identityMapper.selectUserById(userId);
        if (user == null) {
            throw ScimException.notFound("사용자를 찾을 수 없습니다: " + userId);
        }
        return user;
    }

    private void assertEmailAvailable(String email, String selfUserId) {
        if (email == null) {
            return;
        }
        IdentityUserInternalResponse owner = identityMapper.selectUserByEmail(email);
        if (owner != null && !owner.userId().equals(selfUserId)) {
            throw ScimException.conflict("이미 사용 중인 이메일입니다: " + email);
        }
    }

    private static void assertRole(String roleId) {
        if (!ROLES.contains(roleId)) {
            throw ScimException.notFound("그룹을 찾을 수 없습니다: " + roleId);
        }
    }

    private static List<String> memberIds(JsonNode value) {
        java.util.List<String> ids = new java.util.ArrayList<>();
        JsonNode members = value.isArray() ? value : value.path("members");
        if (members.isArray()) {
            members.forEach(member -> {
                String id = member.path("value").asText("");
                if (!id.isBlank()) {
                    ids.add(id);
                }
            });
        }
        return ids;
    }

    private static String roleOf(JsonNode payload, String fallback) {
        for (String field : List.of("roles", "groups")) {
            for (JsonNode item : payload.path(field)) {
                String candidate = item.path("value").asText(item.path("display").asText(""));
                String upper = candidate.trim().toUpperCase(Locale.ROOT);
                if (ROLES.contains(upper)) {
                    return upper;
                }
            }
        }
        return fallback;
    }

    private static String displayNameOf(JsonNode payload, String fallback) {
        String displayName = text(payload, "displayName");
        if (displayName != null) {
            return displayName;
        }
        String formatted = text(payload.path("name"), "formatted");
        if (formatted != null) {
            return formatted;
        }
        String given = text(payload.path("name"), "givenName");
        String family = text(payload.path("name"), "familyName");
        if (given != null || family != null) {
            return ((family == null ? "" : family) + (given == null ? "" : given)).trim();
        }
        return fallback;
    }

    private static String emailOf(JsonNode payload, String userName) {
        String fromArray = emailFromArray(payload.path("emails"));
        if (fromArray != null) {
            return fromArray;
        }
        return userName != null && userName.contains("@") ? userName : null;
    }

    private static String emailFromArray(JsonNode emails) {
        String first = null;
        for (JsonNode email : emails) {
            String value = email.path("value").asText("");
            if (value.isBlank()) {
                continue;
            }
            if (first == null) {
                first = value;
            }
            if (email.path("primary").asBoolean(false)) {
                return value;
            }
        }
        return first;
    }

    private static String text(JsonNode payload, String field) {
        if (payload == null) {
            return null;
        }
        String value = payload.path(field).asText("");
        return value.isBlank() ? null : value.trim();
    }

    private static String bearerToken(String authorizationHeader) {
        if (authorizationHeader == null) {
            return null;
        }
        String trimmed = authorizationHeader.trim();
        if (!trimmed.regionMatches(true, 0, "Bearer ", 0, 7)) {
            return null;
        }
        String token = trimmed.substring(7).trim();
        return token.isEmpty() ? null : token;
    }

    private String randomSecret() {
        byte[] raw = new byte[32];
        secureRandom.nextBytes(raw);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(raw);
    }
}
