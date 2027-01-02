package com.sunset.cms.author.system.identity.controller;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.sunset.cms.author.system.identity.service.ScimProvisioningService;
import com.sunset.cms.author.system.identity.service.support.ScimException;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * SCIM 2.0 프로비저닝 엔드포인트(RFC 7644). Bearer 토큰 인증이며
 * 설정에서 SCIM을 켜고 토큰을 발급했을 때만 동작한다.
 */
@RestController
@RequiredArgsConstructor
@RequestMapping("/scim/v2")
@Tag(name = "Scim", description = "SCIM 사용자 프로비저닝 API")
public class ScimController {

    private static final MediaType SCIM_JSON = MediaType.parseMediaType("application/scim+json");

    private final ScimProvisioningService scimService;
    private final ObjectMapper objectMapper = new ObjectMapper();

    @Operation(summary = "SCIM 지원 범위 조회")
    @GetMapping("/ServiceProviderConfig")
    public ResponseEntity<JsonNode> serviceProviderConfig(
            @RequestHeader(value = "Authorization", required = false) String authorization) {
        return handle(authorization, () -> ok(scimService.serviceProviderConfig()));
    }

    @Operation(summary = "SCIM 사용자 목록")
    @GetMapping("/Users")
    public ResponseEntity<JsonNode> listUsers(
            @RequestHeader(value = "Authorization", required = false) String authorization,
            @RequestParam(required = false) String filter,
            @RequestParam(defaultValue = "1") int startIndex,
            @RequestParam(defaultValue = "100") int count) {
        return handle(authorization, () -> ok(scimService.listUsers(filter, startIndex, count)));
    }

    @Operation(summary = "SCIM 사용자 생성")
    @PostMapping("/Users")
    public ResponseEntity<JsonNode> createUser(
            @RequestHeader(value = "Authorization", required = false) String authorization,
            @RequestBody JsonNode payload) {
        return handle(
                authorization,
                () -> ResponseEntity.status(HttpStatus.CREATED)
                        .contentType(SCIM_JSON)
                        .body(scimService.createUser(payload)));
    }

    @Operation(summary = "SCIM 사용자 조회")
    @GetMapping("/Users/{id}")
    public ResponseEntity<JsonNode> getUser(
            @RequestHeader(value = "Authorization", required = false) String authorization,
            @PathVariable String id) {
        return handle(authorization, () -> ok(scimService.getUser(id)));
    }

    @Operation(summary = "SCIM 사용자 전체 교체")
    @PutMapping("/Users/{id}")
    public ResponseEntity<JsonNode> replaceUser(
            @RequestHeader(value = "Authorization", required = false) String authorization,
            @PathVariable String id,
            @RequestBody JsonNode payload) {
        return handle(authorization, () -> ok(scimService.replaceUser(id, payload)));
    }

    @Operation(summary = "SCIM 사용자 부분 수정")
    @PatchMapping("/Users/{id}")
    public ResponseEntity<JsonNode> patchUser(
            @RequestHeader(value = "Authorization", required = false) String authorization,
            @PathVariable String id,
            @RequestBody JsonNode payload) {
        return handle(authorization, () -> ok(scimService.patchUser(id, payload)));
    }

    @Operation(summary = "SCIM 사용자 삭제(비활성화)")
    @DeleteMapping("/Users/{id}")
    public ResponseEntity<JsonNode> deleteUser(
            @RequestHeader(value = "Authorization", required = false) String authorization,
            @PathVariable String id) {
        return handle(
                authorization,
                () -> {
                    scimService.deleteUser(id);
                    return ResponseEntity.noContent().build();
                });
    }

    @Operation(summary = "SCIM 그룹(역할) 목록")
    @GetMapping("/Groups")
    public ResponseEntity<JsonNode> listGroups(
            @RequestHeader(value = "Authorization", required = false) String authorization) {
        return handle(authorization, () -> ok(scimService.listGroups()));
    }

    @Operation(summary = "SCIM 그룹(역할) 조회")
    @GetMapping("/Groups/{id}")
    public ResponseEntity<JsonNode> getGroup(
            @RequestHeader(value = "Authorization", required = false) String authorization,
            @PathVariable String id) {
        return handle(authorization, () -> ok(scimService.getGroup(id)));
    }

    @Operation(summary = "SCIM 그룹 구성원 변경")
    @PatchMapping("/Groups/{id}")
    public ResponseEntity<JsonNode> patchGroup(
            @RequestHeader(value = "Authorization", required = false) String authorization,
            @PathVariable String id,
            @RequestBody JsonNode payload) {
        return handle(authorization, () -> ok(scimService.patchGroup(id, payload)));
    }

    private ResponseEntity<JsonNode> handle(
            String authorization, java.util.function.Supplier<ResponseEntity<JsonNode>> action) {
        try {
            scimService.authenticate(authorization);
            return action.get();
        } catch (ScimException e) {
            ObjectNode body = objectMapper.createObjectNode();
            body.putArray("schemas").add("urn:ietf:params:scim:api:messages:2.0:Error");
            if (e.scimType() != null) {
                body.put("scimType", e.scimType());
            }
            body.put("detail", e.getMessage());
            body.put("status", String.valueOf(e.status()));
            return ResponseEntity.status(e.status()).contentType(SCIM_JSON).body(body);
        }
    }

    private static ResponseEntity<JsonNode> ok(JsonNode body) {
        return ResponseEntity.ok().contentType(SCIM_JSON).body(body);
    }
}
