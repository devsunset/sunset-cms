package com.sunset.cms.author.asset.asset.service;

import com.sunset.cms.author.asset.asset.dto.request.AssetRenditionUpdateInternalRequest;
import com.sunset.cms.author.asset.asset.dto.response.AssetResponse;
import com.sunset.cms.author.asset.asset.mapper.AssetMapper;
import com.sunset.cms.author.asset.asset.rendition.RenditionWebpEncoder;
import com.sunset.cms.common.exception.BusinessException;
import com.sunset.cms.common.exception.ErrorCode;
import com.sunset.cms.infra.storage.ObjectStorage;
import java.awt.Graphics2D;
import java.awt.RenderingHints;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import javax.imageio.ImageIO;
import org.springframework.stereotype.Service;
import lombok.RequiredArgsConstructor;
import com.sunset.cms.author.asset.asset.service.support.AssetSupport;

/**
 * 자산 썸네일 파생 오브젝트 생성.
 */
@Service
@RequiredArgsConstructor
public class AssetThumbnailService {

    private final AssetMapper assetMapper;
    private final ObjectStorage objectStorage;
    private final RenditionWebpEncoder webpEncoder;

    public void ensureThumbnailObjects(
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
        String thumbFilename = preferWebpThumb ? AssetSupport.THUMBNAIL_WEBP_FILENAME : AssetSupport.THUMBNAIL_FILENAME;
        String thumbMime = preferWebpThumb ? AssetSupport.MIME_IMAGE_WEBP : AssetSupport.MIME_IMAGE_JPEG;

        String root = AssetSupport.assetRootKey(stableOriginalKey);
        int stableVersionNo = extractVersionNoOrDefault(stableOriginalKey, 1);
        String stableThumbKey = AssetSupport.sanitizeFileKey(root + "/v" + stableVersionNo + "/" + thumbFilename);
        objectStorage.putObject(stableThumbKey, thumbBytes, thumbMime);

        String versionRoot = AssetSupport.assetRootKey(versionOriginalKey);
        int versionNo = extractVersionNoOrDefault(versionOriginalKey, 1);
        String versionThumbKey = AssetSupport.sanitizeFileKey(versionRoot + "/v" + versionNo + "/" + thumbFilename);
        objectStorage.putObject(versionThumbKey, thumbBytes, thumbMime);

        // 목록/미리보기에서 안정 썸네일로 쓰도록 derivatives에 기록한다.
        AssetResponse latest = AssetResponse.from(assetMapper.selectById(assetId));
        if (latest == null) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND, "자산을 찾을 수 없습니다.");
        }
        Map<String, Object> technical = AssetSupport.copyMapOrEmpty(latest.technicalMetadata());
        List<Map<String, Object>> derivs = new ArrayList<>(AssetSupport.parseDerivativesList(technical));
        derivs.removeIf(m -> AssetSupport.KIND_THUMBNAIL.equals(String.valueOf(m.get("kind")))
                || AssetSupport.THUMBNAIL_FILENAME.equals(AssetSupport.lastPathSegment(String.valueOf(m.get("key"))))
                || AssetSupport.THUMBNAIL_WEBP_FILENAME.equals(AssetSupport.lastPathSegment(String.valueOf(m.get("key")))));
        derivs.add(buildThumbnailDerivativeMap(stableThumbKey, preferWebpThumb ? "webp" : "jpg"));
        technical.put(AssetSupport.TECH_DERIVATIVES, derivs);
        AssetResponse updated = AssetResponse.from(assetMapper.updateRenditionsAndReturn(
                new AssetRenditionUpdateInternalRequest(assetId, technical, processingState, lastModifiedBy, null, null)));
        if (updated == null) {
            throw new BusinessException(ErrorCode.INTERNAL_ERROR, "썸네일 메타데이터 반영에 실패했습니다.");
        }
    }

    private static Map<String, Object> buildThumbnailDerivativeMap(String storageKey, String format) {
        Map<String, Object> derivative = new HashMap<>();
        derivative.put("kind", AssetSupport.KIND_THUMBNAIL);
        derivative.put("key", storageKey);
        derivative.put(AssetSupport.DERIVATIVE_FIELD_WIDTH, AssetSupport.THUMBNAIL_SIZE_PX);
        derivative.put(AssetSupport.DERIVATIVE_FIELD_HEIGHT, AssetSupport.THUMBNAIL_SIZE_PX);
        derivative.put(AssetSupport.DERIVATIVE_FIELD_FORMAT, format);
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

        int target = AssetSupport.THUMBNAIL_SIZE_PX;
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
            if (!ImageIO.write(scaled, AssetSupport.IMAGE_IO_FORMAT_PNG, pngBuf)) {
                throw new BusinessException(ErrorCode.INTERNAL_ERROR, "썸네일 PNG 인코딩에 실패했습니다.");
            }
        } catch (IOException e) {
            throw new BusinessException(ErrorCode.INTERNAL_ERROR, "썸네일 PNG 인코딩에 실패했습니다.", e);
        }
        try {
            return webpEncoder.encodeOriginalToWebp(pngBuf.toByteArray(), AssetSupport.MIME_IMAGE_PNG);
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

        int target = AssetSupport.THUMBNAIL_SIZE_PX;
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
}
