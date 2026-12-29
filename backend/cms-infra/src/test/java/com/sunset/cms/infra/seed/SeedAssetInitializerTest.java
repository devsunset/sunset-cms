package com.sunset.cms.infra.seed;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.Map;
import org.junit.jupiter.api.Test;

class SeedAssetInitializerTest {

    private final ObjectMapper objectMapper = new ObjectMapper();

    @Test
    void patchesWebAndMobileAssetIdsByStorageUuid() throws Exception {
        JsonNode root = objectMapper.readTree(
                """
                {"blocks": [
                  {"id": "b1", "type": "IMAGE", "data": {
                    "webSrc": "", "webAssetId": null,
                    "webStorageUuid": "938abf79297fd975ae8bc0d0c576b58e",
                    "webPublishResource": "hero-sunset.svg",
                    "mobileSrc": "", "mobileAssetId": null,
                    "mobileStorageUuid": "c1d6a47308443d11bc8dc1bd4503404c",
                    "mobilePublishResource": "hero-sunset-mobile.svg"}},
                  {"id": "b2", "type": "LAYOUT_ROW", "data": {"columns": {"left": [
                    {"id": "b3", "type": "IMAGE", "data": {
                      "webAssetId": 7,
                      "webStorageUuid": "938abf79297fd975ae8bc0d0c576b58e"}}]}}}
                ]}
                """);
        Map<String, Long> ids = Map.of(
                "938abf79297fd975ae8bc0d0c576b58e", 42L,
                "c1d6a47308443d11bc8dc1bd4503404c", 43L);

        assertTrue(SeedAssetInitializer.patchAssetIds(root, ids));

        JsonNode image = root.path("blocks").get(0).path("data");
        assertEquals(42L, image.path("webAssetId").asLong());
        assertEquals(43L, image.path("mobileAssetId").asLong());
        JsonNode nested = root.path("blocks").get(1).path("data")
                .path("columns").path("left").get(0).path("data");
        assertEquals(42L, nested.path("webAssetId").asLong());
    }

    @Test
    void leavesUnknownStorageUuidUntouchedAndIsIdempotent() throws Exception {
        JsonNode root = objectMapper.readTree(
                """
                {"blocks": [{"id": "b1", "type": "IMAGE", "data": {
                  "webAssetId": null,
                  "webStorageUuid": "00000000000000000000000000000000"}}]}
                """);
        Map<String, Long> ids = Map.of("938abf79297fd975ae8bc0d0c576b58e", 42L);

        assertFalse(SeedAssetInitializer.patchAssetIds(root, ids));
        assertTrue(root.path("blocks").get(0).path("data").path("webAssetId").isNull());

        JsonNode known = objectMapper.readTree(
                """
                {"webAssetId": 42, "webStorageUuid": "938abf79297fd975ae8bc0d0c576b58e"}
                """);
        assertFalse(SeedAssetInitializer.patchAssetIds(known, ids));
    }
}
