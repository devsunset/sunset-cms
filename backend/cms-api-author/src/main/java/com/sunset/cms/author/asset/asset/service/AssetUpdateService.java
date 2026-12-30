package com.sunset.cms.author.asset.asset.service;

import com.sunset.cms.author.asset.asset.dto.request.AssetUpdateInternalRequest;
import com.sunset.cms.author.asset.asset.dto.request.AssetUpdateRequest;
import com.sunset.cms.author.asset.asset.dto.response.AssetResponse;
import com.sunset.cms.author.asset.asset.dto.response.AssetMetadataFieldInternalResponse;
import com.sunset.cms.author.asset.asset.dto.response.AssetMetadataSchemaInternalResponse;
import com.sunset.cms.author.asset.asset.mapper.AssetMapper;
import com.sunset.cms.common.exception.BusinessException;
import com.sunset.cms.common.exception.ErrorCode;
import com.sunset.cms.author.asset.asset.dto.response.AssetApprovalLogInternalResponse;
import com.sunset.cms.infra.approval.SelfApprovalGuard;
import com.sunset.cms.infra.security.UserPrincipal;
import java.time.LocalDate;
import java.time.format.DateTimeParseException;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import lombok.RequiredArgsConstructor;
import com.sunset.cms.author.asset.asset.service.support.AssetSupport;

/**
 * 자산 부분 수정과 스키마 기반 커스텀 메타데이터 검증.
 */
@Service
@RequiredArgsConstructor
public class AssetUpdateService {

    private final AssetMapper assetMapper;
    private final AssetAccessService assetAccessService;
    private final SelfApprovalGuard selfApprovalGuard;

    /**
     * 자산 마스터 부분 수정. 스키마 기반 커스텀 메타 검증·메타데이터 변경 이력 삽입을 포함합니다.
     */
    @Transactional
    public AssetResponse update(long id, AssetUpdateRequest request, Authentication authentication) {
        UserPrincipal principal = AssetSupport.requirePrincipal(authentication);
        boolean isSuperAdmin = AssetSupport.ROLE_SUPER_ADMIN.equals(principal.role());

        AssetResponse existing = assetAccessService.requireAssetAndAuthorizeUpdate(id, principal, isSuperAdmin);

        if (request.customMetadata() != null) {
            validateCustomMetadataUpdateAgainstSchema(existing.mimeType(), existing.customMetadata(), request.customMetadata());
        }

        List<String> nextTags = resolveNextTags(request, existing);
        String nextTitle = resolveNextTitle(request, existing);
        String nextDescription = resolveNextDescription(request, existing);
        String nextChecksum = resolveNextChecksum(request, existing);
        Map<String, Object> nextTechnical = resolveNextTechnicalMetadata(request, existing, isSuperAdmin);
        Map<String, Object> nextCustom = resolveNextCustomMetadata(request, existing);
        String nextCreatorTool = resolveNextCreatorTool(request, existing);
        String nextApproval = resolveNextApprovalStatus(request, existing, isSuperAdmin);
        assertNotSelfApprovalViaUpdate(id, existing, nextApproval, principal.userId());
        String nextProcessing = resolveNextProcessingState(request, existing, isSuperAdmin);
        Long nextCategoryId = resolveNextCategoryId(request, existing);

        AssetResponse updated = AssetResponse.from(assetMapper.updateAndReturn(
                new AssetUpdateInternalRequest(
                        id,
                        request.altText(),
                        nextTags,
                        nextTitle,
                        nextDescription,
                        nextChecksum,
                        nextTechnical,
                        nextCreatorTool,
                        nextApproval,
                        nextProcessing,
                        nextCustom,
                        principal.userId(),
                        nextCategoryId)));

        if (updated != null) {
            Integer max = assetMapper.selectMaxAssetMetadataChangeNo(id);
            int nextNo = (max == null ? 0 : max) + 1;
            Map<String, Object> snap = new HashMap<>();
            snap.put(AssetSupport.TITLE_KEY, updated.title());
            snap.put("description", updated.description());
            snap.put("tags", updated.tags() == null ? List.of() : updated.tags());
            snap.put("altText", updated.altText());
            snap.put("customMetadata", updated.customMetadata() == null ? Map.of() : updated.customMetadata());
            snap.put("technicalMetadata", updated.technicalMetadata() == null ? Map.of() : updated.technicalMetadata());
            snap.put("approvalStatus", updated.approvalStatus());
            snap.put("processingState", updated.processingState());
            snap.put("categoryId", updated.categoryId());
            assetMapper.insertAssetMetadataHistory(id, nextNo, snap, "update", principal.userId());
        }

        return updated;
    }



    private static List<String> resolveNextTags(AssetUpdateRequest request, AssetResponse existing) {
        List<String> nextTags = request.tags() != null ? request.tags() : existing.tags();
        return nextTags == null ? List.of() : nextTags;
    }

    private static String resolveNextTitle(AssetUpdateRequest request, AssetResponse existing) {
        String nextTitle = request.title() != null ? request.title().trim() : existing.title();
        if (nextTitle != null && !nextTitle.isEmpty()) {
            return nextTitle;
        }
        String fallback = existing.title();
        if (fallback == null || fallback.isBlank()) {
            fallback = existing.originalName();
        }
        return fallback;
    }

    private static String resolveNextDescription(AssetUpdateRequest request, AssetResponse existing) {
        return request.description() != null ? request.description() : existing.description();
    }

    private static String resolveNextChecksum(AssetUpdateRequest request, AssetResponse existing) {
        String nextChecksum = existing.checksumSha256();
        if (request.checksumSha256() != null && !request.checksumSha256().isBlank()) {
            return AssetSupport.normalizeChecksumOrNull(request.checksumSha256());
        }
        return nextChecksum;
    }

    private static Map<String, Object> resolveNextTechnicalMetadata(
            AssetUpdateRequest request,
            AssetResponse existing,
            boolean isSuperAdmin) {
        if (request.technicalMetadata() == null) {
            return AssetSupport.copyMapOrEmpty(existing.technicalMetadata());
        }
        if (!isSuperAdmin) {
            throw new BusinessException(ErrorCode.ACCESS_DENIED, "기술 메타데이터 변경은 슈퍼 관리자만 가능합니다.");
        }
        return new HashMap<>(request.technicalMetadata());
    }

    private static Map<String, Object> resolveNextCustomMetadata(
            AssetUpdateRequest request,
            AssetResponse existing) {
        Map<String, Object> base = AssetSupport.copyMapOrEmpty(existing.customMetadata());
        if (request.customMetadata() == null) {
            return base;
        }
        Map<String, Object> incoming = request.customMetadata();
        for (Map.Entry<String, Object> e : incoming.entrySet()) {
            String k = e.getKey();
            Object v = e.getValue();
            if (k == null || k.isBlank()) continue;
            if (v == null) {
                base.remove(k);
            } else if (v instanceof String s) {
                String trimmed = s.trim();
                if (trimmed.isEmpty()) base.remove(k);
                else base.put(k, trimmed);
            } else {
                base.put(k, v);
            }
        }
        return base;
    }

    public void validateCustomMetadataUpdateAgainstSchema(
            String assetMimeType,
            Map<String, Object> existingCustom,
            Map<String, Object> incomingCustom) {
        AssetMetadataSchemaInternalResponse schema = resolveActiveMetadataSchemaForMime(assetMimeType);
        List<AssetMetadataFieldInternalResponse> fieldRows = assetMapper.selectEnabledMetadataFieldsBySchemaId(schema.id());
        List<AssetMetadataFieldInternalResponse> fields = fieldRows != null ? fieldRows : List.of();

        Map<String, AssetMetadataFieldInternalResponse> fieldByKey = indexMetadataFieldsByKey(fields);
        validateIncomingCustomKeysAgainstSchema(incomingCustom, fieldByKey);
        validateRequiredCustomFieldsMerged(fields, existingCustom, incomingCustom);
    }

    private AssetMetadataSchemaInternalResponse resolveActiveMetadataSchemaForMime(String assetMimeType) {
        String normalizedMime = AssetSupport.normalizeMimeTypeOrNull(assetMimeType);
        AssetMetadataSchemaInternalResponse schema = null;
        if (normalizedMime != null) {
            schema = assetMapper.selectEnabledMetadataSchemaByMimeExact(normalizedMime);
            if (schema == null) {
                schema = assetMapper.selectEnabledMetadataSchemaByMimePrefix(normalizedMime);
            }
        }
        if (schema == null) {
            schema = assetMapper.selectEnabledDefaultMetadataSchema();
        }
        if (schema == null) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND, "활성화된 메타데이터 스키마가 없습니다.");
        }
        return schema;
    }

    private static Map<String, AssetMetadataFieldInternalResponse> indexMetadataFieldsByKey(List<AssetMetadataFieldInternalResponse> fields) {
        Map<String, AssetMetadataFieldInternalResponse> fieldByKey = new HashMap<>();
        for (AssetMetadataFieldInternalResponse f : fields) {
            if (f == null) {
                continue;
            }
            String k = f.fieldKey();
            if (k != null && !k.isBlank()) {
                fieldByKey.put(k, f);
            }
        }
        return fieldByKey;
    }

    private static void validateIncomingCustomKeysAgainstSchema(
            Map<String, Object> incomingCustom, Map<String, AssetMetadataFieldInternalResponse> fieldByKey) {
        for (Map.Entry<String, Object> e : incomingCustom.entrySet()) {
            String key = e.getKey();
            if (key == null || key.isBlank()) {
                throw new BusinessException(ErrorCode.INVALID_INPUT, "customMetadata의 key가 비어 있습니다.");
            }
            AssetMetadataFieldInternalResponse def = fieldByKey.get(key);
            if (def == null) {
                throw new BusinessException(ErrorCode.INVALID_INPUT, "스키마에 없는 customMetadata key는 저장할 수 없습니다: " + key);
            }
            if (Boolean.TRUE.equals(def.readOnly())) {
                throw new BusinessException(ErrorCode.INVALID_INPUT, "읽기 전용 필드는 수정할 수 없습니다: " + key);
            }
            validateCustomValueType(key, def.fieldType(), def.enumValues(), e.getValue());
        }
    }

    private static void validateRequiredCustomFieldsMerged(
            List<AssetMetadataFieldInternalResponse> fields,
            Map<String, Object> existingCustom,
            Map<String, Object> incomingCustom) {
        Map<String, Object> merged = new HashMap<>(existingCustom != null ? existingCustom : Map.of());
        merged.putAll(incomingCustom);
        for (AssetMetadataFieldInternalResponse def : fields) {
            if (def == null || !def.required()) {
                continue;
            }
            Object v = merged.get(def.fieldKey());
            if (!isMeaningfulValue(v)) {
                throw new BusinessException(ErrorCode.INVALID_INPUT, "필수 메타데이터가 비어 있습니다: " + def.fieldKey());
            }
        }
    }

    private static void validateCustomValueType(String key, String fieldType, List<String> enumValues, Object value) {
        if (value == null) {
            return;
        }
        String t = fieldType == null ? "" : fieldType.trim().toUpperCase();
        switch (t) {
            case "TEXT", "TEXTAREA", "SELECT", "DATE" -> validateTextLikeCustomValue(key, t, enumValues, value);
            case "NUMBER" -> validateNumberCustomValue(key, value);
            case "BOOLEAN" -> validateBooleanCustomValue(key, value);
            case "MULTISELECT" -> validateMultiselectCustomValue(key, enumValues, value);
            default -> validateUnknownFieldTypeAsString(key, value);
        }
    }

    private static void validateTextLikeCustomValue(
            String key, String upperType, List<String> enumValues, Object value) {
        if (!(value instanceof String s)) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "필드 타입이 올바르지 않습니다: " + key);
        }
        if ("SELECT".equals(upperType) && enumValues != null && !enumValues.isEmpty() && !enumValues.contains(s)) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "허용되지 않은 값입니다: " + key);
        }
        if ("DATE".equals(upperType) && !s.isBlank()) {
            try {
                LocalDate.parse(s.trim());
            } catch (DateTimeParseException e) {
                throw new BusinessException(ErrorCode.INVALID_INPUT, "날짜는 YYYY-MM-DD 형식이어야 합니다: " + key, e);
            }
        }
    }

    private static void validateNumberCustomValue(String key, Object value) {
        if (value instanceof Number) {
            return;
        }
        throw new BusinessException(ErrorCode.INVALID_INPUT, "필드 타입이 올바르지 않습니다: " + key);
    }

    private static void validateBooleanCustomValue(String key, Object value) {
        if (value instanceof Boolean) {
            return;
        }
        throw new BusinessException(ErrorCode.INVALID_INPUT, "필드 타입이 올바르지 않습니다: " + key);
    }

    private static void validateMultiselectCustomValue(String key, List<String> enumValues, Object value) {
        if (!(value instanceof List<?> list)) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "필드 타입이 올바르지 않습니다: " + key);
        }
        for (Object it : list) {
            if (!(it instanceof String s)) {
                throw new BusinessException(ErrorCode.INVALID_INPUT, "필드 타입이 올바르지 않습니다: " + key);
            }
            if (enumValues != null && !enumValues.isEmpty() && !enumValues.contains(s)) {
                throw new BusinessException(ErrorCode.INVALID_INPUT, "허용되지 않은 값입니다: " + key);
            }
        }
    }

    private static void validateUnknownFieldTypeAsString(String key, Object value) {
        if (!(value instanceof String)) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "지원하지 않는 fieldType입니다: " + key);
        }
    }

    private static boolean isMeaningfulValue(Object v) {
        if (v == null) return false;
        if (v instanceof String s) return !s.trim().isEmpty();
        if (v instanceof List<?> list) return !list.isEmpty();
        return true;
    }

    private static String resolveNextCreatorTool(AssetUpdateRequest request, AssetResponse existing) {
        String nextCreatorTool = request.creatorTool() != null ? request.creatorTool().trim() : existing.creatorTool();
        if (nextCreatorTool != null && nextCreatorTool.isEmpty()) {
            return null;
        }
        return nextCreatorTool;
    }

    /**
     * 슈퍼 관리자의 승인 상태 직접 변경으로 심의 승인을 우회하는 경우에도 자기 승인 방지를 적용한다.
     * 상신(SUBMITTED) 상태 자산을 본인이 상신했다면 직접 APPROVED로 바꿀 수 없다.
     */
    private void assertNotSelfApprovalViaUpdate(
            long assetId, AssetResponse existing, String nextApproval, String actorUserId) {
        String current = existing.approvalStatus() != null
                ? existing.approvalStatus().trim().toUpperCase(java.util.Locale.ROOT) : "";
        if (!AssetSupport.ASSET_APPROVAL_APPROVED.equals(nextApproval)
                || AssetSupport.ASSET_APPROVAL_APPROVED.equals(current)
                || !AssetSupport.ASSET_APPROVAL_SUBMITTED.equals(current)) {
            return;
        }
        String submitter = existing.uploadedBy();
        List<AssetApprovalLogInternalResponse> rows = assetMapper.selectAssetApprovalLogsByAssetId(assetId, 100);
        if (rows != null) {
            for (AssetApprovalLogInternalResponse row : rows) {
                if (row != null && "SUBMIT".equals(row.action())) {
                    submitter = row.actorUserId();
                    break;
                }
            }
        }
        selfApprovalGuard.assertNotSelfApproval(submitter, actorUserId);
    }

    private static String resolveNextApprovalStatus(AssetUpdateRequest request, AssetResponse existing, boolean isSuperAdmin) {
        String nextApproval =
                existing.approvalStatus() != null && !existing.approvalStatus().isBlank()
                        ? existing.approvalStatus()
                        : AssetSupport.APPROVAL_PENDING;
        if (request.approvalStatus() == null || request.approvalStatus().isBlank()) {
            return nextApproval;
        }
        if (!isSuperAdmin) {
            throw new BusinessException(ErrorCode.ACCESS_DENIED, "승인 상태 변경은 슈퍼 관리자만 가능합니다.");
        }
        return AssetSupport.normalizeApprovalStatus(request.approvalStatus());
    }

    private static String resolveNextProcessingState(AssetUpdateRequest request, AssetResponse existing, boolean isSuperAdmin) {
        String nextProcessing =
                existing.processingState() != null && !existing.processingState().isBlank()
                        ? existing.processingState()
                        : AssetSupport.STATE_PROCESSED;
        if (request.processingState() == null || request.processingState().isBlank()) {
            return nextProcessing;
        }
        if (!isSuperAdmin) {
            throw new BusinessException(ErrorCode.ACCESS_DENIED, "처리 상태 변경은 슈퍼 관리자만 가능합니다.");
        }
        return AssetSupport.normalizeProcessingState(request.processingState());
    }

    /**
     * 분류 지정 규칙: clearCategory=true면 해제, categoryId가 있으면 활성 분류인지 검증 후 지정,
     * 둘 다 없으면 기존 분류 유지. 이미 연결된 분류가 비활성화돼도 다른 수정은 막지 않는다.
     */
    private Long resolveNextCategoryId(AssetUpdateRequest request, AssetResponse existing) {
        if (Boolean.TRUE.equals(request.clearCategory())) {
            return null;
        }
        if (request.categoryId() == null) {
            return existing.categoryId();
        }
        if (request.categoryId().equals(existing.categoryId())) {
            return existing.categoryId();
        }
        if (assetMapper.countActiveAssetCategory(request.categoryId()) <= 0) {
            throw new BusinessException(
                    ErrorCode.INVALID_INPUT, "존재하지 않거나 사용 중지된 자산 분류입니다.");
        }
        return request.categoryId();
    }
}
