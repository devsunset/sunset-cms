package com.sunset.cms.author.assets.service.storage;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.fasterxml.jackson.annotation.JsonProperty;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.sunset.cms.common.exception.BusinessException;
import com.sunset.cms.common.exception.ErrorCode;
import java.nio.charset.StandardCharsets;
import java.security.InvalidKeyException;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.Base64;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

/**
 * 로컬 스토리지용 Author 서명 URL 토큰(HMAC-SHA256) 발급·검증.
 */
@Service
/**
 * StorageSignedUrlService 클래스.
 *
 * 도메인 규칙을 조합하고 트랜잭션 경계를 관리하는 비즈니스 서비스이다.
 * Mapper/외부 연동을 묶어 유스케이스 단위로 처리 결과와 실패 조건을 통제한다.
 */
public class StorageSignedUrlService {

    private static final String HMAC_SHA256 = "HmacSHA256";
    private static final ObjectMapper JSON = new ObjectMapper();

    private static final String PURPOSE_UPLOAD = "UP";
    private static final String PURPOSE_DOWNLOAD = "DL";

    private final byte[] secretBytes;
    private final long uploadTtlSeconds;
    private final long downloadTtlSeconds;

    public StorageSignedUrlService(
            @Value("${storage.signed-url-secret:}") String secret,
            @Value("${storage.signed-upload-ttl-seconds:${cms.storage.signed-upload-ttl-seconds:3600}}")
                    long uploadTtlSeconds,
            @Value("${storage.signed-download-ttl-seconds:${cms.storage.signed-download-ttl-seconds:3600}}")
                    long downloadTtlSeconds) {
        if (secret == null || secret.isBlank()) {
            this.secretBytes = null;
        } else {
            this.secretBytes = secret.getBytes(StandardCharsets.UTF_8);
        }
        this.uploadTtlSeconds = uploadTtlSeconds;
        this.downloadTtlSeconds = downloadTtlSeconds;
    }

    public boolean isSigningConfigured() {
        return secretBytes != null && secretBytes.length > 0;
    }

    /**
     * 업로드용 토큰을 발급합니다. 페이로드에 fileKey·contentType(ct)이 포함되며, 저장 시 MIME 은 이 값을 신뢰합니다.
     */
    public String mintUploadToken(String fileKey, String contentType) {
        requireSecret();
        long exp = System.currentTimeMillis() / 1000L + uploadTtlSeconds;
        SignedPayload payload = new SignedPayload(1, exp, PURPOSE_UPLOAD, fileKey, contentType);
        return signPayload(payload);
    }

    /** 다운로드 전용 토큰을 발급합니다. contentType 은 포함하지 않습니다. */
    public String mintDownloadToken(String fileKey) {
        requireSecret();
        long exp = System.currentTimeMillis() / 1000L + downloadTtlSeconds;
        SignedPayload payload = new SignedPayload(1, exp, PURPOSE_DOWNLOAD, fileKey, null);
        return signPayload(payload);
    }

    public VerifiedUpload verifyUploadToken(String token) {
        SignedPayload p = verifyAndParse(token, PURPOSE_UPLOAD);
        if (p.ct() == null || p.ct().isBlank()) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "서명 토큰에 contentType이 없습니다.");
        }
        return new VerifiedUpload(p.fk(), p.ct());
    }

    /** 다운로드 토큰을 검증하고 fileKey 만 반환합니다. */
    public VerifiedDownload verifyDownloadToken(String token) {
        SignedPayload p = verifyAndParse(token, PURPOSE_DOWNLOAD);
        return new VerifiedDownload(p.fk());
    }

    private void requireSecret() {
        if (!isSigningConfigured()) {
            throw new BusinessException(
                    ErrorCode.INTERNAL_ERROR,
                    "storage.signed-url-secret 가 설정되지 않아 로컬 스토리지 서명 URL을 발급할 수 없습니다.");
        }
    }

    private String signPayload(SignedPayload payload) {
        try {
            String json = JSON.writeValueAsString(payload);
            byte[] sig = hmac(json.getBytes(StandardCharsets.UTF_8));
            String jsonB64 = Base64.getUrlEncoder().withoutPadding().encodeToString(json.getBytes(StandardCharsets.UTF_8));
            String sigB64 = Base64.getUrlEncoder().withoutPadding().encodeToString(sig);
            return jsonB64 + "." + sigB64;
        } catch (JsonProcessingException e) {
            throw new BusinessException(ErrorCode.INTERNAL_ERROR, "서명 페이로드 직렬화에 실패했습니다.", e);
        } catch (NoSuchAlgorithmException | InvalidKeyException e) {
            throw new BusinessException(ErrorCode.INTERNAL_ERROR, "서명 생성에 실패했습니다.", e);
        }
    }

    private SignedPayload verifyAndParse(String token, String expectedPurpose) {
        requireSecret();
        if (token == null || token.isBlank()) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "token이 비어 있습니다.");
        }
        int dot = token.indexOf('.');
        if (dot < 0) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "유효하지 않은 token 형식입니다.");
        }
        String jsonB64 = token.substring(0, dot);
        String sigB64 = token.substring(dot + 1);
        byte[] jsonBytes;
        byte[] sigBytes;
        try {
            jsonBytes = Base64.getUrlDecoder().decode(jsonB64);
            sigBytes = Base64.getUrlDecoder().decode(sigB64);
        } catch (IllegalArgumentException e) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "유효하지 않은 token 인코딩입니다.", e);
        }
        String json = new String(jsonBytes, StandardCharsets.UTF_8);
        byte[] expectedSig;
        try {
            expectedSig = hmac(json.getBytes(StandardCharsets.UTF_8));
        } catch (NoSuchAlgorithmException | InvalidKeyException e) {
            throw new BusinessException(ErrorCode.INTERNAL_ERROR, "서명 검증에 실패했습니다.", e);
        }
        if (!MessageDigest.isEqual(expectedSig, sigBytes)) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "서명이 일치하지 않습니다.");
        }
        SignedPayload payload;
        try {
            payload = JSON.readValue(json, SignedPayload.class);
        } catch (JsonProcessingException e) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "유효하지 않은 token 페이로드입니다.", e);
        }
        if (payload.v() != 1) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "지원하지 않는 token 버전입니다.");
        }
        if (payload.p() == null || !payload.p().equals(expectedPurpose)) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "token 용도가 올바르지 않습니다.");
        }
        long now = System.currentTimeMillis() / 1000L;
        if (payload.exp() <= now) {
            throw new BusinessException(ErrorCode.TOKEN_EXPIRED, "서명 URL이 만료되었습니다.");
        }
        if (payload.fk() == null || payload.fk().isBlank()) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "token에 fileKey가 없습니다.");
        }
        return payload;
    }

    private byte[] hmac(byte[] data) throws NoSuchAlgorithmException, InvalidKeyException {
        Mac mac = Mac.getInstance(HMAC_SHA256);
        mac.init(new SecretKeySpec(secretBytes, HMAC_SHA256));
        return mac.doFinal(data);
    }

    @JsonInclude(JsonInclude.Include.NON_NULL)
    private record SignedPayload(
            @JsonProperty("v") int v,
            @JsonProperty("exp") long exp,
            @JsonProperty("p") String p,
            @JsonProperty("fk") String fk,
            @JsonProperty("ct") String ct) {}

    /** {@link #verifyUploadToken(String)} 성공 시 반환되는 검증 결과. */
    public record VerifiedUpload(String fileKey, String contentType) {}

    /** {@link #verifyDownloadToken(String)} 성공 시 반환되는 검증 결과. */
    public record VerifiedDownload(String fileKey) {}
}
