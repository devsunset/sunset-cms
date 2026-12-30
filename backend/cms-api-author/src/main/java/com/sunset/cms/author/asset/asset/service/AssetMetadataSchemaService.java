package com.sunset.cms.author.asset.asset.service;

import com.sunset.cms.author.asset.asset.dto.request.AssetMetadataFieldInsertInternalRequest;
import com.sunset.cms.author.asset.asset.dto.request.AssetMetadataFieldUpdateInternalRequest;
import com.sunset.cms.author.asset.asset.dto.request.AssetMetadataSchemaInsertInternalRequest;
import com.sunset.cms.author.asset.asset.dto.request.AssetMetadataSchemaUpdateInternalRequest;
import com.sunset.cms.author.asset.asset.dto.request.AssetMetadataFieldCreateRequest;
import com.sunset.cms.author.asset.asset.dto.request.AssetMetadataFieldUpdateRequest;
import com.sunset.cms.author.asset.asset.dto.request.AssetMetadataSchemaCreateRequest;
import com.sunset.cms.author.asset.asset.dto.request.AssetMetadataSchemaUpdateRequest;
import com.sunset.cms.author.asset.asset.dto.response.AssetMetadataFieldResponse;
import com.sunset.cms.author.asset.asset.dto.response.AssetMetadataSchemaAdminResponse;
import com.sunset.cms.author.asset.asset.dto.response.AssetMetadataSchemaResolveResponse;
import com.sunset.cms.author.asset.asset.dto.response.AssetMetadataFieldInternalResponse;
import com.sunset.cms.author.asset.asset.dto.response.AssetMetadataSchemaInternalResponse;
import com.sunset.cms.author.asset.asset.mapper.AssetMapper;
import com.sunset.cms.common.exception.BusinessException;
import com.sunset.cms.common.exception.ErrorCode;
import com.sunset.cms.common.util.AuthUtil;
import com.sunset.cms.infra.security.UserPrincipal;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import com.sunset.cms.author.asset.asset.service.support.AssetMetadataNormalizeSupport;

/**
 * 자산 동적 메타데이터 스키마·필드 정의(관리자) 및 MIME 기반 스키마 해석.
 */
@Service
@RequiredArgsConstructor
public class AssetMetadataSchemaService {

    private static final String TITLE_KEY = "title";

    private final AssetMapper assetMapper;

    /** MIME 에 맞는 활성 스키마를 고르고 필드 정의를 반환합니다(자산 편집 폼용). */
    @Transactional(readOnly = true)
    public AssetMetadataSchemaResolveResponse resolveMetadataSchema(
            String mimeType,
            Authentication authentication) {
        requirePrincipal(authentication);
        String normalizedMime = AssetMetadataNormalizeSupport.normalizeMimeTypeOrNull(mimeType);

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

        List<AssetMetadataFieldInternalResponse> fieldRows = assetMapper.selectEnabledMetadataFieldsBySchemaId(schema.id());
        List<AssetMetadataFieldResponse> fields = (fieldRows != null ? fieldRows : List.<AssetMetadataFieldInternalResponse>of())
                .stream()
                .map(r -> new AssetMetadataFieldResponse(
                        r.tabKey(),
                        r.fieldKey(),
                        r.label(),
                        r.fieldType(),
                        r.required(),
                        r.readOnly(),
                        r.enumValues() != null ? r.enumValues() : List.of(),
                        r.placeholder(),
                        r.helpText(),
                        r.sortOrder()))
                .toList();

        return new AssetMetadataSchemaResolveResponse(
                schema.schemaKey(),
                schema.title(),
                schema.description(),
                schema.mimeExact(),
                schema.mimePrefix(),
                schema.version(),
                fields);
    }

    /** 관리 화면용 메타데이터 스키마 목록(필드 없이 마스터만). */
    @Transactional(readOnly = true)
    public List<AssetMetadataSchemaAdminResponse> findAllMetadataSchemas(Authentication authentication) {
        requirePrincipal(authentication);
        List<AssetMetadataSchemaInternalResponse> rows = assetMapper.selectAllMetadataSchemas();
        List<AssetMetadataSchemaInternalResponse> safe = rows != null ? rows : List.of();
        return safe.stream()
                .map(r -> new AssetMetadataSchemaAdminResponse(
                        r.id(),
                        r.schemaKey(),
                        r.title(),
                        r.description(),
                        r.mimeExact(),
                        r.mimePrefix(),
                        r.enabled(),
                        r.version(),
                        List.of()
                ))
                .toList();
    }

    /** 스키마 ID 로 상세(필드 포함)를 조회합니다. */
    @Transactional(readOnly = true)
    public AssetMetadataSchemaAdminResponse findMetadataSchemaById(long id, Authentication authentication) {
        requirePrincipal(authentication);
        AssetMetadataSchemaInternalResponse schema = assetMapper.selectMetadataSchemaById(id);
        if (schema == null) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND, "스키마를 찾을 수 없습니다.");
        }
        List<AssetMetadataFieldInternalResponse> fields = assetMapper.selectMetadataFieldsBySchemaId(schema.id());
        return new AssetMetadataSchemaAdminResponse(
                schema.id(),
                schema.schemaKey(),
                schema.title(),
                schema.description(),
                schema.mimeExact(),
                schema.mimePrefix(),
                schema.enabled(),
                schema.version(),
                (fields != null ? fields : List.<AssetMetadataFieldInternalResponse>of()).stream()
                        .map(this::toFieldResponse)
                        .toList()
        );
    }

    /** 메타데이터 스키마 마스터를 생성합니다. */
    public AssetMetadataSchemaAdminResponse createMetadataSchema(
            AssetMetadataSchemaCreateRequest request,
            Authentication authentication) {
        UserPrincipal principal = requirePrincipal(authentication);
        String schemaKey = AssetMetadataNormalizeSupport.normalizeSchemaKey(request.schemaKey());
        String title = AssetMetadataNormalizeSupport.normalizeNonBlank(request.title(), TITLE_KEY);
        String mimeExact = AssetMetadataNormalizeSupport.normalizeOptionalMimeOrNull(request.mimeExact());
        String mimePrefix = AssetMetadataNormalizeSupport.normalizeOptionalMimePrefixOrNull(request.mimePrefix());
        boolean enabled = request.enabled() == null || request.enabled();
        int version = request.version() != null ? request.version() : 1;

        if (mimeExact != null && mimePrefix != null) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "mimeExact과 mimePrefix는 동시에 지정할 수 없습니다.");
        }

        try {
            AssetMetadataSchemaInternalResponse created = assetMapper.insertMetadataSchemaAndReturn(
                    new AssetMetadataSchemaInsertInternalRequest(
                            schemaKey,
                            title,
                            AssetMetadataNormalizeSupport.normalizeOptionalTextOrNull(request.description()),
                            mimeExact,
                            mimePrefix,
                            enabled,
                            version,
                            principal.userId()
                    )
            );
            if (created == null) {
                throw new BusinessException(ErrorCode.INTERNAL_ERROR, "스키마 생성에 실패했습니다.");
            }
            return new AssetMetadataSchemaAdminResponse(
                    created.id(),
                    created.schemaKey(),
                    created.title(),
                    created.description(),
                    created.mimeExact(),
                    created.mimePrefix(),
                    created.enabled(),
                    created.version(),
                    List.of()
            );
        } catch (DuplicateKeyException e) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "schemaKey 또는 mime 조건이 중복되었습니다.", e);
        }
    }

    /** 메타데이터 스키마를 수정합니다. */
    public AssetMetadataSchemaAdminResponse updateMetadataSchema(
            long id,
            AssetMetadataSchemaUpdateRequest request,
            Authentication authentication) {
        UserPrincipal principal = requirePrincipal(authentication);
        AssetMetadataSchemaInternalResponse existing = assetMapper.selectMetadataSchemaById(id);
        if (existing == null) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND, "스키마를 찾을 수 없습니다.");
        }

        String title = request.title() != null ? AssetMetadataNormalizeSupport.normalizeNonBlank(request.title(), TITLE_KEY) : existing.title();
        String description = request.description() != null ? AssetMetadataNormalizeSupport.normalizeOptionalTextOrNull(request.description()) : existing.description();
        String mimeExact = request.mimeExact() != null ? AssetMetadataNormalizeSupport.normalizeOptionalMimeOrNull(request.mimeExact()) : existing.mimeExact();
        String mimePrefix = request.mimePrefix() != null ? AssetMetadataNormalizeSupport.normalizeOptionalMimePrefixOrNull(request.mimePrefix()) : existing.mimePrefix();
        boolean enabled = request.enabled() != null ? request.enabled() : existing.enabled();
        int version = request.version() != null ? request.version() : existing.version();

        if (mimeExact != null && mimePrefix != null) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "mimeExact과 mimePrefix는 동시에 지정할 수 없습니다.");
        }

        try {
            AssetMetadataSchemaInternalResponse updated = assetMapper.updateMetadataSchemaAndReturn(
                    new AssetMetadataSchemaUpdateInternalRequest(
                            id,
                            title,
                            description,
                            mimeExact,
                            mimePrefix,
                            enabled,
                            version,
                            principal.userId()
                    )
            );
            if (updated == null) {
                throw new BusinessException(ErrorCode.INTERNAL_ERROR, "스키마 수정에 실패했습니다.");
            }
            List<AssetMetadataFieldInternalResponse> fields = assetMapper.selectMetadataFieldsBySchemaId(id);
            return new AssetMetadataSchemaAdminResponse(
                    updated.id(),
                    updated.schemaKey(),
                    updated.title(),
                    updated.description(),
                    updated.mimeExact(),
                    updated.mimePrefix(),
                    updated.enabled(),
                    updated.version(),
                    (fields != null ? fields : List.<AssetMetadataFieldInternalResponse>of()).stream().map(this::toFieldResponse).toList()
            );
        } catch (DuplicateKeyException e) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "mime 조건이 중복되었습니다.", e);
        }
    }

    /** 스키마와 하위 필드 정의를 삭제합니다. */
    public void deleteMetadataSchema(long id, Authentication authentication) {
        requirePrincipal(authentication);
        AssetMetadataSchemaInternalResponse existing = assetMapper.selectMetadataSchemaById(id);
        if (existing == null) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND, "스키마를 찾을 수 없습니다.");
        }
        assetMapper.deleteMetadataSchemaById(id);
    }

    /** 스키마에 동적 폼 필드 정의를 추가합니다. */
    public AssetMetadataFieldResponse createMetadataField(
            long schemaId,
            AssetMetadataFieldCreateRequest request,
            Authentication authentication) {
        UserPrincipal principal = requirePrincipal(authentication);
        ensureSchemaExists(schemaId);
        String tabKey = AssetMetadataNormalizeSupport.normalizeTabKey(request.tabKey());
        String fieldKey = AssetMetadataNormalizeSupport.normalizeFieldKey(request.fieldKey());
        String label = AssetMetadataNormalizeSupport.normalizeNonBlank(request.label(), "label");
        String fieldType = AssetMetadataNormalizeSupport.normalizeFieldType(request.fieldType());
        boolean required = Boolean.TRUE.equals(request.required());
        boolean readOnly = Boolean.TRUE.equals(request.readOnly());
        int sortOrder = request.sortOrder() != null ? request.sortOrder() : 0;
        boolean enabled = request.enabled() == null || request.enabled();
        List<String> enumValues = AssetMetadataNormalizeSupport.normalizeEnumValuesOrEmpty(request.enumValues());

        try {
            AssetMetadataFieldInternalResponse created = assetMapper.insertMetadataFieldAndReturn(
                    new AssetMetadataFieldInsertInternalRequest(
                            schemaId,
                            tabKey,
                            fieldKey,
                            label,
                            fieldType,
                            required,
                            readOnly,
                            enumValues,
                            AssetMetadataNormalizeSupport.normalizeOptionalTextOrNull(request.placeholder()),
                            AssetMetadataNormalizeSupport.normalizeOptionalTextOrNull(request.helpText()),
                            sortOrder,
                            enabled,
                            principal.userId()
                    )
            );
            if (created == null) {
                throw new BusinessException(ErrorCode.INTERNAL_ERROR, "필드 생성에 실패했습니다.");
            }
            return toFieldResponse(created);
        } catch (DuplicateKeyException e) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "fieldKey가 이미 존재합니다.", e);
        }
    }

    /** 스키마 하위 필드 정의를 수정합니다. */
    public AssetMetadataFieldResponse updateMetadataField(
            long schemaId,
            long fieldId,
            AssetMetadataFieldUpdateRequest request,
            Authentication authentication) {
        UserPrincipal principal = requirePrincipal(authentication);
        ensureSchemaExists(schemaId);

        AssetMetadataFieldInternalResponse target = findMetadataFieldOrThrow(schemaId, fieldId);
        MergedMetadataFieldUpdate merged = mergeMetadataFieldUpdate(target, request);

        AssetMetadataFieldInternalResponse updated =
                assetMapper.updateMetadataFieldAndReturn(
                        new AssetMetadataFieldUpdateInternalRequest(
                                fieldId,
                                schemaId,
                                merged.tabKey(),
                                merged.label(),
                                merged.fieldType(),
                                merged.required(),
                                merged.readOnly(),
                                merged.enumValues(),
                                merged.placeholder(),
                                merged.helpText(),
                                merged.sortOrder(),
                                merged.enabled(),
                                principal.userId()));
        if (updated == null) {
            throw new BusinessException(ErrorCode.INTERNAL_ERROR, "필드 수정에 실패했습니다.");
        }
        return toFieldResponse(updated);
    }

    private AssetMetadataFieldInternalResponse findMetadataFieldOrThrow(long schemaId, long fieldId) {
        List<AssetMetadataFieldInternalResponse> fields = assetMapper.selectMetadataFieldsBySchemaId(schemaId);
        return (fields != null ? fields : List.<AssetMetadataFieldInternalResponse>of()).stream()
                .filter(f -> f.id() == fieldId)
                .findFirst()
                .orElseThrow(() -> new BusinessException(ErrorCode.RESOURCE_NOT_FOUND, "필드를 찾을 수 없습니다."));
    }

    private record MergedMetadataFieldUpdate(
            String tabKey,
            String label,
            String fieldType,
            boolean required,
            boolean readOnly,
            List<String> enumValues,
            String placeholder,
            String helpText,
            int sortOrder,
            boolean enabled) {}

    private MergedMetadataFieldUpdate mergeMetadataFieldUpdate(
            AssetMetadataFieldInternalResponse target, AssetMetadataFieldUpdateRequest request) {
        String tabKey = request.tabKey() != null ? AssetMetadataNormalizeSupport.normalizeTabKey(request.tabKey()) : target.tabKey();
        String label = request.label() != null ? AssetMetadataNormalizeSupport.normalizeNonBlank(request.label(), "label") : target.label();
        String fieldType = request.fieldType() != null ? AssetMetadataNormalizeSupport.normalizeFieldType(request.fieldType()) : target.fieldType();
        boolean required = request.required() != null ? request.required() : target.required();
        boolean readOnly = request.readOnly() != null ? request.readOnly() : target.readOnly();
        List<String> enumValues = resolveMergedEnumValues(target, request);
        String placeholder =
                request.placeholder() != null
                        ? AssetMetadataNormalizeSupport.normalizeOptionalTextOrNull(request.placeholder())
                        : target.placeholder();
        String helpText =
                request.helpText() != null ? AssetMetadataNormalizeSupport.normalizeOptionalTextOrNull(request.helpText()) : target.helpText();
        int sortOrder = request.sortOrder() != null ? request.sortOrder() : target.sortOrder();
        boolean enabled = request.enabled() != null ? request.enabled() : target.enabled();
        return new MergedMetadataFieldUpdate(
                tabKey,
                label,
                fieldType,
                required,
                readOnly,
                enumValues,
                placeholder,
                helpText,
                sortOrder,
                enabled);
    }

    private List<String> resolveMergedEnumValues(
            AssetMetadataFieldInternalResponse target, AssetMetadataFieldUpdateRequest request) {
        if (request.enumValues() != null) {
            return AssetMetadataNormalizeSupport.normalizeEnumValuesOrEmpty(request.enumValues());
        }
        if (target.enumValues() != null) {
            return target.enumValues();
        }
        return List.of();
    }

    /** 스키마에서 필드 정의 한 건을 삭제합니다. */
    public void deleteMetadataField(long schemaId, long fieldId, Authentication authentication) {
        requirePrincipal(authentication);
        ensureSchemaExists(schemaId);
        assetMapper.deleteMetadataFieldById(schemaId, fieldId);
    }

    private void ensureSchemaExists(long schemaId) {
        AssetMetadataSchemaInternalResponse schema = assetMapper.selectMetadataSchemaById(schemaId);
        if (schema == null) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND, "스키마를 찾을 수 없습니다.");
        }
    }

    private AssetMetadataFieldResponse toFieldResponse(AssetMetadataFieldInternalResponse r) {
        return new AssetMetadataFieldResponse(
                r.tabKey(),
                r.fieldKey(),
                r.label(),
                r.fieldType(),
                r.required(),
                r.readOnly(),
                r.enumValues() != null ? r.enumValues() : List.of(),
                r.placeholder(),
                r.helpText(),
                r.sortOrder()
        );
    }

    private static UserPrincipal requirePrincipal(Authentication authentication) {
        return AuthUtil.requirePrincipal(
                authentication, UserPrincipal.class, "인증 정보를 확인할 수 없습니다.");
    }
}
