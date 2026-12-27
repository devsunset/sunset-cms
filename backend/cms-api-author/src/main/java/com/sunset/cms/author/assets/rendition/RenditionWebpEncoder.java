package com.sunset.cms.author.assets.rendition;

import com.sunset.cms.common.util.CommonUtil;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Locale;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicBoolean;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

/**
 * RenditionWebpEncoder 클래스.
 *
 * 백엔드 모듈에서 핵심 책임을 수행하는 구성 요소이다.
 * 도메인 규칙과 기술 정책 사이의 경계를 명확히 유지하도록 설계되었다.
 */
@Service
@Slf4j
public class RenditionWebpEncoder {

    private static final String TOOL_CWEBP = "cwebp";
    private static final String TOOL_FFMPEG = "ffmpeg";
    private static final String TOOL_CWEBP_EXE = "cwebp.exe";
    private static final String TOOL_FFMPEG_EXE = "ffmpeg.exe";

    @Value("${cms.assets.rendition.engine:}")
    private String renditionEngine;

    @Value("${cms.assets.rendition.webp.engine:}")
    private String legacyWebpEngine;

    @Value("${cms.assets.rendition.cwebp.tool:${cms.assets.rendition.webp.tool:cwebp}}")
    private String tool;

    @Value("${cms.assets.rendition.cwebp.quality:${cms.assets.rendition.webp.quality:80}}")
    private int webpQuality;

    @Value("${cms.assets.rendition.cwebp.binary-path:${cms.assets.rendition.webp.binary-path:}}")
    private String binaryPath;

    @Value("${cms.assets.rendition.cwebp.binary-path-windows:${cms.assets.rendition.webp.binary-path-windows:}}")
    private String binaryPathWindows;

    @Value("${cms.assets.rendition.cwebp.binary-path-linux:${cms.assets.rendition.webp.binary-path-linux:}}")
    private String binaryPathLinux;

    @Value("${cms.assets.rendition.cwebp.binary-path-macos:${cms.assets.rendition.webp.binary-path-macos:}}")
    private String binaryPathMacos;

    @Value("${cms.assets.rendition.timeout-seconds:30}")
    private long timeoutSeconds;

    @Value("${cms.assets.rendition.temp-dir:}")
    private String tempDir;

    private final AtomicBoolean binaryAvailabilityLogged = new AtomicBoolean(false);

    private final AtomicBoolean twelveMonkeysEncodeRedirectLogged = new AtomicBoolean(false);

    /**
     * 원본 이미지 바이트를 WebP로 인코딩한다.
     *
     * @param originalBytes 원본 바이트
     * @param mimeType      정규화된 image/* MIME (힌트용; webp4j 경로에서는 디코드에만 사용)
     */
    public byte[] encodeOriginalToWebp(byte[] originalBytes, String mimeType) {
        maybeLogLegacyTwelvemonkeysAlias();
        int q = clampWebpQuality(webpQuality);
        String primary = RenditionEnginePolicy.resolvePrimaryEngine(renditionEngine, legacyWebpEngine);
        IllegalStateException primaryFailure = null;
        try {
            return encodeWithEngine(primary, originalBytes, q);
        } catch (IllegalStateException e) {
            primaryFailure = e;
        }
        String fallback = RenditionEnginePolicy.fallbackEngine(primary);
        log.warn(
                "WebP primary engine '{}' failed: {}; trying fallback '{}'",
                primary,
                primaryFailure != null ? primaryFailure.getMessage() : "",
                fallback);
        try {
            return encodeWithEngine(fallback, originalBytes, q);
        } catch (IllegalStateException e) {
            if (primaryFailure != null) {
                e.addSuppressed(primaryFailure);
            }
            throw e;
        }
    }

    private byte[] encodeWithEngine(String engine, byte[] originalBytes, int quality) {
        if (RenditionEnginePolicy.ENGINE_JAVA.equals(engine)) {
            return encodeWithJavaWebp(originalBytes, quality);
        }
        if (RenditionEnginePolicy.ENGINE_CWEBP.equals(engine)) {
            maybeLogRenditionBinaryAvailabilityOnce();
            return encodeOriginalToWebpLibProcess(originalBytes, quality);
        }
        throw new IllegalStateException("unsupported rendition engine: " + engine);
    }

    private byte[] encodeWithJavaWebp(byte[] originalBytes, int quality) {
        if (!Webp4jRenditionEncoder.isNativeAvailable()) {
            throw new IllegalStateException("webp4j native library is not available on this platform");
        }
        try {
            return Webp4jRenditionEncoder.encodeToWebp(originalBytes, quality);
        } catch (IOException e) {
            throw new IllegalStateException("webp4j encode failed: " + e.getMessage(), e);
        }
    }

    private void maybeLogLegacyTwelvemonkeysAlias() {
        String leg = legacyWebpEngine == null ? "" : legacyWebpEngine.trim();
        if (!"twelvemonkeys".equalsIgnoreCase(leg)) {
            return;
        }
        if (!twelveMonkeysEncodeRedirectLogged.compareAndSet(false, true)) {
            return;
        }
        log.warn(
                "cms.assets.rendition.webp.engine=twelvemonkeys is legacy; WebP encoding uses webp4j or cwebp. "
                        + "Prefer cms.assets.rendition.engine=java|cwebp.");
    }

    private static int clampWebpQuality(int q) {
        if (q < 1) {
            return 1;
        }
        if (q > 100) {
            return 100;
        }
        return q;
    }

    private byte[] encodeOriginalToWebpLibProcess(byte[] originalBytes, int quality) {
        Path input = null;
        Path output = null;
        try {
            input = createTempFile("rendition-input-", ".png");
            output = createTempFile("rendition-output-", ".webp");
            Files.write(input, originalBytes);

            ProcessBuilder pb = buildProcess(input, output, quality);
            Process process = pb.start();
            boolean done = process.waitFor(timeoutSeconds, TimeUnit.SECONDS);
            if (!done) {
                process.destroyForcibly();
                throw new IllegalStateException("timeout(" + timeoutSeconds + "s) webp encode");
            }
            int exit = process.exitValue();
            if (exit != 0) {
                String err = new String(process.getErrorStream().readAllBytes());
                throw new IllegalStateException("exit=" + exit + ", err=" + err);
            }

            return Files.readAllBytes(output);
        } catch (IOException | InterruptedException e) {
            if (e instanceof InterruptedException ie) {
                Thread.currentThread().interrupt();
                throw new IllegalStateException("interrupted: " + ie.getMessage(), ie);
            }
            throw new IllegalStateException("render failed: " + e.getMessage(), e);
        } finally {
            deleteTempFile(input);
            deleteTempFile(output);
        }
    }

    private ProcessBuilder buildProcess(Path input, Path output, int quality) {
        String actualTool =
                (tool == null || tool.isBlank()) ? TOOL_CWEBP : tool.trim().toLowerCase(Locale.ROOT);
        String bin = resolveExecutableBin();
        String qStr = String.valueOf(quality);
        if (TOOL_FFMPEG.equals(actualTool)) {
            return new ProcessBuilder(
                    bin,
                    "-y",
                    "-i",
                    input.toString(),
                    "-c:v",
                    "libwebp",
                    "-q:v",
                    qStr,
                    output.toString());
        }
        return new ProcessBuilder(bin, "-quiet", "-q", qStr, input.toString(), "-o", output.toString());
    }

    private String resolveExecutableBin() {
        if (binaryPath != null && !binaryPath.isBlank()) {
            return binaryPath.trim();
        }
        String osSpecific = resolveOsSpecificBinaryPath();
        if (osSpecific != null && !osSpecific.isBlank()) {
            return osSpecific.trim();
        }
        String configured = (tool == null || tool.isBlank()) ? TOOL_CWEBP : tool.trim();
        String lower = configured.toLowerCase(Locale.ROOT);
        if (isCwebpTool(lower)) {
            Path bundled = BundledCwebpSupport.resolveExtractedExecutable(tempDir);
            if (bundled != null) {
                return bundled.toAbsolutePath().toString();
            }
        }
        if (isWindowsOs()) {
            String windowsExecutable = resolveWindowsExecutable(lower);
            if (windowsExecutable != null) {
                return windowsExecutable;
            }
        }
        return lower;
    }

    private static boolean isCwebpTool(String lower) {
        return TOOL_CWEBP.equals(lower) || TOOL_CWEBP_EXE.equals(lower);
    }

    private static String resolveWindowsExecutable(String lower) {
        if (isCwebpTool(lower)) {
            return TOOL_CWEBP_EXE;
        }
        if (TOOL_FFMPEG.equals(lower)) {
            return TOOL_FFMPEG_EXE;
        }
        return null;
    }

    private String resolveOsSpecificBinaryPath() {
        if (isWindowsOs()) {
            return CommonUtil.blankToNullNoTrim(binaryPathWindows);
        }
        String os = System.getProperty("os.name", "").toLowerCase(Locale.ROOT);
        if (os.contains("linux")) {
            return CommonUtil.blankToNullNoTrim(binaryPathLinux);
        }
        if (os.contains("mac")) {
            return CommonUtil.blankToNullNoTrim(binaryPathMacos);
        }
        return null;
    }

    private static boolean isWindowsOs() {
        String os = System.getProperty("os.name", "");
        return os.toLowerCase(Locale.ROOT).contains("windows");
    }

    private static boolean looksLikeFilesystemPath(String bin) {
        if (bin == null || bin.isBlank()) {
            return false;
        }
        if (bin.contains("/") || bin.contains("\\")) {
            return true;
        }
        return bin.length() > 1 && bin.charAt(1) == ':';
    }

    private void maybeLogRenditionBinaryAvailabilityOnce() {
        if (!binaryAvailabilityLogged.compareAndSet(false, true)) {
            return;
        }
        String bin = resolveExecutableBin();
        if (looksLikeFilesystemPath(bin)) {
            Path p = Path.of(bin.trim());
            if (!Files.isRegularFile(p)) {
                log.warn(
                        "rendition binary not found at path: {}; check cms.assets.rendition.cwebp.binary-path "
                                + "or OS-specific binary-path-* properties",
                        p);
                return;
            }
            if (!Files.isExecutable(p)) {
                log.warn("rendition binary not executable: {}", p);
            }
            bin = p.toString();
        }
        try {
            ProcessBuilder pb = new ProcessBuilder(bin, "-version");
            pb.redirectOutput(ProcessBuilder.Redirect.DISCARD);
            pb.redirectError(ProcessBuilder.Redirect.DISCARD);
            Process process = pb.start();
            boolean done = process.waitFor(5, TimeUnit.SECONDS);
            if (!done) {
                process.destroyForcibly();
                log.warn(
                        "rendition binary '{}' (-version) timed out; install tool or set CMS_ASSETS_RENDITION_INTERNAL_BINARY_PATH",
                        bin);
                return;
            }
            if (process.exitValue() != 0) {
                log.warn(
                        "rendition binary '{}' (-version) exit={}; install tool or set CMS_ASSETS_RENDITION_INTERNAL_BINARY_PATH",
                        bin,
                        process.exitValue());
            } else {
                log.info("rendition binary '{}' available (-version)", bin);
            }
        } catch (IOException e) {
            log.warn(
                    "rendition binary '{}' not runnable: {}; install libwebp/ffmpeg or set CMS_ASSETS_RENDITION_INTERNAL_BINARY_PATH",
                    bin,
                    e.getMessage());
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            log.warn("rendition binary probe interrupted");
        }
    }

    private Path createTempFile(String prefix, String suffix) throws IOException {
        if (tempDir != null && !tempDir.isBlank()) {
            Path dir = Path.of(tempDir);
            Files.createDirectories(dir);
            return Files.createTempFile(dir, prefix, suffix);
        }
        return Files.createTempFile(prefix, suffix);
    }

    private static void deleteTempFile(Path path) {
        if (path == null) {
            return;
        }
        try {
            Files.deleteIfExists(path);
        } catch (IOException ignored) {
            // best-effort
        }
    }
}
