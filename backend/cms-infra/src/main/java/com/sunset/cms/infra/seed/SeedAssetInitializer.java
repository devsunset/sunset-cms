package com.sunset.cms.infra.seed;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.sunset.cms.infra.storage.ObjectStorage;
import java.io.InputStream;
import java.security.MessageDigest;
import java.util.HexFormat;
import java.util.HashMap;
import java.util.Iterator;
import java.util.List;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.annotation.Order;
import org.springframework.core.io.ClassPathResource;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

// 시드 자산 등록(DB 쓰기·스토리지 업로드)은 author에서만 실행한다. publish·worker는
// cms.seed.assets.enabled=false라 빈 자체가 생성되지 않는다(동시 기동 UNIQUE 충돌 방지).
/**
 * 기본 콘텐츠 시드 자산(DAM) 등록 로더.
 *
 * <p>V1 시드의 기본 페이지·배너·팝업·작성자 프로필은 자체 제작 이미지/동영상/문서를
 * DAM 자산으로 참조한다(IMAGE 블록은 {@code webStorageUuid}/{@code webPublishResource},
 * 갤러리·동영상·파일 블록과 OG 이미지는 {@code /assets/{storageUuid}/{파일명}}).
 * 그러나 {@code cms_asset.uploaded_by}가 {@code cms_user} FK라서, 알려진 비밀번호를
 * 가진 시드 계정을 심지 않는 정책상 SQL만으로는 자산 행을 등록할 수 없다
 * (사용자를 심으면 최초 관리자 부트스트랩이 막힌다).
 *
 * <p>그래서 기동 시 이 로더가 {@code seed-assets/manifest.json}을 읽어
 * (1) 자산 행과 승인 버전 스냅샷을 등록하고, (2) 파일 실체를 오브젝트 스토리지에
 * 올리고, (3) 게시물 metadata의 {@code webAssetId}/{@code mobileAssetId}를 실제
 * 자산 ID로 채운다. 전부 멱등이라 재기동해도 중복 등록하지 않으며, 실패해도
 * 기동을 막지 않고 경고 로그만 남긴다(다음 기동에서 다시 시도한다).
 *
 * <p>최초 관리자 부트스트랩({@code BootstrapAdminInitializer}, {@code @Order(100)})
 * 뒤에 실행되도록 {@code @Order(200)}을 둔다. 사용자가 아직 없으면 파일 업로드만
 * 하고 행 등록은 다음 기동으로 미룬다.
 */
@Component
@ConditionalOnProperty(name = "cms.seed.assets.enabled", havingValue = "true")
@Order(200)
public class SeedAssetInitializer implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(SeedAssetInitializer.class);
    private static final String MANIFEST_PATH = "seed-assets/manifest.json";
    private static final String RESOURCE_PREFIX = "seed-assets/";

    private final JdbcTemplate jdbcTemplate;
    private final ObjectStorage objectStorage;
    private final ObjectMapper objectMapper;
    private final boolean enabled;

    public SeedAssetInitializer(
            JdbcTemplate jdbcTemplate,
            ObjectStorage objectStorage,
            ObjectMapper objectMapper,
            @Value("${cms.seed.assets.enabled:false}") boolean enabled) {
        this.jdbcTemplate = jdbcTemplate;
        this.objectStorage = objectStorage;
        this.objectMapper = objectMapper;
        this.enabled = enabled;
    }

    @Override
    public void run(ApplicationArguments args) {
        if (!enabled) {
            return;
        }
        try {
            initialize();
        } catch (Exception e) {
            // 시드 자산 등록 실패로 기동을 막지 않는다. 다음 기동에서 재시도한다.
            log.warn("기본 콘텐츠 시드 자산 등록을 완료하지 못했습니다. 다음 기동에서 다시 시도합니다.", e);
        }
    }

    private void initialize() throws Exception {
        JsonNode manifest;
        try (InputStream in = new ClassPathResource(MANIFEST_PATH).getInputStream()) {
            manifest = objectMapper.readTree(in);
        }
        String groupCode = manifest.path("assetGroupCode").asText("ALPHA");
        Long groupId = queryLong(
                "SELECT i.id FROM cms_common_code_item i "
                        + "JOIN cms_common_code_group g ON g.id = i.group_id "
                        + "WHERE g.group_key = 'ASSET_TENANT_GROUP' AND i.code = ?",
                groupCode);
        if (groupId == null) {
            log.warn("자산 테넌트 그룹({})을 찾지 못해 시드 자산 등록을 건너뜁니다.", groupCode);
            return;
        }
        String uploadedBy = findUploadedBy();
        Map<String, Long> assetIdByStorageUuid = new HashMap<>();
        int registered = 0;
        int uploaded = 0;
        for (JsonNode asset : manifest.path("assets")) {
            try {
                String storageUuid = asset.path("storageUuid").asText();
                String fileName = asset.path("fileName").asText();
                String fileKey = groupCode + "/" + storageUuid + "/v1/" + fileName;
                if (uploadedBy != null) {
                    Long assetId = ensureAssetRow(asset, groupId, groupCode, fileKey, uploadedBy);
                    if (assetId != null) {
                        assetIdByStorageUuid.put(storageUuid, assetId);
                        registered++;
                    }
                }
                if (ensureStoredObject(asset, fileKey)) {
                    uploaded++;
                }
            } catch (Exception e) {
                log.warn("시드 자산 처리 실패: {}", asset.path("resourcePath").asText(), e);
            }
        }
        if (uploadedBy == null) {
            log.info("아직 사용자가 없어 시드 자산 파일만 스토리지에 올렸습니다. "
                    + "최초 관리자 생성 뒤 재기동하면 자산 행이 등록됩니다.");
            return;
        }
        int patched = patchContentAssetIds(assetIdByStorageUuid);
        log.info("기본 콘텐츠 시드 자산 준비 완료: 자산 {}건, 신규 업로드 {}건, 게시물 metadata 보정 {}건",
                registered, uploaded, patched);
    }

    /** 최초 SUPER_ADMIN을 우선하고, 없으면 가장 오래된 사용자를 쓴다. */
    private String findUploadedBy() {
        List<String> admins = jdbcTemplate.queryForList(
                "SELECT userid FROM cms_user WHERE role_id = 'SUPER_ADMIN' "
                        + "ORDER BY created_at ASC, userid ASC LIMIT 1",
                String.class);
        if (!admins.isEmpty()) {
            return admins.get(0);
        }
        List<String> users = jdbcTemplate.queryForList(
                "SELECT userid FROM cms_user ORDER BY created_at ASC, userid ASC LIMIT 1",
                String.class);
        return users.isEmpty() ? null : users.get(0);
    }

    private Long ensureAssetRow(
            JsonNode asset, Long groupId, String groupCode, String fileKey, String uploadedBy) {
        String storageUuid = asset.path("storageUuid").asText();
        Long existing = queryLong(
                "SELECT id FROM cms_asset WHERE deleted = FALSE AND file_key LIKE ? "
                        + "ORDER BY updated_at DESC, id DESC LIMIT 1",
                "%/" + storageUuid + "/%");
        if (existing != null) {
            // 브랜드 자산이 갱신되면 기존 설치에도 새 파일이 반영되도록
            // 시드 행의 크기·체크섬을 manifest 기준으로 맞춘다.
            jdbcTemplate.update(
                    "UPDATE cms_asset SET file_size = ?, checksum_sha256 = ?, updated_at = NOW() "
                            + "WHERE id = ? AND checksum_sha256 IS DISTINCT FROM ?",
                    asset.path("fileSize").asLong(),
                    asset.path("checksumSha256").asText(null),
                    existing,
                    asset.path("checksumSha256").asText(null));
            return existing;
        }
        Long categoryId = queryLong(
                "SELECT id FROM cms_asset_category WHERE code = ?",
                asset.path("categoryCode").asText());
        String title = asset.path("title").asText();
        String altText = asset.path("altText").asText(title);
        String mimeType = asset.path("mimeType").asText("application/octet-stream");
        long fileSize = asset.path("fileSize").asLong();
        Integer width = asset.hasNonNull("width") ? asset.path("width").asInt() : null;
        Integer height = asset.hasNonNull("height") ? asset.path("height").asInt() : null;
        String checksum = asset.path("checksumSha256").asText(null);
        String customMetadata = "{\"seed\": true, \"storageUuid\": \"" + storageUuid + "\"}";
        Long assetId = jdbcTemplate.queryForObject(
                "INSERT INTO cms_asset (group_id, category_id, file_key, original_name, title, "
                        + "description, mime_type, file_size, width, height, tags, alt_text, "
                        + "checksum_sha256, approval_status, processing_state, current_version_no, "
                        + "last_modified_by, custom_metadata, uploaded_by) VALUES "
                        + "(?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ARRAY['기본 콘텐츠', 'sunset'], ?, ?, "
                        + "'APPROVED', 'PROCESSED', 1, ?, ?::jsonb, ?) RETURNING id",
                Long.class,
                groupId,
                categoryId,
                fileKey,
                asset.path("fileName").asText(),
                title,
                "기본 콘텐츠에 쓰이는 자체 제작 자산입니다. 저작자 sunset.",
                mimeType,
                fileSize,
                width,
                height,
                altText,
                checksum,
                uploadedBy,
                customMetadata,
                uploadedBy);
        jdbcTemplate.update(
                "INSERT INTO cms_asset_version (asset_id, version_no, file_key, original_name, "
                        + "title, description, mime_type, file_size, width, height, tags, alt_text, "
                        + "checksum_sha256, approval_status, processing_state, custom_metadata, "
                        + "comment, created_by) VALUES "
                        + "(?, 1, ?, ?, ?, ?, ?, ?, ?, ?, ARRAY['기본 콘텐츠', 'sunset'], ?, ?, "
                        + "'APPROVED', 'PROCESSED', ?::jsonb, '기본 콘텐츠 시드 자산', ?)",
                assetId,
                fileKey,
                asset.path("fileName").asText(),
                title,
                "기본 콘텐츠에 쓰이는 자체 제작 자산입니다. 저작자 sunset.",
                mimeType,
                fileSize,
                width,
                height,
                altText,
                checksum,
                customMetadata,
                uploadedBy);
        return assetId;
    }

    /**
     * classpath 파일이 스토리지 실체와 다르면(없거나 체크섬 불일치) 다시 올린다.
     * 브랜드 자산 갱신이 기존 설치에도 반영되게 하기 위함이다. 새로 올렸으면 true.
     */
    private boolean ensureStoredObject(JsonNode asset, String fileKey) throws Exception {
        String resourcePath = asset.path("resourcePath").asText();
        byte[] bytes;
        try (InputStream in =
                new ClassPathResource(RESOURCE_PREFIX + resourcePath).getInputStream()) {
            bytes = in.readAllBytes();
        }
        if (objectStorage.objectExists(fileKey)) {
            String storedChecksum = HexFormat.of().formatHex(
                    MessageDigest.getInstance("SHA-256")
                            .digest(objectStorage.getObjectBytes(fileKey)));
            String resourceChecksum = HexFormat.of().formatHex(
                    MessageDigest.getInstance("SHA-256").digest(bytes));
            if (storedChecksum.equals(resourceChecksum)) {
                return false;
            }
        }
        objectStorage.putObject(
                fileKey, bytes, asset.path("mimeType").asText("application/octet-stream"));
        return true;
    }

    /**
     * 게시물/리비전 metadata에서 시드 storageUuid를 참조하는 IMAGE 블록의
     * webAssetId/mobileAssetId를 실제 자산 ID로 채운다(편집기 미리보기용).
     */
    private int patchContentAssetIds(Map<String, Long> assetIdByStorageUuid) throws Exception {
        if (assetIdByStorageUuid.isEmpty()) {
            return 0;
        }
        int patched = 0;
        for (String table : List.of("cms_content", "cms_content_revision")) {
            List<Map<String, Object>> rows = jdbcTemplate.queryForList(
                    "SELECT id, metadata::text AS metadata FROM " + table
                            + " WHERE metadata::text LIKE '%StorageUuid%'");
            for (Map<String, Object> row : rows) {
                JsonNode root = objectMapper.readTree((String) row.get("metadata"));
                if (patchAssetIds(root, assetIdByStorageUuid)) {
                    jdbcTemplate.update(
                            "UPDATE " + table + " SET metadata = ?::jsonb WHERE id = ?",
                            objectMapper.writeValueAsString(root),
                            row.get("id"));
                    patched++;
                }
            }
        }
        return patched;
    }

    /** 트리를 재귀 순회하며 storageUuid와 짝인 assetId를 채운다. 변경이 있으면 true. */
    static boolean patchAssetIds(JsonNode node, Map<String, Long> assetIdByStorageUuid) {
        boolean changed = false;
        if (node.isObject()) {
            ObjectNode obj = (ObjectNode) node;
            for (String side : List.of("web", "mobile")) {
                JsonNode uuidNode = obj.get(side + "StorageUuid");
                if (uuidNode != null && uuidNode.isTextual()) {
                    Long assetId = assetIdByStorageUuid.get(uuidNode.asText());
                    JsonNode current = obj.get(side + "AssetId");
                    if (assetId != null
                            && (current == null || current.isNull()
                                    || current.asLong() != assetId)) {
                        obj.put(side + "AssetId", assetId);
                        changed = true;
                    }
                }
            }
            Iterator<JsonNode> children = obj.elements();
            while (children.hasNext()) {
                changed |= patchAssetIds(children.next(), assetIdByStorageUuid);
            }
        } else if (node.isArray()) {
            for (JsonNode child : node) {
                changed |= patchAssetIds(child, assetIdByStorageUuid);
            }
        }
        return changed;
    }

    private Long queryLong(String sql, Object... args) {
        List<Long> rows = jdbcTemplate.queryForList(sql, Long.class, args);
        return rows.isEmpty() ? null : rows.get(0);
    }
}
