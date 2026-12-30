package com.sunset.cms.author.asset.asset.rendition;

import dev.matrixlab.webp4j.WebPCodec;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import javax.imageio.ImageIO;

/**
 * Webp4jRenditionEncoder 클래스.
 *
 * 백엔드 모듈에서 핵심 책임을 수행하는 구성 요소이다.
 * 도메인 규칙과 기술 정책 사이의 경계를 명확히 유지하도록 설계되었다.
 */
public final class Webp4jRenditionEncoder {

    private Webp4jRenditionEncoder() {}

    /** 현재 JVM/OS에서 webp4j 네이티브를 로드할 수 있는지 여부. */
    public static boolean isNativeAvailable() {
        try {
            return WebPCodec.isAvailable();
        } catch (Throwable t) {
            return false;
        }
    }

    /**
     * 래스터 이미지 바이트를 lossy WebP로 인코딩한다.
     *
     * @param imageBytes PNG/JPEG/WebP 등 ImageIO가 읽을 수 있는 바이트
     * @param qualityPercent 1–100 (lossy 품질)
     */
    public static byte[] encodeToWebp(byte[] imageBytes, int qualityPercent) throws IOException {
        if (!WebPCodec.isAvailable()) {
            throw new IOException("WebPCodec native library is not available on this platform");
        }
        BufferedImage src = ImageIO.read(new ByteArrayInputStream(imageBytes));
        if (src == null) {
            throw new IOException("ImageIO could not decode bytes for WebP encoding");
        }
        float q = Math.max(1f, Math.min(100f, qualityPercent));
        return WebPCodec.encodeImage(src, q);
    }
}
