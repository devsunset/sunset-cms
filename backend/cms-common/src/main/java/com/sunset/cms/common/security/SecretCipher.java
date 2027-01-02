package com.sunset.cms.common.security;

import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.util.Base64;
import java.util.HexFormat;
import javax.crypto.Cipher;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/**
 * DB에 저장해야 하는 연동 비밀값(OIDC client secret, CDN 웹훅 서명 키 등)의 암호화·복호화.
 *
 * <p>키는 환경변수 {@code CMS_SECRET_ENCRYPTION_KEY}(Base64 인코딩 32바이트)로만 주입하고
 * DB·소스에는 두지 않는다. 키가 없으면 비밀값 저장·사용을 거부한다(평문 저장 폴백 없음).
 * 형식은 {@code v1:{base64(iv)}:{base64(ciphertext+tag)}}이며 AES-256-GCM을 쓴다.</p>
 */
@Component
public class SecretCipher {

    private static final String PREFIX = "v1:";
    private static final int IV_BYTES = 12;
    private static final int TAG_BITS = 128;

    private final String encodedKey;
    private final SecureRandom secureRandom = new SecureRandom();

    public SecretCipher(
            @Value("${cms.security.secret-encryption-key:${CMS_SECRET_ENCRYPTION_KEY:}}")
                    String encodedKey) {
        this.encodedKey = encodedKey == null ? "" : encodedKey.trim();
    }

    /** 암호화 키가 설정됐는지 여부. 설정 화면에서 사전 안내에 쓴다. */
    public boolean isConfigured() {
        return !encodedKey.isEmpty();
    }

    /** 평문을 암호화한다. 키 미설정·형식 오류면 예외를 던져 평문 저장을 막는다. */
    public String encrypt(String plainText) {
        if (plainText == null || plainText.isEmpty()) {
            throw new IllegalArgumentException("암호화할 비밀값이 비어 있습니다.");
        }
        byte[] iv = new byte[IV_BYTES];
        secureRandom.nextBytes(iv);
        try {
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.ENCRYPT_MODE, keySpec(), new GCMParameterSpec(TAG_BITS, iv));
            byte[] encrypted = cipher.doFinal(plainText.getBytes(StandardCharsets.UTF_8));
            Base64.Encoder encoder = Base64.getEncoder();
            return PREFIX + encoder.encodeToString(iv) + ":" + encoder.encodeToString(encrypted);
        } catch (GeneralSecurityException e) {
            throw new IllegalStateException("비밀값 암호화에 실패했습니다.", e);
        }
    }

    /** {@link #encrypt(String)} 결과를 복호화한다. 키가 바뀌었거나 값이 훼손되면 예외를 던진다. */
    public String decrypt(String stored) {
        if (stored == null || !stored.startsWith(PREFIX)) {
            throw new IllegalStateException("저장된 비밀값 형식이 올바르지 않습니다.");
        }
        String[] parts = stored.substring(PREFIX.length()).split(":", 2);
        if (parts.length != 2) {
            throw new IllegalStateException("저장된 비밀값 형식이 올바르지 않습니다.");
        }
        try {
            Base64.Decoder decoder = Base64.getDecoder();
            byte[] iv = decoder.decode(parts[0]);
            byte[] encrypted = decoder.decode(parts[1]);
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.DECRYPT_MODE, keySpec(), new GCMParameterSpec(TAG_BITS, iv));
            return new String(cipher.doFinal(encrypted), StandardCharsets.UTF_8);
        } catch (GeneralSecurityException | IllegalArgumentException e) {
            throw new IllegalStateException(
                    "비밀값 복호화에 실패했습니다. CMS_SECRET_ENCRYPTION_KEY가 저장 시점과 같은지 확인하세요.", e);
        }
    }

    private SecretKeySpec keySpec() {
        if (encodedKey.isEmpty()) {
            throw new IllegalStateException(
                    "CMS_SECRET_ENCRYPTION_KEY가 설정되지 않아 비밀값을 저장·사용할 수 없습니다. "
                            + "Base64 인코딩 32바이트 키를 환경변수로 설정하세요.");
        }
        byte[] keyBytes;
        try {
            keyBytes = Base64.getDecoder().decode(encodedKey);
        } catch (IllegalArgumentException e) {
            throw new IllegalStateException("CMS_SECRET_ENCRYPTION_KEY가 Base64 형식이 아닙니다.", e);
        }
        if (keyBytes.length != 32) {
            throw new IllegalStateException("CMS_SECRET_ENCRYPTION_KEY는 Base64 인코딩 32바이트여야 합니다.");
        }
        return new SecretKeySpec(keyBytes, "AES");
    }

    /** 토큰 원문을 저장하지 않기 위한 SHA-256 해시(hex). SCIM 토큰·일회용 로그인 티켓에 쓴다. */
    public static String sha256Hex(String value) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            return HexFormat.of().formatHex(digest.digest(value.getBytes(StandardCharsets.UTF_8)));
        } catch (GeneralSecurityException e) {
            throw new IllegalStateException("SHA-256을 사용할 수 없습니다.", e);
        }
    }

    /** 길이 차이에 따른 타이밍 노출을 줄이는 상수 시간 비교. */
    public static boolean constantTimeEquals(String left, String right) {
        if (left == null || right == null) {
            return false;
        }
        return MessageDigest.isEqual(
                left.getBytes(StandardCharsets.UTF_8), right.getBytes(StandardCharsets.UTF_8));
    }
}
