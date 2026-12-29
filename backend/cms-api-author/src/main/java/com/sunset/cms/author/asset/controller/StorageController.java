package com.sunset.cms.author.asset.controller;

import com.sunset.cms.author.asset.dto.response.StorageDownloadUrlResponse;
import com.sunset.cms.author.asset.policy.AssetUploadPolicy;
import com.sunset.cms.author.asset.dto.response.StorageUploadUrlResponse;
import com.sunset.cms.author.asset.service.storage.StorageAccessService;
import com.sunset.cms.author.asset.service.storage.AuthorStorageUrlIssuer;
import com.sunset.cms.author.asset.service.storage.StorageSignedUrlService;
import com.sunset.cms.common.dto.response.ApiResponse;
import com.sunset.cms.common.exception.BusinessException;
import com.sunset.cms.common.exception.ErrorCode;
import com.sunset.cms.common.util.AuthUtil;
import com.sunset.cms.infra.security.UserPrincipal;
import com.sunset.cms.infra.storage.ObjectStorage;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.constraints.NotBlank;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Path;
import java.time.LocalDate;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * StorageController 클래스.
 *
 * HTTP 요청을 받아 입력값을 확인하고 서비스 계층으로 위임하는 API 진입점이다.
 * 권한 정책(@PreAuthorize)과 응답 규약(ApiResponse) 적용 여부를 이 계층에서 명확히 드러낸다.
 */
@Tag(name = "Storage", description = "파일 업로드 API")
@RestController
@RequestMapping("/api/storage")
@Validated
public class StorageController {

    private static final String ROLE_SUPER_ADMIN = "ROLE_SUPER_ADMIN";

    /** 업로드 URL 요청 시 클라이언트가 contentType을 생략하면 사용하는 기본값. */
    private static final String DEFAULT_CONTENT_TYPE = "application/octet-stream";

    /**
     * 버전 경로 등 자산 전용 오브젝트 키 접두사. 이 형태는 파일 경로만으로는 그룹을 알 수 없어
     * {@link StorageAccessService#findGroupCodeByFileKey(String)}로 테넌트(그룹)를 해석합니다.
     */
    private static final String OPAQUE_ASSET_PREFIX = "asset/";

    /**
     * 서명 URL로 한 번에 받을 수 있는 본문 상한(바이트). {@code application.yml}의
     * multipart 최대 크기·Tomcat 본문 상한과 맞추어 OOM을 방지합니다.
     */
    private static final int MAX_SIGNED_UPLOAD_BYTES = 50 * 1024 * 1024;

    /** 실제 바이트 읽기/쓰기(S3 또는 {@link com.sunset.cms.infra.storage.impl.LocalObjectStorage}). */
    private final ObjectStorage objectStorage;

    /** 업로드·다운로드 시 저장소 그룹 정합성 검사와 그룹 코드 역조회. */
    private final StorageAccessService storageAccessService;

    /**
     * Presigned(S3)와 로컬 서명 URL 발급을 한 인터페이스로 묶은 서비스.
     * 절대 URL 조합 시 {@code HttpServletRequest}의 Host 또는 {@code storage.public-base-url}을 사용합니다.
     */
    private final AuthorStorageUrlIssuer storageUrlIssuer;

    /** 로컬 전용: JWT와 유사하게 HMAC으로 서명·검증하는 토큰 서비스. */
    private final StorageSignedUrlService signedUrlService;

    @Value("${storage.type:}")
    private String storageType;

    @Value("${storage.backend:}")
    private String legacyStorageBackend;

    public StorageController(
            ObjectStorage objectStorage,
            StorageAccessService storageAccessService,
            AuthorStorageUrlIssuer storageUrlIssuer,
            StorageSignedUrlService signedUrlService) {
        this.objectStorage = objectStorage;
        this.storageAccessService = storageAccessService;
        this.storageUrlIssuer = storageUrlIssuer;
        this.signedUrlService = signedUrlService;
    }

    /**
     * 업로드에 사용할 <b>한 번용 URL</b>과 대상 <b>fileKey</b>를 발급합니다.
     *
     * <p>호출자는 이후 {@code uploadUrl}에 대해 원본 파일 바이트를 PUT합니다. S3면 Presigned 대상으로,
     * 로컬이면 같은 계약으로 Author {@code PUT /content} 서명 URL이 내려갑니다.</p>
     *
     * @param filename    원본 파일명(디렉터리·경로 탈출 문자는 제거·치환)
     * @param contentType 업로드 후 스토리지에 기록할 MIME(로컬 서명 토큰에도 포함)
     * @param groupCode   SUPER_ADMIN이 특정 저장소 그룹을 지정할 때 사용. 일반 사용자는 멤버십이 있는 그룹만 허용
     * @param httpRequest 절대 URL 생성 시 스킴/Host 판별에 사용
     */
    @Operation(summary = "업로드 URL 발급", description = "S3/MinIO는 presigned PUT URL, 로컬은 Author 서명 URL을 반환한다.")
    @PreAuthorize("@perm.has('ASSET','CREATE')")
    @PostMapping("/upload-url")
    public ResponseEntity<ApiResponse<StorageUploadUrlResponse>> getUploadUrl(
            @RequestParam @NotBlank String filename,
            @RequestParam(defaultValue = DEFAULT_CONTENT_TYPE) String contentType,
            @RequestParam(defaultValue = "0") long fileSize,
            @RequestParam(required = false) String groupCode,
            Authentication authentication,
            HttpServletRequest httpRequest) {
        UserPrincipal principal = requirePrincipal(authentication);
        boolean isSuperAdmin = ROLE_SUPER_ADMIN.equals(principal.role());

        // 향후 부서 단위 격리 확장용. 현재 응답 스키마 유지를 위해 null 유지.
        String deptCode = null;

        String resolvedGroupCode;
        if (isSuperAdmin) {
            resolvedGroupCode = resolveSuperAdminGroupCode(groupCode);
        } else {
            String userId = principal.userId();
            if (userId == null || userId.isBlank()) {
                throw new BusinessException(ErrorCode.UNAUTHORIZED, "유효한 사용자 정보가 없습니다.");
            }
            resolvedGroupCode = resolveNonSuperAdminUploadGroupCode(userId, groupCode);
        }

        String normalizedType = AssetUploadPolicy.normalizeMimeOrNull(contentType);
        if (!AssetUploadPolicy.isUploadAllowed(normalizedType, filename, fileSize)) {
            throw new BusinessException(ErrorCode.INVALID_INPUT,
                    "허용되지 않는 파일 형식·확장자·크기입니다. 이미지(jpg/png/webp/gif/svg), pdf, docx/xlsx/pptx, txt/csv만 업로드할 수 있습니다.");
        }
        String uuid = UUID.randomUUID().toString().replace("-", "");
        String safeName = safeUploadFileName(filename);
        String fileKey = String.format(Locale.ROOT, "%s/%s/v1/%s", resolvedGroupCode, uuid, safeName);

        String url = storageUrlIssuer.buildClientUploadUrl(fileKey, normalizedType, fileSize, httpRequest);

        return ResponseEntity.ok(ApiResponse.ok(new StorageUploadUrlResponse(
                url, fileKey, resolvedGroupCode, deptCode, LocalDate.now().toString())));
    }

    /**
     * 로컬 스토리지 전용: 서명 토큰으로 검증된 후 요청 본문을 객체로 저장합니다.
     *
     * <p>{@code consumes = MediaType.ALL_VALUE}로 둔 이유: 브라우저 업로드 위저드가 {@code Content-Type: image/png} 등
     * 실제 파일 MIME을 붙여 PUT하기 때문입니다. 저장 시 사용하는 MIME은 요청 헤더가 아니라
     * 토큰에 담긴 {@code ct}({@link StorageSignedUrlService})입니다.</p>
     *
     * @param token   {@link StorageSignedUrlService#mintUploadToken}으로 발급된 쿼리 파라미터(서명·만료·fileKey·ct 포함)
     * @param request 원시 바이트 스트림; 상한은 {@link #MAX_SIGNED_UPLOAD_BYTES}
     */
    @Operation(
            summary = "서명 URL로 바이트 업로드(로컬 스토리지)",
            description = "storage.type=server 전용. token 쿼리로 인증하며 세션이 없다. "
                    + "클라이언트는 image/png 등 실제 MIME으로 PUT할 수 있으며, 저장 시 MIME은 서명 토큰(ct)을 따른다.")
    @PutMapping(value = "/content", consumes = MediaType.ALL_VALUE)
    public ResponseEntity<Void> putContent(
            @RequestParam @NotBlank String token,
            HttpServletRequest request) {
        if (!isServerStorage()) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "서명 URL 업로드는 storage.type=server 에서만 사용됩니다.");
        }
        StorageSignedUrlService.VerifiedUpload v = signedUrlService.verifyUploadToken(token);
        String safeKey = sanitizeFileKey(v.fileKey());
        // 서명 URL 재사용으로 승인 후 바이트를 교체할 수 없게 이미 있는 객체는 덮어쓰지 않는다.
        if (objectStorage.objectExists(safeKey)) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "이미 업로드된 파일입니다. 새 업로드 URL을 발급받으세요.");
        }
        byte[] body;
        try {
            body = readBodyWithLimit(request, MAX_SIGNED_UPLOAD_BYTES);
        } catch (IOException e) {
            throw new BusinessException(ErrorCode.STORAGE_UPLOAD_FAILED, e);
        }
        String uploadType = AssetUploadPolicy.normalizeMimeOrNull(v.contentType());
        if (!AssetUploadPolicy.isFileSizeAllowed(uploadType, body.length)
                || !AssetUploadPolicy.matchesMagic(uploadType, body)) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "파일 내용·크기가 선언한 형식과 일치하지 않습니다.");
        }
        objectStorage.putObject(safeKey, body, uploadType);
        return ResponseEntity.ok().build();
    }

    /**
     * 로컬 스토리지 전용: 서명 토큰으로 검증된 후 객체 바이트를 응답 본문으로 반환합니다.
     *
     * @param token {@link StorageSignedUrlService#mintDownloadToken}으로 발급된 쿼리 파라미터
     */
    @Operation(
            summary = "서명 URL로 바이트 다운로드(로컬 스토리지)",
            description = "storage.type=server 전용. token 쿼리로 인증하며 세션이 없다.")
    @GetMapping(value = "/content", produces = MediaType.APPLICATION_OCTET_STREAM_VALUE)
    public ResponseEntity<byte[]> getContent(@RequestParam @NotBlank String token) {
        if (!isServerStorage()) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "서명 URL 다운로드는 storage.type=server 에서만 사용됩니다.");
        }
        StorageSignedUrlService.VerifiedDownload v = signedUrlService.verifyDownloadToken(token);
        String safeKey = sanitizeFileKey(v.fileKey());
        byte[] bytes = objectStorage.getObjectBytes(safeKey);
        return ResponseEntity.ok().contentType(MediaType.APPLICATION_OCTET_STREAM).body(bytes);
    }

    /**
     * 주어진 {@code fileKey}에 대해 브라우저가 직접 GET할 수 있는 <b>일회성/단기</b> 다운로드 URL을 발급합니다.
     * 인증된 사용자만 호출 가능하며, 일반 사용자는 자신이 속한 저장소 그룹의 객체만 허용됩니다.
     *
     * @param fileKey 스토리지 객체 키(경로). 선행 {@code ..} 등은 {@link #sanitizeFileKey(String)}로 제거
     */
    @Operation(summary = "다운로드 URL 발급", description = "S3/MinIO는 presigned GET URL, 로컬은 Author 서명 URL을 반환한다.")
    @PreAuthorize("@perm.has('ASSET','READ')")
    @GetMapping("/download-url")
    public ResponseEntity<ApiResponse<StorageDownloadUrlResponse>> getDownloadUrl(
            @RequestParam @NotBlank String fileKey,
            Authentication authentication,
            HttpServletRequest httpRequest) {
        String safeKey = sanitizeFileKey(fileKey);

        UserPrincipal principal = requirePrincipal(authentication);
        boolean isSuperAdmin = ROLE_SUPER_ADMIN.equals(principal.role());

        // 테넌트 검사: fileKey의 그룹과 사용자 멤버십 일치 여부
        String assetGroupCode = resolveGroupCodeForDownload(safeKey);
        if (!isSuperAdmin) {
            String userId = principal.userId();
            if (userId == null || userId.isBlank()) {
                throw new BusinessException(ErrorCode.UNAUTHORIZED, "유효한 사용자 정보가 없습니다.");
            }
            if (!storageAccessService.hasEnabledMembership(userId, assetGroupCode)) {
                throw new BusinessException(ErrorCode.ACCESS_DENIED, "접근 권한이 없습니다.");
            }
        }

        if (!objectStorage.objectExists(safeKey)) {
            throw new BusinessException(ErrorCode.STORAGE_FILE_NOT_FOUND, "파일을 찾을 수 없습니다.");
        }
        String url = storageUrlIssuer.buildClientDownloadUrl(safeKey, httpRequest);
        return ResponseEntity.ok(ApiResponse.ok(new StorageDownloadUrlResponse(url)));
    }

    /**
     * 요청 본문을 메모리에 읽되 {@code maxBytes}를 넘지 않도록 합니다.
     *
     * <p>{@code Content-Length}가 알려진 경우 한 번에 읽고, 청크 전송({@code -1})인 경우 버퍼를 누적하며 상한을 검사합니다.</p>
     */
    private static byte[] readBodyWithLimit(HttpServletRequest request, int maxBytes) throws IOException {
        long cl = request.getContentLengthLong();
        if (cl > maxBytes) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "업로드 크기가 상한을 초과했습니다.");
        }
        if (cl >= 0) {
            return request.getInputStream().readNBytes((int) cl);
        }
        try (InputStream in = request.getInputStream();
                ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            byte[] buf = new byte[8192];
            int total = 0;
            int n;
            while ((n = in.read(buf)) >= 0) {
                total += n;
                if (total > maxBytes) {
                    throw new BusinessException(ErrorCode.INVALID_INPUT, "업로드 크기가 상한을 초과했습니다.");
                }
                out.write(buf, 0, n);
            }
            return out.toByteArray();
        }
    }

    /**
     * 업로드 파일명에서 경로 조작을 제거합니다. 디렉터리 구분자는 파일명 안에서만 {@code _}로 치환합니다.
     */
    private static String safeUploadFileName(String filename) {
        if (filename == null || filename.isBlank()) {
            return "file";
        }
        String base = Path.of(filename).getFileName().toString();
        if (base.isBlank()) {
            return "file";
        }
        return base.replace("..", "").replaceAll("[\\\\/]", "_");
    }

    /**
     * 스토리지 키에서 경로 탈출({@code ..})을 제거하고 정규화합니다. {@link ObjectStorage} 구현체의 루트 결합과 일관됩니다.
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

    /**
     * 비 SUPER_ADMIN: 요청한 {@code groupCode}가 있으면 활성 그룹이면서 본인 멤버십이 있어야 하고,
     * 없으면 사용자의 기본 저장소 그룹을 사용합니다.
     */
    private String resolveNonSuperAdminUploadGroupCode(String userId, String groupCodeParam) {
        String requested = groupCodeParam == null ? null : groupCodeParam.trim();
        if (requested != null && !requested.isEmpty()) {
            String enabled = storageAccessService.findEnabledRepositoryCode(requested);
            if (enabled == null || enabled.isBlank()) {
                throw new BusinessException(ErrorCode.INVALID_INPUT, "유효하지 않은 groupCode입니다.");
            }
            if (!storageAccessService.hasEnabledMembership(userId, enabled)) {
                throw new BusinessException(ErrorCode.ACCESS_DENIED, "해당 그룹에 대한 접근 권한이 없습니다.");
            }
            return enabled;
        }
        String resolved = storageAccessService.findRepositoryCodeByUserId(userId);
        if (resolved == null || resolved.isBlank()) {
            throw new BusinessException(ErrorCode.ACCESS_DENIED, "사용자 그룹 정보를 확인할 수 없습니다.");
        }
        return resolved;
    }

    /**
     * 다운로드 권한 판별을 위해 fileKey가 속한 <b>저장소 그룹 코드</b>를 구합니다.
     * {@link #OPAQUE_ASSET_PREFIX} 형태는 경로 첫 세그먼트가 그룹 코드가 아니므로 DB 조회로 그룹을 해석합니다.
     */
    private String resolveGroupCodeForDownload(String safeKey) {
        // 경로 접두사만으로 그룹을 믿지 않는다: 등록된(삭제되지 않은) 자산·버전의
        // 객체만 다운로드 URL을 발급한다. 그룹 내 임의 객체·삭제 자산 차단.
        String fromDb = storageAccessService.findGroupCodeByFileKey(safeKey);
        if (fromDb == null || fromDb.isBlank()) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND, "자산을 찾을 수 없습니다.");
        }
        return fromDb;
    }

    /**
     * SUPER_ADMIN 업로드 시: 지정한 {@code groupCode}가 있으면 활성 코드로 정규화하고,
     * 없으면 시스템에 등록된 첫 활성 그룹을 사용합니다.
     */
    private String resolveSuperAdminGroupCode(String requested) {
        String r = requested == null ? null : requested.trim();
        if (r != null && !r.isEmpty()) {
            String enabled = storageAccessService.findEnabledRepositoryCode(r);
            if (enabled == null || enabled.isBlank()) {
                throw new BusinessException(ErrorCode.INVALID_INPUT, "유효하지 않은 groupCode입니다.");
            }
            return enabled;
        }

        String enabled = storageAccessService.findFirstEnabledRepositoryCode();
        if (enabled == null || enabled.isBlank()) {
            throw new BusinessException(ErrorCode.INTERNAL_ERROR, "활성화된 그룹가 없습니다.");
        }
        return enabled;
    }

    /**
     * {@code 그룹코드/연/월/일/...} 형태의 키에서 첫 경로 세그먼트를 저장소 그룹 코드로 사용합니다.
     */
    private static String extractGroupCodeFromFileKey(String fileKey) {
        if (fileKey == null || fileKey.isBlank()) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "유효하지 않은 fileKey입니다.");
        }
        int idx = fileKey.indexOf('/');
        String groupCode = idx < 0 ? fileKey : fileKey.substring(0, idx);
        String g = groupCode == null ? null : groupCode.trim();
        if (g == null || g.isEmpty()) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "fileKey의 group_code가 비어있습니다.");
        }
        return g;
    }

    /**
     * {@link com.sunset.cms.infra.storage.StorageTypeServerCondition} 과 동일한 기준으로 서버(로컬 디스크) 스토리지 여부를 판별합니다.
     */
    private boolean isServerStorage() {
        String t = storageType == null ? "" : storageType.trim();
        if ("server".equalsIgnoreCase(t)) {
            return true;
        }
        if ("cloud".equalsIgnoreCase(t)) {
            return false;
        }
        if (!t.isEmpty()) {
            return false;
        }
        String legacy = legacyStorageBackend == null ? "" : legacyStorageBackend.trim();
        return legacy.isEmpty() || "local".equalsIgnoreCase(legacy);
    }

    /** 세션 기반 API에서 {@link UserPrincipal}을 강제합니다. */
    private static UserPrincipal requirePrincipal(Authentication authentication) {
        return AuthUtil.requirePrincipal(
                authentication, UserPrincipal.class, "인증 정보를 확인할 수 없습니다.");
    }
}
