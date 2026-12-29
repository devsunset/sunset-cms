package com.sunset.cms.publish.asset.service;

import com.sunset.cms.common.asset.AssetResourceKeyResolver;
import com.sunset.cms.common.exception.BusinessException;
import com.sunset.cms.common.exception.ErrorCode;
import com.sunset.cms.infra.storage.ObjectStorage;
import com.sunset.cms.publish.asset.dto.row.PublishAssetStorageRow;
import com.sunset.cms.publish.asset.mapper.PublishAssetMapper;
import java.util.List;
import java.util.Locale;
import java.util.Objects;
import java.util.regex.Pattern;
import java.util.Arrays;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;

/**
 * Publish-site asset bytes.
 * <p>Mapper returns the <b>last APPROVED</b> snapshot {@code file_key} (and mime, original name) for the
 * URL segment {@code storageUuid} (32 hex, spec {@code {filekey}}). Resource names are resolved via
 * {@link AssetResourceKeyResolver} and tried against {@link ObjectStorage} in order.</p>
 * <p>Optional API gates/tokens can be extended in upper layers.</p>
 */
@Service
@RequiredArgsConstructor
/**
 * PublishAssetService 클래스.
 *
 * 도메인 규칙을 조합하고 트랜잭션 경계를 관리하는 비즈니스 서비스이다.
 * Mapper/외부 연동을 묶어 유스케이스 단위로 처리 결과와 실패 조건을 통제한다.
 */
public class PublishAssetService {

    private static final Pattern STORAGE_UUID = Pattern.compile("^[a-f0-9]{32}$");
    private static final String APPROVAL_APPROVED = "APPROVED";

    private final PublishAssetMapper publishAssetMapper;
    private final ObjectStorage objectStorage;

    /**
     * When true, public GET requires {@code approvalStatus} APPROVED. Only approved snapshots are selected,
     * so successful mapper rows are usually APPROVED; if none approved, {@code fileKey} is empty and load() 404s.
     */
    @Value("${cms.publish.asset-require-approval:false}")
    private boolean assetRequireApproval;

    public PublishAssetPayload load(String storageUuid, String resourcePath) {
        validateStorageUuid(storageUuid);
        String safeResource = sanitizeResourceName(resourcePath);

        PublishAssetStorageRow row = publishAssetMapper.selectByStorageUuid(storageUuid);
        if (row == null || row.fileKey() == null || row.fileKey().isBlank()) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND, "자산을 찾을 수 없습니다.");
        }

        if (assetRequireApproval) {
            String st = row.approvalStatus();
            if (st == null || st.isBlank() || !APPROVAL_APPROVED.equalsIgnoreCase(st.trim())) {
                throw new BusinessException(ErrorCode.ASSET_PUBLIC_NOT_APPROVED, "심의 승인된 자산만 공개할 수 있습니다.");
            }
        }

        List<String> candidates =
                AssetResourceKeyResolver.resolveCandidateObjectKeys(row.fileKey(), safeResource, row.originalName());
        for (String objectKey : candidates) {
            try {
                byte[] bytes = objectStorage.getObjectBytes(objectKey);
                String contentType = resolveContentType(safeResource, row.mimeType());
                return new PublishAssetPayload(bytes, contentType);
            } catch (BusinessException e) {
                if (e.getErrorCode() != ErrorCode.STORAGE_FILE_NOT_FOUND) {
                    throw e;
                }
            }
        }
        throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND, "요청한 리소스를 찾을 수 없습니다.");
    }

    private static void validateStorageUuid(String storageUuid) {
        if (storageUuid == null || storageUuid.isBlank()) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "storageUuid는 필수입니다.");
        }
        String u = storageUuid.trim().toLowerCase(Locale.ROOT);
        if (!STORAGE_UUID.matcher(u).matches()) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "유효하지 않은 storageUuid입니다.");
        }
    }

    private static String sanitizeResourceName(String resourcePath) {
        if (resourcePath == null || resourcePath.isBlank()) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "리소스 경로가 비어 있습니다.");
        }
        String s = resourcePath.replace("..", "").replace("\\", "/").trim();
        if (s.contains("/")) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "유효하지 않은 리소스 경로입니다.");
        }
        return s;
    }

    private static String resolveContentType(String resourceName, String dbMime) {
        String lower = resourceName.toLowerCase(Locale.ROOT);
        if (lower.endsWith(".webp")) {
            return "image/webp";
        }
        if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) {
            return "image/jpeg";
        }
        if (lower.endsWith(".png")) {
            return "image/png";
        }
        if (dbMime != null && !dbMime.isBlank()) {
            return dbMime.trim();
        }
        return MediaType.APPLICATION_OCTET_STREAM_VALUE;
    }

    public record PublishAssetPayload(byte[] data, String contentType) {

        @Override
        public boolean equals(Object o) {
            if (this == o) {
                return true;
            }
            if (!(o instanceof PublishAssetPayload(byte[] otherData, String otherContentType))) {
                return false;
            }
            return Arrays.equals(data, otherData) && Objects.equals(contentType, otherContentType);
        }

        @Override
        public int hashCode() {
            int result = Arrays.hashCode(data);
            result = 31 * result + Objects.hashCode(contentType);
            return result;
        }

        @Override
        public String toString() {
            return "PublishAssetPayload{dataLength="
                    + (data == null ? 0 : data.length)
                    + ", contentType='"
                    + contentType
                    + "'}";
        }
    }
}
