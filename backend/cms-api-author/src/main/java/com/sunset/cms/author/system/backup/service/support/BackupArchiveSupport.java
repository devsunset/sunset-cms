package com.sunset.cms.author.system.backup.service.support;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.SerializationFeature;
import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.fasterxml.jackson.datatype.jsr310.JavaTimeModule;
import com.sunset.cms.common.exception.BusinessException;
import com.sunset.cms.common.exception.ErrorCode;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.HexFormat;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeMap;
import java.util.zip.GZIPInputStream;
import java.util.zip.GZIPOutputStream;
import org.springframework.stereotype.Component;

/**
 * 백업 파일 형식(sunset-cms-backup v1) 생성·파싱·검증.
 *
 * <p>파일은 gzip 압축 JSON이며, 본문(contents+assets)의 정규화 체크섬(SHA-256)을
 * 함께 담아 손상·변조를 복원 전에 잡는다. 자산 파일 본체는 담지 않고 메타데이터만
 * 담으므로, 복원해도 스토리지 오브젝트는 별도로 있어야 한다.</p>
 */
@Component
public class BackupArchiveSupport {

    public static final String FORMAT = "sunset-cms-backup";
    public static final int FORMAT_VERSION = 1;
    public static final int MAX_CONTENTS = 50_000;
    public static final int MAX_REVISIONS = 200_000;
    public static final int MAX_ASSETS = 100_000;
    /** 압축 해제 후 상한. 이를 넘는 백업은 나눠서 보관해야 한다. */
    public static final int MAX_DECOMPRESSED_BYTES = 64 * 1024 * 1024;
    private static final int MAX_REPORTED_ERRORS = 50;

    private static final Set<String> SERVICE_STATUSES = Set.of("UNPUBLISHED", "PUBLISHED", "ARCHIVED");
    private static final Set<String> WORKFLOW_STATUSES = Set.of(
            "DRAFT", "EDITING_IN_PROGRESS", "PENDING_APPROVAL", "REJECTED",
            "SCHEDULED", "MERGED", "SUPERSEDED", "CANCELLED");
    private static final Set<String> ASSET_APPROVAL_STATUSES =
            Set.of("PENDING", "SUBMITTED", "APPROVED", "REJECTED");
    private static final Set<String> ASSET_PROCESSING_STATES =
            Set.of("PROCESSED", "PROCESSING", "FAILED");

    private final ObjectMapper objectMapper;

    public BackupArchiveSupport() {
        this.objectMapper = createObjectMapper();
    }

    public static ObjectMapper createObjectMapper() {
        ObjectMapper mapper = new ObjectMapper();
        mapper.registerModule(new JavaTimeModule());
        mapper.disable(SerializationFeature.WRITE_DATES_AS_TIMESTAMPS);
        return mapper;
    }

    public ObjectMapper objectMapper() {
        return objectMapper;
    }

    /** 생성된 백업 파일 바이트와 메타 정보. */
    public record BuiltBackup(byte[] bytes, String checksumSha256, int contentCount,
                              int revisionCount, int assetCount) {
    }

    /** 파싱·검증 결과. errors가 비어 있어야 복원할 수 있다. */
    public record ParsedBackup(
            String fileName,
            String exportedAt,
            String exportedBy,
            int formatVersion,
            boolean checksumValid,
            String checksumSha256,
            List<JsonNode> contents,
            List<JsonNode> assets,
            int revisionCount,
            List<String> warnings,
            List<String> errors) {

        public boolean valid() {
            return errors.isEmpty();
        }
    }

    public BuiltBackup build(ArrayNode contents, ArrayNode assets, String exportedBy,
                             boolean includeAssets, boolean includeTrashedContents) {
        int revisionCount = 0;
        for (JsonNode content : contents) {
            JsonNode revisions = content.get("revisions");
            if (revisions != null && revisions.isArray()) {
                revisionCount += revisions.size();
            }
        }
        ObjectNode payload = objectMapper.createObjectNode();
        payload.set("contents", contents);
        payload.set("assets", assets);
        String checksum = checksum(payload);

        ObjectNode root = objectMapper.createObjectNode();
        root.put("format", FORMAT);
        root.put("formatVersion", FORMAT_VERSION);
        root.put("exportedAt", LocalDateTime.now().toString());
        root.put("exportedBy", exportedBy);
        root.put("includesAssets", includeAssets);
        root.put("includesTrashedContents", includeTrashedContents);
        ObjectNode counts = root.putObject("counts");
        counts.put("contents", contents.size());
        counts.put("revisions", revisionCount);
        counts.put("assets", assets.size());
        root.put("checksumSha256", checksum);
        root.set("contents", contents);
        root.set("assets", assets);
        try {
            byte[] json = objectMapper.writeValueAsBytes(root);
            if (json.length > MAX_DECOMPRESSED_BYTES) {
                throw new BusinessException(ErrorCode.BACKUP_FILE_INVALID,
                        "백업 데이터가 너무 큽니다(" + (json.length / (1024 * 1024)) + "MB). "
                                + "자산 메타데이터를 제외하거나 데이터를 나눠 백업하세요.");
            }
            return new BuiltBackup(gzip(json), checksum, contents.size(), revisionCount, assets.size());
        } catch (JsonProcessingException e) {
            throw new BusinessException(ErrorCode.INTERNAL_ERROR, "백업 파일을 만들지 못했습니다.", e);
        }
    }

    /**
     * 업로드 파일을 파싱하고 구조·체크섬을 검증한다.
     * 형식이 아예 다르면 예외를 던지고, 항목 단위 문제는 errors로 모아 반환한다.
     */
    public ParsedBackup parse(byte[] uploaded, String fileName) {
        if (uploaded == null || uploaded.length == 0) {
            throw new BusinessException(ErrorCode.BACKUP_FILE_INVALID, "백업 파일이 비어 있습니다.");
        }
        byte[] json = isGzip(uploaded) ? gunzip(uploaded) : uploaded;
        if (json.length > MAX_DECOMPRESSED_BYTES) {
            throw new BusinessException(ErrorCode.BACKUP_FILE_INVALID,
                    "백업 파일이 너무 큽니다. 압축 해제 후 64MB 이하 파일만 복원할 수 있습니다.");
        }
        JsonNode root;
        try {
            root = objectMapper.readTree(json);
        } catch (IOException e) {
            throw new BusinessException(ErrorCode.BACKUP_FILE_INVALID,
                    "백업 파일을 읽을 수 없습니다. SUNSET CMS 백업 파일(.json.gz)인지 확인하세요.", e);
        }
        if (root == null || !root.isObject() || !FORMAT.equals(text(root, "format"))) {
            throw new BusinessException(ErrorCode.BACKUP_FILE_INVALID,
                    "SUNSET CMS 백업 파일이 아닙니다. 백업·복원 화면에서 내보낸 파일을 선택하세요.");
        }
        List<String> errors = new ArrayList<>();
        List<String> warnings = new ArrayList<>();
        int formatVersion = root.path("formatVersion").asInt(-1);
        if (formatVersion != FORMAT_VERSION) {
            errors.add("지원하지 않는 백업 형식 버전입니다: " + formatVersion
                    + " (지원: " + FORMAT_VERSION + ")");
        }
        List<JsonNode> contents = arrayItems(root.get("contents"));
        List<JsonNode> assets = arrayItems(root.get("assets"));
        if (root.get("contents") == null || !root.get("contents").isArray()) {
            errors.add("contents 배열이 없습니다.");
        }
        if (contents.size() > MAX_CONTENTS) {
            errors.add("콘텐츠가 너무 많습니다: " + contents.size() + "건 (최대 " + MAX_CONTENTS + "건)");
        }
        if (assets.size() > MAX_ASSETS) {
            errors.add("자산이 너무 많습니다: " + assets.size() + "건 (최대 " + MAX_ASSETS + "건)");
        }

        ObjectNode payload = objectMapper.createObjectNode();
        payload.set("contents", root.get("contents") != null ? root.get("contents") : objectMapper.createArrayNode());
        payload.set("assets", root.get("assets") != null ? root.get("assets") : objectMapper.createArrayNode());
        String actualChecksum = checksum(payload);
        String declaredChecksum = text(root, "checksumSha256");
        boolean checksumValid = declaredChecksum != null
                && MessageDigest.isEqual(
                        declaredChecksum.getBytes(StandardCharsets.UTF_8),
                        actualChecksum.getBytes(StandardCharsets.UTF_8));
        if (!checksumValid) {
            errors.add("체크섬이 일치하지 않습니다. 파일이 손상됐거나 변조됐을 수 있어 복원할 수 없습니다.");
        }

        int revisionCount = validateContents(contents, errors);
        if (revisionCount > MAX_REVISIONS) {
            errors.add("리비전이 너무 많습니다: " + revisionCount + "건 (최대 " + MAX_REVISIONS + "건)");
        }
        validateAssets(assets, errors);

        JsonNode counts = root.get("counts");
        if (counts != null && counts.isObject()) {
            if (counts.path("contents").asInt(contents.size()) != contents.size()
                    || counts.path("assets").asInt(assets.size()) != assets.size()) {
                warnings.add("파일에 적힌 건수와 실제 항목 수가 다릅니다. 실제 항목 기준으로 복원합니다.");
            }
        }
        if (!assets.isEmpty()) {
            warnings.add("자산은 메타데이터만 복원됩니다. 파일 본체는 스토리지에 그대로 있어야 합니다.");
        }
        return new ParsedBackup(
                fileName,
                text(root, "exportedAt"),
                text(root, "exportedBy"),
                formatVersion,
                checksumValid,
                actualChecksum,
                contents,
                assets,
                revisionCount,
                warnings,
                capErrors(errors));
    }

    private int validateContents(List<JsonNode> contents, List<String> errors) {
        Set<Long> contentIds = new java.util.HashSet<>();
        Set<Long> revisionIds = new java.util.HashSet<>();
        int revisionCount = 0;
        for (JsonNode content : contents) {
            Long id = longOrNull(content, "id");
            String label = "콘텐츠 " + (id != null ? id : "(ID 없음)");
            if (id == null || id <= 0) {
                errors.add(label + ": id가 올바르지 않습니다.");
                continue;
            }
            if (!contentIds.add(id)) {
                errors.add(label + ": 파일 안에 같은 id가 중복됩니다.");
            }
            validateTitleSlugMetadata(content, label, errors);
            String serviceStatus = text(content, "serviceStatus");
            if (serviceStatus == null || !SERVICE_STATUSES.contains(serviceStatus)) {
                errors.add(label + ": serviceStatus가 올바르지 않습니다: " + serviceStatus);
            }
            JsonNode revisions = content.get("revisions");
            if (revisions == null || revisions.isNull()) {
                continue;
            }
            if (!revisions.isArray()) {
                errors.add(label + ": revisions가 배열이 아닙니다.");
                continue;
            }
            Set<Integer> versions = new java.util.HashSet<>();
            for (JsonNode revision : revisions) {
                revisionCount++;
                Long revisionId = longOrNull(revision, "id");
                String revisionLabel = label + " 리비전 " + (revisionId != null ? revisionId : "(ID 없음)");
                if (revisionId == null || revisionId <= 0) {
                    errors.add(revisionLabel + ": id가 올바르지 않습니다.");
                    continue;
                }
                if (!revisionIds.add(revisionId)) {
                    errors.add(revisionLabel + ": 파일 안에 같은 리비전 id가 중복됩니다.");
                }
                Integer version = intOrNull(revision, "version");
                if (version == null || version <= 0) {
                    errors.add(revisionLabel + ": version이 올바르지 않습니다.");
                } else if (!versions.add(version)) {
                    errors.add(revisionLabel + ": 같은 콘텐츠 안에 version " + version + "이 중복됩니다.");
                }
                validateTitleSlugMetadata(revision, revisionLabel, errors);
                String workflow = text(revision, "workflowStatus");
                if (workflow == null || !WORKFLOW_STATUSES.contains(workflow)) {
                    errors.add(revisionLabel + ": workflowStatus가 올바르지 않습니다: " + workflow);
                }
            }
        }
        return revisionCount;
    }

    private void validateTitleSlugMetadata(JsonNode node, String label, List<String> errors) {
        String title = text(node, "title");
        if (title == null || title.isBlank()) {
            errors.add(label + ": 제목이 비어 있습니다.");
        } else if (title.length() > 255) {
            errors.add(label + ": 제목이 255자를 넘습니다.");
        }
        String slug = text(node, "slug");
        if (slug != null && slug.length() > 1024) {
            errors.add(label + ": 슬러그가 1024자를 넘습니다.");
        }
        JsonNode metadata = node.get("metadata");
        if (metadata != null && !metadata.isNull() && !metadata.isObject()) {
            errors.add(label + ": metadata가 객체가 아닙니다.");
        }
    }

    private void validateAssets(List<JsonNode> assets, List<String> errors) {
        Set<Long> assetIds = new java.util.HashSet<>();
        Set<String> fileKeys = new java.util.HashSet<>();
        for (JsonNode asset : assets) {
            Long id = longOrNull(asset, "id");
            String label = "자산 " + (id != null ? id : "(ID 없음)");
            if (id == null || id <= 0) {
                errors.add(label + ": id가 올바르지 않습니다.");
                continue;
            }
            if (!assetIds.add(id)) {
                errors.add(label + ": 파일 안에 같은 id가 중복됩니다.");
            }
            String fileKey = text(asset, "fileKey");
            if (fileKey == null || fileKey.isBlank()) {
                errors.add(label + ": fileKey가 비어 있습니다.");
            } else if (!fileKeys.add(fileKey)) {
                errors.add(label + ": 파일 안에 같은 fileKey가 중복됩니다.");
            }
            for (String field : List.of("originalName", "title", "mimeType")) {
                String value = text(asset, field);
                if (value == null || value.isBlank()) {
                    errors.add(label + ": " + field + "가 비어 있습니다.");
                }
            }
            Long fileSize = longOrNull(asset, "fileSize");
            if (fileSize == null || fileSize <= 0) {
                errors.add(label + ": fileSize가 올바르지 않습니다.");
            }
            String approval = text(asset, "approvalStatus");
            if (approval != null && !ASSET_APPROVAL_STATUSES.contains(approval)) {
                errors.add(label + ": approvalStatus가 올바르지 않습니다: " + approval);
            }
            String processing = text(asset, "processingState");
            if (processing != null && !ASSET_PROCESSING_STATES.contains(processing)) {
                errors.add(label + ": processingState가 올바르지 않습니다: " + processing);
            }
        }
    }

    private List<String> capErrors(List<String> errors) {
        if (errors.size() <= MAX_REPORTED_ERRORS) {
            return errors;
        }
        List<String> capped = new ArrayList<>(errors.subList(0, MAX_REPORTED_ERRORS));
        capped.add("외 " + (errors.size() - MAX_REPORTED_ERRORS) + "건의 오류가 더 있습니다.");
        return capped;
    }

    /** 본문 정규화 체크섬. 키 순서·숫자 표기 차이에 영향받지 않는다. */
    public String checksum(JsonNode payload) {
        StringBuilder canonical = new StringBuilder();
        writeCanonical(payload, canonical);
        try {
            byte[] digest = MessageDigest.getInstance("SHA-256")
                    .digest(canonical.toString().getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(digest);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("SHA-256을 사용할 수 없습니다.", e);
        }
    }

    private void writeCanonical(JsonNode node, StringBuilder out) {
        if (node == null || node.isNull()) {
            out.append("null");
            return;
        }
        if (node.isObject()) {
            Map<String, JsonNode> sorted = new TreeMap<>();
            node.properties().forEach(field -> sorted.put(field.getKey(), field.getValue()));
            out.append('{');
            boolean first = true;
            for (Map.Entry<String, JsonNode> field : sorted.entrySet()) {
                if (!first) {
                    out.append(',');
                }
                first = false;
                out.append(quote(field.getKey())).append(':');
                writeCanonical(field.getValue(), out);
            }
            out.append('}');
            return;
        }
        if (node.isArray()) {
            out.append('[');
            boolean first = true;
            for (JsonNode item : node) {
                if (!first) {
                    out.append(',');
                }
                first = false;
                writeCanonical(item, out);
            }
            out.append(']');
            return;
        }
        if (node.isNumber()) {
            BigDecimal value = node.decimalValue().stripTrailingZeros();
            out.append(value.signum() == 0 ? "0" : value.toPlainString());
            return;
        }
        if (node.isBoolean()) {
            out.append(node.booleanValue());
            return;
        }
        out.append(quote(node.asText()));
    }

    private String quote(String value) {
        try {
            return objectMapper.writeValueAsString(value);
        } catch (JsonProcessingException e) {
            throw new IllegalStateException("문자열을 직렬화하지 못했습니다.", e);
        }
    }

    private static boolean isGzip(byte[] bytes) {
        return bytes.length >= 2 && (bytes[0] & 0xFF) == 0x1F && (bytes[1] & 0xFF) == 0x8B;
    }

    private static byte[] gzip(byte[] json) {
        try {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            try (GZIPOutputStream gzip = new GZIPOutputStream(out)) {
                gzip.write(json);
            }
            return out.toByteArray();
        } catch (IOException e) {
            throw new BusinessException(ErrorCode.INTERNAL_ERROR, "백업 파일을 압축하지 못했습니다.", e);
        }
    }

    private static byte[] gunzip(byte[] uploaded) {
        try (GZIPInputStream gzip = new GZIPInputStream(new ByteArrayInputStream(uploaded))) {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] buffer = new byte[8192];
            int read;
            while ((read = gzip.read(buffer)) >= 0) {
                out.write(buffer, 0, read);
                if (out.size() > MAX_DECOMPRESSED_BYTES) {
                    throw new BusinessException(ErrorCode.BACKUP_FILE_INVALID,
                            "백업 파일이 너무 큽니다. 압축 해제 후 64MB 이하 파일만 복원할 수 있습니다.");
                }
            }
            return out.toByteArray();
        } catch (BusinessException e) {
            throw e;
        } catch (IOException e) {
            throw new BusinessException(ErrorCode.BACKUP_FILE_INVALID,
                    "백업 파일 압축을 풀 수 없습니다. 파일이 손상됐는지 확인하세요.", e);
        }
    }

    private static List<JsonNode> arrayItems(JsonNode node) {
        if (node == null || !node.isArray()) {
            return List.of();
        }
        List<JsonNode> items = new ArrayList<>(node.size());
        node.forEach(items::add);
        return items;
    }

    public static String text(JsonNode node, String field) {
        JsonNode value = node != null ? node.get(field) : null;
        return value != null && value.isTextual() ? value.asText() : null;
    }

    public static Long longOrNull(JsonNode node, String field) {
        JsonNode value = node != null ? node.get(field) : null;
        return value != null && value.isNumber() ? value.longValue() : null;
    }

    public static Integer intOrNull(JsonNode node, String field) {
        JsonNode value = node != null ? node.get(field) : null;
        return value != null && value.isNumber() ? value.intValue() : null;
    }
}
