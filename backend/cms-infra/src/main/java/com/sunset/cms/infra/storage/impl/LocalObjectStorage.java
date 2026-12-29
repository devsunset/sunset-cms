package com.sunset.cms.infra.storage.impl;

import com.sunset.cms.common.exception.BusinessException;
import com.sunset.cms.common.exception.ErrorCode;
import com.sunset.cms.infra.storage.ObjectStorage;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import com.sunset.cms.infra.storage.StorageTypeServerCondition;
import org.springframework.context.annotation.Conditional;
import org.springframework.stereotype.Service;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Comparator;
import java.util.stream.Stream;

/**
 * <b>로컬 파일 시스템</b>을 사용하는 {@link ObjectStorage} 구현입니다. 주로 개발/테스트용입니다.
 * <p><b>루트 경로:</b> {@code storage.server.bucket} (로컬 디렉터리; 레거시 {@code storage.local-root} 폴백).
 * 미설정 시 JVM 임시 디렉터리 아래 {@code cms-storage}.
 * 운영에서는 경로 권한·디스크 용량·백업 정책을 반드시 검토해야 합니다.</p>
 * <p><b>Presigned URL 없음:</b> S3와 달리 임의 클라이언트에 서명 URL을 줄 수 없으므로
 * {@link #generateUploadUrl}/{@link #generateDownloadUrl}은 S3 전용이므로 예외를 던집니다.
 * 로컬에서는 Author가 서명 URL({@code PUT/GET /api/storage/content})으로 바이트를 중계합니다.</p>
 * <p><b>보안:</b> {@link #resolveSafe(String)}에서 {@code ..} 및 루트 밖 경로 탈출을 차단합니다.</p>
 */
@Service
@Conditional(StorageTypeServerCondition.class)
@Slf4j
/**
 * LocalObjectStorage 클래스.
 *
 * 공통 인프라 연동을 캡슐화해 상위 계층이 도메인 로직에 집중하도록 돕는다.
 * 스토리지·캐시·검색·감사 같은 기술 구현 세부사항을 일관된 인터페이스로 제공한다.
 */
public class LocalObjectStorage implements ObjectStorage {

    @Value("${storage.server.bucket:${storage.local-root:${java.io.tmpdir}/cms-storage}}")
    private String localRoot;

    @Override
    public String generateUploadUrl(String fileKey, String contentType) {
        throw new BusinessException(ErrorCode.INVALID_INPUT, "로컬 스토리지는 Presigned 업로드 URL을 지원하지 않습니다. Author 서명 URL(PUT /api/storage/content)을 사용하세요.");
    }

    @Override
    public String generateDownloadUrl(String fileKey) {
        throw new BusinessException(ErrorCode.INVALID_INPUT, "로컬 스토리지는 Presigned 다운로드 URL을 지원하지 않습니다. Author 서명 URL(GET /api/storage/content)을 사용하세요.");
    }

    @Override
    public byte[] getObjectBytes(String fileKey) {
        Path path = resolveSafe(fileKey);
        if (path == null || !Files.isRegularFile(path)) {
            throw new BusinessException(ErrorCode.STORAGE_FILE_NOT_FOUND);
        }
        try {
            return Files.readAllBytes(path);
        } catch (IOException e) {
            throw new BusinessException(ErrorCode.STORAGE_FILE_NOT_FOUND, e);
        }
    }

    @Override
    public boolean objectExists(String fileKey) {
        Path path = resolveSafe(fileKey);
        return path != null && Files.isRegularFile(path);
    }

    @Override
    public void putObject(String fileKey, byte[] data, String contentType) {
        Path path = resolveSafe(fileKey);
        if (path == null) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "유효하지 않은 fileKey입니다.");
        }
        try {
            Files.createDirectories(path.getParent());
            Files.write(path, data);
        } catch (IOException e) {
            log.warn("putObject failed: path={}, root={}, message={}", path, rootPath(), e.getMessage());
            throw new BusinessException(ErrorCode.STORAGE_UPLOAD_FAILED, e);
        }
    }

    @Override
    public void deleteObject(String fileKey) {
        Path path = resolveSafe(fileKey);
        if (path == null || !Files.exists(path)) {
            return;
        }
        try {
            Files.deleteIfExists(path);
        } catch (IOException e) {
            log.warn("Failed to delete file: {}", path, e);
        }
    }

    @Override
    public void deleteByPrefix(String prefix) {
        String p = prefix == null ? "" : prefix.trim();
        if (p.isEmpty()) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "prefix는 필수입니다.");
        }
        Path dir = resolveDirectoryPrefix(p);
        if (dir == null || !Files.isDirectory(dir)) {
            return;
        }
        try {
            try (Stream<Path> walk = Files.walk(dir)) {
                walk.sorted(Comparator.reverseOrder()).forEach(child -> {
                    try {
                        Files.deleteIfExists(child);
                    } catch (IOException e) {
                        log.warn("Failed to delete: {}", child, e);
                    }
                });
            }
        } catch (IOException e) {
            log.warn("Failed to delete by prefix '{}': {}", p, e.getMessage());
        }
    }

    private Path rootPath() {
        String r = localRoot == null ? "" : localRoot.trim();
        if (r.isEmpty()) {
            r = System.getProperty("java.io.tmpdir") + "/cms-storage";
        }
        return Path.of(r).toAbsolutePath().normalize();
    }

    /**
     * fileKey를 루트 아래 안전한 경로로 변환. 경로 탈출(..) 차단.
     */
    private Path resolveSafe(String fileKey) {
        if (fileKey == null || fileKey.isBlank()) {
            return null;
        }
        String k = fileKey.trim().replace("..", "").replaceAll("^/+", "");
        if (k.isEmpty()) {
            return null;
        }
        Path root = rootPath();
        Path resolved = root.resolve(k).normalize();
        // 루트 자체(".")를 가리키는 키는 객체가 아니다. deleteByPrefix가 스토리지
        // 전체를 지우거나 putObject가 루트 디렉터리에 쓰는 사고를 막는다.
        if (!resolved.startsWith(root) || resolved.equals(root)) {
            return null;
        }
        return resolved;
    }

    private Path resolveDirectoryPrefix(String prefix) {
        String normalized = prefix.endsWith("/") ? prefix : prefix + "/";
        return resolveSafe(normalized.substring(0, normalized.length() - 1));
    }
}
