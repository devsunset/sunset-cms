package com.sunset.cms.author.asset.asset.service;

import com.sunset.cms.author.asset.asset.dto.request.AssetRenditionUpdateInternalRequest;
import com.sunset.cms.author.asset.asset.dto.request.AssetResizeRequest;
import com.sunset.cms.author.asset.asset.dto.response.AssetResponse;
import com.sunset.cms.author.asset.asset.mapper.AssetMapper;
import com.sunset.cms.author.asset.asset.policy.AssetUploadPolicy;
import com.sunset.cms.author.asset.asset.rendition.RenditionWebpEncoder;
import com.sunset.cms.common.exception.BusinessException;
import com.sunset.cms.common.exception.ErrorCode;
import com.sunset.cms.infra.security.UserPrincipal;
import com.sunset.cms.infra.storage.ObjectStorage;
import java.awt.Graphics2D;
import java.awt.RenderingHints;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import javax.imageio.ImageIO;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import lombok.RequiredArgsConstructor;
import com.sunset.cms.author.asset.asset.service.support.AssetSupport;

/**
 * 자산 이미지 리사이즈 파생 생성.
 */
@Service
@RequiredArgsConstructor
public class AssetResizeService {

    private final AssetMapper assetMapper;
    private final ObjectStorage objectStorage;
    private final RenditionWebpEncoder webpEncoder;
    private final AssetAccessService assetAccessService;

    /**
     * 원본 비율 유지 리사이즈 파생을 스토리지에 저장하고 {@code technical_metadata.derivatives}에 추가한다.
     */
    @Transactional
    public AssetResponse resizeAssetDerivative(long id, AssetResizeRequest request, Authentication authentication) {
        UserPrincipal principal = AssetSupport.requirePrincipal(authentication);
        boolean isSuperAdmin = AssetSupport.ROLE_SUPER_ADMIN.equals(principal.role());
        AssetResponse existing = assetAccessService.requireAssetAndAuthorizeUpdate(id, principal, isSuperAdmin);
        if (Boolean.TRUE.equals(existing.deleted())) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND, "삭제된 자산입니다.");
        }
        String normalizedMime = AssetUploadPolicy.normalizeMimeOrNull(existing.mimeType());
        validateResizeTargetMime(normalizedMime);
        validateResizeTargetDimensions(request);

        String outputFormat = request.outputFormat() == null ? "" : request.outputFormat().trim().toLowerCase(Locale.ROOT);
        if (!"original".equals(outputFormat) && !AssetSupport.OUTPUT_FORMAT_WEBP.equals(outputFormat)) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "outputFormat은 original 또는 webp 여야 합니다.");
        }

        byte[] originalBytes = objectStorage.getObjectBytes(AssetSupport.sanitizeFileKey(existing.fileKey()));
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

        Map<String, Object> technical = AssetSupport.copyMapOrEmpty(existing.technicalMetadata());
        List<Map<String, Object>> derivs = new ArrayList<>(AssetSupport.parseDerivativesList(technical));
        derivs.add(derivative);
        technical.put(AssetSupport.TECH_DERIVATIVES, derivs);

        AssetResponse updated =
                AssetResponse.from(assetMapper.updateRenditionsAndReturn(
                        new AssetRenditionUpdateInternalRequest(
                                id, technical, existing.processingState(), principal.userId(), null, null)));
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
        if (targetW < 1 || targetW > AssetSupport.MAX_RESIZE_PIXEL) {
            throw new BusinessException(
                    ErrorCode.INVALID_INPUT, "targetWidthPx는 1~" + AssetSupport.MAX_RESIZE_PIXEL + " 범위여야 합니다.");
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
        if (AssetSupport.OUTPUT_FORMAT_WEBP.equals(outputFormat)) {
            ByteArrayOutputStream pngBuf = new ByteArrayOutputStream();
            try {
                ImageIO.write(scaled, AssetSupport.IMAGE_IO_FORMAT_PNG, pngBuf);
            } catch (IOException e) {
                throw new BusinessException(ErrorCode.INTERNAL_ERROR, "중간 PNG 인코딩에 실패했습니다.", e);
            }
            byte[] outBytes;
            try {
                outBytes = webpEncoder.encodeOriginalToWebp(pngBuf.toByteArray(), AssetSupport.MIME_IMAGE_PNG);
            } catch (IllegalStateException e) {
                throw new BusinessException(
                        ErrorCode.ASSET_WEBP_ENCODE_FAILED,
                        "WebP 인코딩에 실패했습니다. 서버에 libwebp(cwebp)가 있거나 "
                                + "cms.assets.rendition.cwebp.binary-path(또는 OS별 binary-path-*)를 설정했는지 확인하세요.",
                        e);
            }
            return new ResizeDerivativeEncoded(outBytes, AssetSupport.OUTPUT_FORMAT_WEBP, AssetSupport.MIME_IMAGE_WEBP);
        }
        String ext = rasterExtensionForImageMime(normalizedMime);
        byte[] outBytes = encodeRasterAsOriginalFormat(scaled, normalizedMime);
        return new ResizeDerivativeEncoded(outBytes, ext, normalizedMime);
    }

    private static Map<String, Object> buildResizedDerivativeMap(
            int outW, int outH, String ext, String storageKey) {
        Map<String, Object> derivative = new HashMap<>();
        derivative.put("kind", AssetSupport.KIND_RESIZED);
        derivative.put("key", storageKey);
        derivative.put(AssetSupport.DERIVATIVE_FIELD_WIDTH, outW);
        derivative.put(AssetSupport.DERIVATIVE_FIELD_HEIGHT, outH);
        derivative.put(AssetSupport.DERIVATIVE_FIELD_FORMAT, ext);
        derivative.put("createdAt", Instant.now().toString());
        return derivative;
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
                        case AssetSupport.MIME_IMAGE_JPEG, "image/jpg" -> "jpeg";
                        case AssetSupport.MIME_IMAGE_PNG -> AssetSupport.IMAGE_IO_FORMAT_PNG;
                        case AssetSupport.MIME_IMAGE_WEBP -> AssetSupport.OUTPUT_FORMAT_WEBP;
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
            case AssetSupport.MIME_IMAGE_JPEG, "image/jpg" -> "jpg";
            case AssetSupport.MIME_IMAGE_PNG -> AssetSupport.IMAGE_IO_FORMAT_PNG;
            case AssetSupport.MIME_IMAGE_WEBP -> AssetSupport.OUTPUT_FORMAT_WEBP;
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
}
