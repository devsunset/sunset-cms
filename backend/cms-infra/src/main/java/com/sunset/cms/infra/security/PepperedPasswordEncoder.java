package com.sunset.cms.infra.security;

import java.nio.charset.StandardCharsets;
import java.security.InvalidKeyException;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.Base64;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.security.crypto.password.PasswordEncoder;

/**
 * 페퍼(서버 비밀값)를 적용한 비밀번호 인코더.
 *
 * <p>BCrypt는 입력 72바이트 한계가 있고 Spring Security 7은 이를 넘으면 예외를 던진다.
 * full-setup이 생성하는 페퍼만 64자(hex)라 페퍼+비밀번호를 그대로 이어 붙이면
 * 관리자 부트스트랩부터 실패했다. 그래서 BCrypt에 넣기 전에
 * HMAC-SHA-256(키=페퍼, 메시지=비밀번호) 다이제스트를 Base64(44자)로 변환해
 * 비밀번호 길이나 페퍼 길이와 무관하게 고정 길이 입력을 보장한다.
 * 페퍼가 비어 있으면 SHA-256 다이제스트를 쓴다.
 *
 * <p>기존 해시 호환: 구 방식(페퍼+비밀번호를 그대로 BCrypt)으로 저장된 해시는
 * {@link #matches}에서 새 방식이 실패하면 구 방식으로 한 번 더 대조한다.
 * 구 방식 입력이 72바이트를 넘던 해시(구버전 BCrypt가 앞 72바이트만 사용)는
 * ASCII인 경우 앞 72자로 대조한다. 새 해시는 항상 새 방식으로만 만든다.
 */
public class PepperedPasswordEncoder implements PasswordEncoder {

    private static final String HMAC_ALGORITHM = "HmacSHA256";
    private static final String DIGEST_CONTEXT = "sunset-cms:password-encode:v2\0";
    private static final int BCRYPT_MAX_INPUT_BYTES = 72;

    private final String pepper;
    private final PasswordEncoder delegate;

    public PepperedPasswordEncoder(String pepper, PasswordEncoder delegate) {
        this.pepper = pepper != null ? pepper : "";
        this.delegate = delegate;
    }

    @Override
    public String encode(CharSequence rawPassword) {
        return delegate.encode(digest(rawPassword));
    }

    @Override
    public boolean matches(CharSequence rawPassword, String encodedPassword) {
        if (encodedPassword == null || encodedPassword.isEmpty()) {
            return false;
        }
        if (delegate.matches(digest(rawPassword), encodedPassword)) {
            return true;
        }
        // 구 방식(페퍼+비밀번호 그대로) 해시 호환 폴백.
        String legacy = pepper + rawPassword;
        byte[] legacyBytes = legacy.getBytes(StandardCharsets.UTF_8);
        if (legacyBytes.length <= BCRYPT_MAX_INPUT_BYTES) {
            return delegate.matches(legacy, encodedPassword);
        }
        if (isAscii(legacy)) {
            // 구버전 BCrypt는 72바이트를 넘는 입력의 앞부분만 사용했다.
            return delegate.matches(legacy.substring(0, BCRYPT_MAX_INPUT_BYTES), encodedPassword);
        }
        return false;
    }

    /** 페퍼를 키로 한 고정 길이(Base64 44자) 다이제스트. BCrypt 72바이트 한계와 무관하다. */
    private String digest(CharSequence rawPassword) {
        if (rawPassword == null) {
            throw new IllegalArgumentException("rawPassword cannot be null");
        }
        byte[] message = (DIGEST_CONTEXT + rawPassword).getBytes(StandardCharsets.UTF_8);
        byte[] hashed;
        try {
            if (pepper.isEmpty()) {
                hashed = MessageDigest.getInstance("SHA-256").digest(message);
            } else {
                Mac mac = Mac.getInstance(HMAC_ALGORITHM);
                mac.init(new SecretKeySpec(pepper.getBytes(StandardCharsets.UTF_8), HMAC_ALGORITHM));
                hashed = mac.doFinal(message);
            }
        } catch (NoSuchAlgorithmException | InvalidKeyException e) {
            throw new IllegalStateException("password digest failed", e);
        }
        return Base64.getEncoder().encodeToString(hashed);
    }

    private static boolean isAscii(String value) {
        for (int i = 0; i < value.length(); i++) {
            if (value.charAt(i) > 0x7F) {
                return false;
            }
        }
        return true;
    }
}
