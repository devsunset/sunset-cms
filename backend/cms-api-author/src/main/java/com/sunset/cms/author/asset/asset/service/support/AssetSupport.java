package com.sunset.cms.author.asset.asset.service.support;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.sunset.cms.common.exception.BusinessException;
import com.sunset.cms.common.exception.ErrorCode;
import com.sunset.cms.common.util.AuthUtil;
import com.sunset.cms.infra.security.UserPrincipal;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.springframework.security.core.Authentication;

/**
 * 자산 서비스들이 공유하는 상수와 무상태 변환·정규화 헬퍼.
 */
public final class AssetSupport {

    private AssetSupport() {
    }

    public static final ObjectMapper JSON = new ObjectMapper();

    public static final String ROLE_SUPER_ADMIN = "ROLE_SUPER_ADMIN";
    public static final String APPROVAL_PENDING = "PENDING";
    public static final String STATE_PROCESSED = "PROCESSED";
    public static final String STATE_PROCESSING = "PROCESSING";
    public static final String STATE_FAILED = "FAILED";
    public static final String THUMBNAIL_FILENAME = "thumbnail.jpg";
    public static final String THUMBNAIL_WEBP_FILENAME = "thumbnail.webp";
    public static final int THUMBNAIL_SIZE_PX = 320;
    public static final String SORT_UPLOADED_DATE = "UPLOADED_DATE";
    public static final String SORT_CREATED_AT = "CREATED_AT";
    public static final String SORT_FILE_SIZE = "FILE_SIZE";
    public static final String ASSET_APPROVAL_APPROVED = "APPROVED";
    public static final String ASSET_APPROVAL_REJECTED = "REJECTED";
    public static final String ASSET_APPROVAL_SUBMITTED = "SUBMITTED";
    public static final String TITLE_KEY = "title";
    public static final String ERROR_INTERNAL_PROCESSING_FAILED = "처리 중 오류가 발생했습니다.";
    public static final String TECH_RENDITIONS = "renditions";
    public static final String TECH_DERIVATIVES = "derivatives";
    public static final String TECH_PROCESSOR = "processor";
    public static final String TECH_VIDEO = "video";

    public static final Pattern VERSION_ROOT_PATTERN =
            Pattern.compile("^(asset/[0-9a-fA-F]+)(/versions/.*)?$");

    /** {@code custom_metadata} — 업로드 시 폴더(상대 경로, 정규화됨) */
    public static final String CUSTOM_UPLOAD_FOLDER_PATH = "uploadFolderPath";
    /** {@code custom_metadata} — 모바일 전용 원본 오브젝트 키 (presigned 업로드 결과) */
    public static final String CUSTOM_MOBILE_SOURCE_KEY = "mobileSourceKey";
    /** {@code custom_metadata} — 모바일 파일 원본명(선택) */
    public static final String CUSTOM_MOBILE_SOURCE_ORIGINAL_NAME = "mobileSourceOriginalName";

    public static final int MAX_UPLOAD_FOLDER_PATH_SEGMENTS = 64;
    public static final int MAX_UPLOAD_FOLDER_SEGMENT_LENGTH = 200;
    public static final int MAX_UPLOAD_FOLDER_PATH_CHARS = 1024;
    public static final int MAX_MOBILE_SOURCE_ORIGINAL_NAME_LENGTH = 255;

    public static final Pattern RENDITION_VARIANT =
            Pattern.compile("^(\\d+)\\.(webp|jpg|png)$", Pattern.CASE_INSENSITIVE);

    public static final Pattern PROFILE_RENDITION_VARIANT =
            Pattern.compile("^(pc|mobile)\\.(webp)$", Pattern.CASE_INSENSITIVE);

    public static final Set<Integer> RENDITION_WIDTHS =
            Set.of(320, 640, 960, 1280, 1600);
    public static final String PRESET_PROFILE_V1 = "profile-v1";
    public static final String KIND_RESIZED = "resized";
    public static final String KIND_THUMBNAIL = "thumbnail";
    public static final int MAX_RESIZE_PIXEL = 8192;
    public static final String MIME_IMAGE_PNG = "image/png";
    public static final String MIME_IMAGE_JPEG = "image/jpeg";
    public static final String MIME_IMAGE_WEBP = "image/webp";
    public static final String IMAGE_IO_FORMAT_PNG = "png";
    public static final String OUTPUT_FORMAT_WEBP = "webp";
    public static final String DERIVATIVE_FIELD_FORMAT = "format";
    public static final String DERIVATIVE_FIELD_WIDTH = "width";
    public static final String DERIVATIVE_FIELD_HEIGHT = "height";
    public static final int MAX_EXPORT_ROWS = 100_000;
    public static final int EXPORT_CHUNK_SIZE = 2000;
    public static final int MAX_BULK_IDS = 100;

    public static UserPrincipal requirePrincipal(Authentication authentication) {
        return AuthUtil.requirePrincipal(
                authentication, UserPrincipal.class, "인증 정보를 확인할 수 없습니다.");
    }

    /**
     * fileKey 규칙(현재): {groupCode}/{storageUuid}/vN/{filename}
     */
    public static String sanitizeFileKey(String fileKey) {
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

    public static String nvl(String s) {
        return s == null ? "" : s;
    }

    public static String str(Object o) {
        return o == null ? "" : String.valueOf(o);
    }

    public static String tagsToCsv(List<String> tags) {
        if (tags == null || tags.isEmpty()) {
            return "";
        }
        return String.join(",", tags);
    }

    public static Map<String, Object> copyMapOrEmpty(Map<String, Object> m) {
        if (m == null || m.isEmpty()) {
            return new HashMap<>();
        }
        return new HashMap<>(m);
    }

    public static String normalizeChecksumOrNull(String raw) {
        if (raw == null || raw.isBlank()) {
            return null;
        }
        String s = raw.trim().toLowerCase();
        if (!s.matches("[a-f0-9]{64}")) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "checksumSha256은 64자리 16진수여야 합니다.");
        }
        return s;
    }

    public static String normalizeApprovalStatus(String raw) {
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

    public static String normalizeProcessingState(String raw) {
        String u = raw.trim().toUpperCase();
        if (!STATE_PROCESSED.equals(u) && !STATE_PROCESSING.equals(u) && !STATE_FAILED.equals(u)) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "processingState는 PROCESSED, PROCESSING, FAILED 중 하나여야 합니다.");
        }
        return u;
    }

    public static String normalizeMimeTypeOrNull(String raw) {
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

    public static List<Long> normalizeBulkIds(List<Long> ids) {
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

    public static List<String> normalizeBulkTags(List<String> tags) {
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

    public static String jsonMap(Map<String, Object> m) {
        if (m == null || m.isEmpty()) {
            return "";
        }
        try {
            return JSON.writeValueAsString(m);
        } catch (JsonProcessingException e) {
            return "";
        }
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
    public static String assetRootKey(String fileKey) {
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

    public static String storageUuidRootKey(String fileKey) {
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

    public static String nonNullAltTextForVersionSnapshot(String altText) {
        return Objects.requireNonNullElse(altText, "");
    }

    public static List<Map<String, Object>> parseDerivativesList(Map<String, Object> technical) {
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

    public static String lastPathSegment(String key) {
        int slash = key.lastIndexOf('/');
        return slash >= 0 ? key.substring(slash + 1) : key;
    }

    public static Map<String, Object> toStringKeyMap(Map<?, ?> rawMap) {
        Map<String, Object> typed = new HashMap<>();
        for (Map.Entry<?, ?> entry : rawMap.entrySet()) {
            if (entry.getKey() instanceof String key) {
                typed.put(key, entry.getValue());
            }
        }
        return typed;
    }
}
