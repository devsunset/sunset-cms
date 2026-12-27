package com.sunset.cms.author.assets.rendition;

import java.io.IOException;
import java.io.InputStream;
import java.nio.file.FileSystems;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.nio.file.attribute.PosixFilePermission;
import java.util.EnumSet;
import java.util.Locale;
import java.util.Set;
import java.util.concurrent.atomic.AtomicReference;
import lombok.extern.slf4j.Slf4j;

/**
 * BundledCwebpSupport 클래스.
 *
 * 백엔드 모듈에서 핵심 책임을 수행하는 구성 요소이다.
 * 도메인 규칙과 기술 정책 사이의 경계를 명확히 유지하도록 설계되었다.
 */
@Slf4j
public final class BundledCwebpSupport {

    /** 번들 디렉터리 접두사(예: {@code libwebp-1.6.0-linux-x86-64}). */
    private static final String LIBWEBP_DIR_PREFIX = "libwebp-";

    /** 번들 폴더 이름에 붙는 libwebp 버전 세그먼트(예: {@code libwebp-1.6.0-linux-x86-64}). */
    static final String LIBWEBP_BUNDLE_VERSION = "1.6.0";

    /** {@link System#getProperty(String) os.arch} 정규화 값 — Linux/mac aarch64 번들 선택. */
    private static final String ARCH_AARCH64 = "aarch64";

    /** {@link System#getProperty(String) os.arch} 정규화 값 — Linux/mac x86_64 번들 선택. */
    private static final String ARCH_X86_64 = "x86_64";

    /**
     * 추출한 cwebp 바이너리에 부여할 POSIX 권한(실행 파일에 흔한 {@code rwxr-xr-x}).
     * 문자열 리터럴 대신 열거형으로 고정해 의도를 명시합니다(S2612).
     */
    private static final Set<PosixFilePermission> CWEBP_EXECUTABLE_PERMS =
            EnumSet.of(
                    PosixFilePermission.OWNER_READ,
                    PosixFilePermission.OWNER_WRITE,
                    PosixFilePermission.OWNER_EXECUTE,
                    PosixFilePermission.GROUP_READ,
                    PosixFilePermission.GROUP_EXECUTE,
                    PosixFilePermission.OTHERS_READ,
                    PosixFilePermission.OTHERS_EXECUTE);

    /** 클래스패스 내 정적 리소스 루트 ({@code getResource} 기준). */
    private static final String RENDITION_BIN = "/rendition-bin/";

    /**
     * Windows 공식 패키지에 따라 동적 링크 DLL이 추가될 수 있어, 존재하는 항목만 같은 임시 디렉터리로 복사한다.
     */
    private static final String[] WINDOWS_BIN_COMPANIONS = {"libwebp.dll", "libsharpyuv.dll", "freeglut.dll"};

    /** 추출에 성공한 실행 파일 경로 캐시(프로세스 단위). */
    private static final AtomicReference<Path> CACHED = new AtomicReference<>();

    private BundledCwebpSupport() {}

    /**
     * @param tempDirConfig {@code cms.assets.rendition.temp-dir} (비어 있으면 {@code java.io.tmpdir})
     * @return 추출된 실행 파일 경로, 번들 없음/실패 시 {@code null}
     */
    public static Path resolveExtractedExecutable(String tempDirConfig) {
        Path existing = CACHED.get();
        if (existing != null && Files.isRegularFile(existing)) {
            return existing;
        }
        synchronized (BundledCwebpSupport.class) {
            existing = CACHED.get();
            if (existing != null && Files.isRegularFile(existing)) {
                return existing;
            }
            String resource = classpathResourcePath();
            if (resource == null) {
                log.debug("bundled cwebp: no classpath mapping for this OS/arch");
                return null;
            }
            try {
                Path parent = resolveExtractParent(tempDirConfig);
                Files.createDirectories(parent);
                Path target = copyResourceTo(parent, resource);
                if (target == null) {
                    log.debug("bundled cwebp resource not on classpath: {}", resource);
                    return null;
                }
                if (!isWindowsOs() && FileSystems.getDefault().supportedFileAttributeViews().contains("posix")) {
                    Files.setPosixFilePermissions(target, CWEBP_EXECUTABLE_PERMS);
                }
                if (isWindowsOs()) {
                    String bundleDir = bundleDirName();
                    if (bundleDir != null) {
                        copyWindowsCompanions(parent, bundleDir);
                    }
                }
                CACHED.set(target);
                log.info("using bundled cwebp extracted to {}", target.toAbsolutePath());
                return target;
            } catch (IOException e) {
                log.warn("could not extract bundled cwebp from {}: {}", resource, e.getMessage());
                return null;
            }
        }
    }

    /** Windows 에서 cwebp 실행에 필요한 DLL 을 번들에서 같은 임시 폴더로 복사합니다. */
    private static void copyWindowsCompanions(Path parent, String bundleDir) throws IOException {
        for (String name : WINDOWS_BIN_COMPANIONS) {
            String companion = RENDITION_BIN + bundleDir + "/bin/" + name;
            try (InputStream in = BundledCwebpSupport.class.getResourceAsStream(companion)) {
                if (in == null) {
                    continue;
                }
                Path out = parent.resolve(name);
                Files.copy(in, out, StandardCopyOption.REPLACE_EXISTING);
                log.debug("bundled cwebp companion copied: {}", name);
            }
        }
    }

    /**
     * 단일 리소스 스트림을 {@code parent/cwebp} 또는 {@code parent/cwebp.exe} 로 복사합니다.
     *
     * @return 스트림이 없으면 {@code null}
     */
    private static Path copyResourceTo(Path parent, String resource) throws IOException {
        try (InputStream in = BundledCwebpSupport.class.getResourceAsStream(resource)) {
            if (in == null) {
                return null;
            }
            String fileName = resource.endsWith(".exe") ? "cwebp.exe" : "cwebp";
            Path target = parent.resolve(fileName);
            Files.copy(in, target, StandardCopyOption.REPLACE_EXISTING);
            return target;
        }
    }

    /**
     * OS·아키별 libwebp 패키지 디렉터리(예: {@code libwebp-1.6.0-linux-x86-64}).
     *
     * @return 미지원 조합이면 {@code null}
     */
    static String bundleDirName() {
        if (isWindowsOs()) {
            return LIBWEBP_DIR_PREFIX + LIBWEBP_BUNDLE_VERSION + "-windows-x64";
        }
        String os = System.getProperty("os.name", "").toLowerCase(Locale.ROOT);
        String arch = normalizedArch();
        if (os.contains("linux")) {
            if (ARCH_AARCH64.equals(arch)) {
                return LIBWEBP_DIR_PREFIX + LIBWEBP_BUNDLE_VERSION + "-linux-aarch64";
            }
            if (ARCH_X86_64.equals(arch)) {
                return LIBWEBP_DIR_PREFIX + LIBWEBP_BUNDLE_VERSION + "-linux-x86-64";
            }
            return null;
        }
        if (os.contains("mac")) {
            if (ARCH_AARCH64.equals(arch)) {
                return LIBWEBP_DIR_PREFIX + LIBWEBP_BUNDLE_VERSION + "-mac-arm64";
            }
            if (ARCH_X86_64.equals(arch)) {
                return LIBWEBP_DIR_PREFIX + LIBWEBP_BUNDLE_VERSION + "-mac-x86-64";
            }
            return null;
        }
        return null;
    }

    /**
     * {@code os.arch} 를 번들 선택용으로 정규화합니다({@code amd64}→{@code x86_64}, {@code arm64}→{@code aarch64}).
     */
    static String normalizedArch() {
        String a = System.getProperty("os.arch", "").toLowerCase(Locale.ROOT);
        if ("amd64".equals(a) || ARCH_X86_64.equals(a)) {
            return ARCH_X86_64;
        }
        if (ARCH_AARCH64.equals(a) || "arm64".equals(a)) {
            return ARCH_AARCH64;
        }
        return a;
    }

    /**
     * 주 실행 파일(cwebp) classpath 경로. {@link #bundleDirName()} 과 {@code bin/cwebp(.exe)} 를 조합한다.
     */
    static String classpathResourcePath() {
        String dir = bundleDirName();
        if (dir == null) {
            return null;
        }
        if (isWindowsOs()) {
            return RENDITION_BIN + dir + "/bin/cwebp.exe";
        }
        return RENDITION_BIN + dir + "/bin/cwebp";
    }

    /** 추출 대상 상위 디렉터리({@code .../sunset-bundled-cwebp} 의 부모). */
    private static Path resolveExtractParent(String tempDirConfig) {
        Path base;
        if (tempDirConfig != null && !tempDirConfig.isBlank()) {
            base = Path.of(tempDirConfig.trim());
        } else {
            base = Path.of(System.getProperty("java.io.tmpdir", "."));
        }
        return base.resolve("sunset-bundled-cwebp");
    }

    /** 실행 환경이 Windows 인지 여부. */
    private static boolean isWindowsOs() {
        return System.getProperty("os.name", "").toLowerCase(Locale.ROOT).contains("windows");
    }
}
