package com.sunset.cms.author.assets.service;

import com.sunset.cms.author.assets.rendition.RenditionWebpEncoder;
import com.sunset.cms.author.assets.policy.AssetUploadPolicy;
import com.sunset.cms.infra.storage.ObjectStorage;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.Iterator;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.Semaphore;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicReference;
import javax.imageio.ImageIO;
import javax.imageio.ImageReader;
import javax.imageio.stream.ImageInputStream;
import java.time.Instant;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

/**
 * Spring 내부에서 WebP 파생(업로드 시 선택)을 생성하는 전략. 모바일/PC 프리셋 렌디션은 생성하지 않고,
 * 동일 디렉터리에 원본 베이스명 {@code {basename}.webp}(예: {@code photo.jpg} → {@code photo.webp}) 한 건만 둔다.
 */
@Service
@RequiredArgsConstructor
@Slf4j
/**
 * InternalRenditionProcessor 클래스.
 *
 * 도메인 규칙을 조합하고 트랜잭션 경계를 관리하는 비즈니스 서비스이다.
 * Mapper/외부 연동을 묶어 유스케이스 단위로 처리 결과와 실패 조건을 통제한다.
 */
public class InternalRenditionProcessor implements RenditionProcessor {

    private static final String STATUS_PROCESSED = "PROCESSED";
    private static final String STATUS_FAILED = "FAILED";

    private static final String KIND_UPLOAD_WEBP = "upload_webp";

    private static final int DEFAULT_WEBP_QUALITY = 80;

    private static final String DEFAULT_WEBP_ENCODER_NAME = "rendition-webp-encoder";

    private record RenditionMeta(
            Integer width, Integer height, int quality, String encoder, String createdAt) {}

    private final ObjectStorage objectStorage;
    private final AssetService assetService;
    private final RenditionWebpEncoder webpEncoder;

    @Value("${cms.assets.rendition.max-concurrency:2}")
    private int maxConcurrency;

    private final AtomicReference<Semaphore> semaphoreRef = new AtomicReference<>(new Semaphore(2));
    private final AtomicInteger configuredConcurrency = new AtomicInteger(2);

    @Override
    public void requestRenditions(long assetId, String fileKey, String mimeType, String preset) {
        log.info("internal derivative rendition start assetId={} preset={}", assetId, preset);
        refreshSemaphoreIfNeeded();
        Semaphore semaphore = semaphoreRef.get();
        boolean acquired = false;
        try {
            acquired = semaphore.tryAcquire(1, TimeUnit.SECONDS);
            if (!acquired) {
                applyFailure(assetId, preset, "internal rendition semaphore timeout");
                return;
            }

            String fmt = normalizeInputFormat(mimeType);
            if ("svg".equals(fmt)) {
                applyProcessed(assetId, List.of(), List.of(), preset, null, null);
                return;
            }
            if (!"jpeg".equals(fmt) && !"png".equals(fmt) && !"webp".equals(fmt)) {
                applyFailure(assetId, preset, "unsupported mimeType: " + mimeType);
                return;
            }

            byte[] original = objectStorage.getObjectBytes(fileKey);
            long t0 = System.nanoTime();
            List<Map<String, Object>> derivatives = createAndUploadUploadWebpDerivative(original, fileKey, mimeType);
            long encodeMs = TimeUnit.NANOSECONDS.toMillis(System.nanoTime() - t0);
            applyProcessed(assetId, List.of(), derivatives, preset, null, encodeMs);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            applyFailure(assetId, preset, "internal rendition interrupted: " + e.getMessage());
        } catch (RuntimeException e) {
            applyFailure(
                    assetId,
                    preset,
                    "internal rendition failed: " + hintIfRenditionBinaryMissing(e.getMessage()));
        } finally {
            if (acquired) {
                semaphore.release();
            }
        }
    }

    private void refreshSemaphoreIfNeeded() {
        int c = maxConcurrency <= 0 ? 1 : maxConcurrency;
        if (configuredConcurrency.get() != c) {
            synchronized (this) {
                if (configuredConcurrency.get() != c) {
                    semaphoreRef.set(new Semaphore(c));
                    configuredConcurrency.set(c);
                }
            }
        }
    }

    private List<Map<String, Object>> createAndUploadUploadWebpDerivative(
            byte[] originalBytes, String fileKey, String mimeType) {
        int q = DEFAULT_WEBP_QUALITY;
        int[] dim = readImageDimensionsOrNull(originalBytes);
        Integer w = dim.length >= 1 ? dim[0] : null;
        Integer h = dim.length >= 2 ? dim[1] : null;
        String encoder = DEFAULT_WEBP_ENCODER_NAME;

        byte[] webpBytes = webpEncoder.encodeOriginalToWebp(originalBytes, mimeType);
        String createdAt = Instant.now().toString();

        List<Map<String, Object>> out = new ArrayList<>(1);
        RenditionMeta meta = new RenditionMeta(w, h, q, encoder, createdAt);
        out.add(buildUploadWebpDerivativeRecord(webpBytes, fileKey, meta));
        return out;
    }

    private Map<String, Object> buildUploadWebpDerivativeRecord(
            byte[] webpBytes, String fileKey, RenditionMeta meta) {
        String key = siblingUploadWebpKey(fileKey);
        objectStorage.putObject(key, webpBytes, "image/webp");
        Map<String, Object> item = new HashMap<>();
        item.put("kind", KIND_UPLOAD_WEBP);
        item.put("format", "webp");
        item.put("width", meta.width());
        item.put("height", meta.height());
        item.put("quality", meta.quality());
        item.put("encoder", meta.encoder());
        item.put("bytes", webpBytes.length);
        item.put("key", key);
        item.put("createdAt", meta.createdAt());
        return item;
    }

    /**
     * 원본과 동일 디렉터리에 {@code {basename}.webp} 를 둔다(예: {@code photo.jpg} → {@code photo.webp}).
     */
    private static String siblingUploadWebpKey(String fileKey) {
        String k = fileKey == null ? "" : fileKey.trim().replace("..", "").replaceAll("^/+", "");
        int lastSlash = k.lastIndexOf('/');
        if (lastSlash < 0) {
            throw new IllegalStateException("invalid fileKey for derivative");
        }
        String dir = k.substring(0, lastSlash);
        String lastSeg = k.substring(lastSlash + 1);
        int dot = lastSeg.lastIndexOf('.');
        String base = dot > 0 ? lastSeg.substring(0, dot) : lastSeg;
        if (base.isBlank()) {
            throw new IllegalStateException("invalid basename for derivative");
        }
        String safeBase = sanitizeBaseNameSegment(base);
        return dir + "/" + safeBase + ".webp";
    }

    private static String sanitizeBaseNameSegment(String base) {
        String s = base.trim();
        if (s.isEmpty()) {
            return "asset";
        }
        StringBuilder sb = new StringBuilder(s.length());
        for (int i = 0; i < s.length(); i++) {
            char c = s.charAt(i);
            if (c <= ' ' || c == '/' || c == '\\') {
                sb.append('_');
            } else {
                sb.append(c);
            }
        }
        return sb.toString();
    }

    private static int[] readImageDimensionsOrNull(byte[] data) {
        if (data == null || data.length == 0) {
            return new int[0];
        }
        try (ByteArrayInputStream in = new ByteArrayInputStream(data);
                ImageInputStream iis = ImageIO.createImageInputStream(in)) {
            if (iis == null) {
                return new int[0];
            }
            Iterator<ImageReader> readers = ImageIO.getImageReaders(iis);
            if (!readers.hasNext()) {
                return new int[0];
            }
            ImageReader reader = readers.next();
            try {
                reader.setInput(iis);
                return new int[] {reader.getWidth(0), reader.getHeight(0)};
            } finally {
                reader.dispose();
            }
        } catch (IOException e) {
            log.debug("could not read image dimensions for derivative metadata: {}", e.getMessage());
            return new int[0];
        }
    }

    private static String hintIfRenditionBinaryMissing(String message) {
        if (message == null || message.isBlank()) {
            return message;
        }
        String m = message;
        String compact = m.toLowerCase(Locale.ROOT);
        if (compact.contains("cannot run program")
                || compact.contains("createprocess error=2")
                || compact.contains("error=2,")
                || m.contains("지정된 파일을 찾을 수 없습니다")) {
            return m
                    + " — libwebp(cwebp) 설치 후 PATH에 두거나, "
                    + "cms.assets.rendition.cwebp.binary-path(또는 OS별 binary-path-*)를 지정하거나, "
                    + "classpath rendition-bin 번들(지원 OS)을 사용하세요.";
        }
        return m;
    }

    private static String normalizeInputFormat(String mimeType) {
        String m = AssetUploadPolicy.normalizeMimeOrNull(mimeType);
        if (m == null) return "unknown";
        return switch (m) {
            case "image/jpeg", "image/jpg" -> "jpeg";
            case "image/png" -> "png";
            case "image/webp" -> "webp";
            case "image/svg+xml" -> "svg";
            default -> "unknown";
        };
    }

    private void applyProcessed(
            long assetId,
            List<Map<String, Object>> renditions,
            List<Map<String, Object>> derivatives,
            String preset,
            String lastError,
            Long encodeDurationMs) {
        Map<String, Object> payload = new HashMap<>();
        payload.put("status", STATUS_PROCESSED);
        payload.put("renditions", renditions);
        payload.put("derivatives", derivatives);
        payload.put("processor", processorMeta(preset, lastError, encodeDurationMs));
        try {
            assetService.applyRenditionCallback(assetId, payload);
            log.info("internal rendition callback applied PROCESSED assetId={} preset={}", assetId, preset);
        } catch (RuntimeException e) {
            log.warn(
                    "internal rendition PROCESSED callback failed assetId={} preset={}: {}",
                    assetId,
                    preset,
                    e.getMessage());
            applyFailure(
                    assetId,
                    preset,
                    "callback after encode succeeded failed: " + e.getMessage());
        }
    }

    private void applyFailure(long assetId, String preset, String lastError) {
        Map<String, Object> payload = new HashMap<>();
        payload.put("status", STATUS_FAILED);
        payload.put("processor", processorMeta(preset, lastError, null));
        try {
            assetService.applyRenditionCallback(assetId, payload);
            log.info("internal rendition callback applied FAILED assetId={} preset={}", assetId, preset);
        } catch (RuntimeException e) {
            log.error(
                    "internal rendition FAILED callback could not persist assetId={} preset={}; "
                            + "processing_state may remain PROCESSING. Re-run reprocess or check DB. {}",
                    assetId,
                    preset,
                    e.getMessage());
        }
    }

    private Map<String, Object> processorMeta(String preset, String lastError, Long encodeDurationMs) {
        Map<String, Object> processor = new HashMap<>();
        processor.put("service", "spring-internal-processor");
        processor.put("version", "2.0.0");
        processor.put("preset", preset == null || preset.isBlank() ? "derivative-v1" : preset);
        processor.put("attempts", 1);
        processor.put("lastProcessedAt", Instant.now().toString());
        processor.put("lastError", lastError);
        if (encodeDurationMs != null) {
            processor.put("encodeDurationMs", encodeDurationMs);
        }
        return processor;
    }
}
