package com.sunset.cms.author.system.license.service;

import com.sunset.cms.author.system.license.dto.response.LicenseStatusResponse;
import com.sunset.cms.author.system.license.mapper.LicenseMapper;
import jakarta.annotation.PostConstruct;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.KeyFactory;
import java.security.PublicKey;
import java.security.Signature;
import java.security.spec.X509EncodedKeySpec;
import java.time.LocalDate;
import java.util.Base64;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

/**
 * 오프라인 서명 라이선스 파일 검증(경고 모드).
 *
 * <p>파일 형식(JSON): customer, expiresAt(YYYY-MM-DD), maxUsers, signature.
 * 서명 대상은 {@code customer|expiresAt|maxUsers} UTF-8 바이트이며
 * SHA256withRSA로 검증한다. 공개키는 {@code CMS_LICENSE_PUBLIC_KEY}
 * (PEM 본문 Base64 또는 DER Base64), 파일 경로는 {@code CMS_LICENSE_FILE}.
 * 미설정·만료·서명 불일치는 기동을 막지 않고 경고 로그와 상태 조회로만
 * 알린다. 발급은 deploy/scripts/issue-license.sh를 쓴다.</p>
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class LicenseService {

    private final LicenseMapper licenseMapper;

    @Value("${cms.license.file:${CMS_LICENSE_FILE:}}")
    private String licenseFile;

    @Value("${cms.license.public-key:${CMS_LICENSE_PUBLIC_KEY:}}")
    private String publicKeyBase64;

    @PostConstruct
    void warnOnStartup() {
        LicenseStatusResponse status = status();
        if (!"VALID".equals(status.status()) && !"NOT_CONFIGURED".equals(status.status())) {
            log.warn("라이선스 상태 {}: {}", status.status(), status.message());
        }
    }

    public LicenseStatusResponse status() {
        long userCount = licenseMapper.countUsers();
        long contentCount = licenseMapper.countContents();
        if (licenseFile == null || licenseFile.isBlank()
                || publicKeyBase64 == null || publicKeyBase64.isBlank()) {
            return new LicenseStatusResponse("NOT_CONFIGURED", null, null, null,
                    userCount, contentCount, "라이선스 파일이 설정되지 않았습니다.");
        }
        try {
            String json = Files.readString(Path.of(licenseFile), StandardCharsets.UTF_8);
            String customer = field(json, "customer");
            String expiresAt = field(json, "expiresAt");
            String maxUsersText = numberField(json, "maxUsers");
            String signatureText = field(json, "signature");
            if (customer == null || expiresAt == null || signatureText == null) {
                return invalid(userCount, contentCount, "라이선스 파일 형식이 올바르지 않습니다.");
            }
            Integer maxUsers = maxUsersText == null ? null : Integer.valueOf(maxUsersText);
            String payload = customer + "|" + expiresAt + "|" + (maxUsers == null ? "" : maxUsers);
            if (!verify(payload, signatureText)) {
                return invalid(userCount, contentCount, "라이선스 서명이 일치하지 않습니다.");
            }
            if (LocalDate.parse(expiresAt).isBefore(LocalDate.now())) {
                return new LicenseStatusResponse("EXPIRED", customer, expiresAt, maxUsers,
                        userCount, contentCount, "라이선스가 만료되었습니다. 갱신이 필요합니다.");
            }
            String message = maxUsers != null && userCount > maxUsers
                    ? "사용자 수가 라이선스 허용 범위를 초과했습니다."
                    : "라이선스가 유효합니다.";
            return new LicenseStatusResponse("VALID", customer, expiresAt, maxUsers,
                    userCount, contentCount, message);
        } catch (Exception e) {
            return invalid(userCount, contentCount, "라이선스 검증에 실패했습니다: " + e.getMessage());
        }
    }

    private LicenseStatusResponse invalid(long userCount, long contentCount, String message) {
        return new LicenseStatusResponse("INVALID", null, null, null, userCount, contentCount, message);
    }

    private boolean verify(String payload, String signatureBase64) throws Exception {
        String cleaned = publicKeyBase64
                .replace("-----BEGIN PUBLIC KEY-----", "")
                .replace("-----END PUBLIC KEY-----", "")
                .replaceAll("\\s", "");
        byte[] keyBytes = Base64.getDecoder().decode(cleaned);
        PublicKey publicKey = KeyFactory.getInstance("RSA")
                .generatePublic(new X509EncodedKeySpec(keyBytes));
        Signature signature = Signature.getInstance("SHA256withRSA");
        signature.initVerify(publicKey);
        signature.update(payload.getBytes(StandardCharsets.UTF_8));
        return signature.verify(Base64.getDecoder().decode(signatureBase64.replaceAll("\\s", "")));
    }

    private String field(String json, String name) {
        Matcher matcher = Pattern.compile("\"" + name + "\"\\s*:\\s*\"([^\"]*)\"").matcher(json);
        return matcher.find() ? matcher.group(1) : null;
    }

    private String numberField(String json, String name) {
        Matcher matcher = Pattern.compile("\"" + name + "\"\\s*:\\s*([0-9]+)").matcher(json);
        return matcher.find() ? matcher.group(1) : null;
    }
}
