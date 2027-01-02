package com.sunset.cms.author.system.backup.service.support;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.JsonNode;
import com.sunset.cms.author.system.backup.dto.request.BackupAssetWriteRequest;
import com.sunset.cms.author.system.backup.dto.request.BackupContentWriteRequest;
import com.sunset.cms.author.system.backup.dto.request.BackupRevisionWriteRequest;
import com.sunset.cms.author.system.backup.dto.response.BackupAssetKeyInternalResponse;
import com.sunset.cms.author.system.backup.dto.response.BackupContentKeyInternalResponse;
import com.sunset.cms.author.system.backup.dto.response.BackupIssueResponse;
import com.sunset.cms.author.system.backup.dto.response.BackupPlanResponse;
import com.sunset.cms.author.system.backup.dto.response.BackupRevisionInternalResponse;
import com.sunset.cms.author.system.backup.service.support.BackupArchiveSupport.ParsedBackup;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.OffsetDateTime;
import java.time.format.DateTimeParseException;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.springframework.stereotype.Component;

/**
 * 복원 계획 수립. 미리보기와 실제 복원이 같은 계획을 쓰며, 실제 복원은
 * 트랜잭션 안에서 최신 DB 상태로 다시 계획을 세운다.
 *
 * <p>병합 규칙: 콘텐츠·자산은 파일 ID를 유지해 생성하거나 갱신한다. 슬러그·fileKey가
 * 다른 행에 점유된 항목은 충돌로 건너뛰고, 사라진 참조(사이트 노드·유형·사용자 등)는
 * 비우거나 복원 실행자로 대체하며 경고로 알린다. 기존 리비전 이력은 삭제하지 않는다.</p>
 */
@Component
public class BackupRestorePlanner {

    public enum Mode {
        OVERWRITE,
        SKIP_EXISTING;

        public static Mode from(String raw) {
            if (raw == null || raw.isBlank()) {
                return OVERWRITE;
            }
            try {
                return Mode.valueOf(raw.trim().toUpperCase(java.util.Locale.ROOT));
            } catch (IllegalArgumentException e) {
                throw new com.sunset.cms.common.exception.BusinessException(
                        com.sunset.cms.common.exception.ErrorCode.INVALID_INPUT,
                        "복원 방식은 OVERWRITE 또는 SKIP_EXISTING이어야 합니다.");
            }
        }
    }

    /** 현재 DB의 키·참조 존재 여부 스냅샷. */
    public record Existence(
            List<BackupContentKeyInternalResponse> contentKeys,
            List<BackupAssetKeyInternalResponse> assetKeys,
            List<BackupRevisionInternalResponse> revisionKeys,
            Set<Long> siteNodeIds,
            Set<Long> contentTypeIds,
            Set<String> userIds,
            Set<Long> assetGroupIds,
            Set<Long> assetCategoryIds) {
    }

    public record RevisionAction(BackupRevisionWriteRequest request, boolean create) {
    }

    public record ContentAction(
            BackupContentWriteRequest request,
            boolean create,
            List<RevisionAction> revisions,
            Long activeRevisionId) {
    }

    public record AssetAction(BackupAssetWriteRequest request, boolean create) {
    }

    public record Plan(
            List<ContentAction> contents,
            List<AssetAction> assets,
            BackupPlanResponse counts,
            List<BackupIssueResponse> conflicts,
            List<String> warnings) {
    }

    private final BackupArchiveSupport archiveSupport;

    public BackupRestorePlanner(BackupArchiveSupport archiveSupport) {
        this.archiveSupport = archiveSupport;
    }

    public Plan plan(ParsedBackup parsed, Existence existence, Mode mode, String actorUserId) {
        List<BackupIssueResponse> conflicts = new ArrayList<>();
        List<String> warnings = new ArrayList<>(parsed.warnings());
        int[] counts = new int[9];

        Map<Long, BackupContentKeyInternalResponse> contentById = new HashMap<>();
        Map<String, Long> slugOwner = new HashMap<>();
        for (BackupContentKeyInternalResponse key : existence.contentKeys()) {
            contentById.put(key.id(), key);
            if (key.slug() != null && !Boolean.TRUE.equals(key.deleted())) {
                slugOwner.put(slugKey(key.siteNodeId(), key.slug()), key.id());
            }
        }
        Map<Long, BackupRevisionInternalResponse> revisionById = new HashMap<>();
        Map<String, Long> revisionIdByContentVersion = new HashMap<>();
        for (BackupRevisionInternalResponse revision : existence.revisionKeys()) {
            revisionById.put(revision.id(), revision);
            revisionIdByContentVersion.put(revision.contentId() + ":" + revision.version(), revision.id());
        }

        List<ContentAction> contentActions = new ArrayList<>();
        // 파일 안 항목끼리의 슬러그 점유도 미리 잡아 복원 중 유일 제약으로 전체가 실패하지 않게 한다.
        Map<String, Long> plannedSlugOwner = new HashMap<>(slugOwner);
        for (JsonNode content : parsed.contents()) {
            Long id = BackupArchiveSupport.longOrNull(content, "id");
            String title = BackupArchiveSupport.text(content, "title");
            if (id == null) {
                continue;
            }
            boolean exists = contentById.containsKey(id);
            if (exists && mode == Mode.SKIP_EXISTING) {
                counts[2]++;
                continue;
            }
            Long siteNodeId = BackupArchiveSupport.longOrNull(content, "siteNodeId");
            if (siteNodeId != null && !existence.siteNodeIds().contains(siteNodeId)) {
                warnings.add("콘텐츠 " + id + ": 사이트 노드 " + siteNodeId + "가 없어 연결을 비우고 복원합니다.");
                siteNodeId = null;
            }
            String slug = BackupArchiveSupport.text(content, "slug");
            boolean trashed = dateTime(content, "deletedAt") != null;
            if (slug != null && !trashed) {
                Long owner = plannedSlugOwner.get(slugKey(siteNodeId, slug));
                if (owner != null && !owner.equals(id)) {
                    counts[3]++;
                    conflicts.add(new BackupIssueResponse("CONTENT", id, title,
                            "슬러그 '" + slug + "'를 다른 콘텐츠(" + owner + ")가 사용 중이라 건너뜁니다."));
                    continue;
                }
                plannedSlugOwner.put(slugKey(siteNodeId, slug), id);
            }
            BackupContentWriteRequest request = contentWriteRequest(
                    content, id, siteNodeId, existence, actorUserId, warnings);
            List<RevisionAction> revisionActions = new ArrayList<>();
            Map<Long, Long> revisionIdMap = new HashMap<>();
            JsonNode revisions = content.get("revisions");
            if (revisions != null && revisions.isArray()) {
                for (JsonNode revision : revisions) {
                    Long revisionId = BackupArchiveSupport.longOrNull(revision, "id");
                    Integer version = BackupArchiveSupport.intOrNull(revision, "version");
                    if (revisionId == null || version == null) {
                        continue;
                    }
                    BackupRevisionInternalResponse existingRevision = revisionById.get(revisionId);
                    Long targetId;
                    boolean create;
                    if (existingRevision != null && existingRevision.contentId().equals(id)) {
                        targetId = revisionId;
                        create = false;
                    } else if (existingRevision != null) {
                        // 같은 리비전 ID가 다른 콘텐츠에 속하면 그 행을 빼앗지 않고
                        // (콘텐츠, version) 기존 행을 갱신하거나 새 ID로 넣는다.
                        Long byVersion = revisionIdByContentVersion.get(id + ":" + version);
                        if (byVersion != null) {
                            targetId = byVersion;
                            create = false;
                        } else {
                            warnings.add("콘텐츠 " + id + " 리비전 " + revisionId
                                    + ": 같은 ID가 다른 콘텐츠에 있어 이 리비전은 건너뜁니다.");
                            continue;
                        }
                    } else {
                        Long byVersion = revisionIdByContentVersion.get(id + ":" + version);
                        if (byVersion != null) {
                            targetId = byVersion;
                            create = false;
                        } else {
                            targetId = revisionId;
                            create = true;
                        }
                    }
                    revisionIdMap.put(revisionId, targetId);
                    revisionActions.add(new RevisionAction(
                            revisionWriteRequest(revision, targetId, id, existence, actorUserId), create));
                    counts[4]++;
                }
            }
            Long activeRevisionId = BackupArchiveSupport.longOrNull(content, "activeRevisionId");
            Long resolvedActive = activeRevisionId != null ? revisionIdMap.get(activeRevisionId) : null;
            if (activeRevisionId != null && resolvedActive == null) {
                warnings.add("콘텐츠 " + id + ": 활성 리비전 " + activeRevisionId
                        + "가 파일에 없어 활성 리비전을 비우고 복원합니다.");
            }
            contentActions.add(new ContentAction(request, !exists, revisionActions, resolvedActive));
            counts[exists ? 1 : 0]++;
        }

        Map<Long, String> assetFileKeyById = new HashMap<>();
        Map<String, Long> assetIdByFileKey = new HashMap<>();
        for (BackupAssetKeyInternalResponse key : existence.assetKeys()) {
            assetFileKeyById.put(key.id(), key.fileKey());
            assetIdByFileKey.put(key.fileKey(), key.id());
        }
        List<AssetAction> assetActions = new ArrayList<>();
        Set<String> plannedFileKeys = new HashSet<>(assetIdByFileKey.keySet());
        for (JsonNode asset : parsed.assets()) {
            Long id = BackupArchiveSupport.longOrNull(asset, "id");
            String title = BackupArchiveSupport.text(asset, "title");
            String fileKey = BackupArchiveSupport.text(asset, "fileKey");
            if (id == null || fileKey == null) {
                continue;
            }
            Long matchedByFileKey = assetIdByFileKey.get(fileKey);
            boolean idExists = assetFileKeyById.containsKey(id);
            if ((idExists || matchedByFileKey != null) && mode == Mode.SKIP_EXISTING) {
                counts[7]++;
                continue;
            }
            if (idExists && matchedByFileKey != null && !matchedByFileKey.equals(id)) {
                counts[8]++;
                conflicts.add(new BackupIssueResponse("ASSET", id, title,
                        "fileKey를 다른 자산(" + matchedByFileKey + ")이 사용 중이라 건너뜁니다."));
                continue;
            }
            Long targetId = idExists ? id : matchedByFileKey != null ? matchedByFileKey : id;
            boolean create = !idExists && matchedByFileKey == null;
            if (create && plannedFileKeys.contains(fileKey)) {
                counts[8]++;
                conflicts.add(new BackupIssueResponse("ASSET", id, title,
                        "fileKey가 파일 안 다른 자산과 겹쳐 건너뜁니다."));
                continue;
            }
            plannedFileKeys.add(fileKey);
            Long groupId = BackupArchiveSupport.longOrNull(asset, "groupId");
            if (groupId == null || !existence.assetGroupIds().contains(groupId)) {
                counts[8]++;
                conflicts.add(new BackupIssueResponse("ASSET", id, title,
                        "자산 그룹 " + groupId + "가 없어 건너뜁니다. 그룹을 먼저 만든 뒤 다시 복원하세요."));
                continue;
            }
            assetActions.add(new AssetAction(
                    assetWriteRequest(asset, targetId, groupId, existence, actorUserId, warnings), create));
            counts[create ? 5 : 6]++;
        }

        BackupPlanResponse planCounts = new BackupPlanResponse(
                counts[0], counts[1], counts[2], counts[3], counts[4],
                counts[5], counts[6], counts[7], counts[8]);
        return new Plan(contentActions, assetActions, planCounts, conflicts, dedupe(warnings));
    }

    private BackupContentWriteRequest contentWriteRequest(
            JsonNode content, Long id, Long siteNodeId,
            Existence existence, String actorUserId, List<String> warnings) {
        Long contentTypeId = BackupArchiveSupport.longOrNull(content, "contentTypeId");
        if (contentTypeId != null && !existence.contentTypeIds().contains(contentTypeId)) {
            warnings.add("콘텐츠 " + id + ": 콘텐츠 유형 " + contentTypeId + "가 없어 연결을 비우고 복원합니다.");
            contentTypeId = null;
        }
        return new BackupContentWriteRequest(
                id,
                BackupArchiveSupport.text(content, "title"),
                BackupArchiveSupport.text(content, "slug"),
                metadata(content),
                BackupArchiveSupport.text(content, "serviceStatus"),
                intOrDefault(content, "version", 1),
                dateTime(content, "publishedAt"),
                siteNodeId,
                userOrActor(content, "authorId", existence, actorUserId),
                contentTypeId,
                dateTime(content, "expiresAt"),
                dateTime(content, "deletedAt"),
                userOrNull(content, "deletedBy", existence),
                userOrActor(content, "createdBy", existence, actorUserId),
                dateTime(content, "createdAt"),
                userOrActor(content, "updatedBy", existence, actorUserId),
                dateTime(content, "updatedAt"));
    }

    private BackupRevisionWriteRequest revisionWriteRequest(
            JsonNode revision, Long targetId, Long contentId,
            Existence existence, String actorUserId) {
        Long contentTypeId = BackupArchiveSupport.longOrNull(revision, "contentTypeId");
        if (contentTypeId != null && !existence.contentTypeIds().contains(contentTypeId)) {
            contentTypeId = null;
        }
        return new BackupRevisionWriteRequest(
                targetId,
                contentId,
                BackupArchiveSupport.text(revision, "title"),
                BackupArchiveSupport.text(revision, "slug"),
                metadata(revision),
                contentTypeId,
                BackupArchiveSupport.text(revision, "workflowStatus"),
                BackupArchiveSupport.intOrNull(revision, "version"),
                dateTime(revision, "scheduledPublishAt"),
                dateTime(revision, "expiresAt"),
                dateTime(revision, "createdAt"),
                userOrActor(revision, "updatedBy", existence, actorUserId),
                dateTime(revision, "updatedAt"));
    }

    private BackupAssetWriteRequest assetWriteRequest(
            JsonNode asset, Long targetId, Long groupId,
            Existence existence, String actorUserId, List<String> warnings) {
        Long categoryId = BackupArchiveSupport.longOrNull(asset, "categoryId");
        if (categoryId != null && !existence.assetCategoryIds().contains(categoryId)) {
            warnings.add("자산 " + targetId + ": 분류 " + categoryId + "가 없어 미분류로 복원합니다.");
            categoryId = null;
        }
        String altText = BackupArchiveSupport.text(asset, "altText");
        return new BackupAssetWriteRequest(
                targetId,
                groupId,
                categoryId,
                BackupArchiveSupport.text(asset, "deptCode"),
                BackupArchiveSupport.text(asset, "fileKey"),
                BackupArchiveSupport.text(asset, "originalName"),
                BackupArchiveSupport.text(asset, "title"),
                BackupArchiveSupport.text(asset, "description"),
                BackupArchiveSupport.text(asset, "mimeType"),
                BackupArchiveSupport.longOrNull(asset, "fileSize"),
                BackupArchiveSupport.intOrNull(asset, "width"),
                BackupArchiveSupport.intOrNull(asset, "height"),
                stringList(asset, "tags"),
                altText != null ? altText : "",
                BackupArchiveSupport.text(asset, "checksumSha256"),
                metadataField(asset, "technicalMetadata"),
                dateTime(asset, "metadataUpdatedAt"),
                BackupArchiveSupport.text(asset, "creatorTool"),
                textOrDefault(asset, "approvalStatus", "PENDING"),
                textOrDefault(asset, "processingState", "PROCESSED"),
                intOrDefault(asset, "currentVersionNo", 1),
                userOrNull(asset, "lastModifiedBy", existence),
                metadataField(asset, "customMetadata"),
                userOrActor(asset, "uploadedBy", existence, actorUserId),
                date(asset, "uploadedDate"),
                boolOrDefault(asset, "deleted", false),
                dateTime(asset, "deletedAt"),
                userOrNull(asset, "deletedBy", existence),
                dateTime(asset, "createdAt"),
                dateTime(asset, "updatedAt"));
    }

    private Map<String, Object> metadata(JsonNode node) {
        return metadataField(node, "metadata");
    }

    private Map<String, Object> metadataField(JsonNode node, String field) {
        JsonNode value = node.get(field);
        if (value == null || value.isNull() || !value.isObject()) {
            return new HashMap<>();
        }
        return archiveSupport.objectMapper().convertValue(value, new TypeReference<Map<String, Object>>() {
        });
    }

    private List<String> stringList(JsonNode node, String field) {
        JsonNode value = node.get(field);
        if (value == null || !value.isArray()) {
            return List.of();
        }
        List<String> out = new ArrayList<>();
        value.forEach(item -> {
            if (item.isTextual()) {
                out.add(item.asText());
            }
        });
        return out;
    }

    private String userOrActor(JsonNode node, String field, Existence existence, String actorUserId) {
        String userId = BackupArchiveSupport.text(node, field);
        return userId != null && existence.userIds().contains(userId) ? userId : actorUserId;
    }

    private String userOrNull(JsonNode node, String field, Existence existence) {
        String userId = BackupArchiveSupport.text(node, field);
        return userId != null && existence.userIds().contains(userId) ? userId : null;
    }

    private static String slugKey(Long siteNodeId, String slug) {
        return (siteNodeId != null ? siteNodeId : "null") + "\n" + slug;
    }

    private static int intOrDefault(JsonNode node, String field, int fallback) {
        Integer value = BackupArchiveSupport.intOrNull(node, field);
        return value != null ? value : fallback;
    }

    private static boolean boolOrDefault(JsonNode node, String field, boolean fallback) {
        JsonNode value = node.get(field);
        return value != null && value.isBoolean() ? value.booleanValue() : fallback;
    }

    private static String textOrDefault(JsonNode node, String field, String fallback) {
        String value = BackupArchiveSupport.text(node, field);
        return value != null && !value.isBlank() ? value : fallback;
    }

    static LocalDateTime dateTime(JsonNode node, String field) {
        String value = BackupArchiveSupport.text(node, field);
        if (value == null || value.isBlank()) {
            return null;
        }
        try {
            return LocalDateTime.parse(value);
        } catch (DateTimeParseException e) {
            try {
                return OffsetDateTime.parse(value).toLocalDateTime();
            } catch (DateTimeParseException e2) {
                return null;
            }
        }
    }

    private static LocalDate date(JsonNode node, String field) {
        String value = BackupArchiveSupport.text(node, field);
        if (value == null || value.isBlank()) {
            return null;
        }
        try {
            return LocalDate.parse(value);
        } catch (DateTimeParseException e) {
            LocalDateTime dateTime = dateTime(node, field);
            return dateTime != null ? dateTime.toLocalDate() : null;
        }
    }

    private static List<String> dedupe(List<String> warnings) {
        return new ArrayList<>(new java.util.LinkedHashSet<>(warnings));
    }
}
