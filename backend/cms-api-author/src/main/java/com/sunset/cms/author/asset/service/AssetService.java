package com.sunset.cms.author.asset.service;

import com.sunset.cms.author.asset.dto.response.AssetVersionUploadUrlResponse;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.sunset.cms.author.asset.dto.params.AssetInsertParams;
import com.sunset.cms.author.asset.dto.params.AssetBinaryUpdateParams;
import com.sunset.cms.author.asset.dto.params.AssetFromVersionUpdateParams;
import com.sunset.cms.author.asset.dto.params.AssetRenditionUpdateParams;
import com.sunset.cms.author.asset.dto.params.AssetUpdateParams;
import com.sunset.cms.author.asset.dto.params.AssetVersionInsertParams;
import com.sunset.cms.author.asset.dto.params.AssetListParams;
import com.sunset.cms.author.asset.dto.params.AssetListMode;
import com.sunset.cms.author.asset.dto.request.AssetListFilterRequest;
import com.sunset.cms.author.asset.dto.response.AssetBulkFailureResponse;
import com.sunset.cms.author.asset.dto.response.AssetBulkResultResponse;
import com.sunset.cms.author.asset.dto.response.AssetVersionDetailResponse;
import com.sunset.cms.author.asset.dto.response.AssetVersionItemResponse;
import com.sunset.cms.author.asset.dto.request.AssetCreateRequest;
import com.sunset.cms.author.asset.dto.request.AssetResizeRequest;
import com.sunset.cms.author.asset.dto.request.AssetUpdateRequest;
import com.sunset.cms.author.asset.dto.request.AssetVersionCompleteRequest;
import com.sunset.cms.author.asset.dto.response.AssetApprovalLogResponse;
import com.sunset.cms.author.asset.dto.response.AssetAccessibleGroupsResponse;
import com.sunset.cms.author.asset.dto.response.AssetFacetsResponse;
import com.sunset.cms.author.asset.dto.response.AssetFolderNodeResponse;
import com.sunset.cms.author.asset.dto.response.AssetMetadataFieldResponse;
import com.sunset.cms.author.asset.dto.response.AssetMetadataSchemaResolveResponse;
import com.sunset.cms.author.asset.dto.response.AssetResponse;
import com.sunset.cms.author.asset.dto.row.AssetApprovalLogRow;
import com.sunset.cms.author.asset.dto.row.AssetMetadataFieldRow;
import com.sunset.cms.author.asset.dto.row.AssetMetadataSchemaRow;
import com.sunset.cms.author.asset.dto.row.AssetStorageUuidRow;
import com.sunset.cms.author.asset.dto.row.AssetVersionRow;
import com.sunset.cms.author.asset.dto.request.AssetMetadataFieldCreateRequest;
import com.sunset.cms.author.asset.dto.request.AssetMetadataFieldUpdateRequest;
import com.sunset.cms.author.asset.dto.request.AssetMetadataSchemaCreateRequest;
import com.sunset.cms.author.asset.dto.request.AssetMetadataSchemaUpdateRequest;
import com.sunset.cms.author.asset.dto.response.AssetMetadataSchemaAdminResponse;
import com.sunset.cms.author.asset.mapper.AssetMapper;
import com.sunset.cms.author.asset.mapper.RepositoryMapper;
import com.sunset.cms.common.asset.AssetResourceKeyResolver;
import com.sunset.cms.common.dto.response.SearchResult;
import com.sunset.cms.author.asset.policy.AssetUploadPolicy;
import com.sunset.cms.author.asset.service.support.AssetListParamsFactory;
import com.sunset.cms.author.asset.service.support.AssetTenantContext;
import com.sunset.cms.author.asset.service.support.AssetTenantResolver;
import com.sunset.cms.common.exception.BusinessException;
import com.sunset.cms.common.exception.ErrorCode;
import com.sunset.cms.author.asset.rendition.RenditionWebpEncoder;
import com.sunset.cms.author.asset.service.storage.AuthorStorageUrlIssuer;
import com.sunset.cms.infra.security.UserPrincipal;
import com.sunset.cms.infra.storage.ObjectStorage;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.awt.Graphics2D;
import java.awt.RenderingHints;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.util.Arrays;
import java.time.Instant;
import javax.imageio.ImageIO;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Locale;
import java.util.Objects;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.time.format.DateTimeParseException;
import org.apache.poi.ss.usermodel.Row;
import org.apache.poi.ss.usermodel.Sheet;
import org.apache.poi.xssf.streaming.SXSSFWorkbook;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.context.annotation.Lazy;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.http.HttpHeaders;
import org.springframework.transaction.annotation.Transactional;
import com.sunset.cms.common.util.AuthUtil;
import com.sunset.cms.common.util.CommonUtil;

/**
 * 자산(이미지 등) 애플리케이션 서비스.
 * <ul>
 *   <li>테넌트(저장소 그룹) 격리 및 SUPER_ADMIN / 일반 사용자 권한</li>
 *   <li>목록·facet·휴지통·XLSX 내보내기</li>
 *   <li>스토리지 업로드 완료 후 마스터 등록, 버전 업로드·되돌리기</li>
 *   <li>렌디션 비동기 처리 이벤트 및 콜백({@link #applyRenditionCallback(long, Map)})</li>
 *   <li>동적 메타데이터 스키마 관리 및 커스텀 메타 검증</li>
 * </ul>
 */
@Service
/**
 * AssetService 클래스.
 *
 * 도메인 규칙을 조합하고 트랜잭션 경계를 관리하는 비즈니스 서비스이다.
 * Mapper/외부 연동을 묶어 유스케이스 단위로 처리 결과와 실패 조건을 통제한다.
 */
public class AssetService {

    private static final ObjectMapper JSON = new ObjectMapper();

    private static final String ROLE_SUPER_ADMIN = "ROLE_SUPER_ADMIN";
    private static final String APPROVAL_PENDING = "PENDING";
    private static final String STATE_PROCESSED = "PROCESSED";
    private static final String STATE_PROCESSING = "PROCESSING";
    private static final String STATE_FAILED = "FAILED";
    private static final String THUMBNAIL_FILENAME = "thumbnail.jpg";
    private static final String THUMBNAIL_WEBP_FILENAME = "thumbnail.webp";
    private static final int THUMBNAIL_SIZE_PX = 320;
    private static final String SORT_UPLOADED_DATE = "UPLOADED_DATE";
    private static final String SORT_CREATED_AT = "CREATED_AT";
    private static final String SORT_FILE_SIZE = "FILE_SIZE";
    private static final String ASSET_APPROVAL_APPROVED = "APPROVED";
    private static final String ASSET_APPROVAL_REJECTED = "REJECTED";
    private static final String ASSET_APPROVAL_SUBMITTED = "SUBMITTED";
    private static final String TITLE_KEY = "title";
    private static final String ERROR_INTERNAL_PROCESSING_FAILED = "처리 중 오류가 발생했습니다.";
    private static final String TECH_RENDITIONS = "renditions";
    private static final String TECH_DERIVATIVES = "derivatives";
    private static final String TECH_PROCESSOR = "processor";

    private static final Pattern VERSION_ROOT_PATTERN =
            Pattern.compile("^(asset/[0-9a-fA-F]+)(/versions/.*)?$");

    /** {@code custom_metadata} — 업로드 시 폴더(상대 경로, 정규화됨) */
    private static final String CUSTOM_UPLOAD_FOLDER_PATH = "uploadFolderPath";
    /** {@code custom_metadata} — 모바일 전용 원본 오브젝트 키 (presigned 업로드 결과) */
    private static final String CUSTOM_MOBILE_SOURCE_KEY = "mobileSourceKey";
    /** {@code custom_metadata} — 모바일 파일 원본명(선택) */
    private static final String CUSTOM_MOBILE_SOURCE_ORIGINAL_NAME = "mobileSourceOriginalName";

    private static final int MAX_UPLOAD_FOLDER_PATH_SEGMENTS = 64;
    private static final int MAX_UPLOAD_FOLDER_SEGMENT_LENGTH = 200;
    private static final int MAX_UPLOAD_FOLDER_PATH_CHARS = 1024;
    private static final int MAX_MOBILE_SOURCE_ORIGINAL_NAME_LENGTH = 255;

    private static final Pattern RENDITION_VARIANT =
            Pattern.compile("^(\\d+)\\.(webp|jpg|png)$", Pattern.CASE_INSENSITIVE);

    private static final Pattern PROFILE_RENDITION_VARIANT =
            Pattern.compile("^(pc|mobile)\\.(webp)$", Pattern.CASE_INSENSITIVE);

    private static final Set<Integer> RENDITION_WIDTHS =
            Set.of(320, 640, 960, 1280, 1600);
    private static final String PRESET_PROFILE_V1 = "profile-v1";
    private static final String KIND_RESIZED = "resized";
    private static final String KIND_THUMBNAIL = "thumbnail";
    private static final int MAX_RESIZE_PIXEL = 8192;
    private static final String MIME_IMAGE_PNG = "image/png";
    private static final String MIME_IMAGE_JPEG = "image/jpeg";
    private static final String MIME_IMAGE_WEBP = "image/webp";
    private static final String IMAGE_IO_FORMAT_PNG = "png";
    private static final String OUTPUT_FORMAT_WEBP = "webp";
    private static final String DERIVATIVE_FIELD_FORMAT = "format";
    private static final String DERIVATIVE_FIELD_WIDTH = "width";
    private static final String DERIVATIVE_FIELD_HEIGHT = "height";
    private static final int MAX_EXPORT_ROWS = 100_000;
    private static final int EXPORT_CHUNK_SIZE = 2000;
    private static final int MAX_BULK_IDS = 100;

    private final AssetMapper assetMapper;
    private final RepositoryMapper repositoryMapper;
    private final ObjectStorage objectStorage;
    private final AuthorStorageUrlIssuer storageUrlIssuer;
    private final ApplicationEventPublisher eventPublisher;
    private final RenditionWebpEncoder webpEncoder;
    private final AssetTenantResolver assetTenantResolver;
    private final AssetQueryService assetQueryService;
    private final AssetMetadataSchemaService assetMetadataSchemaService;
    private final AssetService self;

    public AssetService(
            AssetMapper assetMapper,
            RepositoryMapper repositoryMapper,
            ObjectStorage objectStorage,
            AuthorStorageUrlIssuer storageUrlIssuer,
            ApplicationEventPublisher eventPublisher,
            RenditionWebpEncoder webpEncoder,
            AssetTenantResolver assetTenantResolver,
            AssetQueryService assetQueryService,
            AssetMetadataSchemaService assetMetadataSchemaService,
            @Lazy AssetService self) {
        this.assetMapper = assetMapper;
        this.repositoryMapper = repositoryMapper;
        this.objectStorage = objectStorage;
        this.storageUrlIssuer = storageUrlIssuer;
        this.eventPublisher = eventPublisher;
        this.webpEncoder = webpEncoder;
        this.assetTenantResolver = assetTenantResolver;
        this.assetQueryService = assetQueryService;
        this.assetMetadataSchemaService = assetMetadataSchemaService;
        this.self = self;
    }

    @Transactional(readOnly = true)
    public AssetAccessibleGroupsResponse findAccessibleGroupCodes(Authentication authentication) {
        return assetQueryService.findAccessibleGroupCodes(authentication);
    }

    @Transactional(readOnly = true)
    public List<AssetFolderNodeResponse> findFolders(String groupCodeParam, Authentication authentication) {
        return assetQueryService.findFolders(groupCodeParam, authentication);
    }

    @Transactional(readOnly = true)
    public SearchResult<AssetResponse> findAssets(AssetListFilterRequest filter, Authentication authentication) {
        return assetQueryService.findAssets(filter, authentication);
    }

    @Transactional(readOnly = true)
    public AssetFacetsResponse findAssetFacets(AssetListFilterRequest filter, Authentication authentication) {
        return assetQueryService.findAssetFacets(filter, authentication);
    }

    @Transactional(readOnly = true)
    public SearchResult<AssetResponse> findTrashAssets(AssetListFilterRequest filter, Authentication authentication) {
        return assetQueryService.findTrashAssets(filter, authentication);
    }

    /** MIME 에 맞는 활성 스키마를 고르고 필드 정의를 반환합니다(자산 편집 폼용). */
    @Transactional(readOnly = true)
    public AssetMetadataSchemaResolveResponse resolveMetadataSchema(
            String mimeType,
            Authentication authentication) {
        return assetMetadataSchemaService.resolveMetadataSchema(mimeType, authentication);
    }

    @Transactional(readOnly = true)
    public List<AssetMetadataSchemaAdminResponse> findAllMetadataSchemas(Authentication authentication) {
        return assetMetadataSchemaService.findAllMetadataSchemas(authentication);
    }

    @Transactional(readOnly = true)
    public AssetMetadataSchemaAdminResponse findMetadataSchemaById(long id, Authentication authentication) {
        return assetMetadataSchemaService.findMetadataSchemaById(id, authentication);
    }

    public AssetMetadataSchemaAdminResponse createMetadataSchema(
            AssetMetadataSchemaCreateRequest request,
            Authentication authentication) {
        return assetMetadataSchemaService.createMetadataSchema(request, authentication);
    }

    public AssetMetadataSchemaAdminResponse updateMetadataSchema(
            long id,
            AssetMetadataSchemaUpdateRequest request,
            Authentication authentication) {
        return assetMetadataSchemaService.updateMetadataSchema(id, request, authentication);
    }

    public void deleteMetadataSchema(long id, Authentication authentication) {
        assetMetadataSchemaService.deleteMetadataSchema(id, authentication);
    }

    public AssetMetadataFieldResponse createMetadataField(
            long schemaId,
            AssetMetadataFieldCreateRequest request,
            Authentication authentication) {
        return assetMetadataSchemaService.createMetadataField(schemaId, request, authentication);
    }

    public AssetMetadataFieldResponse updateMetadataField(
            long schemaId,
            long fieldId,
            AssetMetadataFieldUpdateRequest request,
            Authentication authentication) {
        return assetMetadataSchemaService.updateMetadataField(schemaId, fieldId, request, authentication);
    }

    public void deleteMetadataField(long schemaId, long fieldId, Authentication authentication) {
        assetMetadataSchemaService.deleteMetadataField(schemaId, fieldId, authentication);
    }

    /** 선택 ID 를 휴지통으로 이동(소프트 삭제). 실패 건은 {@link AssetBulkResultResponse#failed()}에 담깁니다. */
    public AssetBulkResultResponse bulkDelete(List<Long> ids, Authentication authentication) {
        List<Long> targetIds = normalizeBulkIds(ids);
        List<Long> succeeded = new ArrayList<>();
        List<AssetBulkFailureResponse> failed = new ArrayList<>();
        for (Long id : targetIds) {
            try {
                self.delete(id, authentication);
                succeeded.add(id);
            } catch (BusinessException e) {
                failed.add(new AssetBulkFailureResponse(id, e.getErrorCode().getCode(), e.getMessage()));
            } catch (RuntimeException e) {
                failed.add(new AssetBulkFailureResponse(id, ErrorCode.INTERNAL_ERROR.getCode(), ERROR_INTERNAL_PROCESSING_FAILED));
            }
        }
        return new AssetBulkResultResponse(targetIds.size(), succeeded, failed);
    }

    /** 휴지통 자산을 복구합니다. */
    public AssetBulkResultResponse bulkRestore(List<Long> ids, Authentication authentication) {
        List<Long> targetIds = normalizeBulkIds(ids);
        List<Long> succeeded = new ArrayList<>();
        List<AssetBulkFailureResponse> failed = new ArrayList<>();
        for (Long id : targetIds) {
            try {
                self.restore(id, authentication);
                succeeded.add(id);
            } catch (BusinessException e) {
                failed.add(new AssetBulkFailureResponse(id, e.getErrorCode().getCode(), e.getMessage()));
            } catch (RuntimeException e) {
                failed.add(new AssetBulkFailureResponse(id, ErrorCode.INTERNAL_ERROR.getCode(), ERROR_INTERNAL_PROCESSING_FAILED));
            }
        }
        return new AssetBulkResultResponse(targetIds.size(), succeeded, failed);
    }

    /** 휴지통에서 영구 삭제(DB 및 스토리지 prefix). */
    public AssetBulkResultResponse bulkPurge(List<Long> ids, Authentication authentication) {
        List<Long> targetIds = normalizeBulkIds(ids);
        List<Long> succeeded = new ArrayList<>();
        List<AssetBulkFailureResponse> failed = new ArrayList<>();
        for (Long id : targetIds) {
            try {
                self.purge(id, authentication);
                succeeded.add(id);
            } catch (BusinessException e) {
                failed.add(new AssetBulkFailureResponse(id, e.getErrorCode().getCode(), e.getMessage()));
            } catch (RuntimeException e) {
                failed.add(new AssetBulkFailureResponse(id, ErrorCode.INTERNAL_ERROR.getCode(), ERROR_INTERNAL_PROCESSING_FAILED));
            }
        }
        return new AssetBulkResultResponse(targetIds.size(), succeeded, failed);
    }

    /** 태그를 병합(추가)합니다. */
    public AssetBulkResultResponse bulkAddTags(List<Long> ids, List<String> tags, Authentication authentication) {
        List<Long> targetIds = normalizeBulkIds(ids);
        List<String> normalizedTags = normalizeBulkTags(tags);
        UserPrincipal principal = requirePrincipal(authentication);
        boolean isSuperAdmin = ROLE_SUPER_ADMIN.equals(principal.role());
        List<Long> succeeded = new ArrayList<>();
        List<AssetBulkFailureResponse> failed = new ArrayList<>();
        for (Long id : targetIds) {
            try {
                AssetResponse existing = requireAssetAndAuthorizeUpdate(id, principal, isSuperAdmin);
                Set<String> merged = new LinkedHashSet<>(existing.tags() == null ? List.of() : existing.tags());
                merged.addAll(normalizedTags);
                assetMapper.updateTagsById(id, List.copyOf(merged), principal.userId());
                succeeded.add(id);
            } catch (BusinessException e) {
                failed.add(new AssetBulkFailureResponse(id, e.getErrorCode().getCode(), e.getMessage()));
            } catch (RuntimeException e) {
                failed.add(new AssetBulkFailureResponse(id, ErrorCode.INTERNAL_ERROR.getCode(), ERROR_INTERNAL_PROCESSING_FAILED));
            }
        }
        return new AssetBulkResultResponse(targetIds.size(), succeeded, failed);
    }

    /** 태그를 제거합니다. */
    public AssetBulkResultResponse bulkRemoveTags(List<Long> ids, List<String> tags, Authentication authentication) {
        List<Long> targetIds = normalizeBulkIds(ids);
        List<String> normalizedTags = normalizeBulkTags(tags);
        Set<String> removeSet = new LinkedHashSet<>(normalizedTags);
        UserPrincipal principal = requirePrincipal(authentication);
        boolean isSuperAdmin = ROLE_SUPER_ADMIN.equals(principal.role());
        List<Long> succeeded = new ArrayList<>();
        List<AssetBulkFailureResponse> failed = new ArrayList<>();
        for (Long id : targetIds) {
            try {
                AssetResponse existing = requireAssetAndAuthorizeUpdate(id, principal, isSuperAdmin);
                Set<String> next = new LinkedHashSet<>(existing.tags() == null ? List.of() : existing.tags());
                next.removeAll(removeSet);
                assetMapper.updateTagsById(id, List.copyOf(next), principal.userId());
                succeeded.add(id);
            } catch (BusinessException e) {
                failed.add(new AssetBulkFailureResponse(id, e.getErrorCode().getCode(), e.getMessage()));
            } catch (RuntimeException e) {
                failed.add(new AssetBulkFailureResponse(id, ErrorCode.INTERNAL_ERROR.getCode(), ERROR_INTERNAL_PROCESSING_FAILED));
            }
        }
        return new AssetBulkResultResponse(targetIds.size(), succeeded, failed);
    }

    /**
     * 스토리지에 업로드 완료된 오브젝트를 바탕으로 자산 마스터를 등록하고, 필요 시 v1 버전·렌디션 이벤트를 발행합니다.
     */
    @Transactional
    public AssetResponse create(AssetCreateRequest request, Authentication authentication) {
        AssetTenantContext tenant = assetTenantResolver.resolveTenant(null, authentication);
        UserPrincipal principal = requirePrincipal(authentication);

        String normalizedMime = validateAndNormalizeMimeForCreate(request);
        long size = resolveFileSizeForCreate(request);
        validateFileSizeAllowedForCreate(normalizedMime, size);

        String sanitizedFileKey = sanitizeFileKey(request.fileKey());
        String resolvedGroupCode = resolveGroupCodeForCreate(tenant, request.groupCode());

        List<String> tags = request.tags() != null ? request.tags() : List.of();
        LocalDate uploadedDateObj = resolveUploadedDateForCreate(request.uploadedDate());

        String title = resolveTitleForCreate(request);
        String description = normalizeBlankDescriptionToNull(request.description());

        String checksum = normalizeChecksumOrNull(request.checksumSha256());
        Map<String, Object> technical = copyMapOrEmpty(request.technicalMetadata());
        Map<String, Object> custom = sanitizeAssetCustomMetadataForCreate(normalizedMime, request.customMetadata());
        String creatorTool = normalizeCreatorToolOrNull(request.creatorTool());

        boolean wantUploadWebpDerivative =
                Boolean.TRUE.equals(request.saveWebpDerivative())
                        && AssetUploadPolicy.requiresAsyncRendition(normalizedMime);
        String processingState = wantUploadWebpDerivative ? STATE_PROCESSING : STATE_PROCESSED;

        AssetResponse created =
                insertNewAssetMaster(
                        request,
                        principal,
                        new NewAssetInsertContext(
                                resolvedGroupCode,
                                sanitizedFileKey,
                                title,
                                description,
                                normalizedMime,
                                size,
                                tags,
                                checksum,
                                technical,
                                creatorTool,
                                processingState,
                                custom,
                                uploadedDateObj));

        publishRenditionRequestedIfProcessing(created, processingState);
        insertInitialAssetVersionSnapshot(created, principal);
        ensureThumbnailObjectsAfterCreateIfImage(created, principal, wantUploadWebpDerivative);
        return created;
    }

    private static String validateAndNormalizeMimeForCreate(AssetCreateRequest request) {
        String normalizedMime = AssetUploadPolicy.normalizeMimeOrNull(request.mimeType());
        if (normalizedMime == null) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "mimeType이 필요합니다.");
        }
        if (!AssetUploadPolicy.isAllowedMime(normalizedMime)) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "지원하지 않는 mimeType 입니다.");
        }
        return normalizedMime;
    }

    private static long resolveFileSizeForCreate(AssetCreateRequest request) {
        return request.fileSize();
    }

    private static void validateFileSizeAllowedForCreate(String normalizedMime, long size) {
        if (!AssetUploadPolicy.isFileSizeAllowed(normalizedMime, size)) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "파일 용량 제한을 초과했거나 fileSize가 올바르지 않습니다.");
        }
    }

    private static String resolveTitleForCreate(AssetCreateRequest request) {
        return request.title() != null && !request.title().isBlank()
                ? request.title().trim()
                : request.originalName();
    }

    private static String normalizeBlankDescriptionToNull(String description) {
        if (description != null && description.isBlank()) {
            return null;
        }
        return description;
    }

    private static String normalizeCreatorToolOrNull(String creatorTool) {
        String t = creatorTool != null ? creatorTool.trim() : null;
        if (t != null && t.isEmpty()) {
            return null;
        }
        return t;
    }

    private record NewAssetInsertContext(
            String resolvedGroupCode,
            String sanitizedFileKey,
            String title,
            String description,
            String normalizedMime,
            long size,
            List<String> tags,
            String checksum,
            Map<String, Object> technical,
            String creatorTool,
            String processingState,
            Map<String, Object> custom,
            LocalDate uploadedDateObj) {}

    private AssetResponse insertNewAssetMaster(
            AssetCreateRequest request, UserPrincipal principal, NewAssetInsertContext ctx) {
        return AssetResponse.from(assetMapper.insertAndReturn(
                new AssetInsertParams(
                        ctx.resolvedGroupCode(),
                        null,
                        ctx.sanitizedFileKey(),
                        request.originalName(),
                        ctx.title(),
                        ctx.description(),
                        ctx.normalizedMime(),
                        ctx.size(),
                        request.width(),
                        request.height(),
                        ctx.tags(),
                        request.altText(),
                        ctx.checksum(),
                        ctx.technical(),
                        ctx.creatorTool(),
                        APPROVAL_PENDING,
                        ctx.processingState(),
                        principal.userId(),
                        ctx.custom(),
                        principal.userId(),
                        ctx.uploadedDateObj())));
    }

    private void publishRenditionRequestedIfProcessing(AssetResponse created, String processingState) {
        if (!STATE_PROCESSING.equals(processingState)) {
            return;
        }
        eventPublisher.publishEvent(
                new AssetRenditionRequestedEvent(
                        created.id(), created.fileKey(), created.mimeType(), PRESET_PROFILE_V1));
    }

    private void insertInitialAssetVersionSnapshot(AssetResponse created, UserPrincipal principal) {
        assetMapper.insertAssetVersionAndReturn(
                new AssetVersionInsertParams(
                        created.id(),
                        1,
                        created.fileKey(),
                        created.originalName(),
                        created.title(),
                        created.description(),
                        created.mimeType(),
                        created.fileSize() == null ? 0L : created.fileSize(),
                        created.width(),
                        created.height(),
                        created.tags() == null ? List.of() : created.tags(),
                        nonNullAltTextForVersionSnapshot(created.altText()),
                        created.checksumSha256(),
                        created.technicalMetadata() == null ? Map.of() : created.technicalMetadata(),
                        created.metadataUpdatedAt(),
                        created.creatorTool(),
                        created.approvalStatus(),
                        created.processingState(),
                        created.customMetadata() == null ? Map.of() : created.customMetadata(),
                        "initial",
                        principal.userId()));
    }

    private void ensureThumbnailObjectsAfterCreateIfImage(
            AssetResponse created, UserPrincipal principal, boolean wantUploadWebpDerivative) {
        if (created.mimeType() == null || !created.mimeType().toLowerCase(Locale.ROOT).startsWith("image/")) {
            return;
        }
        ensureThumbnailObjects(
                created.id(),
                created.fileKey(),
                created.fileKey(),
                created.mimeType(),
                principal.userId(),
                created.processingState(),
                wantUploadWebpDerivative);
    }

    /**
     * 내부 렌디션 프로세서가 완료/실패 시 호출하는 콜백. {@code technical_metadata.renditions}·{@code processor}를 갱신합니다.
     */
    @Transactional
    public AssetResponse applyRenditionCallback(long assetId, Map<String, Object> req) {
        AssetResponse existing = AssetResponse.from(assetMapper.selectById(assetId));
        if (existing == null) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND, "자산을 찾을 수 없습니다.");
        }
        if (req == null) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "status는 PROCESSED 또는 FAILED 여야 합니다.");
        }

        Object statusObj = req.get("status");
        String status = statusObj == null ? "" : String.valueOf(statusObj).trim().toUpperCase();
        String nextState;
        if (STATE_PROCESSED.equals(status)) {
            nextState = STATE_PROCESSED;
        } else if (STATE_FAILED.equals(status)) {
            nextState = STATE_FAILED;
        } else {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "status는 PROCESSED 또는 FAILED 여야 합니다.");
        }

        List<Map<String, Object>> renditions = coerceStringKeyMapList(req.get(TECH_RENDITIONS));
        List<Map<String, Object>> derivatives = coerceStringKeyMapList(req.get(TECH_DERIVATIVES));
        Map<String, Object> processor = requireProcessorMap(req);

        Map<String, Object> technical = copyMapOrEmpty(existing.technicalMetadata());
        if (req.containsKey(TECH_RENDITIONS)) {
            technical.put(TECH_RENDITIONS, renditions);
        }
        if (req.containsKey(TECH_DERIVATIVES)) {
            technical.put(TECH_DERIVATIVES, derivatives);
        }
        technical.put(TECH_PROCESSOR, processor);

        String lastModifiedBy = existing.lastModifiedBy();
        AssetResponse updated = AssetResponse.from(assetMapper.updateRenditionsAndReturn(
                new AssetRenditionUpdateParams(assetId, technical, nextState, lastModifiedBy)));
        if (updated == null) {
            throw new BusinessException(ErrorCode.INTERNAL_ERROR, "렌디션 상태 반영에 실패했습니다.");
        }
        return updated;
    }

    private static Map<String, Object> requireProcessorMap(Map<String, Object> req) {
        Object processorObj = req.get(TECH_PROCESSOR);
        if (!(processorObj instanceof Map<?, ?> raw)) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "processor는 객체여야 합니다.");
        }
        return toStringKeyMap(raw);
    }

    private static Map<String, Object> toStringKeyMap(Map<?, ?> rawMap) {
        Map<String, Object> typed = new HashMap<>();
        for (Map.Entry<?, ?> entry : rawMap.entrySet()) {
            if (entry.getKey() instanceof String key) {
                typed.put(key, entry.getValue());
            }
        }
        return typed;
    }

    private static List<Map<String, Object>> coerceStringKeyMapList(Object listObj) {
        if (!(listObj instanceof List<?> list)) {
            return List.of();
        }
        List<Map<String, Object>> out = new ArrayList<>();
        for (Object x : list) {
            if (x instanceof Map<?, ?> m) {
                out.add(toStringKeyMap(m));
            }
        }
        return List.copyOf(out);
    }

    /** 렌디션을 다시 생성하도록 상태를 PROCESSING 으로 두고 비동기 이벤트를 발행합니다. */
    @Transactional
    public AssetResponse reprocessRenditions(long id, Authentication authentication) {
        requirePrincipal(authentication);
        AssetResponse existing = AssetResponse.from(assetMapper.selectById(id));
        if (existing == null) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND, "자산을 찾을 수 없습니다.");
        }

        // 상태를 PROCESSING으로 되돌리고(렌디션 목록은 유지), 커밋 이후 작업 요청
        Map<String, Object> technical = copyMapOrEmpty(existing.technicalMetadata());
        String lastModifiedBy = existing.lastModifiedBy();
        AssetResponse updated = AssetResponse.from(assetMapper.updateRenditionsAndReturn(
                new AssetRenditionUpdateParams(id, technical, STATE_PROCESSING, lastModifiedBy)));
        if (updated == null) {
            throw new BusinessException(ErrorCode.INTERNAL_ERROR, "재처리 상태 변경에 실패했습니다.");
        }
        eventPublisher.publishEvent(new AssetRenditionRequestedEvent(
                updated.id(),
                updated.fileKey(),
                updated.mimeType(),
                PRESET_PROFILE_V1
        ));
        return updated;
    }

    private String resolveGroupCodeForCreate(AssetTenantContext tenant, String requestGroupCode) {
        if (tenant == null) {
            throw new BusinessException(ErrorCode.INTERNAL_ERROR, "테넌트 정보를 확인할 수 없습니다.");
        }

        if (!tenant.superAdmin()) {
            if (tenant.groupCodeFilter() == null || tenant.groupCodeFilter().isBlank()) {
                throw new BusinessException(ErrorCode.ACCESS_DENIED, "사용자 그룹 정보를 확인할 수 없습니다.");
            }
            return tenant.groupCodeFilter();
        }

        String g = requestGroupCode == null ? null : requestGroupCode.trim();
        if (g == null || g.isEmpty()) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "groupCode는 필수입니다.");
        }

        String enabled = repositoryMapper.selectEnabledRepositoryByCode(g);
        if (enabled == null || enabled.isBlank()) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "유효하지 않은 groupCode입니다.");
        }
        return enabled;
    }

    private static LocalDate resolveUploadedDateForCreate(String requestUploadedDate) {
        String s = requestUploadedDate == null ? null : requestUploadedDate.trim();
        if (s != null && !s.isEmpty()) {
            try {
                return LocalDate.parse(s);
            } catch (DateTimeParseException e) {
                throw new BusinessException(ErrorCode.INVALID_INPUT, "uploadedDate는 YYYY-MM-DD 형식이어야 합니다.");
            }
        }
        return LocalDate.now();
    }

    /** 단일 자산 상세. 삭제된 자산이거나 테넌트가 다르면 거부합니다. */
    public AssetResponse findById(long id, Authentication authentication) {
        return self.findById(id, (String) null, authentication);
    }

    /** 단일 자산 상세. {@code groupCodeParam}이 있으면 해당 그룹 범위로 제한합니다. */
    @Transactional(readOnly = true)
    public AssetResponse findById(long id, String groupCodeParam, Authentication authentication) {
        AssetTenantContext tenant = assetTenantResolver.resolveTenant(groupCodeParam, authentication);
        AssetResponse asset = AssetResponse.from(assetMapper.selectById(id));
        if (asset == null) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND, "자산을 찾을 수 없습니다.");
        }
        if (Boolean.TRUE.equals(asset.deleted())) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND, "삭제된 자산입니다.");
        }
        if (!tenant.superAdmin()
                && (asset.groupCode() == null
                || tenant.groupCodeFilter() == null
                || tenant.groupCodeFilter().isBlank()
                || !asset.groupCode().equals(tenant.groupCodeFilter()))) {
            throw new BusinessException(ErrorCode.ACCESS_DENIED, "접근 권한이 없습니다.");
        }
        return asset;
    }

    /**
     * 자산의 “루트 디렉터리”를 반환합니다.
     *
     * <p>신규 규칙: {@code {groupCode}/{storageUuid}/vN/{filename}}</p>
     * <ul>
     *   <li>루트: {@code {groupCode}/{storageUuid}}</li>
     *   <li>버전 디렉터리: {@code {groupCode}/{storageUuid}/vN}</li>
     * </ul>
     *
     * <p>레거시 규칙(일부 환경): {@code UUID/v1/{filename}} 또는 {@code asset/{uuid}...} 등을 역호환으로 해석합니다.</p>
     */
    private static String assetRootKey(String fileKey) {
        if (fileKey == null || fileKey.isBlank()) {
            return fileKey;
        }
        String trimmed = fileKey.trim().replace('\\', '/');
        Matcher m = VERSION_ROOT_PATTERN.matcher(trimmed);
        if (m.matches()) {
            return m.group(1);
        }
        Matcher versionDir = Pattern.compile("^(.+?)/v\\d+/[^/]+$").matcher(trimmed);
        if (versionDir.matches()) {
            return versionDir.group(1);
        }
        int idx = trimmed.indexOf("/versions/");
        if (idx > 0) {
            return trimmed.substring(0, idx);
        }
        int lastSlash = trimmed.lastIndexOf('/');
        if (lastSlash > 0) {
            return trimmed.substring(0, lastSlash);
        }
        return trimmed;
    }

    private static String storageUuidRootKey(String fileKey) {
        String k = sanitizeFileKey(fileKey);
        String[] parts = k.split("/");
        for (String raw : parts) {
            String s = raw == null ? "" : raw.trim().toLowerCase(Locale.ROOT);
            if (s.matches("^[a-f0-9]{32}$")) {
                return s;
            }
        }
        throw new BusinessException(ErrorCode.INTERNAL_ERROR, "storageUuid 형식이 올바르지 않습니다.");
    }

    /** 자산의 버전 이력 요약 목록. */
    @Transactional(readOnly = true)
    public List<AssetVersionItemResponse> findAssetVersions(long assetId, Authentication authentication) {
        UserPrincipal principal = requirePrincipal(authentication);
        boolean isSuperAdmin = ROLE_SUPER_ADMIN.equals(principal.role());
        AssetResponse existing = AssetResponse.from(assetMapper.selectById(assetId));
        if (existing == null || Boolean.TRUE.equals(existing.deleted())) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND, "자산을 찾을 수 없습니다.");
        }
        if (!isSuperAdmin && !userMayAccessAssetGroup(principal.userId(), existing.groupCode())) {
            throw new BusinessException(ErrorCode.ACCESS_DENIED, "접근 권한이 없습니다.");
        }
        return assetMapper.selectAssetVersions(assetId).stream()
                .map(v -> new AssetVersionItemResponse(
                        v.versionNo() == null ? 0 : v.versionNo(),
                        v.originalName(),
                        v.mimeType(),
                        v.fileSize() == null ? 0L : v.fileSize(),
                        v.checksumSha256(),
                        v.comment(),
                        v.createdAt(),
                        v.createdBy()
                ))
                .toList();
    }

    /** 특정 버전 번호의 스냅샷 상세. */
    @Transactional(readOnly = true)
    public AssetVersionDetailResponse findAssetVersionDetail(long assetId, int versionNo, Authentication authentication) {
        UserPrincipal principal = requirePrincipal(authentication);
        boolean isSuperAdmin = ROLE_SUPER_ADMIN.equals(principal.role());
        AssetResponse existing = AssetResponse.from(assetMapper.selectById(assetId));
        if (existing == null || Boolean.TRUE.equals(existing.deleted())) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND, "자산을 찾을 수 없습니다.");
        }
        if (!isSuperAdmin && !userMayAccessAssetGroup(principal.userId(), existing.groupCode())) {
            throw new BusinessException(ErrorCode.ACCESS_DENIED, "접근 권한이 없습니다.");
        }
        AssetVersionRow v = assetMapper.selectAssetVersionByNo(assetId, versionNo);
        if (v == null) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND, "버전을 찾을 수 없습니다.");
        }
        return toVersionDetail(v);
    }

    /**
     * 다음 버전 번호를 예약하고, 해당 경로로 PUT 할 수 있는 업로드 URL·fileKey 등을 반환합니다.
     */
    @Transactional(readOnly = true)
    public AssetVersionUploadUrlResponse createVersionUploadUrl(
            long assetId,
            String filename,
            String contentType,
            String comment,
            Authentication authentication,
            HttpServletRequest httpRequest
    ) {
        UserPrincipal principal = requirePrincipal(authentication);
        boolean isSuperAdmin = ROLE_SUPER_ADMIN.equals(principal.role());
        AssetResponse existing = AssetResponse.from(assetMapper.selectById(assetId));
        if (existing == null || Boolean.TRUE.equals(existing.deleted())) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND, "자산을 찾을 수 없습니다.");
        }
        if (!isSuperAdmin && !userMayAccessAssetGroup(principal.userId(), existing.groupCode())) {
            throw new BusinessException(ErrorCode.ACCESS_DENIED, "접근 권한이 없습니다.");
        }

        Integer maxObj = assetMapper.selectMaxAssetVersionNo(assetId);
        int max = maxObj == null ? 0 : maxObj;
        int next = Math.max(1, max + 1);

        String root = assetRootKey(existing.fileKey());
        String stableName = requireStableOriginalName(existing);
        String key = sanitizeFileKey(root + "/v" + next + "/" + stableName);
        String ct = (contentType == null || contentType.isBlank()) ? "application/octet-stream" : contentType.trim();
        String url = storageUrlIssuer.buildClientUploadUrl(key, ct, httpRequest);

        return new AssetVersionUploadUrlResponse(url, key, next, comment, filename);
    }

    private static String requireStableOriginalName(AssetResponse existing) {
        String name = existing.originalName();
        if (name == null || name.isBlank()) {
            throw new BusinessException(ErrorCode.INTERNAL_ERROR, "원본 파일명이 비어 있습니다.");
        }
        String safeName = name.trim().replace("..", "").replace("/", "").replace("\\", "");
        if (safeName.isBlank()) {
            throw new BusinessException(ErrorCode.INTERNAL_ERROR, "원본 파일명이 올바르지 않습니다.");
        }
        return safeName;
    }

    /**
     * 버전 파일 업로드 완료 후 버전 행을 확정하고, 선택 시 현재 마스터를 갱신·렌디션을 요청합니다.
     */
    @Transactional
    public AssetVersionDetailResponse completeVersionUpload(
            long assetId,
            AssetVersionCompleteRequest request,
            Authentication authentication
    ) {
        UserPrincipal principal = requirePrincipal(authentication);
        boolean isSuperAdmin = ROLE_SUPER_ADMIN.equals(principal.role());
        AssetResponse existing = requireAssetAndAuthorizeUpdate(assetId, principal, isSuperAdmin);
        if (Boolean.TRUE.equals(existing.deleted())) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND, "삭제된 자산입니다.");
        }

        Integer maxObj = assetMapper.selectMaxAssetVersionNo(assetId);
        int expectedNext = (maxObj == null ? 0 : maxObj) + 1;
        int versionNo = request.versionNo();
        if (versionNo != expectedNext) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "versionNo가 올바르지 않습니다. expected=" + expectedNext);
        }

        String safeKey = sanitizeFileKey(request.fileKey());
        boolean makeCurrent = request.makeCurrent() == null || Boolean.TRUE.equals(request.makeCurrent());

        String normalizedVersionMime = AssetUploadPolicy.normalizeMimeOrNull(request.mimeType());
        if (normalizedVersionMime == null) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "mimeType이 필요합니다.");
        }
        boolean wantUploadWebpDerivative =
                Boolean.TRUE.equals(request.saveWebpDerivative())
                        && AssetUploadPolicy.requiresAsyncRendition(normalizedVersionMime);
        String processingState = wantUploadWebpDerivative ? STATE_PROCESSING : STATE_PROCESSED;

        java.time.LocalDateTime now = java.time.LocalDateTime.now(ZoneOffset.UTC);
        AssetVersionRow inserted = assetMapper.insertAssetVersionAndReturn(new AssetVersionInsertParams(
                assetId,
                versionNo,
                safeKey,
                request.originalName(),
                request.originalName(),
                existing.description(),
                normalizedVersionMime,
                request.fileSize(),
                request.width(),
                request.height(),
                existing.tags() == null ? List.of() : existing.tags(),
                nonNullAltTextForVersionSnapshot(existing.altText()),
                normalizeChecksumOrNull(request.checksumSha256()),
                Map.of(),
                now,
                existing.creatorTool(),
                existing.approvalStatus(),
                processingState,
                existing.customMetadata() == null ? Map.of() : existing.customMetadata(),
                request.comment(),
                principal.userId()
        ));

        if (makeCurrent) {
            // 스펙: 버전 폴더(/vN/) 자체가 원본 위치이며, 마스터는 “현재 버전 fileKey”로 갱신한다.
            ensureThumbnailObjects(assetId, safeKey, safeKey, normalizedVersionMime, principal.userId(), processingState, wantUploadWebpDerivative);

            AssetResponse updated = AssetResponse.from(assetMapper.updateBinaryAndReturn(
                    new AssetBinaryUpdateParams(
                            assetId,
                            safeKey,
                            existing.originalName(),
                            normalizedVersionMime,
                            request.fileSize(),
                            request.width(),
                            request.height(),
                            inserted.checksumSha256(),
                            processingState,
                            principal.userId()
                    )
            ));
            if (updated == null) {
                throw new BusinessException(ErrorCode.INTERNAL_ERROR, "자산 버전 전환에 실패했습니다.");
            }
            assetMapper.updateCurrentVersionNo(assetId, versionNo, principal.userId());
            // 새 버전 업로드는 재심의 대상: 기존 APPROVED를 유지하지 않고 PENDING으로 리셋한다.
            assetMapper.updateAssetApprovalStatus(assetId, APPROVAL_PENDING, principal.userId());
            if (STATE_PROCESSING.equals(processingState)) {
                eventPublisher.publishEvent(new AssetRenditionRequestedEvent(
                        updated.id(),
                        updated.fileKey(),
                        updated.mimeType(),
                        PRESET_PROFILE_V1
                ));
            }
        }
        return toVersionDetail(inserted);
    }

    /**
     * 과거 버전 스냅샷을 복사해 새 버전 행을 만들고, 마스터를 해당 내용으로 맞춥니다.
     */
    @Transactional
    public AssetVersionDetailResponse makeVersionCurrent(
            long assetId,
            int versionNo,
            String comment,
            Authentication authentication
    ) {
        UserPrincipal principal = requirePrincipal(authentication);
        boolean isSuperAdmin = ROLE_SUPER_ADMIN.equals(principal.role());
        AssetResponse existing = requireAssetAndAuthorizeUpdate(assetId, principal, isSuperAdmin);
        if (Boolean.TRUE.equals(existing.deleted())) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND, "삭제된 자산입니다.");
        }
        AssetVersionRow target = assetMapper.selectAssetVersionByNo(assetId, versionNo);
        if (target == null) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND, "버전을 찾을 수 없습니다.");
        }

        Integer maxObj = assetMapper.selectMaxAssetVersionNo(assetId);
        int max = maxObj == null ? 0 : maxObj;
        int next = Math.max(1, max + 1);
        String c = (comment == null || comment.isBlank()) ? ("rollback to v" + versionNo) : comment.trim();

        AssetVersionRow inserted = assetMapper.insertAssetVersionAndReturn(new AssetVersionInsertParams(
                assetId,
                next,
                target.fileKey(),
                target.originalName(),
                target.title(),
                target.description(),
                target.mimeType(),
                target.fileSize(),
                target.width(),
                target.height(),
                target.tags() == null ? List.of() : target.tags(),
                nonNullAltTextForVersionSnapshot(target.altText()),
                target.checksumSha256(),
                target.technicalMetadata() == null ? Map.of() : target.technicalMetadata(),
                target.metadataUpdatedAt(),
                target.creatorTool(),
                target.approvalStatus(),
                target.processingState(),
                target.customMetadata() == null ? Map.of() : target.customMetadata(),
                c,
                principal.userId()
        ));

        // 스펙: 선택한 버전의 fileKey를 그대로 현재 마스터로 사용한다(복사 없음).
        String targetKey = sanitizeFileKey(target.fileKey());
        ensureThumbnailObjects(assetId, targetKey, targetKey, target.mimeType(), principal.userId(), target.processingState(), false);

        AssetResponse updated = AssetResponse.from(assetMapper.updateFromVersionAndReturn(
                new AssetFromVersionUpdateParams(
                        assetId,
                        targetKey,
                        existing.originalName(),
                        target.title(),
                        target.description(),
                        target.mimeType(),
                        target.fileSize(),
                        target.width(),
                        target.height(),
                        target.tags() == null ? List.of() : target.tags(),
                        nonNullAltTextForVersionSnapshot(target.altText()),
                        target.checksumSha256(),
                        target.technicalMetadata() == null ? Map.of() : target.technicalMetadata(),
                        target.creatorTool(),
                        target.approvalStatus(),
                        target.processingState(),
                        target.customMetadata() == null ? Map.of() : target.customMetadata(),
                        principal.userId()
                )
        ));
        if (updated == null) {
            throw new BusinessException(ErrorCode.INTERNAL_ERROR, "자산 버전 전환에 실패했습니다.");
        }
        assetMapper.updateCurrentVersionNo(assetId, next, principal.userId());
        assetMapper.updateAssetApprovalStatus(assetId, APPROVAL_PENDING, principal.userId());
        return toVersionDetail(inserted);
    }

    private void ensureThumbnailObjects(
            long assetId,
            String stableOriginalKey,
            String versionOriginalKey,
            String normalizedMime,
            String lastModifiedBy,
            String processingState,
            boolean preferWebpThumb
    ) {
        if (normalizedMime == null || !normalizedMime.toLowerCase(Locale.ROOT).startsWith("image/")) {
            return;
        }
        byte[] originalBytes = objectStorage.getObjectBytes(stableOriginalKey);
        byte[] thumbBytes = preferWebpThumb ? encodeThumbnailWebp(originalBytes) : encodeThumbnailJpeg(originalBytes);
        String thumbFilename = preferWebpThumb ? THUMBNAIL_WEBP_FILENAME : THUMBNAIL_FILENAME;
        String thumbMime = preferWebpThumb ? MIME_IMAGE_WEBP : MIME_IMAGE_JPEG;

        String root = assetRootKey(stableOriginalKey);
        int stableVersionNo = extractVersionNoOrDefault(stableOriginalKey, 1);
        String stableThumbKey = sanitizeFileKey(root + "/v" + stableVersionNo + "/" + thumbFilename);
        objectStorage.putObject(stableThumbKey, thumbBytes, thumbMime);

        String versionRoot = assetRootKey(versionOriginalKey);
        int versionNo = extractVersionNoOrDefault(versionOriginalKey, 1);
        String versionThumbKey = sanitizeFileKey(versionRoot + "/v" + versionNo + "/" + thumbFilename);
        objectStorage.putObject(versionThumbKey, thumbBytes, thumbMime);

        // 목록/미리보기에서 안정 썸네일로 쓰도록 derivatives에 기록한다.
        AssetResponse latest = AssetResponse.from(assetMapper.selectById(assetId));
        if (latest == null) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND, "자산을 찾을 수 없습니다.");
        }
        Map<String, Object> technical = copyMapOrEmpty(latest.technicalMetadata());
        List<Map<String, Object>> derivs = new ArrayList<>(parseDerivativesList(technical));
        derivs.removeIf(m -> KIND_THUMBNAIL.equals(String.valueOf(m.get("kind")))
                || THUMBNAIL_FILENAME.equals(lastPathSegment(String.valueOf(m.get("key"))))
                || THUMBNAIL_WEBP_FILENAME.equals(lastPathSegment(String.valueOf(m.get("key")))));
        derivs.add(buildThumbnailDerivativeMap(stableThumbKey, preferWebpThumb ? "webp" : "jpg"));
        technical.put(TECH_DERIVATIVES, derivs);
        AssetResponse updated = AssetResponse.from(assetMapper.updateRenditionsAndReturn(
                new AssetRenditionUpdateParams(assetId, technical, processingState, lastModifiedBy)));
        if (updated == null) {
            throw new BusinessException(ErrorCode.INTERNAL_ERROR, "썸네일 메타데이터 반영에 실패했습니다.");
        }
    }

    private static Map<String, Object> buildThumbnailDerivativeMap(String storageKey, String format) {
        Map<String, Object> derivative = new HashMap<>();
        derivative.put("kind", KIND_THUMBNAIL);
        derivative.put("key", storageKey);
        derivative.put(DERIVATIVE_FIELD_WIDTH, THUMBNAIL_SIZE_PX);
        derivative.put(DERIVATIVE_FIELD_HEIGHT, THUMBNAIL_SIZE_PX);
        derivative.put(DERIVATIVE_FIELD_FORMAT, format);
        derivative.put("createdAt", Instant.now().toString());
        return derivative;
    }

    private static byte[] encodeThumbnailJpeg(byte[] originalBytes) {
        if (originalBytes == null || originalBytes.length == 0) {
            throw new BusinessException(ErrorCode.INTERNAL_ERROR, "원본 바이트가 비어 있습니다.");
        }
        BufferedImage src;
        try (ByteArrayInputStream in = new ByteArrayInputStream(originalBytes)) {
            src = ImageIO.read(in);
        } catch (IOException e) {
            throw new BusinessException(ErrorCode.INTERNAL_ERROR, "썸네일 생성에 실패했습니다.", e);
        }
        if (src == null) {
            throw new BusinessException(ErrorCode.INTERNAL_ERROR, "지원하지 않는 이미지 포맷입니다.");
        }

        int target = THUMBNAIL_SIZE_PX;
        int sw = Math.max(1, src.getWidth());
        int sh = Math.max(1, src.getHeight());
        // 업스케일 금지: 원본이 더 작으면 scale=1로 유지(중앙 배치)
        double coverScale = Math.max((double) target / sw, (double) target / sh);
        double scale = Math.min(1.0d, coverScale);
        int dw = Math.max(1, (int) Math.round(sw * scale));
        int dh = Math.max(1, (int) Math.round(sh * scale));

        BufferedImage scaled = new BufferedImage(target, target, BufferedImage.TYPE_INT_RGB);
        Graphics2D g = scaled.createGraphics();
        try {
            g.setRenderingHint(RenderingHints.KEY_INTERPOLATION, RenderingHints.VALUE_INTERPOLATION_BICUBIC);
            g.setRenderingHint(RenderingHints.KEY_RENDERING, RenderingHints.VALUE_RENDER_QUALITY);
            g.setRenderingHint(RenderingHints.KEY_ANTIALIASING, RenderingHints.VALUE_ANTIALIAS_ON);
            int x = (target - dw) / 2;
            int y = (target - dh) / 2;
            g.drawImage(src, x, y, dw, dh, null);
        } finally {
            g.dispose();
        }

        try (ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            boolean ok = ImageIO.write(scaled, "jpg", out);
            if (!ok) {
                throw new BusinessException(ErrorCode.INTERNAL_ERROR, "썸네일 JPEG 인코딩에 실패했습니다.");
            }
            return out.toByteArray();
        } catch (IOException e) {
            throw new BusinessException(ErrorCode.INTERNAL_ERROR, "썸네일 JPEG 인코딩에 실패했습니다.", e);
        }
    }

    private byte[] encodeThumbnailWebp(byte[] originalBytes) {
        BufferedImage scaled = encodeThumbnailScaled(originalBytes);
        ByteArrayOutputStream pngBuf = new ByteArrayOutputStream();
        try {
            if (!ImageIO.write(scaled, IMAGE_IO_FORMAT_PNG, pngBuf)) {
                throw new BusinessException(ErrorCode.INTERNAL_ERROR, "썸네일 PNG 인코딩에 실패했습니다.");
            }
        } catch (IOException e) {
            throw new BusinessException(ErrorCode.INTERNAL_ERROR, "썸네일 PNG 인코딩에 실패했습니다.", e);
        }
        try {
            return webpEncoder.encodeOriginalToWebp(pngBuf.toByteArray(), MIME_IMAGE_PNG);
        } catch (IllegalStateException e) {
            throw new BusinessException(
                    ErrorCode.ASSET_WEBP_ENCODE_FAILED,
                    "WebP 인코딩에 실패했습니다. 서버에 libwebp(cwebp)가 있거나 "
                            + "cms.assets.rendition.cwebp.binary-path(또는 OS별 binary-path-*)를 설정했는지 확인하세요.",
                    e);
        }
    }

    private static BufferedImage encodeThumbnailScaled(byte[] originalBytes) {
        if (originalBytes == null || originalBytes.length == 0) {
            throw new BusinessException(ErrorCode.INTERNAL_ERROR, "원본 바이트가 비어 있습니다.");
        }
        BufferedImage src;
        try (ByteArrayInputStream in = new ByteArrayInputStream(originalBytes)) {
            src = ImageIO.read(in);
        } catch (IOException e) {
            throw new BusinessException(ErrorCode.INTERNAL_ERROR, "썸네일 생성에 실패했습니다.", e);
        }
        if (src == null) {
            throw new BusinessException(ErrorCode.INTERNAL_ERROR, "지원하지 않는 이미지 포맷입니다.");
        }

        int target = THUMBNAIL_SIZE_PX;
        int sw = Math.max(1, src.getWidth());
        int sh = Math.max(1, src.getHeight());
        double coverScale = Math.max((double) target / sw, (double) target / sh);
        double scale = Math.min(1.0d, coverScale);
        int dw = Math.max(1, (int) Math.round(sw * scale));
        int dh = Math.max(1, (int) Math.round(sh * scale));

        BufferedImage scaled = new BufferedImage(target, target, BufferedImage.TYPE_INT_RGB);
        Graphics2D g = scaled.createGraphics();
        try {
            g.setRenderingHint(RenderingHints.KEY_INTERPOLATION, RenderingHints.VALUE_INTERPOLATION_BICUBIC);
            g.setRenderingHint(RenderingHints.KEY_RENDERING, RenderingHints.VALUE_RENDER_QUALITY);
            g.setRenderingHint(RenderingHints.KEY_ANTIALIASING, RenderingHints.VALUE_ANTIALIAS_ON);
            int x = (target - dw) / 2;
            int y = (target - dh) / 2;
            g.drawImage(src, x, y, dw, dh, null);
        } finally {
            g.dispose();
        }
        return scaled;
    }

    private static int extractVersionNoOrDefault(String fileKey, int fallback) {
        String k = fileKey == null ? "" : fileKey.trim().replace('\\', '/');
        Matcher m = Pattern.compile("/v(\\d+)/[^/]+$").matcher(k);
        if (!m.find()) {
            return fallback;
        }
        try {
            int n = Integer.parseInt(m.group(1));
            return n > 0 ? n : fallback;
        } catch (NumberFormatException e) {
            return fallback;
        }
    }

    private static AssetVersionDetailResponse toVersionDetail(AssetVersionRow v) {
        return new AssetVersionDetailResponse(
                v.versionNo() == null ? 0 : v.versionNo(),
                v.fileKey(),
                v.originalName(),
                v.title(),
                v.description(),
                v.mimeType(),
                v.fileSize() == null ? 0L : v.fileSize(),
                v.width(),
                v.height(),
                v.tags() == null ? List.of() : v.tags(),
                v.altText(),
                v.checksumSha256(),
                v.technicalMetadata() == null ? Map.of() : v.technicalMetadata(),
                v.metadataUpdatedAt(),
                v.creatorTool(),
                v.approvalStatus(),
                v.processingState(),
                v.customMetadata() == null ? Map.of() : v.customMetadata(),
                v.comment(),
                v.createdAt(),
                v.createdBy()
        );
    }

    /**
     * 원본 오브젝트 접근 URL (302 Location용). S3는 presigned GET, 로컬은 Author 서명 GET URL.
     */
    @Transactional(readOnly = true)
    public String buildPresignedOriginalUrl(long id, Authentication authentication, HttpServletRequest httpRequest) {
        AssetResponse asset = self.findById(id, authentication);
        String key = sanitizeFileKey(asset.fileKey());
        return storageUrlIssuer.buildClientDownloadUrl(key, httpRequest);
    }

    /**
     * storageUuid(32hex) + resourcePath(file name)로 자산 리소스 접근 URL(302 Location용)을 만든다.
     * <p>Author 전용 고정 URL(`/asset/admin/{storageUuid}/{resource}`)에서 사용한다.</p>
     */
    @Transactional(readOnly = true)
    public String buildPresignedUrlByStorageUuid(
            String storageUuid,
            String resourcePath,
            Authentication authentication,
            HttpServletRequest httpRequest
    ) {
        UserPrincipal principal = requirePrincipal(authentication);
        boolean isSuperAdmin = ROLE_SUPER_ADMIN.equals(principal.role());

        String u = (storageUuid == null ? "" : storageUuid.trim()).toLowerCase(Locale.ROOT);
        if (!u.matches("^[a-f0-9]{32}$")) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "storageUuid 형식이 올바르지 않습니다.");
        }
        String r = sanitizeResourceFilename(resourcePath);

        AssetStorageUuidRow row = assetMapper.selectByStorageUuid(u);
        if (row == null || Boolean.TRUE.equals(row.deleted())) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND, "자산을 찾을 수 없습니다.");
        }
        if (!isSuperAdmin && !userMayAccessAssetGroup(principal.userId(), row.groupCode())) {
            throw new BusinessException(ErrorCode.ACCESS_DENIED, "접근 권한이 없습니다.");
        }

        String baseKey = sanitizeFileKey(row.fileKey());
        List<String> candidates = AssetResourceKeyResolver.resolveCandidateObjectKeys(baseKey, r, row.originalName());
        String resolvedKey = null;
        for (String cand : candidates) {
            String safe = sanitizeFileKey(cand);
            if (objectStorage.objectExists(safe)) {
                resolvedKey = safe;
                break;
            }
        }
        if (resolvedKey == null) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND, "요청한 리소스를 찾을 수 없습니다.");
        }
        return storageUrlIssuer.buildClientDownloadUrl(resolvedKey, httpRequest);
    }

    private static String sanitizeResourceFilename(String resourcePath) {
        String r = resourcePath == null ? "" : resourcePath.trim();
        if (r.isEmpty() || r.length() > 255) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "resourcePath가 올바르지 않습니다.");
        }
        String t = r.replace("..", "").replace("\\", "");
        if (t.contains("/")) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "resourcePath는 파일명만 허용합니다.");
        }
        // 업로드 원본 파일명(한글/공백 포함)과 동일한 범위를 허용하되, 경로 분리 문자는 차단한다.
        if (!t.matches("^[\\p{L}\\p{N}._\\- ()\\[\\]]+$")) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "resourcePath 형식이 올바르지 않습니다.");
        }
        return t;
    }

    /**
     * 특정 버전 스냅샷의 원본 오브젝트 접근 URL (302 Location용). {@link #findAssetVersionDetail}과 동일한 권한·검증을 거친다.
     */
    @Transactional(readOnly = true)
    public String buildPresignedVersionOriginalUrl(
            long assetId, int versionNo, Authentication authentication, HttpServletRequest httpRequest) {
        AssetVersionDetailResponse detail = self.findAssetVersionDetail(assetId, versionNo, authentication);
        String key = sanitizeFileKey(detail.fileKey());
        return storageUrlIssuer.buildClientDownloadUrl(key, httpRequest);
    }

    /**
     * 렌디션 접근 URL. {@code technical_metadata.renditions}에 일치 항목이 없으면 원본으로 폴백한다.
     *
     * @param variant 예: {@code 640.webp}
     */
    @Transactional(readOnly = true)
    public String buildPresignedRenditionUrl(long id, String variant, Authentication authentication, HttpServletRequest httpRequest) {
        AssetResponse asset = self.findById(id, authentication);
        String renditionKey = findDerivativeObjectKeyByLastSegment(asset.technicalMetadata(), variant);
        if (renditionKey == null || renditionKey.isBlank()) {
            RequestedRendition parsed = parseRequestedRendition(variant);
            if (parsed instanceof RequestedProfileRendition(String profile, String format)
                    && "mobile".equals(profile)
                    && "webp".equals(format)) {
                renditionKey = resolveCustomMobileSourceKey(asset.customMetadata());
            }
            if (renditionKey == null || renditionKey.isBlank()) {
                renditionKey = resolveRenditionObjectKey(asset.technicalMetadata(), parsed);
            }
        }
        if (renditionKey != null && !renditionKey.isBlank()) {
            return storageUrlIssuer.buildClientDownloadUrl(sanitizeFileKey(renditionKey), httpRequest);
        }
        String originalKey = sanitizeFileKey(asset.fileKey());
        return storageUrlIssuer.buildClientDownloadUrl(originalKey, httpRequest);
    }

    private static String findDerivativeObjectKeyByLastSegment(Map<String, Object> technical, String variant) {
        if (technical == null || technical.isEmpty() || variant == null || variant.isBlank()) {
            return null;
        }
        String v = variant.trim();
        Object d = technical.get(TECH_DERIVATIVES);
        if (!(d instanceof List<?> list)) {
            return null;
        }
        for (Object o : list) {
            if (o instanceof Map<?, ?> m) {
                String key = derivativeStorageKeyOrNull(m);
                if (key != null && v.equals(lastPathSegment(key))) {
                    return key;
                }
            }
        }
        return null;
    }

    private static String derivativeStorageKeyOrNull(Map<?, ?> m) {
        Object keyObj = m.get("key");
        return (keyObj instanceof String key && !key.isBlank()) ? key : null;
    }

    private static String lastPathSegment(String key) {
        int slash = key.lastIndexOf('/');
        return slash >= 0 ? key.substring(slash + 1) : key;
    }

    /**
     * 원본 비율 유지 리사이즈 파생을 스토리지에 저장하고 {@code technical_metadata.derivatives}에 추가한다.
     */
    @Transactional
    public AssetResponse resizeAssetDerivative(long id, AssetResizeRequest request, Authentication authentication) {
        UserPrincipal principal = requirePrincipal(authentication);
        boolean isSuperAdmin = ROLE_SUPER_ADMIN.equals(principal.role());
        AssetResponse existing = requireAssetAndAuthorizeUpdate(id, principal, isSuperAdmin);
        if (Boolean.TRUE.equals(existing.deleted())) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND, "삭제된 자산입니다.");
        }
        String normalizedMime = AssetUploadPolicy.normalizeMimeOrNull(existing.mimeType());
        validateResizeTargetMime(normalizedMime);
        validateResizeTargetDimensions(request);

        String outputFormat = request.outputFormat() == null ? "" : request.outputFormat().trim().toLowerCase(Locale.ROOT);
        if (!"original".equals(outputFormat) && !OUTPUT_FORMAT_WEBP.equals(outputFormat)) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "outputFormat은 original 또는 webp 여야 합니다.");
        }

        byte[] originalBytes = objectStorage.getObjectBytes(sanitizeFileKey(existing.fileKey()));
        BufferedImage src = readBufferedImageOrThrow(originalBytes);
        int srcW = src.getWidth();
        int srcH = src.getHeight();
        if (srcW < 1) {
            throw new BusinessException(ErrorCode.INTERNAL_ERROR, "원본 이미지 폭이 유효하지 않습니다.");
        }
        int targetW = request.targetWidthPx();
        if (targetW >= srcW) {
            throw new BusinessException(
                    ErrorCode.INVALID_INPUT,
                    "targetWidthPx는 원본 가로(" + srcW + "px)보다 작은 값이어야 합니다.");
        }
        int outW = targetW;
        int outH = Math.max(1, (int) Math.round((double) srcH * outW / srcW));

        BufferedImage scaled = resizeToWidth(src, outW, outH);
        ResizeDerivativeEncoded encoded = encodeResizeDerivative(scaled, normalizedMime, outputFormat);

        String base = baseNameFromOriginalName(existing.originalName());
        String filename = base + "_" + outW + "_" + outH + "." + encoded.ext();
        String storageKey = siblingObjectKeyInDir(existing.fileKey(), filename);

        objectStorage.putObject(storageKey, encoded.bytes(), encoded.contentType());

        Map<String, Object> derivative = buildResizedDerivativeMap(outW, outH, encoded.ext(), storageKey);

        Map<String, Object> technical = copyMapOrEmpty(existing.technicalMetadata());
        List<Map<String, Object>> derivs = new ArrayList<>(parseDerivativesList(technical));
        derivs.add(derivative);
        technical.put(TECH_DERIVATIVES, derivs);

        AssetResponse updated =
                AssetResponse.from(assetMapper.updateRenditionsAndReturn(
                        new AssetRenditionUpdateParams(
                                id, technical, existing.processingState(), principal.userId())));
        if (updated == null) {
            throw new BusinessException(ErrorCode.INTERNAL_ERROR, "리사이즈 메타데이터 반영에 실패했습니다.");
        }
        return updated;
    }

    /**
     * 리사이즈 결과 바이트와 메타. {@code byte[]}는 내부 파이프라인 전달용이며 값 동등성으로 쓰이지 않습니다.
     */
    private record ResizeDerivativeEncoded(byte[] bytes, String ext, String contentType) {
        private ResizeDerivativeEncoded {
            bytes = bytes == null ? new byte[0] : Arrays.copyOf(bytes, bytes.length);
        }

        @Override
        public byte[] bytes() {
            return Arrays.copyOf(bytes, bytes.length);
        }

        @Override
        public boolean equals(Object obj) {
            if (this == obj) {
                return true;
            }
            if (!(obj instanceof ResizeDerivativeEncoded(byte[] otherBytes, String otherExt, String otherContentType))) {
                return false;
            }
            return Arrays.equals(this.bytes, otherBytes)
                    && Objects.equals(this.ext, otherExt)
                    && Objects.equals(this.contentType, otherContentType);
        }

        @Override
        public int hashCode() {
            int result = Arrays.hashCode(bytes);
            result = 31 * result + Objects.hashCode(ext);
            result = 31 * result + Objects.hashCode(contentType);
            return result;
        }

        @Override
        public String toString() {
            return "ResizeDerivativeEncoded[bytes(length)=" + bytes.length
                    + ", ext=" + ext
                    + ", contentType=" + contentType + "]";
        }
    }

    private static void validateResizeTargetMime(String normalizedMime) {
        if (normalizedMime == null || !AssetUploadPolicy.isImageMime(normalizedMime)) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "이미지 자산만 리사이즈할 수 있습니다.");
        }
        if ("image/svg+xml".equals(normalizedMime)) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "SVG는 리사이즈할 수 없습니다.");
        }
    }

    private static void validateResizeTargetDimensions(AssetResizeRequest request) {
        int targetW = request.targetWidthPx();
        if (targetW < 1 || targetW > MAX_RESIZE_PIXEL) {
            throw new BusinessException(
                    ErrorCode.INVALID_INPUT, "targetWidthPx는 1~" + MAX_RESIZE_PIXEL + " 범위여야 합니다.");
        }
    }

    private BufferedImage readBufferedImageOrThrow(byte[] originalBytes) {
        try {
            BufferedImage src = ImageIO.read(new ByteArrayInputStream(originalBytes));
            if (src == null) {
                throw new BusinessException(ErrorCode.INTERNAL_ERROR, "원본 이미지 디코딩에 실패했습니다.");
            }
            return src;
        } catch (IOException e) {
            throw new BusinessException(ErrorCode.INTERNAL_ERROR, "원본 이미지를 읽지 못했습니다.", e);
        }
    }

    private ResizeDerivativeEncoded encodeResizeDerivative(
            BufferedImage scaled, String normalizedMime, String outputFormat) {
        if (OUTPUT_FORMAT_WEBP.equals(outputFormat)) {
            ByteArrayOutputStream pngBuf = new ByteArrayOutputStream();
            try {
                ImageIO.write(scaled, IMAGE_IO_FORMAT_PNG, pngBuf);
            } catch (IOException e) {
                throw new BusinessException(ErrorCode.INTERNAL_ERROR, "중간 PNG 인코딩에 실패했습니다.", e);
            }
            byte[] outBytes;
            try {
                outBytes = webpEncoder.encodeOriginalToWebp(pngBuf.toByteArray(), MIME_IMAGE_PNG);
            } catch (IllegalStateException e) {
                throw new BusinessException(
                        ErrorCode.ASSET_WEBP_ENCODE_FAILED,
                        "WebP 인코딩에 실패했습니다. 서버에 libwebp(cwebp)가 있거나 "
                                + "cms.assets.rendition.cwebp.binary-path(또는 OS별 binary-path-*)를 설정했는지 확인하세요.",
                        e);
            }
            return new ResizeDerivativeEncoded(outBytes, OUTPUT_FORMAT_WEBP, MIME_IMAGE_WEBP);
        }
        String ext = rasterExtensionForImageMime(normalizedMime);
        byte[] outBytes = encodeRasterAsOriginalFormat(scaled, normalizedMime);
        return new ResizeDerivativeEncoded(outBytes, ext, normalizedMime);
    }

    private static Map<String, Object> buildResizedDerivativeMap(
            int outW, int outH, String ext, String storageKey) {
        Map<String, Object> derivative = new HashMap<>();
        derivative.put("kind", KIND_RESIZED);
        derivative.put("key", storageKey);
        derivative.put(DERIVATIVE_FIELD_WIDTH, outW);
        derivative.put(DERIVATIVE_FIELD_HEIGHT, outH);
        derivative.put(DERIVATIVE_FIELD_FORMAT, ext);
        derivative.put("createdAt", Instant.now().toString());
        return derivative;
    }

    private static List<Map<String, Object>> parseDerivativesList(Map<String, Object> technical) {
        if (technical == null || technical.isEmpty()) {
            return new ArrayList<>();
        }
        Object o = technical.get(TECH_DERIVATIVES);
        if (!(o instanceof List<?> list)) {
            return new ArrayList<>();
        }
        List<Map<String, Object>> out = new ArrayList<>();
        for (Object item : list) {
            if (!(item instanceof Map<?, ?> raw)) {
                continue;
            }
            Map<String, Object> typed = new HashMap<>();
            for (Map.Entry<?, ?> e : raw.entrySet()) {
                if (e.getKey() instanceof String k) {
                    typed.put(k, e.getValue());
                }
            }
            out.add(typed);
        }
        return out;
    }

    private static BufferedImage resizeToWidth(BufferedImage src, int outW, int outH) {
        int type = BufferedImage.TYPE_INT_RGB;
        if (src.getColorModel() != null && src.getColorModel().hasAlpha()) {
            type = BufferedImage.TYPE_INT_ARGB;
        }
        BufferedImage out = new BufferedImage(outW, outH, type);
        Graphics2D g = out.createGraphics();
        try {
            g.setRenderingHint(RenderingHints.KEY_INTERPOLATION, RenderingHints.VALUE_INTERPOLATION_BILINEAR);
            g.drawImage(src, 0, 0, outW, outH, null);
        } finally {
            g.dispose();
        }
        return out;
    }

    private static byte[] encodeRasterAsOriginalFormat(BufferedImage scaled, String normalizedMime)
            throws BusinessException {
        try {
            ByteArrayOutputStream baos = new ByteArrayOutputStream();
            String writerFormat =
                    switch (normalizedMime) {
                        case MIME_IMAGE_JPEG, "image/jpg" -> "jpeg";
                        case MIME_IMAGE_PNG -> IMAGE_IO_FORMAT_PNG;
                        case MIME_IMAGE_WEBP -> OUTPUT_FORMAT_WEBP;
                        default -> throw new BusinessException(ErrorCode.INVALID_INPUT, "지원하지 않는 이미지 형식입니다.");
                    };
            if (!ImageIO.write(scaled, writerFormat, baos)) {
                throw new BusinessException(ErrorCode.INTERNAL_ERROR, "이미지 인코딩에 실패했습니다.");
            }
            return baos.toByteArray();
        } catch (IOException e) {
            throw new BusinessException(ErrorCode.INTERNAL_ERROR, "이미지 인코딩에 실패했습니다.", e);
        }
    }

    private static String rasterExtensionForImageMime(String normalizedMime) {
        return switch (normalizedMime) {
            case MIME_IMAGE_JPEG, "image/jpg" -> "jpg";
            case MIME_IMAGE_PNG -> IMAGE_IO_FORMAT_PNG;
            case MIME_IMAGE_WEBP -> OUTPUT_FORMAT_WEBP;
            default -> "bin";
        };
    }

    private static String baseNameFromOriginalName(String originalName) {
        if (originalName == null || originalName.isBlank()) {
            return "asset";
        }
        String name = originalName.trim();
        int slash = Math.max(name.lastIndexOf('/'), name.lastIndexOf('\\'));
        if (slash >= 0) {
            name = name.substring(slash + 1);
        }
        int dot = name.lastIndexOf('.');
        String base = dot > 0 ? name.substring(0, dot) : name;
        if (base.isBlank()) {
            return "asset";
        }
        StringBuilder sb = new StringBuilder(base.length());
        for (int i = 0; i < base.length(); i++) {
            char c = base.charAt(i);
            if (c <= ' ' || c == '/' || c == '\\') {
                sb.append('_');
            } else {
                sb.append(c);
            }
        }
        return sb.toString();
    }

    private static String siblingObjectKeyInDir(String fileKey, String filename) {
        String k = fileKey == null ? "" : fileKey.trim().replace("..", "").replaceAll("^/+", "");
        int lastSlash = k.lastIndexOf('/');
        if (lastSlash < 0) {
            throw new BusinessException(ErrorCode.INTERNAL_ERROR, "file_key 형식이 올바르지 않습니다.");
        }
        String dir = k.substring(0, lastSlash);
        String safeName = filename.replace("..", "").replace("/", "").replace("\\", "");
        if (safeName.isBlank()) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "유효하지 않은 파일명입니다.");
        }
        return dir + "/" + safeName;
    }

    private sealed interface RequestedRendition permits RequestedWidthRendition, RequestedProfileRendition {

        String format();
    }

    private record RequestedWidthRendition(int width, String format) implements RequestedRendition {}

    private record RequestedProfileRendition(String profile, String format) implements RequestedRendition {}

    private static RequestedRendition parseRequestedRendition(String variant) {
        if (variant == null || variant.isBlank()) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "렌디션 variant가 비어 있습니다.");
        }

        String v = variant.trim();
        Matcher profile = PROFILE_RENDITION_VARIANT.matcher(v);
        if (profile.matches()) {
            String p = profile.group(1).toLowerCase();
            String format = profile.group(2).toLowerCase();
            return new RequestedProfileRendition(p, format);
        }

        Matcher m = RENDITION_VARIANT.matcher(v);
        if (!m.matches()) {
            throw new BusinessException(ErrorCode.INVALID_INPUT,
                    "렌디션 variant는 {폭}.{webp|jpg|png} 또는 {pc|mobile}.webp 형식이어야 합니다.");
        }
        int width = Integer.parseInt(m.group(1));
        if (!RENDITION_WIDTHS.contains(width)) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "지원하지 않는 렌디션 폭입니다.");
        }
        String format = m.group(2).toLowerCase();
        return new RequestedWidthRendition(width, format);
    }

    /**
     * {@code technical_metadata.renditions}에서 width·format이 일치하는 항목의 {@code key}를 반환한다.
     */
    private static String findRenditionObjectKey(Map<String, Object> technical, int width, String format) {
        if (technical == null || technical.isEmpty()) {
            return null;
        }
        Object renditionsObj = technical.get(TECH_RENDITIONS);
        if (!(renditionsObj instanceof List<?> list)) {
            return null;
        }
        for (Object o : list) {
            RenditionCandidate c = toRenditionCandidate(o);
            if (c == null) {
                continue;
            }
            if (c.width() == width && format.equals(c.format())) {
                return c.key();
            }
        }
        return null;
    }

    private record RenditionCandidate(int width, String format, String key) {}

    private static RenditionCandidate toRenditionCandidate(Object raw) {
        if (!(raw instanceof Map<?, ?> m)) {
            return null;
        }
        Map<String, Object> item = toStringKeyMap(m);
        Integer width = parseIntOrNull(item.get(DERIVATIVE_FIELD_WIDTH));
        String format = normalizeRenditionFormat(item.get(DERIVATIVE_FIELD_FORMAT));
        String key = normalizeStringOrNull(item.get("key"));
        if (width == null || format == null || key == null) {
            return null;
        }
        return new RenditionCandidate(width, format, key);
    }

    private static Integer parseIntOrNull(Object o) {
        if (o instanceof Number n) {
            return n.intValue();
        }
        if (o == null) {
            return null;
        }
        String s = String.valueOf(o).trim();
        if (s.isEmpty()) {
            return null;
        }
        try {
            return Integer.parseInt(s);
        } catch (NumberFormatException e) {
            return null;
        }
    }

    private static String normalizeRenditionFormat(Object o) {
        String s = normalizeStringOrNull(o);
        if (s == null) {
            return null;
        }
        String fmt = s.toLowerCase();
        return "jpeg".equals(fmt) ? "jpg" : fmt;
    }

    private static String normalizeStringOrNull(Object o) {
        if (o == null) {
            return null;
        }
        String s = String.valueOf(o).trim();
        return s.isEmpty() ? null : s;
    }

    private static String resolveRenditionObjectKey(Map<String, Object> technical, RequestedRendition requested) {
        if (requested instanceof RequestedProfileRendition(String profile, String format)) {
            String byProfile = findRenditionObjectKeyByProfile(technical, profile, format);
            if (byProfile != null && !byProfile.isBlank()) {
                return byProfile;
            }
            // legacy 호환: profile 필드가 없으면 width 매핑으로 폴백
            Integer mappedWidth = "mobile".equals(profile) ? 640 : 1280;
            return findRenditionObjectKey(technical, mappedWidth, format);
        }
        if (requested instanceof RequestedWidthRendition(int width, String format)) {
            return findRenditionObjectKey(technical, width, format);
        }
        return null;
    }

    private static String findRenditionObjectKeyByProfile(Map<String, Object> technical, String profile, String format) {
        if (technical == null || technical.isEmpty()) {
            return null;
        }
        Object renditionsObj = technical.get(TECH_RENDITIONS);
        if (!(renditionsObj instanceof List<?> list)) {
            return null;
        }
        for (Object o : list) {
            ProfileRenditionCandidate c = toProfileRenditionCandidate(o);
            if (c != null && profile.equalsIgnoreCase(c.profile()) && format.equals(c.format())) {
                return c.key();
            }
        }
        return null;
    }

    private record ProfileRenditionCandidate(String profile, String format, String key) {}

    private static ProfileRenditionCandidate toProfileRenditionCandidate(Object raw) {
        if (!(raw instanceof Map<?, ?> m)) {
            return null;
        }
        Map<String, Object> item = toStringKeyMap(m);
        String profile = normalizeStringOrNull(item.get("profile"));
        String format = normalizeRenditionFormat(item.get(DERIVATIVE_FIELD_FORMAT));
        String key = normalizeStringOrNull(item.get("key"));
        if (profile == null || format == null || key == null) {
            return null;
        }
        return new ProfileRenditionCandidate(profile, format, key);
    }

    /**
     * 사용자가 업로드한 모바일 전용 원본 오브젝트 키. 잘못된 저장값은 무시하고 다음 우선순위로 넘긴다.
     */
    private static String resolveCustomMobileSourceKey(Map<String, Object> custom) {
        if (custom == null || custom.isEmpty()) {
            return null;
        }
        Object o = custom.get(CUSTOM_MOBILE_SOURCE_KEY);
        if (o == null) {
            return null;
        }
        String s = String.valueOf(o).trim();
        if (s.isEmpty()) {
            return null;
        }
        try {
            return sanitizeFileKey(s);
        } catch (BusinessException e) {
            return null;
        }
    }

    /**
     * 생성 요청의 {@code custom_metadata}에서 허용 키만 정규화해 반환한다.
     */
    private Map<String, Object> sanitizeAssetCustomMetadataForCreate(String normalizedMime, Map<String, Object> raw) {
        Map<String, Object> out = new HashMap<>();
        if (raw == null || raw.isEmpty()) {
            return out;
        }
        putSanitizedUploadFolderPath(raw, out);
        String mobileKey = putSanitizedMobileSourceKey(raw, out);
        putSanitizedMobileSourceOriginalName(raw, out, mobileKey);

        // 스키마 기반 키(커스텀 메타데이터) 저장 허용: 스키마에 없는 키/readonly/type/required는 검증 단계에서 거부된다.
        Map<String, Object> schemaIncoming = new HashMap<>();
        for (Map.Entry<String, Object> e : raw.entrySet()) {
            String k = e.getKey();
            if (k == null || k.isBlank()) {
                continue;
            }
            boolean isReservedKey = CUSTOM_UPLOAD_FOLDER_PATH.equals(k)
                    || CUSTOM_MOBILE_SOURCE_KEY.equals(k)
                    || CUSTOM_MOBILE_SOURCE_ORIGINAL_NAME.equals(k);
            if (!isReservedKey) {
                schemaIncoming.put(k, e.getValue());
            }
        }
        if (!schemaIncoming.isEmpty()) {
            validateCustomMetadataUpdateAgainstSchema(normalizedMime, Map.of(), schemaIncoming);
            out.putAll(schemaIncoming);
        } else {
            // required 필드가 있는 스키마는 빈 incoming이라도 생성 시점에 누락되면 실패해야 한다.
            validateCustomMetadataUpdateAgainstSchema(normalizedMime, Map.of(), Map.of());
        }
        return out;
    }

    private static void putSanitizedUploadFolderPath(Map<String, Object> raw, Map<String, Object> out) {
        Object folderRaw = raw.get(CUSTOM_UPLOAD_FOLDER_PATH);
        if (folderRaw == null) {
            return;
        }
        String path = normalizeUploadFolderPath(String.valueOf(folderRaw));
        if (path != null && !path.isEmpty()) {
            out.put(CUSTOM_UPLOAD_FOLDER_PATH, path);
        }
    }

    private static String putSanitizedMobileSourceKey(Map<String, Object> raw, Map<String, Object> out) {
        Object mobileRaw = raw.get(CUSTOM_MOBILE_SOURCE_KEY);
        if (mobileRaw == null) {
            return null;
        }
        String key = String.valueOf(mobileRaw).trim();
        if (key.isEmpty()) {
            return null;
        }
        String sanitizedKey = sanitizeFileKey(key);
        out.put(CUSTOM_MOBILE_SOURCE_KEY, sanitizedKey);
        return sanitizedKey;
    }

    private static void putSanitizedMobileSourceOriginalName(Map<String, Object> raw, Map<String, Object> out, String mobileKey) {
        if (mobileKey == null) {
            return;
        }
        Object originalNameRaw = raw.get(CUSTOM_MOBILE_SOURCE_ORIGINAL_NAME);
        if (originalNameRaw == null) {
            return;
        }
        String originalName = String.valueOf(originalNameRaw).trim();
        if (originalName.isEmpty()) {
            return;
        }
        if (originalName.length() > MAX_MOBILE_SOURCE_ORIGINAL_NAME_LENGTH) {
            originalName = originalName.substring(0, MAX_MOBILE_SOURCE_ORIGINAL_NAME_LENGTH);
        }
        out.put(CUSTOM_MOBILE_SOURCE_ORIGINAL_NAME, originalName);
    }

    private static String normalizeUploadFolderPath(String raw) {
        if (raw == null) {
            return null;
        }
        String s = raw.replace('\\', '/').trim();
        if (s.isEmpty()) {
            return null;
        }
        while (s.startsWith("/")) {
            s = s.substring(1);
        }
        String[] parts = s.split("/");
        List<String> safe = new ArrayList<>();
        for (String p : parts) {
            if (p.isEmpty() || ".".equals(p)) {
                continue;
            }
            if ("..".equals(p)) {
                throw new BusinessException(ErrorCode.INVALID_INPUT, "uploadFolderPath에 ..를 사용할 수 없습니다.");
            }
            if (p.length() > MAX_UPLOAD_FOLDER_SEGMENT_LENGTH) {
                throw new BusinessException(ErrorCode.INVALID_INPUT, "uploadFolderPath 세그먼트가 너무 깁니다.");
            }
            safe.add(p);
        }
        if (safe.size() > MAX_UPLOAD_FOLDER_PATH_SEGMENTS) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "uploadFolderPath 깊이가 너무 깊습니다.");
        }
        String joined = String.join("/", safe);
        if (joined.length() > MAX_UPLOAD_FOLDER_PATH_CHARS) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "uploadFolderPath가 너무 깁니다.");
        }
        return joined;
    }

    /**
     * 필터와 동일 조건의 자산을 XLSX 로 스트리밍합니다. 행 수 상한({@value #MAX_EXPORT_ROWS})을 초과하면 예외입니다.
     */
    @Transactional(readOnly = true)
    public void exportXlsx(
            AssetListFilterRequest filter, Authentication authentication, HttpServletResponse response)
            throws IOException {
        AssetTenantContext tenant = assetTenantResolver.resolveTenant(filter.groupCode(), authentication);
        // export는 현재 API 표면에서 업로드일(from/to)을 받지 않으므로 year/month/day만 반영한다.
        AssetListParams listFilter = AssetListParamsFactory.build(tenant, filter, AssetListMode.EXPORT);
        long total = assetMapper.countAssets(listFilter);
        if (total > MAX_EXPORT_ROWS) {
            throw new BusinessException(ErrorCode.EXPORT_ROW_LIMIT_EXCEEDED);
        }

        String ts = CommonUtil.EXPORT_FILE_TIMESTAMP_UTC.format(OffsetDateTime.now(ZoneOffset.UTC));
        String filename = "assets-" + ts + ".xlsx";

        response.setContentType("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
        response.setHeader(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + filename + "\"");

        try (SXSSFWorkbook wb = new SXSSFWorkbook(100)) {
            Sheet sheet = wb.createSheet("assets");
            int nextRow = writeExportHeaderRow(sheet.createRow(0));
            for (int offset = 0; offset < total; offset += EXPORT_CHUNK_SIZE) {
                int limit = (int) Math.min(EXPORT_CHUNK_SIZE, total - offset);
                List<AssetResponse> items = AssetResponse.fromList(assetMapper.selectAssets(listFilter, offset, limit));
                nextRow = appendExportDataRows(sheet, nextRow, items);
            }

            wb.write(response.getOutputStream());
            response.flushBuffer();
        }
    }

    private static int writeExportHeaderRow(Row header) {
        String[] labels = {
            "ID",
            "GROUP_CODE",
            "FILE_KEY",
            "ORIGINAL_NAME",
            "TITLE",
            "DESCRIPTION",
            "MIME_TYPE",
            SORT_FILE_SIZE,
            "WIDTH",
            "HEIGHT",
            "TAGS",
            "ALT_TEXT",
            "CHECKSUM_SHA256",
            "TECHNICAL_METADATA",
            "METADATA_UPDATED_AT",
            "CREATOR_TOOL",
            "APPROVAL_STATUS",
            "PROCESSING_STATE",
            "LAST_MODIFIED_BY",
            "CUSTOM_METADATA",
            "UPLOADED_BY",
            SORT_UPLOADED_DATE,
            SORT_CREATED_AT,
            "UPDATED_AT",
        };
        for (int i = 0; i < labels.length; i++) {
            header.createCell(i).setCellValue(labels[i]);
        }
        return 1;
    }

    private static int appendExportDataRows(Sheet sheet, int startRow, List<AssetResponse> items) {
        int r = startRow;
        for (AssetResponse a : items) {
            fillExportDataRow(sheet.createRow(r++), a);
        }
        return r;
    }

    private static void fillExportDataRow(Row row, AssetResponse a) {
        int cc = 0;
        row.createCell(cc++).setCellValue(str(a.id()));
        row.createCell(cc++).setCellValue(nvl(a.groupCode()));
        row.createCell(cc++).setCellValue(nvl(a.fileKey()));
        row.createCell(cc++).setCellValue(nvl(a.originalName()));
        row.createCell(cc++).setCellValue(nvl(a.title()));
        row.createCell(cc++).setCellValue(nvl(a.description()));
        row.createCell(cc++).setCellValue(nvl(a.mimeType()));
        row.createCell(cc++).setCellValue(a.fileSize() == null ? "" : String.valueOf(a.fileSize()));
        row.createCell(cc++).setCellValue(a.width() == null ? "" : String.valueOf(a.width()));
        row.createCell(cc++).setCellValue(a.height() == null ? "" : String.valueOf(a.height()));
        row.createCell(cc++).setCellValue(tagsToCsv(a.tags()));
        row.createCell(cc++).setCellValue(nvl(a.altText()));
        row.createCell(cc++).setCellValue(nvl(a.checksumSha256()));
        row.createCell(cc++).setCellValue(jsonMap(a.technicalMetadata()));
        row.createCell(cc++).setCellValue(
                a.metadataUpdatedAt() == null ? "" : a.metadataUpdatedAt().toString());
        row.createCell(cc++).setCellValue(nvl(a.creatorTool()));
        row.createCell(cc++).setCellValue(nvl(a.approvalStatus()));
        row.createCell(cc++).setCellValue(nvl(a.processingState()));
        row.createCell(cc++).setCellValue(a.lastModifiedBy() == null ? "" : String.valueOf(a.lastModifiedBy()));
        row.createCell(cc++).setCellValue(jsonMap(a.customMetadata()));
        row.createCell(cc++).setCellValue(a.uploadedBy() == null ? "" : String.valueOf(a.uploadedBy()));
        row.createCell(cc++).setCellValue(a.uploadedDate() == null ? "" : a.uploadedDate().toString());
        row.createCell(cc++).setCellValue(a.createdAt() == null ? "" : a.createdAt().toString());
        row.createCell(cc).setCellValue(a.updatedAt() == null ? "" : a.updatedAt().toString());
    }

    /**
     * 자산 마스터 부분 수정. 스키마 기반 커스텀 메타 검증·메타데이터 변경 이력 삽입을 포함합니다.
     */
    @Transactional
    public AssetResponse update(long id, AssetUpdateRequest request, Authentication authentication) {
        UserPrincipal principal = requirePrincipal(authentication);
        boolean isSuperAdmin = ROLE_SUPER_ADMIN.equals(principal.role());

        AssetResponse existing = requireAssetAndAuthorizeUpdate(id, principal, isSuperAdmin);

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
        String nextProcessing = resolveNextProcessingState(request, existing, isSuperAdmin);
        Long nextCategoryId = resolveNextCategoryId(request, existing);

        AssetResponse updated = AssetResponse.from(assetMapper.updateAndReturn(
                new AssetUpdateParams(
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
            snap.put(TITLE_KEY, updated.title());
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

    /**
     * 심의 상신: {@code PENDING} 또는 {@code REJECTED} → {@code SUBMITTED}.
     */
    @Transactional
    public AssetResponse submitWorkflow(long id, Authentication authentication) {
        UserPrincipal principal = requirePrincipal(authentication);
        boolean isSuperAdmin = ROLE_SUPER_ADMIN.equals(principal.role());
        AssetResponse existing = requireAssetAndAuthorizeUpdate(id, principal, isSuperAdmin);
        if (Boolean.TRUE.equals(existing.deleted())) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND, "삭제된 자산입니다.");
        }
        String cur = normalizeStoredApprovalStatus(existing.approvalStatus());
        if (!APPROVAL_PENDING.equals(cur) && !ASSET_APPROVAL_REJECTED.equals(cur)) {
            throw new BusinessException(ErrorCode.ASSET_WORKFLOW_TRANSITION_INVALID, "상신할 수 있는 상태가 아닙니다.");
        }
        applyApprovalTransition(id, cur, ASSET_APPROVAL_SUBMITTED, "SUBMIT", null, principal.userId());
        AssetResponse out = AssetResponse.from(assetMapper.selectById(id));
        if (out == null) {
            throw new BusinessException(ErrorCode.INTERNAL_ERROR, "자산을 다시 조회하지 못했습니다.");
        }
        return out;
    }

    /**
     * 심의 승인: {@code SUBMITTED} → {@code APPROVED}.
     */
    @Transactional
    public AssetResponse approveWorkflow(long id, Authentication authentication) {
        UserPrincipal principal = requirePrincipal(authentication);
        boolean isSuperAdmin = ROLE_SUPER_ADMIN.equals(principal.role());
        AssetResponse existing = requireAssetAndAuthorizeUpdate(id, principal, isSuperAdmin);
        if (Boolean.TRUE.equals(existing.deleted())) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND, "삭제된 자산입니다.");
        }
        String cur = normalizeStoredApprovalStatus(existing.approvalStatus());
        if (!ASSET_APPROVAL_SUBMITTED.equals(cur)) {
            throw new BusinessException(ErrorCode.ASSET_WORKFLOW_TRANSITION_INVALID, "승인할 수 있는 상태가 아닙니다.");
        }
        applyApprovalTransition(id, cur, ASSET_APPROVAL_APPROVED, "APPROVE", null, principal.userId());
        AssetResponse out = AssetResponse.from(assetMapper.selectById(id));
        if (out == null) {
            throw new BusinessException(ErrorCode.INTERNAL_ERROR, "자산을 다시 조회하지 못했습니다.");
        }
        return out;
    }

    /**
     * 심의 반려: {@code SUBMITTED} → {@code REJECTED}.
     */
    @Transactional
    public AssetResponse rejectWorkflow(long id, String comment, Authentication authentication) {
        UserPrincipal principal = requirePrincipal(authentication);
        boolean isSuperAdmin = ROLE_SUPER_ADMIN.equals(principal.role());
        AssetResponse existing = requireAssetAndAuthorizeUpdate(id, principal, isSuperAdmin);
        if (Boolean.TRUE.equals(existing.deleted())) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND, "삭제된 자산입니다.");
        }
        String cur = normalizeStoredApprovalStatus(existing.approvalStatus());
        if (!ASSET_APPROVAL_SUBMITTED.equals(cur)) {
            throw new BusinessException(ErrorCode.ASSET_WORKFLOW_TRANSITION_INVALID, "반려할 수 있는 상태가 아닙니다.");
        }
        String c = comment == null ? "" : comment.trim();
        applyApprovalTransition(
                id, cur, ASSET_APPROVAL_REJECTED, "REJECT", c.isEmpty() ? null : c, principal.userId());
        AssetResponse out = AssetResponse.from(assetMapper.selectById(id));
        if (out == null) {
            throw new BusinessException(ErrorCode.INTERNAL_ERROR, "자산을 다시 조회하지 못했습니다.");
        }
        return out;
    }

    /**
     * 상신 취소: {@code SUBMITTED} → {@code PENDING}.
     */
    @Transactional
    public AssetResponse withdrawWorkflow(long id, Authentication authentication) {
        UserPrincipal principal = requirePrincipal(authentication);
        boolean isSuperAdmin = ROLE_SUPER_ADMIN.equals(principal.role());
        AssetResponse existing = requireAssetAndAuthorizeUpdate(id, principal, isSuperAdmin);
        if (Boolean.TRUE.equals(existing.deleted())) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND, "삭제된 자산입니다.");
        }
        String cur = normalizeStoredApprovalStatus(existing.approvalStatus());
        if (!ASSET_APPROVAL_SUBMITTED.equals(cur)) {
            throw new BusinessException(ErrorCode.ASSET_WORKFLOW_TRANSITION_INVALID, "상신 취소할 수 있는 상태가 아닙니다.");
        }
        applyApprovalTransition(id, cur, APPROVAL_PENDING, "WITHDRAW", null, principal.userId());
        AssetResponse out = AssetResponse.from(assetMapper.selectById(id));
        if (out == null) {
            throw new BusinessException(ErrorCode.INTERNAL_ERROR, "자산을 다시 조회하지 못했습니다.");
        }
        return out;
    }

    @Transactional(readOnly = true)
    public List<AssetApprovalLogResponse> listWorkflowLogs(long id, Authentication authentication) {
        UserPrincipal principal = requirePrincipal(authentication);
        boolean isSuperAdmin = ROLE_SUPER_ADMIN.equals(principal.role());
        AssetResponse existing = requireAssetAndAuthorizeUpdate(id, principal, isSuperAdmin);
        if (Boolean.TRUE.equals(existing.deleted())) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND, "삭제된 자산입니다.");
        }
        List<AssetApprovalLogRow> rows = assetMapper.selectAssetApprovalLogsByAssetId(id, 100);
        if (rows == null || rows.isEmpty()) {
            return List.of();
        }
        List<AssetApprovalLogResponse> out = new ArrayList<>();
        for (AssetApprovalLogRow r : rows) {
            out.add(
                    new AssetApprovalLogResponse(
                            r.id(),
                            r.action(),
                            r.fromStatus(),
                            r.toStatus(),
                            r.comment(),
                            r.actorUserId(),
                            r.createdAt()));
        }
        return out;
    }

    private void applyApprovalTransition(
            long assetId,
            String fromStatus,
            String toStatus,
            String action,
            String comment,
            String actorUserId) {
        if (actorUserId == null || actorUserId.isBlank()) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "유효한 사용자 정보가 없습니다.");
        }
        assetMapper.insertAssetApprovalLog(assetId, action, fromStatus, toStatus, comment, actorUserId);
        assetMapper.updateAssetApprovalStatus(assetId, toStatus, actorUserId);
    }

    private static String normalizeStoredApprovalStatus(String raw) {
        if (raw == null || raw.isBlank()) {
            return APPROVAL_PENDING;
        }
        return raw.trim().toUpperCase(Locale.ROOT);
    }

    /**
     * {@code cms_asset_version.alt_text}는 NOT NULL. 마스터/버전 행에서 null이면 JDBC NULL 바인딩으로 INSERT가 실패할 수 있어
     * 빈 문자열로 정규화한다.
     */
    private static String nonNullAltTextForVersionSnapshot(String altText) {
        return Objects.requireNonNullElse(altText, "");
    }

    private AssetResponse requireAssetAndAuthorizeUpdate(long id, UserPrincipal principal, boolean isSuperAdmin) {
        AssetResponse existing = AssetResponse.from(assetMapper.selectById(id));
        if (existing == null) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND, "자산을 찾을 수 없습니다.");
        }
        if (!isSuperAdmin && !userMayAccessAssetGroup(principal.userId(), existing.groupCode())) {
            throw new BusinessException(ErrorCode.ACCESS_DENIED, "접근 권한이 없습니다.");
        }
        return existing;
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
            return normalizeChecksumOrNull(request.checksumSha256());
        }
        return nextChecksum;
    }

    private static Map<String, Object> resolveNextTechnicalMetadata(
            AssetUpdateRequest request,
            AssetResponse existing,
            boolean isSuperAdmin) {
        if (request.technicalMetadata() == null) {
            return copyMapOrEmpty(existing.technicalMetadata());
        }
        if (!isSuperAdmin) {
            throw new BusinessException(ErrorCode.ACCESS_DENIED, "기술 메타데이터 변경은 슈퍼 관리자만 가능합니다.");
        }
        return new HashMap<>(request.technicalMetadata());
    }

    private static Map<String, Object> resolveNextCustomMetadata(
            AssetUpdateRequest request,
            AssetResponse existing) {
        Map<String, Object> base = copyMapOrEmpty(existing.customMetadata());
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

    private void validateCustomMetadataUpdateAgainstSchema(
            String assetMimeType,
            Map<String, Object> existingCustom,
            Map<String, Object> incomingCustom) {
        AssetMetadataSchemaRow schema = resolveActiveMetadataSchemaForMime(assetMimeType);
        List<AssetMetadataFieldRow> fieldRows = assetMapper.selectEnabledMetadataFieldsBySchemaId(schema.id());
        List<AssetMetadataFieldRow> fields = fieldRows != null ? fieldRows : List.of();

        Map<String, AssetMetadataFieldRow> fieldByKey = indexMetadataFieldsByKey(fields);
        validateIncomingCustomKeysAgainstSchema(incomingCustom, fieldByKey);
        validateRequiredCustomFieldsMerged(fields, existingCustom, incomingCustom);
    }

    private AssetMetadataSchemaRow resolveActiveMetadataSchemaForMime(String assetMimeType) {
        String normalizedMime = normalizeMimeTypeOrNull(assetMimeType);
        AssetMetadataSchemaRow schema = null;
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

    private static Map<String, AssetMetadataFieldRow> indexMetadataFieldsByKey(List<AssetMetadataFieldRow> fields) {
        Map<String, AssetMetadataFieldRow> fieldByKey = new HashMap<>();
        for (AssetMetadataFieldRow f : fields) {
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
            Map<String, Object> incomingCustom, Map<String, AssetMetadataFieldRow> fieldByKey) {
        for (Map.Entry<String, Object> e : incomingCustom.entrySet()) {
            String key = e.getKey();
            if (key == null || key.isBlank()) {
                throw new BusinessException(ErrorCode.INVALID_INPUT, "customMetadata의 key가 비어 있습니다.");
            }
            AssetMetadataFieldRow def = fieldByKey.get(key);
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
            List<AssetMetadataFieldRow> fields,
            Map<String, Object> existingCustom,
            Map<String, Object> incomingCustom) {
        Map<String, Object> merged = new HashMap<>(existingCustom != null ? existingCustom : Map.of());
        merged.putAll(incomingCustom);
        for (AssetMetadataFieldRow def : fields) {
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

    private static String resolveNextApprovalStatus(AssetUpdateRequest request, AssetResponse existing, boolean isSuperAdmin) {
        String nextApproval =
                existing.approvalStatus() != null && !existing.approvalStatus().isBlank()
                        ? existing.approvalStatus()
                        : APPROVAL_PENDING;
        if (request.approvalStatus() == null || request.approvalStatus().isBlank()) {
            return nextApproval;
        }
        if (!isSuperAdmin) {
            throw new BusinessException(ErrorCode.ACCESS_DENIED, "승인 상태 변경은 슈퍼 관리자만 가능합니다.");
        }
        return normalizeApprovalStatus(request.approvalStatus());
    }

    private static String resolveNextProcessingState(AssetUpdateRequest request, AssetResponse existing, boolean isSuperAdmin) {
        String nextProcessing =
                existing.processingState() != null && !existing.processingState().isBlank()
                        ? existing.processingState()
                        : STATE_PROCESSED;
        if (request.processingState() == null || request.processingState().isBlank()) {
            return nextProcessing;
        }
        if (!isSuperAdmin) {
            throw new BusinessException(ErrorCode.ACCESS_DENIED, "처리 상태 변경은 슈퍼 관리자만 가능합니다.");
        }
        return normalizeProcessingState(request.processingState());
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

    /** 휴지통으로 이동(소프트 삭제). */
    @Transactional
    public void delete(long id, Authentication authentication) {
        UserPrincipal principal = requirePrincipal(authentication);
        boolean isSuperAdmin = ROLE_SUPER_ADMIN.equals(principal.role());

        AssetResponse existing = AssetResponse.from(assetMapper.selectById(id));
        if (existing == null) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND, "자산을 찾을 수 없습니다.");
        }

        if (!isSuperAdmin && !userMayAccessAssetGroup(principal.userId(), existing.groupCode())) {
            throw new BusinessException(ErrorCode.ACCESS_DENIED, "접근 권한이 없습니다.");
        }

        if (Boolean.TRUE.equals(existing.deleted())) {
            return;
        }
        // 물리삭제 대신 휴지통(소프트삭제)로 이동한다.
        assetMapper.softDeleteById(id, principal.userId());
    }

    /** 휴지통 자산을 복구합니다. */
    @Transactional
    public void restore(long id, Authentication authentication) {
        UserPrincipal principal = requirePrincipal(authentication);
        boolean isSuperAdmin = ROLE_SUPER_ADMIN.equals(principal.role());

        AssetResponse existing = AssetResponse.from(assetMapper.selectById(id));
        if (existing == null) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND, "자산을 찾을 수 없습니다.");
        }
        if (!Boolean.TRUE.equals(existing.deleted())) {
            return;
        }
        if (!isSuperAdmin && !userMayAccessAssetGroup(principal.userId(), existing.groupCode())) {
            throw new BusinessException(ErrorCode.ACCESS_DENIED, "접근 권한이 없습니다.");
        }
        assetMapper.restoreById(id, principal.userId());
    }

    /** 휴지통에서 영구 삭제하고 스토리지 객체 prefix 를 제거합니다. */
    @Transactional
    public void purge(long id, Authentication authentication) {
        UserPrincipal principal = requirePrincipal(authentication);
        boolean isSuperAdmin = ROLE_SUPER_ADMIN.equals(principal.role());

        AssetResponse existing = AssetResponse.from(assetMapper.selectById(id));
        if (existing == null) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND, "자산을 찾을 수 없습니다.");
        }
        if (!Boolean.TRUE.equals(existing.deleted())) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "삭제된 자산만 영구삭제할 수 있습니다.");
        }
        if (!isSuperAdmin && !userMayAccessAssetGroup(principal.userId(), existing.groupCode())) {
            throw new BusinessException(ErrorCode.ACCESS_DENIED, "접근 권한이 없습니다.");
        }

        assetMapper.deleteById(id);
        String purgePrefix = directoryPrefixForAssetPurge(existing.fileKey());
        objectStorage.deleteByPrefix(purgePrefix);
    }

    /**
     * 자산 원본 파일이 위치한 디렉터리 prefix(슬래시 포함). 동일 폴더의 파생({base}.webp, 레거시 original.webp 등)까지 일괄 삭제한다.
     */
    private static String directoryPrefixForAssetPurge(String fileKey) {
        // 신규 규칙: {groupCode}/{storageUuid}/vN/... 이므로 purge 시 {groupCode}/{storageUuid}/ 전체를 지운다.
        String k = sanitizeFileKey(fileKey);
        String uuid = storageUuidRootKey(k);
        int idx = k.indexOf("/" + uuid + "/");
        if (idx < 0) {
            // 레거시(혹은 예외 케이스): uuid만으로 prefix를 구성(최소한 전체 UUID 폴더 삭제)
            return uuid + "/";
        }
        return k.substring(0, idx + uuid.length() + 2); // include trailing '/'
    }

    private boolean userMayAccessAssetGroup(String userId, String assetGroupCode) {
        if (userId == null || userId.isBlank() || assetGroupCode == null || assetGroupCode.isBlank()) {
            return false;
        }
        return repositoryMapper.existsEnabledMembershipForUserAndRepository(userId, assetGroupCode);
    }

    private static UserPrincipal requirePrincipal(Authentication authentication) {
        return AuthUtil.requirePrincipal(
                authentication, UserPrincipal.class, "인증 정보를 확인할 수 없습니다.");
    }

    /**
     * fileKey 규칙(현재): {groupCode}/{storageUuid}/vN/{filename}
     */
    private static String sanitizeFileKey(String fileKey) {
        if (fileKey == null || fileKey.isBlank()) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "fileKey는 필수입니다.");
        }
        String s = fileKey.replace("..", "").replace("\\", "/").trim();
        if (s.startsWith("/")) {
            s = s.substring(1);
        }
        if (s.isBlank()) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "유효하지 않은 fileKey입니다.");
        }
        return s;
    }

    private static String nvl(String s) {
        return s == null ? "" : s;
    }

    private static String str(Object o) {
        return o == null ? "" : String.valueOf(o);
    }

    private static String tagsToCsv(List<String> tags) {
        if (tags == null || tags.isEmpty()) {
            return "";
        }
        return String.join(",", tags);
    }

    private static Map<String, Object> copyMapOrEmpty(Map<String, Object> m) {
        if (m == null || m.isEmpty()) {
            return new HashMap<>();
        }
        return new HashMap<>(m);
    }

    private static String normalizeChecksumOrNull(String raw) {
        if (raw == null || raw.isBlank()) {
            return null;
        }
        String s = raw.trim().toLowerCase();
        if (!s.matches("[a-f0-9]{64}")) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "checksumSha256은 64자리 16진수여야 합니다.");
        }
        return s;
    }

    private static String normalizeApprovalStatus(String raw) {
        String u = raw.trim().toUpperCase();
        if (!APPROVAL_PENDING.equals(u)
                && !ASSET_APPROVAL_SUBMITTED.equals(u)
                && !ASSET_APPROVAL_APPROVED.equals(u)
                && !ASSET_APPROVAL_REJECTED.equals(u)) {
            throw new BusinessException(
                    ErrorCode.INVALID_INPUT, "approvalStatus는 PENDING, SUBMITTED, APPROVED, REJECTED 중 하나여야 합니다.");
        }
        return u;
    }

    private static String normalizeProcessingState(String raw) {
        String u = raw.trim().toUpperCase();
        if (!STATE_PROCESSED.equals(u) && !STATE_PROCESSING.equals(u) && !STATE_FAILED.equals(u)) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "processingState는 PROCESSED, PROCESSING, FAILED 중 하나여야 합니다.");
        }
        return u;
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

    private static List<Long> normalizeBulkIds(List<Long> ids) {
        if (ids == null || ids.isEmpty()) {
            throw new BusinessException(ErrorCode.ASSET_BULK_EMPTY_IDS);
        }
        if (ids.size() > MAX_BULK_IDS) {
            throw new BusinessException(ErrorCode.ASSET_BULK_TOO_MANY_IDS);
        }
        List<Long> out = new ArrayList<>(ids.size());
        for (Long id : ids) {
            if (id == null || id <= 0) {
                throw new BusinessException(ErrorCode.INVALID_INPUT, "ids는 양수여야 합니다.");
            }
            out.add(id);
        }
        return out;
    }

    private static List<String> normalizeBulkTags(List<String> tags) {
        if (tags == null || tags.isEmpty()) {
            throw new BusinessException(ErrorCode.ASSET_BULK_EMPTY_TAGS);
        }
        List<String> out = new ArrayList<>();
        for (String raw : tags) {
            if (raw == null) {
                continue;
            }
            String s = raw.trim();
            if (!s.isEmpty()) {
                out.add(s);
            }
        }
        if (out.isEmpty()) {
            throw new BusinessException(ErrorCode.ASSET_BULK_EMPTY_TAGS);
        }
        return out;
    }

    private static String jsonMap(Map<String, Object> m) {
        if (m == null || m.isEmpty()) {
            return "";
        }
        try {
            return JSON.writeValueAsString(m);
        } catch (JsonProcessingException e) {
            return "";
        }
    }
}
