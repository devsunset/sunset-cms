package com.sunset.cms.author.site.branding.service.support;

import com.sunset.cms.common.exception.BusinessException;
import com.sunset.cms.common.exception.ErrorCode;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.util.Iterator;
import javax.imageio.ImageIO;
import javax.imageio.ImageReader;
import javax.imageio.stream.ImageInputStream;

/**
 * 로고·파비콘 업로드 검증.
 *
 * <p>확장자·선언 Content-Type을 믿지 않고 매직 바이트로 실제 형식을 확정한다.
 * SVG는 스크립트를 품을 수 있어 받지 않는다(공개 화면에 그대로 서빙되므로).
 * 래스터 이미지는 ImageIO로 실제 디코딩 가능한지와 크기를 확인한다.
 * WebP는 JDK 기본 ImageIO가 읽지 못할 수 있어 매직 바이트까지만 확인한다.</p>
 */
public final class BrandingImageValidator {

    public static final long LOGO_MAX_BYTES = 1024L * 1024L;
    public static final long FAVICON_MAX_BYTES = 256L * 1024L;
    static final int LOGO_MAX_DIMENSION = 2048;
    static final int FAVICON_MAX_DIMENSION = 512;

    /** 검증 결과: 확정된 Content-Type과 파일 확장자. */
    public record ValidatedImage(String contentType, String extension) {
    }

    private BrandingImageValidator() {
    }

    public static ValidatedImage validateLogo(byte[] bytes) {
        return validate(bytes, LOGO_MAX_BYTES, LOGO_MAX_DIMENSION, false);
    }

    public static ValidatedImage validateFavicon(byte[] bytes) {
        return validate(bytes, FAVICON_MAX_BYTES, FAVICON_MAX_DIMENSION, true);
    }

    private static ValidatedImage validate(
            byte[] bytes, long maxBytes, int maxDimension, boolean allowIco) {
        if (bytes == null || bytes.length == 0) {
            throw invalid("빈 파일은 업로드할 수 없습니다.");
        }
        if (bytes.length > maxBytes) {
            throw invalid("파일이 너무 큽니다. 최대 " + (maxBytes / 1024) + "KB까지 업로드할 수 있습니다.");
        }
        ValidatedImage detected = detect(bytes, allowIco);
        if (detected == null) {
            throw invalid(allowIco
                    ? "PNG·JPEG·GIF·WebP·ICO 파일만 업로드할 수 있습니다. SVG는 지원하지 않습니다."
                    : "PNG·JPEG·GIF·WebP 파일만 업로드할 수 있습니다. SVG는 지원하지 않습니다.");
        }
        if (!"image/x-icon".equals(detected.contentType())
                && !"image/webp".equals(detected.contentType())) {
            assertDecodableWithin(bytes, maxDimension);
        }
        return detected;
    }

    private static ValidatedImage detect(byte[] b, boolean allowIco) {
        if (startsWith(b, 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A)) {
            return new ValidatedImage("image/png", "png");
        }
        if (startsWith(b, 0xFF, 0xD8, 0xFF)) {
            return new ValidatedImage("image/jpeg", "jpg");
        }
        if (startsWithAscii(b, "GIF87a") || startsWithAscii(b, "GIF89a")) {
            return new ValidatedImage("image/gif", "gif");
        }
        if (b.length >= 12 && startsWithAscii(b, "RIFF") && asciiAt(b, 8, "WEBP")) {
            return new ValidatedImage("image/webp", "webp");
        }
        if (allowIco && startsWith(b, 0x00, 0x00, 0x01, 0x00)) {
            return new ValidatedImage("image/x-icon", "ico");
        }
        return null;
    }

    private static void assertDecodableWithin(byte[] bytes, int maxDimension) {
        try (ImageInputStream input = ImageIO.createImageInputStream(new ByteArrayInputStream(bytes))) {
            if (input == null) {
                throw invalid("이미지를 읽을 수 없습니다.");
            }
            Iterator<ImageReader> readers = ImageIO.getImageReaders(input);
            if (!readers.hasNext()) {
                throw invalid("이미지를 읽을 수 없습니다.");
            }
            ImageReader reader = readers.next();
            try {
                reader.setInput(input);
                int width = reader.getWidth(0);
                int height = reader.getHeight(0);
                if (width <= 0 || height <= 0 || width > maxDimension || height > maxDimension) {
                    throw invalid("이미지 크기는 가로·세로 " + maxDimension + "px 이하여야 합니다.");
                }
                // 헤더만 그럴듯한 위조 파일을 거르기 위해 실제 디코딩까지 확인한다.
                if (reader.read(0) == null) {
                    throw invalid("이미지를 읽을 수 없습니다.");
                }
            } finally {
                reader.dispose();
            }
        } catch (IOException e) {
            throw invalid("이미지를 읽을 수 없습니다.");
        }
    }

    private static boolean startsWith(byte[] bytes, int... prefix) {
        if (bytes.length < prefix.length) {
            return false;
        }
        for (int i = 0; i < prefix.length; i++) {
            if ((bytes[i] & 0xFF) != prefix[i]) {
                return false;
            }
        }
        return true;
    }

    private static boolean startsWithAscii(byte[] bytes, String prefix) {
        return asciiAt(bytes, 0, prefix);
    }

    private static boolean asciiAt(byte[] bytes, int offset, String text) {
        if (bytes.length < offset + text.length()) {
            return false;
        }
        for (int i = 0; i < text.length(); i++) {
            if (bytes[offset + i] != (byte) text.charAt(i)) {
                return false;
            }
        }
        return true;
    }

    private static BusinessException invalid(String message) {
        return new BusinessException(ErrorCode.SITE_BRANDING_FILE_INVALID, message);
    }
}
