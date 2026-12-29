package com.sunset.cms.author.asset.service.storage;

import com.sunset.cms.common.exception.BusinessException;
import com.sunset.cms.common.exception.ErrorCode;
import com.sunset.cms.infra.storage.ObjectStorage;
import jakarta.servlet.http.HttpServletRequest;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

/**
 * 스토리지 타입(cloud vs server)에 따라 클라이언트가 그대로 PUT/GET 할 수 있는 URL을 발급합니다.
 * server(로컬 디스크)일 때는 {@link StorageSignedUrlService} 기반 Author 서명 URL을 사용합니다.
 */
@Service
@RequiredArgsConstructor
/**
 * AuthorStorageUrlIssuer 클래스.
 *
 * 도메인 규칙을 조합하고 트랜잭션 경계를 관리하는 비즈니스 서비스이다.
 * Mapper/외부 연동을 묶어 유스케이스 단위로 처리 결과와 실패 조건을 통제한다.
 */
public class AuthorStorageUrlIssuer {

    private final ObjectStorage objectStorage;
    private final StorageSignedUrlService signedUrlService;

    /** 비어 있으면 {@link #legacyStorageBackend} 로 cloud 여부를 판별한다. */
    @Value("${storage.type:}")
    private String storageType;

    @Value("${storage.backend:}")
    private String legacyStorageBackend;

    @Value("${storage.public-base-url:${cms.storage.public-base-url:}}")
    private String publicBaseUrl;

    /** 로컬 스토리지 서명 URL 경로(프록시·게이트웨이에서 경로만 바꿀 때 설정). */
    @Value("${storage.content-path:${cms.storage.content-path:/api/storage/content}}")
    private String storageContentPath;

    /**
     * 클라이언트가 바이너리를 PUT 할 수 있는 URL을 반환합니다. cloud면 presigned PUT, server면 {@code storage.content-path} + 서명 토큰입니다.
     */
    public String buildClientUploadUrl(String fileKey, String contentType, HttpServletRequest request) {
        return buildClientUploadUrl(fileKey, contentType, 0L, request);
    }

    public String buildClientUploadUrl(String fileKey, String contentType, long contentLength,
                                       HttpServletRequest request) {
        if (isCloud()) {
            return objectStorage.generateUploadUrl(fileKey, contentType, contentLength);
        }
        if (!signedUrlService.isSigningConfigured()) {
            throw new BusinessException(
                    ErrorCode.INTERNAL_ERROR,
                    "로컬 스토리지 서명 URL을 사용하려면 storage.signed-url-secret 을 설정하세요.");
        }
        String token = signedUrlService.mintUploadToken(fileKey, contentType);
        return absoluteStorageContentUrl(request, token);
    }

    /**
     * 오브젝트를 GET 할 수 있는 URL을 반환합니다. S3면 presigned GET, 로컬이면 서명 다운로드 토큰이 붙은 URL입니다.
     */
    public String buildClientDownloadUrl(String fileKey, HttpServletRequest request) {
        if (isCloud()) {
            return objectStorage.generateDownloadUrl(fileKey);
        }
        if (!signedUrlService.isSigningConfigured()) {
            throw new BusinessException(
                    ErrorCode.INTERNAL_ERROR,
                    "로컬 스토리지 서명 URL을 사용하려면 storage.signed-url-secret 을 설정하세요.");
        }
        String token = signedUrlService.mintDownloadToken(fileKey);
        return absoluteStorageContentUrl(request, token);
    }

    /**
     * {@link HttpServletRequest}가 없을 때(비요청 스레드 등) 공개 베이스 URL만으로 URL을 만듭니다.
     */
    public String buildClientDownloadUrl(String fileKey, String baseUrlOverride) {
        if (isCloud()) {
            return objectStorage.generateDownloadUrl(fileKey);
        }
        if (!signedUrlService.isSigningConfigured()) {
            throw new BusinessException(
                    ErrorCode.INTERNAL_ERROR,
                    "로컬 스토리지 서명 URL을 사용하려면 storage.signed-url-secret 을 설정하세요.");
        }
        String token = signedUrlService.mintDownloadToken(fileKey);
        String base = baseUrlOverride == null || baseUrlOverride.isBlank() ? trimTrailingSlash(publicBaseUrl) : trimTrailingSlash(baseUrlOverride);
        if (base.isEmpty()) {
            throw new BusinessException(
                    ErrorCode.INTERNAL_ERROR,
                    "로컬 스토리지 다운로드 URL 생성에 storage.public-base-url 이 필요합니다.");
        }
        return base + storageContentPath + "?token=" + URLEncoder.encode(token, StandardCharsets.UTF_8);
    }

    private String absoluteStorageContentUrl(HttpServletRequest request, String token) {
        String base = trimTrailingSlash(publicBaseUrl);
        if (base.isEmpty() && request != null) {
            String scheme = request.getScheme();
            String host = request.getHeader("Host");
            if (host == null || host.isBlank()) {
                int port = request.getServerPort();
                host = request.getServerName() + (port > 0 && port != 80 && port != 443 ? ":" + port : "");
            }
            base = scheme + "://" + host;
        }
        if (base.isEmpty()) {
            throw new BusinessException(
                    ErrorCode.INTERNAL_ERROR,
                    "로컬 스토리지 서명 URL에 storage.public-base-url 또는 요청 Host 가 필요합니다.");
        }
        return base + storageContentPath + "?token=" + URLEncoder.encode(token, StandardCharsets.UTF_8);
    }

    private static String trimTrailingSlash(String s) {
        if (s == null || s.isBlank()) {
            return "";
        }
        String t = s.trim();
        while (t.endsWith("/")) {
            t = t.substring(0, t.length() - 1);
        }
        return t;
    }

    private boolean isCloud() {
        String t = storageType == null ? "" : storageType.trim();
        if ("cloud".equalsIgnoreCase(t)) {
            return true;
        }
        if ("server".equalsIgnoreCase(t)) {
            return false;
        }
        if (!t.isEmpty()) {
            return false;
        }
        String legacy = legacyStorageBackend == null ? "" : legacyStorageBackend.trim();
        return "s3".equalsIgnoreCase(legacy);
    }
}
