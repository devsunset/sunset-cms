package com.sunset.cms.author.assets.service;

import com.sunset.cms.author.assets.dto.params.AssetMetadataFieldInsertParams;
import com.sunset.cms.author.assets.dto.params.AssetMetadataFieldUpdateParams;
import com.sunset.cms.author.assets.dto.params.AssetMetadataSchemaInsertParams;
import com.sunset.cms.author.assets.dto.params.AssetMetadataSchemaUpdateParams;
import com.sunset.cms.author.assets.dto.request.AssetMetadataFieldCreateRequest;
import com.sunset.cms.author.assets.dto.request.AssetMetadataFieldUpdateRequest;
import com.sunset.cms.author.assets.dto.request.AssetMetadataSchemaCreateRequest;
import com.sunset.cms.author.assets.dto.request.AssetMetadataSchemaUpdateRequest;
import com.sunset.cms.author.assets.dto.response.AssetMetadataFieldResponse;
import com.sunset.cms.author.assets.dto.response.AssetMetadataSchemaAdminResponse;
import com.sunset.cms.author.assets.dto.response.AssetMetadataSchemaResolveResponse;
import com.sunset.cms.author.assets.dto.row.AssetMetadataFieldRow;
import com.sunset.cms.author.assets.dto.row.AssetMetadataSchemaRow;
import com.sunset.cms.author.assets.mapper.AssetMapper;
import com.sunset.cms.common.exception.BusinessException;
import com.sunset.cms.common.exception.ErrorCode;
import com.sunset.cms.common.util.AuthUtil;
import com.sunset.cms.infra.security.UserPrincipal;
import java.util.ArrayList;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * 자산 동적 메타데이터 스키마·필드 정의(관리자) 및 MIME 기반 스키마 해석.
 */
@Service
@RequiredArgsConstructor
/**
 * AssetMetadataSchemaService 클래스.
 *
 * 도메인 규칙을 조합하고 트랜잭션 경계를 관리하는 비즈니스 서비스이다.
 * Mapper/외부 연동을 묶어 유스케이스 단위로 처리 결과와 실패 조건을 통제한다.
 */
public class AssetMetadataSchemaService {

    private static final String TITLE_KEY = "title";

    private final AssetMapper assetMapper;

    /** MIME 에 맞는 활성 스키마를 고르고 필드 정의를 반환합니다(자산 편집 폼용). */
    @Transactional(readOnly = true)
    public AssetMetadataSchemaResolveResponse resolveMetadataSchema(
            String mimeType,
            Authentication authentication) {
        requirePrincipal(authentication);
        String normalizedMime = normalizeMimeTypeOrNull(mimeType);

        AssetMetadataSchemaRow schema = null;
        if (normalizedMime != null) {
            schema = assetMapper.findEnabledMetadataSchemaByMimeExact(normalizedMime);
            if (schema == null) {
                schema = assetMapper.findEnabledMetadataSchemaByMimePrefix(normalizedMime);
            }
        }
        if (schema == null) {
            schema = assetMapper.findEnabledDefaultMetadataSchema();
        }
        if (schema == null) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND, "활성화된 메타데이터 스키마가 없습니다.");
        }

        List<AssetMetadataFieldRow> fieldRows = assetMapper.findEnabledMetadataFieldsBySchemaId(schema.id());
        List<AssetMetadataFieldResponse> fields = (fieldRows != null ? fieldRows : List.<AssetMetadataFieldRow>of())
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
        List<AssetMetadataSchemaRow> rows = assetMapper.findAllMetadataSchemas();
        List<AssetMetadataSchemaRow> safe = rows != null ? rows : List.of();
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
        AssetMetadataSchemaRow schema = assetMapper.findMetadataSchemaById(id);
        if (schema == null) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND, "스키마를 찾을 수 없습니다.");
        }
        List<AssetMetadataFieldRow> fields = assetMapper.findMetadataFieldsBySchemaId(schema.id());
        return new AssetMetadataSchemaAdminResponse(
                schema.id(),
                schema.schemaKey(),
                schema.title(),
                schema.description(),
                schema.mimeExact(),
                schema.mimePrefix(),
                schema.enabled(),
                schema.version(),
                (fields != null ? fields : List.<AssetMetadataFieldRow>of()).stream()
                        .map(this::toFieldResponse)
                        .toList()
        );
    }

    /** 메타데이터 스키마 마스터를 생성합니다. */
    public AssetMetadataSchemaAdminResponse createMetadataSchema(
            AssetMetadataSchemaCreateRequest request,
            Authentication authentication) {
        UserPrincipal principal = requirePrincipal(authentication);
        String schemaKey = normalizeSchemaKey(request.schemaKey());
        String title = normalizeNonBlank(request.title(), TITLE_KEY);
        String mimeExact = normalizeOptionalMimeOrNull(request.mimeExact());
        String mimePrefix = normalizeOptionalMimePrefixOrNull(request.mimePrefix());
        boolean enabled = request.enabled() == null || request.enabled();
        int version = request.version() != null ? request.version() : 1;

        if (mimeExact != null && mimePrefix != null) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "mimeExact과 mimePrefix는 동시에 지정할 수 없습니다.");
        }

        try {
            AssetMetadataSchemaRow created = assetMapper.insertMetadataSchemaAndReturn(
                    new AssetMetadataSchemaInsertParams(
                            schemaKey,
                            title,
                            normalizeOptionalTextOrNull(request.description()),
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
        AssetMetadataSchemaRow existing = assetMapper.findMetadataSchemaById(id);
        if (existing == null) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND, "스키마를 찾을 수 없습니다.");
        }

        String title = request.title() != null ? normalizeNonBlank(request.title(), TITLE_KEY) : existing.title();
        String description = request.description() != null ? normalizeOptionalTextOrNull(request.description()) : existing.description();
        String mimeExact = request.mimeExact() != null ? normalizeOptionalMimeOrNull(request.mimeExact()) : existing.mimeExact();
        String mimePrefix = request.mimePrefix() != null ? normalizeOptionalMimePrefixOrNull(request.mimePrefix()) : existing.mimePrefix();
        boolean enabled = request.enabled() != null ? request.enabled() : existing.enabled();
        int version = request.version() != null ? request.version() : existing.version();

        if (mimeExact != null && mimePrefix != null) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "mimeExact과 mimePrefix는 동시에 지정할 수 없습니다.");
        }

        try {
            AssetMetadataSchemaRow updated = assetMapper.updateMetadataSchemaAndReturn(
                    new AssetMetadataSchemaUpdateParams(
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
            List<AssetMetadataFieldRow> fields = assetMapper.findMetadataFieldsBySchemaId(id);
            return new AssetMetadataSchemaAdminResponse(
                    updated.id(),
                    updated.schemaKey(),
                    updated.title(),
                    updated.description(),
                    updated.mimeExact(),
                    updated.mimePrefix(),
                    updated.enabled(),
                    updated.version(),
                    (fields != null ? fields : List.<AssetMetadataFieldRow>of()).stream().map(this::toFieldResponse).toList()
            );
        } catch (DuplicateKeyException e) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "mime 조건이 중복되었습니다.", e);
        }
    }

    /** 스키마와 하위 필드 정의를 삭제합니다. */
    public void deleteMetadataSchema(long id, Authentication authentication) {
        requirePrincipal(authentication);
        AssetMetadataSchemaRow existing = assetMapper.findMetadataSchemaById(id);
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
        String tabKey = normalizeTabKey(request.tabKey());
        String fieldKey = normalizeFieldKey(request.fieldKey());
        String label = normalizeNonBlank(request.label(), "label");
        String fieldType = normalizeFieldType(request.fieldType());
        boolean required = Boolean.TRUE.equals(request.required());
        boolean readOnly = Boolean.TRUE.equals(request.readOnly());
        int sortOrder = request.sortOrder() != null ? request.sortOrder() : 0;
        boolean enabled = request.enabled() == null || request.enabled();
        List<String> enumValues = normalizeEnumValuesOrEmpty(request.enumValues());

        try {
            AssetMetadataFieldRow created = assetMapper.insertMetadataFieldAndReturn(
                    new AssetMetadataFieldInsertParams(
                            schemaId,
                            tabKey,
                            fieldKey,
                            label,
                            fieldType,
                            required,
                            readOnly,
                            enumValues,
                            normalizeOptionalTextOrNull(request.placeholder()),
                            normalizeOptionalTextOrNull(request.helpText()),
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

        AssetMetadataFieldRow target = findMetadataFieldOrThrow(schemaId, fieldId);
        MergedMetadataFieldUpdate merged = mergeMetadataFieldUpdate(target, request);

        AssetMetadataFieldRow updated =
                assetMapper.updateMetadataFieldAndReturn(
                        new AssetMetadataFieldUpdateParams(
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

    private AssetMetadataFieldRow findMetadataFieldOrThrow(long schemaId, long fieldId) {
        List<AssetMetadataFieldRow> fields = assetMapper.findMetadataFieldsBySchemaId(schemaId);
        return (fields != null ? fields : List.<AssetMetadataFieldRow>of()).stream()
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
            AssetMetadataFieldRow target, AssetMetadataFieldUpdateRequest request) {
        String tabKey = request.tabKey() != null ? normalizeTabKey(request.tabKey()) : target.tabKey();
        String label = request.label() != null ? normalizeNonBlank(request.label(), "label") : target.label();
        String fieldType = request.fieldType() != null ? normalizeFieldType(request.fieldType()) : target.fieldType();
        boolean required = request.required() != null ? request.required() : target.required();
        boolean readOnly = request.readOnly() != null ? request.readOnly() : target.readOnly();
        List<String> enumValues = resolveMergedEnumValues(target, request);
        String placeholder =
                request.placeholder() != null
                        ? normalizeOptionalTextOrNull(request.placeholder())
                        : target.placeholder();
        String helpText =
                request.helpText() != null ? normalizeOptionalTextOrNull(request.helpText()) : target.helpText();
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
            AssetMetadataFieldRow target, AssetMetadataFieldUpdateRequest request) {
        if (request.enumValues() != null) {
            return normalizeEnumValuesOrEmpty(request.enumValues());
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
        AssetMetadataSchemaRow schema = assetMapper.findMetadataSchemaById(schemaId);
        if (schema == null) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND, "스키마를 찾을 수 없습니다.");
        }
    }

    private AssetMetadataFieldResponse toFieldResponse(AssetMetadataFieldRow r) {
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

    private static String normalizeSchemaKey(String raw) {
        String s = raw == null ? null : raw.trim();
        if (s == null || s.isEmpty()) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "schemaKey는 필수입니다.");
        }
        if (s.length() > 128) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "schemaKey는 128자 이하여야 합니다.");
        }
        return s;
    }

    private static String normalizeFieldKey(String raw) {
        String s = raw == null ? null : raw.trim();
        if (s == null || s.isEmpty()) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "fieldKey는 필수입니다.");
        }
        if (s.length() > 128) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "fieldKey는 128자 이하여야 합니다.");
        }
        return s;
    }

    private static String normalizeNonBlank(String raw, String label) {
        String s = raw == null ? null : raw.trim();
        if (s == null || s.isEmpty()) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, label + "은(는) 필수입니다.");
        }
        return s;
    }

    private static String normalizeOptionalTextOrNull(String raw) {
        String s = raw == null ? null : raw.trim();
        return s == null || s.isEmpty() ? null : s;
    }

    private static String normalizeOptionalMimeOrNull(String raw) {
        String s = normalizeOptionalTextOrNull(raw);
        if (s == null) return null;
        return normalizeMimeTypeOrNull(s);
    }

    private static String normalizeOptionalMimePrefixOrNull(String raw) {
        String s = normalizeOptionalTextOrNull(raw);
        if (s == null) return null;
        String upper = s;
        if (!upper.endsWith("/")) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "mimePrefix는 'image/'처럼 '/'로 끝나야 합니다.");
        }
        if (upper.length() > 100) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "mimePrefix가 너무 깁니다.");
        }
        return upper;
    }

    private static String normalizeTabKey(String raw) {
        String s = normalizeOptionalTextOrNull(raw);
        if (s == null) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "tabKey는 필수입니다.");
        }
        String u = s.toUpperCase();
        if (!"BASIC".equals(u) && !"ADVANCED".equals(u) && !"TAGS".equals(u)) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "tabKey는 BASIC, ADVANCED, TAGS 중 하나여야 합니다.");
        }
        return u;
    }

    private static String normalizeFieldType(String raw) {
        String s = normalizeOptionalTextOrNull(raw);
        if (s == null) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "fieldType은 필수입니다.");
        }
        String u = s.toUpperCase();
        if (u.length() > 32) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "fieldType이 너무 깁니다.");
        }
        return u;
    }

    private static List<String> normalizeEnumValuesOrEmpty(List<String> raw) {
        if (raw == null || raw.isEmpty()) return List.of();
        List<String> out = new ArrayList<>();
        for (String v : raw) {
            String s = v == null ? null : v.trim();
            if (s != null && !s.isEmpty()) {
                out.add(s);
            }
        }
        return out;
    }

    private static String normalizeMimeTypeOrNull(String raw) {
        String s = raw == null ? null : raw.trim();
        if (s == null || s.isEmpty()) return null;
        if (s.length() > 100) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "mimeType이 너무 깁니다.");
        }
        if (!s.contains("/") || s.startsWith("/") || s.endsWith("/")) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "mimeType 형식이 올바르지 않습니다.");
        }
        return s;
    }

    private static UserPrincipal requirePrincipal(Authentication authentication) {
        return AuthUtil.requirePrincipal(
                authentication, UserPrincipal.class, "인증 정보를 확인할 수 없습니다.");
    }
}
